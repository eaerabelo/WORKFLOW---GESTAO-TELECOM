import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { initOraclePool, getOracleConnection, getOraclePoolStats } from './src/config/oracle.js';
import { runDatabaseIntegritySync, getStoreIntegrityStats } from './src/services/storeSpaceService.js';
import { recordInfraError } from './src/services/devErrorLogger.js';
import { consultarIA } from './src/controllers/iaController.js';
import salesRoutes from './src/routes/salesRoutes.js';
import simcardRoutes from './src/routes/simcardRoutes.js';
import reprovadosRoutes from './src/routes/reprovadosRoutes.js';
import campanhasRoutes from './src/routes/campanhasRoutes.js';
import acessosRoutes from './src/routes/acessosRoutes.js';
import geekDocsRoutes from './src/routes/geekDocsRoutes.js';
import configRoutes from './src/routes/configRoutes.js';
import calcRoutes from './src/routes/calcRoutes.js';
import areaLojasRoutes from './src/routes/areaLojasRoutes.js';
import authRoutes from './src/routes/authRoutes.js';
import updatesRoutes from './src/routes/updatesRoutes.js';
import sistemasRoutes from './src/routes/sistemasRoutes.js';
import colaboradoresRoutes from './src/routes/colaboradoresRoutes.js';
import devRoutes from './src/routes/devRoutes.js';
import inicioRoutes from './src/routes/inicioRoutes.js';
import pushRoutes from './src/routes/pushRoutes.js';
import profileRoutes from './src/controllers/profile.js';
import helpRoutes from './src/controllers/help.js';
import { SYSTEM_VERSION } from './src/controllers/updatesController.js';
import { ensureVapidKeys, announceNewVersionIfNeeded, dispatchScheduledPushOnce } from './src/services/webPushService.js';
import { ensureTermoCienciaTable, CURRENT_TERMS_VERSION } from './src/services/termsService.js';
import { ensureSecurityTables } from './src/services/securityShieldService.js';
import { ensureCepGeoCacheTable } from './src/services/cepGeoService.js';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { requireAuth } from './src/middlewares/authMiddleware.js';
import { requestLogger } from './src/middlewares/logger.js';
import { errorHandler } from './src/middlewares/errorHandler.js';
import { ENV } from './src/config/env.js';
import { initCronJobs } from './src/jobs/cronJobs.js';
import cookieParser from 'cookie-parser';

// Proteção global contra queda do servidor por rejeições/exceções assíncronas transitórias
process.on('unhandledRejection', (reason) => {
    console.error('⚠️ [UNHANDLED REJECTION CAPTURADA]:', reason);
    recordInfraError({
        origin: 'BACKEND',
        level: 'ERROR',
        route: 'PROCESS unhandledRejection',
        message: reason?.message || String(reason),
        stack: reason?.stack || ''
    });
});
process.on('uncaughtException', (err) => {
    console.error('🔥 [UNCAUGHT EXCEPTION CAPTURADA]:', err);
    recordInfraError({
        origin: 'BACKEND',
        level: 'ERROR',
        route: 'PROCESS uncaughtException',
        message: err?.message || String(err),
        stack: err?.stack || ''
    });
});

const app = express();
app.set('trust proxy', 1); // Confia no Nginx para o X-Forwarded-For (Rate Limiter)
const PORT = ENV.PORT;

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8080',
  /\.vercel\.app$/, 
  /\.web\.app$/, 
  /\.firebaseapp\.com$/,
  /\.nip\.io$/
];

// Criando o Servidor HTTP nativo e acoplando o Socket.io
const httpServer = createServer(app);
const io = new Server(httpServer, {
    pingTimeout: 60000,
    pingInterval: 25000,
    cors: {
        origin: function (origin, callback) {
            if (!origin) return callback(null, true);
            for (let i = 0; i < allowedOrigins.length; i++) {
                const allowed = allowedOrigins[i];
                if (typeof allowed === 'string' && origin === allowed) {
                    return callback(null, true);
                } else if (allowed instanceof RegExp && allowed.test(origin)) {
                    return callback(null, true);
                }
            }
            callback(null, true);
        },
        methods: ["GET", "POST"],
        credentials: true
    }
});
app.set('io', io); // Injetando o Socket.io no app para as rotas poderem usar!

// Iniciando as rotinas em background (Jobs)
initCronJobs(io);

// Rate Limiter ajustado para ambiente multi-usuário (vários terminais compartilhando o mesmo IP da loja)
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/status',
    message: { error: 'Muitas requisições deste IP, aguarde alguns segundos e tente novamente.' }
});
app.use('/api', limiter);

