import {
    getPublicVapidKey,
    savePushSubscription,
    removePushSubscription,
    broadcastPush,
    getPushStatsForUser
} from '../services/webPushService.js';
import { recordInfraError } from '../services/devErrorLogger.js';

const LEADERSHIP_ROLES = new Set([
    'GERENTE',
    'COORDENADOR',
    'DIRETOR',
    'DESENVOLVEDOR',
    'ADM',
    'ADMINISTRADOR',
    'LIDER',
    'LÍDER'
]);

const isLeadershipRole = (role) => {
    const r = String(role || '').trim().toUpperCase();
    return LEADERSHIP_ROLES.has(r) || r.includes('GERENTE') || r.includes('COORDENADOR') || r.includes('DESENVOLVEDOR') || r.includes('DIRETOR');
};

const getCookieOptions = (req) => {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
    return {
        httpOnly: true,
        secure: Boolean(isHttps),
        sameSite: isHttps ? 'none' : 'lax',
        maxAge: 365 * 24 * 60 * 60 * 1000, // 1 ano
        path: '/'
    };
};

// GET /api/push/vapid-public-key (Pública — retorna APENAS a chave pública VAPID)
export const getVapidPublicKeyController = async (req, res) => {
    try {
        const publicKey = await getPublicVapidKey();
        res.status(200).json({ publicKey });
    } catch (error) {
        console.error('Erro ao obter chave pública VAPID:', error);
        recordInfraError({
            origin: 'BACKEND',
            level: 'ERROR',
            route: 'GET /api/push/vapid-public-key',
            statusCode: 500,
            message: error?.message || String(error),
            stack: error?.stack || ''
        });
        res.status(500).json({ error: 'Serviço de notificações em segundo plano temporariamente indisponível.' });
    }
};

// POST /api/push/consent (Registra consentimento de cookies essenciais no navegador)
export const registerCookieConsentController = async (req, res) => {
    try {
        const accepted = req.body?.accepted !== false;
        res.cookie('wf_cookie_consent', accepted ? 'accepted' : 'essential_only', getCookieOptions(req));
        res.status(200).json({ success: true, consent: accepted ? 'accepted' : 'essential_only' });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao registrar consentimento de cookies.' });
    }
};

// POST /api/push/subscribe (Protegida por JWT — vincula dispositivo ao usuário autenticado no backend)
export const subscribePushController = async (req, res) => {
    try {
        const { subscription, deviceType } = req.body || {};
        // Identidade lida EXCLUSIVAMENTE do JWT verificado (impede falsificação pelo cliente)
        const username = req.user?.username;
        const role = req.user?.role || 'VENDEDOR';
        const storeId = req.user?.storeId || 'DEFAULT';

        if (!username) {
            return res.status(401).json({ error: 'Usuário autenticado não identificado.' });
        }

        const result = await savePushSubscription({
            subscription,
            username,
            role,
            storeId,
            deviceType,
            userAgent: req.headers['user-agent'] || ''
        });

        res.cookie('wf_push_registered', '1', getCookieOptions(req));
        res.status(200).json({
            success: true,
            message: 'Notificações em segundo plano ativadas com segurança!',
            endpointHash: result.endpointHash
        });
    } catch (error) {
        console.warn('⚠️ [PUSH SUBSCRIBE] Rejeitado:', error?.message);
        res.status(400).json({ error: error?.message || 'Não foi possível ativar notificações push.' });
    }
};

// POST /api/push/unsubscribe (Protegida por JWT)
export const unsubscribePushController = async (req, res) => {
    try {
        const endpoint = req.body?.endpoint;
        const username = req.user?.username;
        const result = await removePushSubscription({ endpoint, username });
        res.clearCookie('wf_push_registered', { path: '/' });
        res.status(200).json({ success: true, ...result });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao desativar notificações.' });
    }
};

// GET /api/push/status (Protegida por JWT)
export const getPushStatusController = async (req, res) => {
    try {
        const stats = await getPushStatsForUser(req.user?.username, req.user?.storeId);
        res.status(200).json({
            success: true,
            cookieConsent: req.cookies?.wf_cookie_consent || null,
            ...stats
        });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao consultar status de notificações.' });
    }
};

// POST /api/push/test (Protegida por JWT — dispara APENAS para o próprio usuário autenticado)
export const sendSelfTestPushController = async (req, res) => {
    try {
        const username = req.user?.username;
        if (!username) return res.status(401).json({ error: 'Não autenticado.' });

        const result = await broadcastPush({
            usernames: [username],
            payload: {
                title: 'WorkFlow — Notificações Ativadas! 🔔',
                body: 'Seu dispositivo está pronto para receber alertas mesmo com o aplicativo fechado.',
                image: '/workflow-notif-banner.jpg',
                tag: `wf-test-${username}`,
                url: '/',
                targetTab: 'INÍCIO'
            }
        });

        res.status(200).json({
            success: true,
            message: result.sent > 0
                ? 'Notificação de teste enviada em segundo plano!'
                : 'Nenhum dispositivo inscrito encontrado para sua conta.',
            ...result
        });
    } catch (error) {
        console.error('Erro no teste de push:', error);
        res.status(500).json({ error: 'Erro ao disparar notificação de teste.' });
    }
};

// POST /api/push/broadcast (Protegida por JWT + Permissão estrita de Liderança)
export const broadcastPushController = async (req, res) => {
    try {
        if (!isLeadershipRole(req.user?.role)) {
            return res.status(403).json({ error: 'Acesso negado: apenas liderança pode disparar alertas globais.' });
        }

        const { title, body, targetTab, url, scope } = req.body || {};
        if (!title || !body) {
            return res.status(400).json({ error: 'Título e mensagem são obrigatórios.' });
        }

        const isDevOrGlobal = String(req.user?.role || '').toUpperCase() === 'DESENVOLVEDOR' ||
            String(req.user?.role || '').toUpperCase().includes('DIRETOR') ||
            String(req.user?.role || '').toUpperCase().includes('COORDENADOR');

        const targetStoreId = (scope === 'ALL' && isDevOrGlobal) ? 'ALL' : req.user?.storeId;

        const result = await broadcastPush({
            storeId: targetStoreId,
            payload: {
                title,
                body,
                image: '/workflow-notif-banner.jpg',
                tag: `wf-broadcast-${Date.now()}`,
                url: url || '/',
                targetTab: targetTab || 'INÍCIO',
                requireInteraction: true
            }
        });

        res.status(200).json({ success: true, ...result });
    } catch (error) {
        console.error('Erro no broadcast push:', error);
        res.status(500).json({ error: 'Erro ao disparar notificação para a equipe.' });
    }
};
