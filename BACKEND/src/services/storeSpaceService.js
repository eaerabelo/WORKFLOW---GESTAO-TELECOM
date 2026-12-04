// C:\PAINEL CLARO\painel-claro\BACKEND\src\services\storeSpaceService.js
import oracledb from 'oracledb';
import bcrypt from 'bcrypt';
import { getOracleConnection } from '../config/oracle.js';
import { STORES, findStore } from '../config/stores.js';
import { findColaboradorPreCadastro, vincularColaboradorAoCadastrar } from './colaboradoresService.js';
import { initColaboradoresTable } from '../scripts/seed_colaboradores.js';

let tableChecked = false;
let integrityStats = {
  status: 'pending',
  totalStoresConfigured: STORES.length,
  storesSeeded: 0,
  configsStoreInfoUpdated: 0,
  usersAudited: 0,
  userStoreIdsNormalized: 0,
  userRolesSynced: 0,
  lastSyncAt: null,
  error: null
};

export function getStoreIntegrityStats() {
  return { ...integrityStats };
}

export async function ensureLojasSistemaTable(conn) {
  if (tableChecked) return;
  try {
    await conn.execute(`
      BEGIN
        EXECUTE IMMEDIATE '
          CREATE TABLE LOJAS_SISTEMA (
            STORE_ID VARCHAR2(50) PRIMARY KEY,
            CODE_ID VARCHAR2(20) NOT NULL,
            CODE_SAP VARCHAR2(20),
            NAME VARCHAR2(120) NOT NULL,
            STATUS VARCHAR2(20) DEFAULT ''ATIVA'',
            CREATED_AT TIMESTAMP DEFAULT SYSTIMESTAMP,
            UPDATED_AT TIMESTAMP DEFAULT SYSTIMESTAMP
          )
        ';
      EXCEPTION
        WHEN OTHERS THEN
          IF SQLCODE != -955 THEN
            RAISE;
          END IF;
      END;
    `);
    tableChecked = true;
  } catch (err) {
    console.error('Aviso ao verificar tabela LOJAS_SISTEMA:', err.message);
  }
}

/**
 * Garante que uma loja tenha seu espaço reservado na tabela CONFIGURACOES e LOJAS_SISTEMA no Oracle DB.
 * Nunca sobrescreve dados existentes em CONFIGURACOES caso a loja já possua dados salvos;
 * apenas injeta/atualiza o bloco storeInfo (id, name, code, sap) caso esteja ausente ou desatualizado.
 */
