import crypto from 'crypto';
import oracledb from 'oracledb';
import { getOracleConnection } from '../config/oracle.js';
import { STORES, resolveCanonicalStoreId } from '../config/stores.js';
import { vincularColaboradorAoCadastrar } from './colaboradoresService.js';
import { broadcastPush } from './webPushService.js';
import { SYSTEM_VERSION } from '../controllers/updatesController.js';

const LEADERSHIP_ROLES = ['GERENTE', 'SENIOR', 'ADM', 'ADMINISTRAÇÃO', 'COORDENADOR', 'LIDER', 'LÍDER', 'DIRETOR', 'DESENVOLVEDOR'];

let tablesEnsured = false;

/**
 * Busca loja EXCLUSIVAMENTE por Código ID exato (ex: AT1M, LB31, K7W8) ou Código SAP exato (ex: 1150, 1119).
 * Bloqueia descoberta por nome de shopping ou apelido no cadastro.
 */
export const findStoreByExactCode = (rawInput) => {
    if (!rawInput) return null;
    const clean = String(rawInput).trim().toUpperCase();
    if (!clean || clean.length < 3 || clean === 'DEV' || clean === '0000' || clean === 'DEFAULT') return null;

    return STORES.find((store) => {
        if (store.id === 'DEFAULT') return false;
        const code = String(store.code || '').trim().toUpperCase();
        const sap = String(store.sap || '').trim().toUpperCase();
        return (code && code === clean) || (sap && sap === clean);
    }) || null;
};

export async function ensureSecurityTables(existingConn = null) {
    if (tablesEnsured) return;
    let conn = existingConn;
    const shouldClose = !existingConn;
    try {
        if (!conn) conn = await getOracleConnection();

        const ddls = [
            `CREATE TABLE LOJA_CONVITES (
                CODE VARCHAR2(40) PRIMARY KEY,
                STORE_ID VARCHAR2(100) NOT NULL,
                CREATED_BY VARCHAR2(120) NOT NULL,
                MAX_USES NUMBER DEFAULT 1,
                USES_COUNT NUMBER DEFAULT 0,
                EXPIRES_AT TIMESTAMP NOT NULL,
                ACTIVE NUMBER(1) DEFAULT 1,
                CREATED_AT TIMESTAMP DEFAULT SYSTIMESTAMP
            )`,
            `CREATE TABLE USUARIOS_PENDENTES (
                USERNAME VARCHAR2(120) PRIMARY KEY,
                STORE_ID VARCHAR2(100) NOT NULL,
                ROLE VARCHAR2(80) NOT NULL,
                NAME VARCHAR2(200) NOT NULL,
                PASS VARCHAR2(255) NOT NULL,
                EMAIL VARCHAR2(200),
                PHONE VARCHAR2(40),
                BIRTH_DATE VARCHAR2(20),
                COLABORADOR_ID VARCHAR2(100),
                INVITE_CODE VARCHAR2(40),
                STATUS VARCHAR2(20) DEFAULT ''PENDENTE'',
                IP_ADDRESS VARCHAR2(100),
                USER_AGENT VARCHAR2(500),
                APROVADO_POR VARCHAR2(120),
                CREATED_AT TIMESTAMP DEFAULT SYSTIMESTAMP,
                UPDATED_AT TIMESTAMP DEFAULT SYSTIMESTAMP
            )`,
            `CREATE TABLE SEGURANCA_LOGS (
                ID VARCHAR2(120) PRIMARY KEY,
                STORE_ID VARCHAR2(100),
                EVENTO VARCHAR2(80) NOT NULL,
                USERNAME VARCHAR2(120),
                IP_ADDRESS VARCHAR2(100),
                USER_AGENT VARCHAR2(500),
                DETALHES VARCHAR2(600),
                CRIADO_EM TIMESTAMP DEFAULT SYSTIMESTAMP
            )`
        ];

        for (const ddl of ddls) {
            await conn.execute(`
                BEGIN
                    EXECUTE IMMEDIATE '${ddl}';
                EXCEPTION
                    WHEN OTHERS THEN
                        IF SQLCODE != -955 THEN
                            RAISE;
                        END IF;
                END;
            `);
        }

        tablesEnsured = true;
    } catch (err) {
        console.error('⚠️ [SECURITY SHIELD] Erro ao garantir tabelas de blindagem:', err?.message || err);
        throw err;
    } finally {
        if (shouldClose && conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
}

// ============================================================================
// 1. CÓDIGOS DE CONVITE ROTATIVOS / TEMPORÁRIOS DA LOJA
// ============================================================================
const generateInviteCodeString = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Sem I, O, 0, 1 para evitar confusão visual
    const bytes = crypto.randomBytes(8);
    let p1 = '';
    let p2 = '';
    for (let i = 0; i < 4; i++) {
        p1 += chars[bytes[i] % chars.length];
        p2 += chars[bytes[i + 4] % chars.length];
    }
    return `WF-${p1}-${p2}`;
};

export async function createStoreInvite({ storeId, createdBy, hoursValid = 24, maxUses = 1 }) {
    const canonicalStore = resolveCanonicalStoreId(storeId || 'DEFAULT');
    const safeHours = Math.max(1, Math.min(168, Number(hoursValid) || 24)); // 1h a 7 dias
    const safeMaxUses = Math.max(1, Math.min(50, Number(maxUses) || 1));
    const code = generateInviteCodeString();
    const expiresDate = new Date(Date.now() + safeHours * 60 * 60 * 1000);

    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);
        await conn.execute(
            `INSERT INTO LOJA_CONVITES (CODE, STORE_ID, CREATED_BY, MAX_USES, USES_COUNT, EXPIRES_AT, ACTIVE, CREATED_AT)
             VALUES (:code, :storeId, :createdBy, :maxUses, 0, :expiresAt, 1, SYSTIMESTAMP)`,
            {
                code,
                storeId: canonicalStore,
                createdBy: String(createdBy || 'LIDERANCA').toUpperCase().slice(0, 115),
                maxUses: safeMaxUses,
                expiresAt: expiresDate
            },
            { autoCommit: true }
        );
        return {
            code,
            storeId: canonicalStore,
            maxUses: safeMaxUses,
            usesCount: 0,
            expiresAt: expiresDate.toISOString(),
            active: true
        };
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
}

