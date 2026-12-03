import oracledb from 'oracledb';
import { getOracleConnection } from '../config/oracle.js';
import { resolveCanonicalStoreId } from '../config/stores.js';

export async function queryTable(tableName, storeId, startDate, endDate) {
    let conn;
    try {
        const canonicalStoreId = resolveCanonicalStoreId(storeId);
        conn = await getOracleConnection();
        const sql = `SELECT DOCUMENT_DATA FROM ${tableName} WHERE STORE_ID = :storeId`;
        const params = { storeId: canonicalStoreId };

        const res = await conn.execute(sql, params);
        let items = [];
        for (const r of (res.rows || [])) {
            try {
                if (r && r.DOCUMENT_DATA) {
                    items.push(JSON.parse(r.DOCUMENT_DATA));
                }
            } catch (parseErr) {
                console.warn(`⚠️ [ORACLE] Registro JSON inválido ignorado em ${tableName}:`, parseErr.message);
            }
        }

        if (startDate && endDate) {
            items = items.filter(v => {
                let dateIso = String(v?.data || '');
                if (dateIso.includes('/')) {
                    dateIso = dateIso.split('/').reverse().join('-');
                } else if (dateIso.length > 10) {
                    dateIso = dateIso.slice(0, 10);
                }
                return dateIso >= startDate && dateIso <= endDate;
            });
        }
        return items;
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
}

export async function syncTable(tableName, rawStoreId, upserts, deletes) {
    const storeId = resolveCanonicalStoreId(rawStoreId);
    let conn;
    try {
        conn = await getOracleConnection();
        if (Array.isArray(upserts) && upserts.length > 0) {
            for (const item of upserts) {
                if (!item || item.id === undefined || item.id === null) continue;
                const itemId = String(item.id).slice(0, 250);
                const docStr = JSON.stringify(item);
                if (tableName === 'VENDAS') {
                    const numericReceita = Number(item.receita);
                    await conn.execute(
                        `MERGE INTO VENDAS v
                        USING (SELECT :id_val AS ID, :storeId AS STORE_ID FROM DUAL) src
                        ON (v.ID = src.ID AND v.STORE_ID = src.STORE_ID)
                        WHEN MATCHED THEN
                            UPDATE SET 
                                DATA_VENDA = :dataVenda, VENDEDOR = :vendedor, PRODUTO = :produto, RECEITA = :receita, DOCUMENT_DATA = :docUpdate
                        WHEN NOT MATCHED THEN
                            INSERT (ID, STORE_ID, DATA_VENDA, VENDEDOR, PRODUTO, RECEITA, DOCUMENT_DATA)
                            VALUES (:id_val, :storeId, :dataVenda, :vendedor, :produto, :receita, :docInsert)`,
                        {
                            id_val: itemId,
                            storeId: String(storeId || ''),
                            dataVenda: String(item.data || '').slice(0, 30),
                            vendedor: String(item.vendedor || '').slice(0, 200),
                            produto: String(item.produto || '').slice(0, 250),
                            receita: Number.isFinite(numericReceita) ? numericReceita : 0,
                            docUpdate: { val: docStr, type: oracledb.CLOB },
                            docInsert: { val: docStr, type: oracledb.CLOB }
                        },
                        { autoCommit: false }
                    );
                } else {
                    await conn.execute(
                        `MERGE INTO ${tableName} v
                        USING (SELECT :id_val AS ID, :storeId AS STORE_ID FROM DUAL) src
                        ON (v.ID = src.ID AND v.STORE_ID = src.STORE_ID)
                        WHEN MATCHED THEN
                            UPDATE SET DOCUMENT_DATA = :docUpdate
                        WHEN NOT MATCHED THEN
                            INSERT (ID, STORE_ID, DOCUMENT_DATA)
                            VALUES (:id_val, :storeId, :docInsert)`,
                        {
                            id_val: itemId,
                            storeId: String(storeId || ''),
                            docUpdate: { val: docStr, type: oracledb.CLOB },
                            docInsert: { val: docStr, type: oracledb.CLOB }
                        },
                        { autoCommit: false }
                    );
                }
            }
        }
        
        if (Array.isArray(deletes) && deletes.length > 0) {
            for (const id of deletes) {
                if (id === undefined || id === null) continue;
                await conn.execute(
                    `DELETE FROM ${tableName} WHERE ID = :id AND STORE_ID = :storeId`,
                    { id: String(id), storeId: String(storeId || '') },
                    { autoCommit: false }
                );
            }
        }
        
        await conn.commit();
    } catch (e) {
        if (conn) {
            try { await conn.rollback(); } catch (_) {}
        }
        throw e;
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
}