export async function ensureStoreSpaceInDB(storeInput, existingConn = null) {
  const matchedStore = typeof storeInput === 'object' && storeInput?.id
    ? storeInput
    : findStore(storeInput);

  if (!matchedStore) return null;

  const shouldCloseConn = !existingConn;
  const conn = existingConn || await getOracleConnection();
  try {
    await ensureLojasSistemaTable(conn);

    // 1. Registra/Atualiza metadados oficiais (CODE_ID e CODE_SAP) na tabela LOJAS_SISTEMA
    await conn.execute(
      `MERGE INTO LOJAS_SISTEMA l
       USING (SELECT :storeId AS STORE_ID FROM DUAL) src
       ON (l.STORE_ID = src.STORE_ID)
       WHEN MATCHED THEN
         UPDATE SET CODE_ID = :codeId, CODE_SAP = :codeSap, NAME = :name, STATUS = 'ATIVA', UPDATED_AT = SYSTIMESTAMP
       WHEN NOT MATCHED THEN
         INSERT (STORE_ID, CODE_ID, CODE_SAP, NAME, STATUS, CREATED_AT, UPDATED_AT)
         VALUES (:storeId, :codeId, :codeSap, :name, 'ATIVA', SYSTIMESTAMP, SYSTIMESTAMP)`,
      {
        storeId: matchedStore.id,
        codeId: matchedStore.code || 'DEV',
        codeSap: matchedStore.sap || '0000',
        name: matchedStore.name
      },
      { autoCommit: true }
    );

    const officialStoreInfo = {
      id: matchedStore.id,
      name: matchedStore.name,
      code: matchedStore.code,
      sap: matchedStore.sap
    };

    // 2. Verifica se já existe CONFIGURACOES para esta loja
    const existingCfg = await conn.execute(
      `SELECT DOCUMENT_DATA FROM CONFIGURACOES WHERE STORE_ID = :storeId`,
      { storeId: matchedStore.id }
    );

    if (!existingCfg.rows || existingCfg.rows.length === 0) {
      const defaultConfigPayload = JSON.stringify({
        storeInfo: officialStoreInfo,
        goalsDB: {},
        scheduleData: {},
        monthlyOverrides: {},
        pricingData: {},
        profilesDB: {},
        userPreferences: {},
        usersDB: {
          ADM: { pass: 'DEV2026', role: 'ADMINISTRAÇÃO', name: 'Desenvolvedor Master' }
        }
      });

      await conn.execute(
        `MERGE INTO CONFIGURACOES c
         USING (SELECT :storeId AS STORE_ID FROM DUAL) src
         ON (c.STORE_ID = src.STORE_ID)
         WHEN NOT MATCHED THEN
           INSERT (ID, STORE_ID, DOCUMENT_DATA)
           VALUES ('config', :storeId, :docData)`,
        {
          storeId: matchedStore.id,
          docData: { val: defaultConfigPayload, type: oracledb.CLOB }
        },
        { autoCommit: true }
      );
    } else if (existingCfg.rows[0].DOCUMENT_DATA) {
      try {
        const parsed = JSON.parse(existingCfg.rows[0].DOCUMENT_DATA);
        const cur = parsed.storeInfo || {};
        if (
          cur.id !== officialStoreInfo.id ||
          cur.name !== officialStoreInfo.name ||
          cur.code !== officialStoreInfo.code ||
          cur.sap !== officialStoreInfo.sap
        ) {
          parsed.storeInfo = officialStoreInfo;
          await conn.execute(
            `UPDATE CONFIGURACOES SET DOCUMENT_DATA = :docData WHERE STORE_ID = :storeId`,
            {
              storeId: matchedStore.id,
              docData: { val: JSON.stringify(parsed), type: oracledb.CLOB }
            },
            { autoCommit: true }
          );
          integrityStats.configsStoreInfoUpdated += 1;
        }
      } catch (_) {}
    }

    return matchedStore;
  } catch (error) {
    console.error(`Erro ao reservar espaço da loja ${matchedStore.id} no Oracle:`, error.message);
    return matchedStore;
  } finally {
    if (shouldCloseConn) {
      try { await conn.close(); } catch (_) {}
    }
  }
}

/**
 * Inicializa e reserva o espaço no banco de dados para TODAS as lojas cadastradas em STORES
 * reutilizando uma única conexão Oracle.
 */
export async function seedAllStoresSpacesInDB() {
  const results = [];
  const conn = await getOracleConnection();
  try {
    await ensureLojasSistemaTable(conn);
    for (const store of STORES) {
      const res = await ensureStoreSpaceInDB(store, conn);
      if (res) results.push(res.id);
    }
  } finally {
    try { await conn.close(); } catch (_) {}
  }
  return results;
}

/**
 * Rotina de integridade executada no startup do servidor:
 * 1) Garante todas as 50 lojas em LOJAS_SISTEMA e CONFIGURACOES com CODE_ID e CODE_SAP oficiais.
 * 2) Garante os 249 colaboradores pré-cadastrados em COLABORADORES_BASE (via MERGE sem duplicar).
 * 3) Audita USUARIOS: normaliza STORE_ID canônico e atribui cargos oficiais aos colaboradores já cadastrados.
 */
async function ensureDeveloperAccountInDB() {
  const conn = await getOracleConnection();
  try {
    const devPassHash = await bcrypt.hash('De workflow', 10);
    await conn.execute(
      `MERGE INTO USUARIOS u
       USING (SELECT 'DESENVOLVEDOR' AS USERNAME FROM DUAL) src
       ON (UPPER(u.USERNAME) = src.USERNAME)
       WHEN MATCHED THEN
         UPDATE SET u.STORE_ID = 'DEFAULT', u.ROLE = 'DESENVOLVEDOR', u.NAME = 'DESENVOLVEDOR', u.PASS = :passHash
       WHEN NOT MATCHED THEN
         INSERT (USERNAME, STORE_ID, ROLE, NAME, PASS, EMAIL, PHONE, BIRTH_DATE)
         VALUES ('DESENVOLVEDOR', 'DEFAULT', 'DESENVOLVEDOR', 'DESENVOLVEDOR', :passHash, 'dev@workflow.local', '', '')`,
      { passHash: devPassHash },
      { autoCommit: true }
    );
  } finally {
    try { await conn.close(); } catch (_) {}
  }
}