export async function listStoreInvites(storeId, isGlobal = false) {
    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);
        let sql = `SELECT CODE, STORE_ID, CREATED_BY, MAX_USES, USES_COUNT, EXPIRES_AT, ACTIVE, CREATED_AT
                   FROM LOJA_CONVITES`;
        const params = {};
        if (!isGlobal && storeId && String(storeId).toUpperCase() !== 'DEFAULT') {
            sql += ` WHERE STORE_ID = :storeId`;
            params.storeId = resolveCanonicalStoreId(storeId);
        }
        sql += ` ORDER BY CREATED_AT DESC FETCH FIRST 30 ROWS ONLY`;
        const res = await conn.execute(sql, params);
        const nowMs = Date.now();
        return (res.rows || []).map((r) => {
            const expMs = r.EXPIRES_AT ? new Date(r.EXPIRES_AT).getTime() : 0;
            const isExpired = expMs > 0 && expMs < nowMs;
            const isExhausted = Number(r.USES_COUNT || 0) >= Number(r.MAX_USES || 1);
            return {
                code: r.CODE,
                storeId: r.STORE_ID,
                createdBy: r.CREATED_BY,
                maxUses: Number(r.MAX_USES || 1),
                usesCount: Number(r.USES_COUNT || 0),
                expiresAt: r.EXPIRES_AT,
                createdAt: r.CREATED_AT,
                active: Number(r.ACTIVE) === 1 && !isExpired && !isExhausted,
                statusLabel: Number(r.ACTIVE) !== 1 ? 'REVOGADO' : isExpired ? 'EXPIRADO' : isExhausted ? 'ESGOTADO' : 'ATIVO'
            };
        });
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
}

