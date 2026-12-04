import { getOracleConnection, getOraclePoolStats } from '../config/oracle.js';
import { STORES } from '../config/stores.js';
import { getStoreIntegrityStats } from '../services/storeSpaceService.js';
import { recordInfraError, getInfraErrors, clearInfraErrors } from '../services/devErrorLogger.js';

export const requireDeveloper = (req, res, next) => {
  const role = String(req.user?.role || '').trim().toUpperCase();
  const storeId = String(req.user?.storeId || '').trim().toUpperCase();
  if (role !== 'DESENVOLVEDOR' || storeId !== 'DEFAULT') {
    return res.status(403).json({ error: 'Acesso negado. Recurso exclusivo do Desenvolvedor.' });
  }
  next();
};

export const getDevStoresHealth = async (req, res) => {
  let conn;
  try {
    conn = await getOracleConnection();

    const safeQuery = async (sql) => {
      try {
        const result = await conn.execute(sql);
        return result.rows || [];
      } catch (err) {
        console.warn('[DEV-HEALTH] Aviso na consulta:', err.message);
        return [];
      }
    };

    const [
      lojasRows,
      configRows,
      usuariosRows,
      vendasRows,
      simcardsRows,
      reprovadosRows,
      campanhasRows
    ] = await Promise.all([
      safeQuery(`SELECT STORE_ID, CODE_ID, CODE_SAP, NAME, STATUS FROM LOJAS_SISTEMA`),
      safeQuery(`SELECT STORE_ID, DOCUMENT_DATA FROM CONFIGURACOES`),
      safeQuery(`SELECT STORE_ID, COUNT(*) AS QTD FROM USUARIOS WHERE UPPER(NVL(ROLE, ' ')) != 'DESENVOLVEDOR' AND UPPER(USERNAME) != 'DESENVOLVEDOR' GROUP BY STORE_ID`),
      safeQuery(`SELECT STORE_ID, COUNT(*) AS QTD FROM VENDAS GROUP BY STORE_ID`),
      safeQuery(`SELECT STORE_ID, COUNT(*) AS QTD FROM SIMCARDS GROUP BY STORE_ID`),
      safeQuery(`SELECT STORE_ID, COUNT(*) AS QTD FROM REPROVADOS GROUP BY STORE_ID`),
      safeQuery(`SELECT STORE_ID, COUNT(*) AS QTD FROM CAMPANHAS GROUP BY STORE_ID`)
    ]);

    const lojasMap = new Map();
    for (const r of lojasRows) lojasMap.set(r.STORE_ID, r);

    const configMap = new Map();
    for (const r of configRows) {
      let storeInfo = null;
      let validJson = false;
      try {
        if (r.DOCUMENT_DATA) {
          const parsed = JSON.parse(r.DOCUMENT_DATA);
          validJson = true;
          storeInfo = parsed?.storeInfo || null;
        }
      } catch (_) {}
      configMap.set(r.STORE_ID, { validJson, storeInfo });
    }

    const toCountMap = (rows) => {
      const m = new Map();
      for (const r of rows) m.set(r.STORE_ID, Number(r.QTD || 0));
      return m;
    };

    const usersCount = toCountMap(usuariosRows);
    const vendasCount = toCountMap(vendasRows);
    const simcardsCount = toCountMap(simcardsRows);
    const reprovadosCount = toCountMap(reprovadosRows);
    const campanhasCount = toCountMap(campanhasRows);

    const physicalStores = STORES.filter((s) => s.id !== 'DEFAULT');
    let healthyStores = 0;
    let totalUsers = 0;
    let totalVendas = 0;
    let totalSimcards = 0;

    const stores = physicalStores.map((store) => {
      const lojaRow = lojasMap.get(store.id);
      const cfgRow = configMap.get(store.id);

      const inLojasSistema = Boolean(lojaRow);
      const lojasCodeMatch = inLojasSistema && lojaRow.CODE_ID === store.code && lojaRow.CODE_SAP === store.sap;
      const inConfiguracoes = Boolean(cfgRow && cfgRow.validJson);
      const configInfoMatch = Boolean(
        cfgRow?.storeInfo &&
        cfgRow.storeInfo.id === store.id &&
        cfgRow.storeInfo.code === store.code &&
        cfgRow.storeInfo.sap === store.sap
      );

      const counts = {
        usuarios: usersCount.get(store.id) || 0,
        vendas: vendasCount.get(store.id) || 0,
        simcards: simcardsCount.get(store.id) || 0,
        reprovados: reprovadosCount.get(store.id) || 0,
        campanhas: campanhasCount.get(store.id) || 0
      };

      const isHealthy = inLojasSistema && lojasCodeMatch && inConfiguracoes && configInfoMatch;
      if (isHealthy) healthyStores += 1;
      totalUsers += counts.usuarios;
      totalVendas += counts.vendas;
      totalSimcards += counts.simcards;

      return {
        id: store.id,
        name: store.name,
        code: store.code,
        sap: store.sap,
        inLojasSistema,
        lojasCodeMatch,
        inConfiguracoes,
        configInfoMatch,
        status: isHealthy ? 'OK' : 'ALERTA',
        counts
      };
    });

    res.json({
      success: true,
      checkedAt: new Date().toISOString(),
      summary: {
        totalStores: physicalStores.length,
        healthyStores,
        alertStores: physicalStores.length - healthyStores,
        totalUsers,
        totalVendas,
        totalSimcards,
        oraclePool: getOraclePoolStats(),
        storeIntegrity: getStoreIntegrityStats()
      },
      stores
    });
  } catch (error) {
    console.error('Erro no diagnóstico de lojas (DEV):', error);
    res.status(500).json({ error: error.message });
  } finally {
    if (conn) {
      try { await conn.close(); } catch (_) {}
    }
  }
};

export const getDevInfraErrors = async (req, res) => {
  const mem = process.memoryUsage();
  res.json({
    success: true,
    serverInfo: {
      nodeVersion: process.version,
      uptimeSeconds: Math.floor(process.uptime()),
      rssMB: Number((mem.rss / 1024 / 1024).toFixed(1)),
      heapUsedMB: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
      oraclePool: getOraclePoolStats(),
      storeIntegrity: getStoreIntegrityStats()
    },
    errors: getInfraErrors()
  });
};

export const clearDevInfraErrors = async (req, res) => {
  const cleared = clearInfraErrors();
  res.json({ success: true, cleared });
};

export const reportClientError = async (req, res) => {
  try {
    const { message, stack, route, storeId } = req.body || {};
    if (!message) return res.status(400).json({ error: 'Mensagem de erro obrigatória.' });

    recordInfraError({
      origin: 'FRONTEND',
      level: 'ERROR',
      route: String(route || req.headers.referer || 'Frontend').slice(0, 200),
      storeId: storeId || req.headers['x-store-id'] || req.user?.storeId || '',
      username: req.user?.username || '',
      statusCode: null,
      message,
      stack: stack || ''
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