export async function runDatabaseIntegritySync() {
  integrityStats = {
    ...integrityStats,
    status: 'running',
    configsStoreInfoUpdated: 0,
    usersAudited: 0,
    userStoreIdsNormalized: 0,
    userRolesSynced: 0,
    error: null
  };

  try {
    // 1. Reserva/atualiza todas as 50 lojas no Oracle DB
    const seededIds = await seedAllStoresSpacesInDB();
    integrityStats.storesSeeded = seededIds.length;

    // 1b. Garante a conta global invisível DESENVOLVEDOR (STORE_ID = 'DEFAULT')
    await ensureDeveloperAccountInDB();

    // 2. Garante base de colaboradores pré-cadastrados com cargos oficiais
    await initColaboradoresTable();

    // 3. Audita todos os usuários em USUARIOS (STORE_ID canônico + Cargo oficial)
    const conn = await getOracleConnection();
    let usersRows = [];
    try {
      const res = await conn.execute(
        `SELECT USERNAME, STORE_ID, ROLE, NAME, PHONE, EMAIL FROM USUARIOS`
      );
      usersRows = res.rows || [];
    } finally {
      try { await conn.close(); } catch (_) {}
    }

    integrityStats.usersAudited = usersRows.length;

    for (const row of usersRows) {
      const username = String(row.USERNAME || '').trim().toUpperCase();
      if (!username || username === 'DESENVOLVEDOR' || String(row.ROLE || '').trim().toUpperCase() === 'DESENVOLVEDOR') continue;

      let currentStoreId = row.STORE_ID;
      const matchedStore = findStore(currentStoreId);

      // Normaliza STORE_ID para o ID canônico se estiver salvo como código/SAP/caixa diferente
      if (matchedStore && currentStoreId !== matchedStore.id) {
        const c = await getOracleConnection();
        try {
          await c.execute(
            `UPDATE USUARIOS SET STORE_ID = :canonicalId WHERE UPPER(USERNAME) = :username`,
            { canonicalId: matchedStore.id, username },
            { autoCommit: true }
          );
          currentStoreId = matchedStore.id;
          integrityStats.userStoreIdsNormalized += 1;
        } finally {
          try { await c.close(); } catch (_) {}
        }
      }

      // Sincroniza cargo oficial se o usuário estiver sem cargo ou como VENDEDOR mas constar em COLABORADORES_BASE
      const currentRole = String(row.ROLE || '').trim().toUpperCase();
      if (!currentRole || currentRole === 'VENDEDOR') {
        const colabMatch = await findColaboradorPreCadastro({
          nome: row.NAME,
          phone: row.PHONE,
          email: row.EMAIL
        });
        if (colabMatch && colabMatch.role && colabMatch.role !== 'VENDEDOR') {
          const c = await getOracleConnection();
          try {
            await c.execute(
              `UPDATE USUARIOS SET ROLE = :newRole WHERE UPPER(USERNAME) = :username`,
              { newRole: colabMatch.role, username },
              { autoCommit: true }
            );
            integrityStats.userRolesSynced += 1;
          } finally {
            try { await c.close(); } catch (_) {}
          }
          await vincularColaboradorAoCadastrar({
            colabId: colabMatch.id,
            nome: row.NAME,
            phone: row.PHONE,
            email: row.EMAIL || `${username.toLowerCase()}@workflow.local`,
            username,
            storeId: currentStoreId
          });
        }
      }
    }

    integrityStats.status = 'ok';
    integrityStats.lastSyncAt = new Date().toISOString();
    console.log(
      `✅ [INTEGRIDADE DB] Lojas: ${integrityStats.storesSeeded}/${STORES.length} | ` +
      `storeInfo atualizados: ${integrityStats.configsStoreInfoUpdated} | ` +
      `Usuários auditados: ${integrityStats.usersAudited} | ` +
      `STORE_IDs normalizados: ${integrityStats.userStoreIdsNormalized} | ` +
      `Cargos atribuídos: ${integrityStats.userRolesSynced}`
    );
  } catch (err) {
    integrityStats.status = 'error';
    integrityStats.error = err?.message || String(err);
    console.error('⚠️ [INTEGRIDADE DB] Erro na sincronização de integridade:', err?.message || err);
  }

  return integrityStats;
}