export async function revokeStoreInvite({ code, storeId, isGlobal = false }) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return { revoked: false };
    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);
        let sql = `UPDATE LOJA_CONVITES SET ACTIVE = 0 WHERE UPPER(CODE) = :code`;
        const params = { code: cleanCode };
        if (!isGlobal && storeId) {
            sql += ` AND STORE_ID = :storeId`;
            params.storeId = resolveCanonicalStoreId(storeId);
        }
        const res = await conn.execute(sql, params, { autoCommit: true });
        return { revoked: (res.rowsAffected || 0) > 0 };
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
}

export async function validateStoreInvite({ code, storeId }) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return { valid: false, error: 'Código de convite da loja é obrigatório. Solicite ao Gerente.' };
    const canonicalStore = resolveCanonicalStoreId(storeId);

    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);
        const res = await conn.execute(
            `SELECT CODE, STORE_ID, MAX_USES, USES_COUNT, EXPIRES_AT, ACTIVE
             FROM LOJA_CONVITES
             WHERE UPPER(CODE) = :code`,
            { code: cleanCode }
        );
        if (!res.rows || res.rows.length === 0) {
            return { valid: false, error: 'Código de convite inválido. Solicite um código ativo ao Gerente da sua loja.' };
        }
        const row = res.rows[0];
        if (Number(row.ACTIVE) !== 1) {
            return { valid: false, error: 'Este código de convite foi revogado ou já encerrado.' };
        }
        if (resolveCanonicalStoreId(row.STORE_ID) !== canonicalStore) {
            return { valid: false, error: 'Este código de convite não pertence à loja informada.' };
        }
        if (row.EXPIRES_AT && new Date(row.EXPIRES_AT).getTime() < Date.now()) {
            return { valid: false, error: 'Código de convite expirado. Peça um novo código ao Gerente.' };
        }
        if (Number(row.USES_COUNT || 0) >= Number(row.MAX_USES || 1)) {
            return { valid: false, error: 'Limite de usos deste código de convite já foi atingido.' };
        }
        return { valid: true, code: row.CODE, storeId: canonicalStore };
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
}

export async function consumeStoreInvite(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return;
    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);
        await conn.execute(
            `UPDATE LOJA_CONVITES
             SET USES_COUNT = NVL(USES_COUNT, 0) + 1,
                 ACTIVE = CASE WHEN NVL(USES_COUNT, 0) + 1 >= NVL(MAX_USES, 1) THEN 0 ELSE ACTIVE END
             WHERE UPPER(CODE) = :code`,
            { code: cleanCode },
            { autoCommit: true }
        );
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
}

