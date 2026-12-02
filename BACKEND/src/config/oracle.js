import oracledb from 'oracledb';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { ENV } from './env.js';
// O QUE FAZ : Conecta com o banco de dados Oracle e exporta para o backend do arquivo .env para o arquivo app.js 
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// O diretório deve ser absoluto onde estão os arquivos cwallet.sso e tnsnames.ora
process.env.TNS_ADMIN = join(__dirname, '../../wallet_painel');

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.fetchAsString = [oracledb.CLOB];

// Variável para armazenar o pool de conexões e promessa singleton de inicialização
let pool = null;
let poolInitPromise = null;

// O QUE FAZ : Inicializa o pool de conexões do Oracle com suporte a múltiplas consultas simultâneas
async function initOraclePool() {
  if (pool) return pool;
  if (poolInitPromise) return poolInitPromise;

  poolInitPromise = (async () => {
    try {
      const createdPool = await oracledb.createPool({
        user: "ADMIN",
        password: ENV.ORACLE_PASSWORD,
        connectString: ENV.ORACLE_CONNECT_STRING,
        walletLocation: process.env.TNS_ADMIN,
        walletPassword: ENV.ORACLE_PASSWORD,
        poolMin: 2,
        poolMax: 40,
        poolIncrement: 4,
        poolTimeout: 60,
        queueMax: 500,
        queueTimeout: 60000,
        poolPingInterval: 60,
        enableStatistics: true
      });
      pool = createdPool;
      console.log('✅ Pool de conexões do Oracle inicializado com sucesso (poolMax: 40).');
      return pool;
    } catch (err) {
      pool = null;
      console.error('❌ Erro ao inicializar o Pool do Oracle: ', err);
      throw err;
    } finally {
      poolInitPromise = null;
    }
  })();

  return poolInitPromise;
}

// O QUE FAZ : Retorna uma conexão com o banco de dados Oracle de forma concorrente e segura
async function getOracleConnection() {
  const activePool = pool || (await initOraclePool());
  try {
    return await activePool.getConnection();
  } catch (err) {
    // Se o pool tiver sido invalidado/fechado, tenta recriar uma única vez
    if (err && (err.code === 'NJS-064' || err.code === 'NJS-065' || String(err.message || '').includes('NJS-064'))) {
      pool = null;
      const recreatedPool = await initOraclePool();
      return await recreatedPool.getConnection();
    }
    throw err;
  }
}

// O QUE FAZ : Fecha o pool de conexões com o banco de dados Oracle
async function closeOraclePool() {
  if (pool) {
    const toClose = pool;
    pool = null;
    await toClose.close(10);
    console.log('Pool de conexões do Oracle fechado.');
  }
}

function getOraclePoolStats() {
  if (!pool) return null;
  return {
    connectionsOpen: pool.connectionsOpen,
    connectionsInUse: pool.connectionsInUse,
    poolMax: pool.poolMax
  };
}

// EXPORTA O POOL DE CONEXÕES DO ORACLE PARA O BACKEND DO ARQUIVO .env PARA O ARQUIVO APP.JS 
export { initOraclePool, getOracleConnection, closeOraclePool, getOraclePoolStats };
