import crypto from 'crypto';
import { getOracleConnection } from '../config/oracle.js';
import { resolveCanonicalStoreId } from '../config/stores.js';

export const CURRENT_TERMS_VERSION = 'v2.0-enterprise';

const CANONICAL_TERMS_SUMMARY = [
    'WORKFLOW_TERMOS_USO_ENTERPRISE_V2',
    'USO_PESSOAL_FACULTATIVO_NAO_OBRIGATORIO',
    'NAO_REPRESENTA_NENHUMA_COMPANHIA_OU_OPERADORA',
    'DADOS_NAO_SENSIVEIS_CONFORMIDADE_LGPD',
    'RESPONSABILIDADE_INDIVIDUAL_SENHA_E_CREDENCIAIS',
    'CONDUTA_SEGURANCA_AUDITORIA_E_ISENCAO_GARANTIAS'
].join('|');

export const CURRENT_TERMS_HASH = crypto
    .createHash('sha256')
    .update(CANONICAL_TERMS_SUMMARY)
    .digest('hex');

let tableEnsured = false;

/**
 * Garante a existência da tabela USUARIOS_TERMO_CIENCIA no Oracle DB
 * para guarda permanente de prova de ciência e aceite dos Termos de Uso Enterprise.
 */
export async function ensureTermoCienciaTable(existingConn = null) {
    if (tableEnsured) return;
    let conn = existingConn;
    const shouldClose = !existingConn;
    try {
        if (!conn) conn = await getOracleConnection();
        await conn.execute(`
            BEGIN
                EXECUTE IMMEDIATE '
                    CREATE TABLE USUARIOS_TERMO_CIENCIA (
                        ID VARCHAR2(160) PRIMARY KEY,
                        USERNAME VARCHAR2(120) NOT NULL,
                        NOME VARCHAR2(200),
                        EMAIL VARCHAR2(200),
                        STORE_ID VARCHAR2(100),
                        ROLE VARCHAR2(80),
                        TERMO_VERSAO VARCHAR2(40) NOT NULL,
                        TERMO_HASH VARCHAR2(128) NOT NULL,
                        ORIGEM VARCHAR2(40) DEFAULT ''APP'',
                        IP_ADDRESS VARCHAR2(100),
                        USER_AGENT VARCHAR2(500),
                        ACEITO_EM TIMESTAMP DEFAULT SYSTIMESTAMP
                    )
                ';
            EXCEPTION
                WHEN OTHERS THEN
                    IF SQLCODE != -955 THEN
                        RAISE;
                    END IF;
            END;
        `);
        tableEnsured = true;
    } catch (err) {
        console.error('⚠️ [TERMO_CIENCIA] Erro ao garantir tabela USUARIOS_TERMO_CIENCIA:', err?.message || err);
        throw err;
    } finally {
        if (shouldClose && conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
}

export const extractClientIp = (req) => {
    if (!req) return '';
    const xff = req.headers?.['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
        return xff.split(',')[0].trim().slice(0, 95);
    }
    return String(req.ip || req.socket?.remoteAddress || '').slice(0, 95);
};

export async function recordUserTermsAcceptance({
    username,
    nome = '',
    email = '',
    storeId = 'DEFAULT',
    role = 'VENDEDOR',
    origem = 'LOGIN_ATIVO',
    ipAddress = '',
    userAgent = ''
}) {
    const cleanUser = String(username || '').trim().toUpperCase().slice(0, 120);
    if (!cleanUser) throw new Error('Username obrigatório para registrar ciência.');

    const canonicalStore = resolveCanonicalStoreId(storeId || 'DEFAULT');
    const recordId = `${cleanUser}_${CURRENT_TERMS_VERSION}`.slice(0, 160);

    let conn;
    try {
        conn = await getOracleConnection();
        await ensureTermoCienciaTable(conn);

        // Complementa nome/email da tabela USUARIOS se não vierem preenchidos
        let finalNome = String(nome || '').trim();
        let finalEmail = String(email || '').trim();
        let finalRole = String(role || 'VENDEDOR').trim();
        if (!finalNome || !finalEmail) {
            try {
                const uRes = await conn.execute(
                    `SELECT NAME, EMAIL, ROLE FROM USUARIOS WHERE UPPER(USERNAME) = :u`,
                    { u: cleanUser }
                );
                if (uRes.rows && uRes.rows.length > 0) {
                    if (!finalNome && uRes.rows[0].NAME) finalNome = String(uRes.rows[0].NAME);
                    if (!finalEmail && uRes.rows[0].EMAIL) finalEmail = String(uRes.rows[0].EMAIL);
                    if (uRes.rows[0].ROLE) finalRole = String(uRes.rows[0].ROLE);
                }
            } catch (_) {}
        }

        await conn.execute(
            `MERGE INTO USUARIOS_TERMO_CIENCIA t
             USING (SELECT :id AS ID FROM DUAL) src
             ON (t.ID = src.ID)
             WHEN MATCHED THEN
                 UPDATE SET
                     NOME = :nome,
                     EMAIL = :email,
                     STORE_ID = :storeId,
                     ROLE = :role,
                     TERMO_HASH = :termoHash,
                     ORIGEM = :origem,
                     IP_ADDRESS = :ipAddress,
                     USER_AGENT = :userAgent,
                     ACEITO_EM = SYSTIMESTAMP
             WHEN NOT MATCHED THEN
                 INSERT (ID, USERNAME, NOME, EMAIL, STORE_ID, ROLE, TERMO_VERSAO, TERMO_HASH, ORIGEM, IP_ADDRESS, USER_AGENT, ACEITO_EM)
                 VALUES (:id, :username, :nome, :email, :storeId, :role, :termoVersao, :termoHash, :origem, :ipAddress, :userAgent, SYSTIMESTAMP)`,
            {
                id: recordId,
                username: cleanUser,
                nome: finalNome.slice(0, 195),
                email: finalEmail.slice(0, 195),
                storeId: String(canonicalStore || 'DEFAULT').slice(0, 95),
                role: finalRole.slice(0, 75),
                termoVersao: CURRENT_TERMS_VERSION,
                termoHash: CURRENT_TERMS_HASH,
                origem: String(origem || 'LOGIN_ATIVO').slice(0, 38),
                ipAddress: String(ipAddress || '').slice(0, 95),
                userAgent: String(userAgent || '').slice(0, 490)
            },
            { autoCommit: true }
        );

        return {
            accepted: true,
            id: recordId,
            username: cleanUser,
            version: CURRENT_TERMS_VERSION,
            hash: CURRENT_TERMS_HASH,
            acceptedAt: new Date().toISOString()
        };
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
}

export async function getUserTermsStatus(username) {
    const cleanUser = String(username || '').trim().toUpperCase().slice(0, 120);
    if (!cleanUser) {
        return { accepted: false, version: CURRENT_TERMS_VERSION, hash: CURRENT_TERMS_HASH, acceptedAt: null };
    }

    let conn;
    try {
        conn = await getOracleConnection();
        await ensureTermoCienciaTable(conn);
        const res = await conn.execute(
            `SELECT TERMO_VERSAO, TERMO_HASH, ACEITO_EM, ORIGEM
             FROM USUARIOS_TERMO_CIENCIA
             WHERE UPPER(USERNAME) = :u AND TERMO_VERSAO = :v`,
            { u: cleanUser, v: CURRENT_TERMS_VERSION }
        );
        if (res.rows && res.rows.length > 0) {
            return {
                accepted: true,
                version: res.rows[0].TERMO_VERSAO,
                hash: res.rows[0].TERMO_HASH,
                origem: res.rows[0].ORIGEM,
                acceptedAt: res.rows[0].ACEITO_EM
            };
        }
        return {
            accepted: false,
            version: CURRENT_TERMS_VERSION,
            hash: CURRENT_TERMS_HASH,
            acceptedAt: null
        };
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
}

export async function listTermsAcceptances({ storeId = null, isGlobal = false } = {}) {
    let conn;
    try {
        conn = await getOracleConnection();
        await ensureTermoCienciaTable(conn);

        let sql = `SELECT ID, USERNAME, NOME, EMAIL, STORE_ID, ROLE, TERMO_VERSAO, TERMO_HASH, ORIGEM, IP_ADDRESS, ACEITO_EM
                   FROM USUARIOS_TERMO_CIENCIA`;
        const params = {};
        if (!isGlobal && storeId && String(storeId).toUpperCase() !== 'DEFAULT') {
            sql += ` WHERE STORE_ID = :storeId`;
            params.storeId = resolveCanonicalStoreId(storeId);
        }
        sql += ` ORDER BY ACEITO_EM DESC`;

        const res = await conn.execute(sql, params);
        return (res.rows || []).map((r) => ({
            id: r.ID,
            username: r.USERNAME,
            nome: r.NOME,
            email: r.EMAIL,
            storeId: r.STORE_ID,
            role: r.ROLE,
            version: r.TERMO_VERSAO,
            hash: r.TERMO_HASH,
            origem: r.ORIGEM,
            ipAddress: r.IP_ADDRESS,
            acceptedAt: r.ACEITO_EM
        }));
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
}