// Middlewares de Segurança e Comunicação
app.use(helmet());
app.use(cors({
    origin: function (origin, callback) {
        if (!origin) return callback(null, true);
        for (let i = 0; i < allowedOrigins.length; i++) {
            const allowed = allowedOrigins[i];
            if (typeof allowed === 'string' && origin === allowed) {
                return callback(null, true);
            } else if (allowed instanceof RegExp && allowed.test(origin)) {
                return callback(null, true);
            }
        }
        callback(null, true);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Store-ID', 'Accept'],
    credentials: true
}));
app.use(cookieParser());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(requestLogger); // Log de todas as requisições

// Interceptador leve para capturar erros HTTP 500+ retornados pelos controllers no painel do Desenvolvedor
app.use('/api', (req, res, next) => {
    const origJson = res.json.bind(res);
    res.json = (body) => {
        if (res.statusCode >= 500 && req.originalUrl !== '/api/dev/report-client-error') {
            recordInfraError({
                origin: 'BACKEND',
                level: 'ERROR',
                route: `${req.method} ${req.originalUrl}`,
                storeId: req.storeId || req.query?.storeId || req.body?.storeId || req.user?.storeId || '',
                username: req.user?.username || '',
                statusCode: res.statusCode,
                message: (body && (body.error || body.message)) || `Erro HTTP ${res.statusCode}`
            });
        }
        return origJson(body);
    };
    next();
});

// ============================================================================
// 🔥 ROTAS DE STATUS E HEALTH CHECK (COM CACHE PARA NÃO SOBRECARREGAR O ORACLE)
// ============================================================================

const getHolidayMessage = () => {
    const today = new Date();
    const day = today.getDate();
    const month = today.getMonth() + 1; // 1-12
    const dayOfWeek = today.getDay(); // 0-6 (Dom-Sab)

    if (day === 1 && month === 1) return { title: "Feliz Ano Novo!", desc: "Que este ano seja repleto de conquistas.", icon: "🌟" };
    if (day === 8 && month === 3) return { title: "Feliz Dia da Mulher!", desc: "Homenagem especial a todas as mulheres.", icon: "🌷" };
    if (month === 5 && dayOfWeek === 0 && day >= 8 && day <= 14) return { title: "Feliz Dia das Mães!", desc: "Um abraço carinhoso a todas as mães guerreiras.", icon: "🤍" };
    if (day === 12 && month === 6) return { title: "Feliz Dia dos Namorados!", desc: "Celebre o amor e espalhe coisas boas.", icon: "🤍" };
    if (month === 8 && dayOfWeek === 0 && day >= 8 && day <= 14) return { title: "Feliz Dia dos Pais!", desc: "Um grande abraço a todos os pais.", icon: "👔" };
    if (day === 15 && month === 9) return { title: "Feliz Dia do Cliente!", desc: "Obrigado por nos inspirar a ser melhores.", icon: "🤝" };
    if (day === 1 && month === 10) return { title: "Feliz Dia do Vendedor!", desc: "Parabéns por moverem nossa loja com dedicação!", icon: "🚀" };
    if (day === 12 && month === 10) return { title: "Feliz Dia das Crianças!", desc: "Nunca perca a alegria de criança.", icon: "🧸" };
    if (day === 25 && month === 12) return { title: "Feliz Natal!", desc: "Que a magia do Natal ilumine sua vida.", icon: "🎄" };
    if (day === 31 && month === 12) return { title: "Feliz Véspera de Ano Novo!", desc: "Prepare-se para um ano incrível.", icon: "🎆" };

    return null;
};

let cachedHealth = {
    checkedAt: 0,
    sizeCheckedAt: 0,
    oracleStatus: 'conectado',
    oracleDBSizeMB: 0
};
let healthCheckInFlight = null;

const refreshOracleHealth = async () => {
    if (healthCheckInFlight) return healthCheckInFlight;
    healthCheckInFlight = (async () => {
        const now = Date.now();
        const shouldRefreshSize = (now - cachedHealth.sizeCheckedAt) > 10 * 60 * 1000;
        let conn;
        try {
            conn = await getOracleConnection();
            if (shouldRefreshSize) {
                const sizeRes = await conn.execute('SELECT sum(bytes)/1024/1024 as SIZE_MB FROM user_segments');
                if (sizeRes.rows && sizeRes.rows.length > 0 && sizeRes.rows[0].SIZE_MB) {
                    cachedHealth.oracleDBSizeMB = sizeRes.rows[0].SIZE_MB;
                }
                cachedHealth.sizeCheckedAt = now;
            } else {
                await conn.execute('SELECT 1 FROM DUAL');
            }
            cachedHealth.oracleStatus = 'conectado';
            cachedHealth.checkedAt = now;
        } catch (e) {
            console.error('⚠️ [STATUS] Erro no health check Oracle:', e.message);
            cachedHealth.oracleStatus = 'erro_conexao';
            cachedHealth.checkedAt = now;
        } finally {
            if (conn) {
                try { await conn.close(); } catch (_) {}
            }
            healthCheckInFlight = null;
        }
        return cachedHealth;
    })();
    return healthCheckInFlight;
};

app.get('/api/status', async (req, res) => {
    const memory = process.memoryUsage();
    const now = Date.now();
    if (now - cachedHealth.checkedAt > 15000) {
        await refreshOracleHealth();
    }

    res.json({ 
        status: 'online',
        version: 'v2.7.0',
        message: '🚀 Servidor Backend do WorkFlow está rodando perfeitamente e conectado na Oracle!',
        timestamp: new Date().toISOString(),
        oracleDB: cachedHealth.oracleStatus,
        oracleDBSizeMB: cachedHealth.oracleDBSizeMB,
        oraclePool: getOraclePoolStats(),
        storeIntegrity: getStoreIntegrityStats(),
        holidayMessage: getHolidayMessage(),
        memoriaRAM: {
            totalAlocadoRSS: `${(memory.rss / 1024 / 1024).toFixed(2)} MB`,
            heapTotal: `${(memory.heapTotal / 1024 / 1024).toFixed(2)} MB`,
            heapUsado: `${(memory.heapUsed / 1024 / 1024).toFixed(2)} MB`
        }
    });
});

app.get('/api/test-db', async (req, res) => {
    let conn;
    try {
        conn = await getOracleConnection();
        const snapshot = await conn.execute(`SELECT COUNT(*) as QTD FROM VENDAS`);
        res.json({ success: true, message: 'Conexão com Oracle estabelecida com sucesso!', totalVendas: snapshot.rows[0].QTD });
    } catch (error) {
        console.error("Erro no Oracle DB:", error);
        res.status(500).json({ success: false, error: error.message });
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
});

/**
 * ROTA DE INTELIGÊNCIA ARTIFICIAL
 */
app.post('/api/consultar-ia', requireAuth, consultarIA);

// ============================================================================
// 🔥 FUNÇÕES ÚTEIS PARA O BANCO ORACLE
// ============================================================================

// As funções queryTable e syncTable agora residem na cozinha (services/oracleService.js)
// e foram importadas no topo do arquivo.

// ============================================================================
// 🔥 ROTAS DA API (MODULARIZADAS)
// ============================================================================
// Rota de Autenticação (Pública)
app.use('/api/auth', authRoutes);
// Rotas Protegidas por JWT
app.use('/api/inicio', requireAuth, inicioRoutes);
app.use('/api/vendas', requireAuth, salesRoutes);
app.use('/api/simcards', requireAuth, simcardRoutes);
app.use('/api/reprovados', requireAuth, reprovadosRoutes);
app.use('/api/campanhas', requireAuth, campanhasRoutes);
app.use('/api/acessos', requireAuth, acessosRoutes);
app.use('/api/geek-docs', requireAuth, geekDocsRoutes);
app.use('/api/config', requireAuth, configRoutes);
app.use('/api/calcular', requireAuth, calcRoutes);
app.use('/api/area-lojas', requireAuth, areaLojasRoutes);
app.use('/api/updates', updatesRoutes); // Rotas de atualizacoes (A autenticacao ja esta na rota se necessario)
app.use('/api/push', pushRoutes); // Notificações Web Push em 2º plano & Consentimento de Cookies
app.use('/api/sistemas', sistemasRoutes);
app.use('/api/colaboradores', requireAuth, colaboradoresRoutes);
app.use('/api/dev', requireAuth, devRoutes);
app.use('/api/profile', requireAuth, profileRoutes);
app.use('/api/help', requireAuth, helpRoutes);

// Middleware de tratamento de erros SEMPRE por último nas rotas!
app.use(errorHandler);

// ============================================================================
// 🔥 SOCKET.IO EVENTOS
// ============================================================================
io.on('connection', (socket) => {
    console.log(`🔌 Novo computador conectado: ${socket.id}`);
    socket.on('disconnect', () => {
        console.log(`❌ Computador desconectado: ${socket.id}`);
    });
});

httpServer.listen(PORT, () => {
    console.log(`🟢 Backend Oracle inicializado na porta ${PORT}`);
    console.log(`👉 Teste acessando: http://localhost:${PORT}/api/status`);
    initOraclePool()
        .then(() => runDatabaseIntegritySync())
        .then(() => ensureTermoCienciaTable())
        .then(() => ensureSecurityTables())
        .then(() => ensureCepGeoCacheTable())
        .then(() => ensureVapidKeys())
        .then(() => announceNewVersionIfNeeded(SYSTEM_VERSION))
        .then(() => dispatchScheduledPushOnce(`terms_notice_${CURRENT_TERMS_VERSION}`, {
            title: 'Termos de Uso Atualizados — Ciência Obrigatória',
            body: 'Os Termos de Uso Enterprise do WorkFlow foram atualizados. Acesse o sistema para ler e registrar sua ciência.',
            tag: `wf-terms-${CURRENT_TERMS_VERSION}`,
            url: '/',
            targetTab: 'INÍCIO'
        }))
        .catch((err) => {
            console.error('⚠️ Falha no pré-aquecimento do Pool Oracle / Web Push (tentará sob demanda):', err?.message || err);
        });
});