// ============================================================================
// 2. FILA DE APROVAÇÃO OBRIGATÓRIA PELA LIDERANÇA (USUARIOS_PENDENTES)
// ============================================================================
export async function createPendingUser(data) {
    const cleanUser = String(data.username || '').trim().toUpperCase().slice(0, 118);
    const canonicalStore = resolveCanonicalStoreId(data.storeId || 'DEFAULT');
    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);
        await conn.execute(
            `MERGE INTO USUARIOS_PENDENTES p
             USING (SELECT :username AS USERNAME FROM DUAL) src
             ON (UPPER(p.USERNAME) = UPPER(src.USERNAME))
             WHEN MATCHED THEN
                 UPDATE SET
                     STORE_ID = :storeId,
                     ROLE = :role,
                     NAME = :name,
                     PASS = :pass,
                     EMAIL = :email,
                     PHONE = :phone,
                     BIRTH_DATE = :birthDate,
                     COLABORADOR_ID = :colabId,
                     INVITE_CODE = :inviteCode,
                     STATUS = 'PENDENTE',
                     IP_ADDRESS = :ipAddress,
                     USER_AGENT = :userAgent,
                     APROVADO_POR = NULL,
                     UPDATED_AT = SYSTIMESTAMP
             WHEN NOT MATCHED THEN
                 INSERT (USERNAME, STORE_ID, ROLE, NAME, PASS, EMAIL, PHONE, BIRTH_DATE, COLABORADOR_ID, INVITE_CODE, STATUS, IP_ADDRESS, USER_AGENT, CREATED_AT, UPDATED_AT)
                 VALUES (:username, :storeId, :role, :name, :pass, :email, :phone, :birthDate, :colabId, :inviteCode, 'PENDENTE', :ipAddress, :userAgent, SYSTIMESTAMP, SYSTIMESTAMP)`,
            {
                username: cleanUser,
                storeId: canonicalStore,
                role: String(data.role || 'VENDEDOR').slice(0, 75),
                name: String(data.name || cleanUser).toUpperCase().slice(0, 195),
                pass: String(data.pass || ''),
                email: String(data.email || '').slice(0, 195),
                phone: data.phone ? String(data.phone).slice(0, 38) : null,
                birthDate: data.birthDate ? String(data.birthDate).slice(0, 18) : null,
                colabId: data.colaboradorId ? String(data.colaboradorId).slice(0, 95) : null,
                inviteCode: data.inviteCode ? String(data.inviteCode).toUpperCase().slice(0, 38) : null,
                ipAddress: String(data.ipAddress || '').slice(0, 95),
                userAgent: String(data.userAgent || '').slice(0, 490)
            },
            { autoCommit: true }
        );
        return { username: cleanUser, storeId: canonicalStore, status: 'PENDENTE' };
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
}

export async function getPendingUser(username) {
    const cleanUser = String(username || '').trim().toUpperCase();
    if (!cleanUser) return null;
    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);
        const res = await conn.execute(
            `SELECT USERNAME, STORE_ID, ROLE, NAME, EMAIL, STATUS, CREATED_AT
             FROM USUARIOS_PENDENTES
             WHERE UPPER(USERNAME) = :u`,
            { u: cleanUser }
        );
        return res.rows && res.rows.length > 0 ? res.rows[0] : null;
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
}

export async function listPendingUsers(storeId, isGlobal = false) {
    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);
        let sql = `SELECT USERNAME, STORE_ID, ROLE, NAME, EMAIL, PHONE, BIRTH_DATE, INVITE_CODE, STATUS, IP_ADDRESS, CREATED_AT
                   FROM USUARIOS_PENDENTES
                   WHERE STATUS = 'PENDENTE'`;
        const params = {};
        if (!isGlobal && storeId && String(storeId).toUpperCase() !== 'DEFAULT') {
            sql += ` AND STORE_ID = :storeId`;
            params.storeId = resolveCanonicalStoreId(storeId);
        }
        sql += ` ORDER BY CREATED_AT DESC`;
        const res = await conn.execute(sql, params);
        return (res.rows || []).map((r) => ({
            username: r.USERNAME,
            storeId: r.STORE_ID,
            role: r.ROLE,
            name: r.NAME,
            email: r.EMAIL,
            phone: r.PHONE,
            birthDate: r.BIRTH_DATE,
            inviteCode: r.INVITE_CODE,
            status: r.STATUS,
            ipAddress: r.IP_ADDRESS,
            createdAt: r.CREATED_AT
        }));
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
}

export async function approvePendingUser({ username, approverUsername, storeId, isGlobal = false, roleOverride = null }) {
    const cleanUser = String(username || '').trim().toUpperCase();
    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);

        const res = await conn.execute(
            `SELECT * FROM USUARIOS_PENDENTES WHERE UPPER(USERNAME) = :u AND STATUS = 'PENDENTE'`,
            { u: cleanUser }
        );
        if (!res.rows || res.rows.length === 0) {
            throw new Error('Cadastro pendente não encontrado ou já processado.');
        }
        const pending = res.rows[0];
        if (!isGlobal && storeId && resolveCanonicalStoreId(pending.STORE_ID) !== resolveCanonicalStoreId(storeId)) {
            throw new Error('Você não tem permissão para aprovar cadastros de outra loja.');
        }

        const finalRole = roleOverride ? String(roleOverride).trim().toUpperCase() : pending.ROLE;
        const resolvedStoreId = resolveCanonicalStoreId(pending.STORE_ID);

        // Move para tabela oficial USUARIOS
        const existing = await conn.execute(`SELECT STORE_ID FROM USUARIOS WHERE UPPER(USERNAME) = :u`, { u: cleanUser });
        if (existing.rows && existing.rows.length > 0) {
            await conn.execute(`DELETE FROM USUARIOS WHERE UPPER(USERNAME) = :u`, { u: cleanUser });
        }

        await conn.execute(
            `INSERT INTO USUARIOS (USERNAME, STORE_ID, ROLE, NAME, PASS, EMAIL, PHONE, BIRTH_DATE)
             VALUES (:username, :storeId, :role, :name, :pass, :email, :phone, :birthDate)`,
            {
                username: cleanUser,
                storeId: resolvedStoreId,
                role: finalRole,
                name: pending.NAME,
                pass: pending.PASS,
                email: pending.EMAIL || null,
                phone: pending.PHONE || null,
                birthDate: pending.BIRTH_DATE || null
            },
            { autoCommit: false }
        );

        await conn.execute(
            `UPDATE USUARIOS_PENDENTES
             SET STATUS = 'APROVADO', APROVADO_POR = :approver, UPDATED_AT = SYSTIMESTAMP
             WHERE UPPER(USERNAME) = :u`,
            { approver: String(approverUsername || 'GERENTE').toUpperCase().slice(0, 115), u: cleanUser },
            { autoCommit: false }
        );

        await conn.commit();

        // Pré-grava versão atual vista nas preferências da loja
        try {
            const cfgRes = await conn.execute(
                `SELECT DOCUMENT_DATA FROM CONFIGURACOES WHERE STORE_ID = :storeId`,
                { storeId: resolvedStoreId }
            );
            if (cfgRes.rows && cfgRes.rows.length > 0 && cfgRes.rows[0].DOCUMENT_DATA) {
                const cfgDoc = JSON.parse(cfgRes.rows[0].DOCUMENT_DATA);
                cfgDoc.userPreferences = cfgDoc.userPreferences || {};
                cfgDoc.userPreferences[cleanUser] = {
                    ...(cfgDoc.userPreferences[cleanUser] || {}),
                    lastSeenUpdateVersion: SYSTEM_VERSION
                };
                await conn.execute(
                    `UPDATE CONFIGURACOES SET DOCUMENT_DATA = :docUpdate WHERE STORE_ID = :storeId`,
                    { docUpdate: { val: JSON.stringify(cfgDoc), type: oracledb.CLOB }, storeId: resolvedStoreId },
                    { autoCommit: true }
                );
            }
        } catch (_) {}

        // Vincula à tabela COLABORADORES_BASE se aplicável
        try {
            await vincularColaboradorAoCadastrar({
                colabId: pending.COLABORADOR_ID || null,
                nome: pending.NAME,
                phone: pending.PHONE,
                email: pending.EMAIL,
                username: cleanUser,
                storeId: resolvedStoreId
            });
        } catch (_) {}

        return {
            username: cleanUser,
            name: pending.NAME,
            role: finalRole,
            storeId: resolvedStoreId
        };
    } catch (e) {
        if (conn) { try { await conn.rollback(); } catch (_) {} }
        throw e;
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
}

export async function rejectPendingUser({ username, approverUsername, storeId, isGlobal = false }) {
    const cleanUser = String(username || '').trim().toUpperCase();
    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);
        let sql = `UPDATE USUARIOS_PENDENTES
                   SET STATUS = 'RECUSADO', APROVADO_POR = :approver, UPDATED_AT = SYSTIMESTAMP
                   WHERE UPPER(USERNAME) = :u AND STATUS = 'PENDENTE'`;
        const params = {
            approver: String(approverUsername || 'GERENTE').toUpperCase().slice(0, 115),
            u: cleanUser
        };
        if (!isGlobal && storeId) {
            sql += ` AND STORE_ID = :storeId`;
            params.storeId = resolveCanonicalStoreId(storeId);
        }
        const res = await conn.execute(sql, params, { autoCommit: true });
        return { rejected: (res.rowsAffected || 0) > 0 };
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
}

// ============================================================================
// 3. LOGS DE SEGURANÇA & ALERTA DE INTRUSÃO EM TEMPO REAL PARA A LIDERANÇA
// ============================================================================
export async function logSecurityEvent({
    storeId = 'DEFAULT',
    evento,
    username = '',
    ipAddress = '',
    userAgent = '',
    detalhes = '',
    notifyLeaders = false,
    io = null,
    alertTitle = '',
    alertBody = ''
}) {
    const canonicalStore = storeId ? resolveCanonicalStoreId(storeId) : 'DEFAULT';
    const id = `SEC_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);
        await conn.execute(
            `INSERT INTO SEGURANCA_LOGS (ID, STORE_ID, EVENTO, USERNAME, IP_ADDRESS, USER_AGENT, DETALHES, CRIADO_EM)
             VALUES (:id, :storeId, :evento, :username, :ipAddress, :userAgent, :detalhes, SYSTIMESTAMP)`,
            {
                id,
                storeId: String(canonicalStore).slice(0, 95),
                evento: String(evento || 'ALERTA').slice(0, 75),
                username: String(username || '').toUpperCase().slice(0, 115),
                ipAddress: String(ipAddress || '').slice(0, 95),
                userAgent: String(userAgent || '').slice(0, 490),
                detalhes: String(detalhes || '').slice(0, 590)
            },
            { autoCommit: true }
        );
    } catch (err) {
        console.warn('⚠️ [SEGURANCA_LOGS] Falha ao gravar log:', err?.message || err);
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }

    if (notifyLeaders) {
        const title = alertTitle || 'Alerta de Segurança — WorkFlow';
        const body = alertBody || detalhes || 'Evento de segurança detectado na sua loja.';
        if (io) {
            io.emit('seguranca-alerta', { storeId: canonicalStore, evento, title, body, username, ipAddress, timestamp: Date.now() });
        }
        broadcastPush({
            storeId: canonicalStore !== 'DEFAULT' ? canonicalStore : null,
            roles: LEADERSHIP_ROLES,
            payload: {
                title,
                body,
                tag: `wf-sec-${evento}-${Date.now()}`,
                url: '/',
                targetTab: 'ACESSOS'
            }
        }).catch(() => {});
    }
}

export async function listSecurityLogs(storeId, isGlobal = false, limit = 30) {
    let conn;
    try {
        conn = await getOracleConnection();
        await ensureSecurityTables(conn);
        let sql = `SELECT ID, STORE_ID, EVENTO, USERNAME, IP_ADDRESS, DETALHES, CRIADO_EM
                   FROM SEGURANCA_LOGS`;
        const params = {};
        if (!isGlobal && storeId && String(storeId).toUpperCase() !== 'DEFAULT') {
            sql += ` WHERE STORE_ID = :storeId`;
            params.storeId = resolveCanonicalStoreId(storeId);
        }
        sql += ` ORDER BY CRIADO_EM DESC FETCH FIRST ${Math.min(100, Math.max(5, Number(limit) || 30))} ROWS ONLY`;
        const res = await conn.execute(sql, params);
        return (res.rows || []).map((r) => ({
            id: r.ID,
            storeId: r.STORE_ID,
            evento: r.EVENTO,
            username: r.USERNAME,
            ipAddress: r.IP_ADDRESS,
            detalhes: r.DETALHES,
            createdAt: r.CRIADO_EM
        }));
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
}
