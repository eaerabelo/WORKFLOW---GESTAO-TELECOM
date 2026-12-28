import crypto from 'crypto';
import { createRequire } from 'module';
import oracledb from 'oracledb';
import { getOracleConnection } from '../config/oracle.js';
import { resolveCanonicalStoreId } from '../config/stores.js';

const require = createRequire(import.meta.url);
const webpush = require('web-push');

const PUSH_CONFIG_STORE_ID = 'SYSTEM_PUSH_CONFIG';
const PUSH_SUBS_STORE_ID = 'SYSTEM_PUSH_SUBS';

// Domínios oficiais de serviços Web Push (proteção anti-SSRF)
const ALLOWED_PUSH_HOST_SUFFIXES = [
    'fcm.googleapis.com',
    '.googleapis.com',
    '.push.services.mozilla.com',
    '.push.apple.com',
    '.notify.windows.com',
    '.push.samsungosp.com',
    '.opera.com'
];

// Imagens permitidas no payload (apenas caminhos internos oficiais do WorkFlow)
const ALLOWED_PUSH_IMAGES = new Set([
    '/workflow-notif-banner.jpg',
    '/pwa-512x512.png',
    '/pwa-192x192.png',
    '/logo_WF.png'
]);

let cachedVapidKeys = null;
let vapidInitPromise = null;
let storageQueue = Promise.resolve();

const runSerialized = (fn) => {
    const next = storageQueue.then(fn, fn);
    storageQueue = next.catch(() => {});
    return next;
};

const readConfigDoc = async (storeIdKey) => {
    let conn;
    try {
        conn = await getOracleConnection();
        const res = await conn.execute(
            `SELECT DOCUMENT_DATA FROM CONFIGURACOES WHERE STORE_ID = :storeId`,
            { storeId: storeIdKey }
        );
        if (res.rows && res.rows.length > 0 && res.rows[0].DOCUMENT_DATA) {
            return JSON.parse(res.rows[0].DOCUMENT_DATA);
        }
        return null;
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
};

const writeConfigDoc = async (storeIdKey, docObj) => {
    let conn;
    try {
        conn = await getOracleConnection();
        const docStr = JSON.stringify(docObj);
        await conn.execute(
            `MERGE INTO CONFIGURACOES c
             USING (SELECT 'config' AS ID, :storeId AS STORE_ID FROM DUAL) src
             ON (c.ID = src.ID AND c.STORE_ID = src.STORE_ID)
             WHEN MATCHED THEN
                 UPDATE SET DOCUMENT_DATA = :docUpdate
             WHEN NOT MATCHED THEN
                 INSERT (ID, STORE_ID, DOCUMENT_DATA)
                 VALUES ('config', :storeId, :docInsert)`,
            {
                storeId: storeIdKey,
                docUpdate: { val: docStr, type: oracledb.CLOB },
                docInsert: { val: docStr, type: oracledb.CLOB }
            },
            { autoCommit: true }
        );
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
};

/**
 * Inicializa e garante chaves VAPID persistidas com segurança no servidor/Oracle.
 * A chave privada NUNCA é enviada ao frontend.
 */
export const ensureVapidKeys = async () => {
    if (cachedVapidKeys) return cachedVapidKeys;
    if (vapidInitPromise) return vapidInitPromise;

    vapidInitPromise = (async () => {
        const subject = process.env.VAPID_SUBJECT || 'mailto:suporte@workflow-telecom.app';
        const envPub = String(process.env.VAPID_PUBLIC_KEY || '').trim();
        const envPriv = String(process.env.VAPID_PRIVATE_KEY || '').trim();

        if (envPub && envPriv) {
            webpush.setVapidDetails(subject, envPub, envPriv);
            cachedVapidKeys = { publicKey: envPub, privateKey: envPriv, subject };
            return cachedVapidKeys;
        }

        const existing = await readConfigDoc(PUSH_CONFIG_STORE_ID);
        if (existing?.publicKey && existing?.privateKey) {
            const effSubject = existing.subject || subject;
            webpush.setVapidDetails(effSubject, existing.publicKey, existing.privateKey);
            cachedVapidKeys = { publicKey: existing.publicKey, privateKey: existing.privateKey, subject: effSubject };
            return cachedVapidKeys;
        }

        const generated = webpush.generateVAPIDKeys();
        const newDoc = {
            publicKey: generated.publicKey,
            privateKey: generated.privateKey,
            subject,
            createdAt: new Date().toISOString()
        };
        await writeConfigDoc(PUSH_CONFIG_STORE_ID, newDoc);
        webpush.setVapidDetails(subject, generated.publicKey, generated.privateKey);
        cachedVapidKeys = newDoc;
        console.log('🔐 [WEB-PUSH] Chaves VAPID geradas e protegidas no servidor Oracle.');
        return cachedVapidKeys;
    })().finally(() => {
        vapidInitPromise = null;
    });

    return vapidInitPromise;
};

export const getPublicVapidKey = async () => {
    const keys = await ensureVapidKeys();
    return keys.publicKey;
};

const isAllowedPushEndpoint = (rawEndpoint) => {
    if (typeof rawEndpoint !== 'string' || rawEndpoint.length < 20 || rawEndpoint.length > 1000) {
        return false;
    }
    try {
        const parsed = new URL(rawEndpoint);
        if (parsed.protocol !== 'https:') return false;
        const host = parsed.hostname.toLowerCase();
        // Bloqueia IPs literais e hosts internos
        if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':') || host === 'localhost') {
            return false;
        }
        return ALLOWED_PUSH_HOST_SUFFIXES.some(
            (suffix) => host === suffix || host.endsWith(suffix)
        );
    } catch {
        return false;
    }
};

export const validatePushSubscription = (sub) => {
    if (!sub || typeof sub !== 'object') return { valid: false, error: 'Inscrição push inválida.' };
    if (!isAllowedPushEndpoint(sub.endpoint)) {
        return { valid: false, error: 'Endpoint de notificação não autorizado.' };
    }
    const p256dh = String(sub.keys?.p256dh || '').trim();
    const auth = String(sub.keys?.auth || '').trim();
    const b64Regex = /^[A-Za-z0-9\-_+=]+$/;

    if (!p256dh || p256dh.length < 40 || p256dh.length > 180 || !b64Regex.test(p256dh)) {
        return { valid: false, error: 'Chave p256dh inválida.' };
    }
    if (!auth || auth.length < 12 || auth.length > 80 || !b64Regex.test(auth)) {
        return { valid: false, error: 'Chave auth inválida.' };
    }

    return {
        valid: true,
        cleanSubscription: {
            endpoint: sub.endpoint.trim(),
            expirationTime: sub.expirationTime || null,
            keys: { p256dh, auth }
        }
    };
};

const stripTags = (str) => String(str || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

export const sanitizePushPayload = (raw = {}) => {
    const title = stripTags(raw.title || 'WorkFlow — Gestão Telecom').slice(0, 100);
    const body = stripTags(raw.body || 'Você tem uma nova atualização no WorkFlow.').slice(0, 280);
    const rawUrl = String(raw.url || '/').trim();
    const safeUrl = rawUrl.startsWith('/') && !rawUrl.startsWith('//') ? rawUrl.slice(0, 150) : '/';
    const safeTag = stripTags(raw.tag || `wf-bg-${Date.now()}`).slice(0, 80);
    const safeTab = raw.targetTab ? stripTags(raw.targetTab).slice(0, 40) : null;

    return {
        title,
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: safeTag,
        url: safeUrl,
        targetTab: safeTab,
        requireInteraction: raw.requireInteraction !== false,
        timestamp: Date.now()
    };
};

const hashEndpoint = (endpoint) => crypto.createHash('sha256').update(String(endpoint)).digest('hex');

const loadSubsState = async () => {
    const doc = await readConfigDoc(PUSH_SUBS_STORE_ID);
    if (!doc || typeof doc !== 'object') {
        return { subscriptions: [], sentLog: {} };
    }
    return {
        subscriptions: Array.isArray(doc.subscriptions) ? doc.subscriptions : [],
        sentLog: doc.sentLog && typeof doc.sentLog === 'object' ? doc.sentLog : {}
    };
};

export const savePushSubscription = async ({ subscription, username, role, storeId, deviceType = 'DESKTOP', userAgent = '' }) => {
    const validation = validatePushSubscription(subscription);
    if (!validation.valid) {
        throw new Error(validation.error);
    }

    const endpointHash = hashEndpoint(validation.cleanSubscription.endpoint);
    const canonicalStoreId = resolveCanonicalStoreId(storeId || 'DEFAULT');
    const cleanUser = String(username || '').trim().toUpperCase().slice(0, 120);
    const cleanRole = String(role || 'VENDEDOR').trim().toUpperCase().slice(0, 60);
    const cleanDevice = ['DESKTOP', 'ANDROID', 'IOS', 'MOBILE'].includes(String(deviceType).toUpperCase())
        ? String(deviceType).toUpperCase()
        : 'DESKTOP';
    const cleanUA = String(userAgent || '').slice(0, 180);
    const nowIso = new Date().toISOString();

    return runSerialized(async () => {
        const state = await loadSubsState();
        const idx = state.subscriptions.findIndex((s) => s.endpointHash === endpointHash);
        const record = {
            endpointHash,
            subscription: validation.cleanSubscription,
            username: cleanUser,
            role: cleanRole,
            storeId: canonicalStoreId,
            deviceType: cleanDevice,
            userAgent: cleanUA,
            createdAt: idx >= 0 ? state.subscriptions[idx].createdAt : nowIso,
            updatedAt: nowIso
        };

        if (idx >= 0) {
            state.subscriptions[idx] = record;
        } else {
            state.subscriptions.push(record);
        }

        // Limite de segurança: mantém no máximo 2000 dispositivos ativos
        if (state.subscriptions.length > 2000) {
            state.subscriptions = state.subscriptions.slice(-2000);
        }

        await writeConfigDoc(PUSH_SUBS_STORE_ID, state);
        return { endpointHash, totalDevices: state.subscriptions.length };
    });
};

export const removePushSubscription = async ({ endpoint, username }) => {
    if (!endpoint) return { removed: false };
    const endpointHash = hashEndpoint(endpoint);
    const cleanUser = String(username || '').trim().toUpperCase();

    return runSerialized(async () => {
        const state = await loadSubsState();
        const before = state.subscriptions.length;
        state.subscriptions = state.subscriptions.filter((s) => {
            if (s.endpointHash !== endpointHash) return true;
            // Garante que apenas o dono ou o mesmo endpoint seja removido
            return cleanUser && s.username && s.username !== cleanUser;
        });
        if (state.subscriptions.length !== before) {
            await writeConfigDoc(PUSH_SUBS_STORE_ID, state);
            return { removed: true };
        }
        return { removed: false };
    });
};

/**
 * Envia notificação Web Push em segundo plano (funciona com janela fechada e sem login no dia).
 * Remove automaticamente inscrições expiradas (HTTP 404/410).
 */
export const broadcastPush = async ({ payload, storeId = null, usernames = null, roles = null }) => {
    await ensureVapidKeys();
    const safePayload = sanitizePushPayload(payload);
    const payloadStr = JSON.stringify(safePayload);

    const state = await loadSubsState();
    let targets = state.subscriptions;

    if (storeId && String(storeId).toUpperCase() !== 'ALL' && String(storeId).toUpperCase() !== 'DEFAULT') {
        const canonical = resolveCanonicalStoreId(storeId);
        targets = targets.filter((s) => s.storeId === canonical);
    }

    if (Array.isArray(usernames) && usernames.length > 0) {
        const allowedUsers = new Set(usernames.map((u) => String(u || '').trim().toUpperCase()));
        targets = targets.filter((s) => allowedUsers.has(String(s.username || '').toUpperCase()));
    }

    if (Array.isArray(roles) && roles.length > 0) {
        const allowedRoles = new Set(roles.map((r) => String(r || '').trim().toUpperCase()));
        targets = targets.filter((s) => allowedRoles.has(String(s.role || '').toUpperCase()));
    }

    if (targets.length === 0) {
        return { sent: 0, failed: 0, removed: 0, totalTargets: 0 };
    }

    let sent = 0;
    let failed = 0;
    const deadHashes = new Set();

    await Promise.allSettled(
        targets.map(async (item) => {
            try {
                await webpush.sendNotification(item.subscription, payloadStr, {
                    TTL: 86400, // Mantém na fila do OS por até 24h caso o dispositivo esteja offline
                    urgency: 'high'
                });
                sent += 1;
            } catch (err) {
                failed += 1;
                const status = err?.statusCode;
                if (status === 404 || status === 410 || status === 403) {
                    deadHashes.add(item.endpointHash);
                } else {
                    console.warn(`⚠️ [WEB-PUSH] Falha ao enviar para ${item.username || 'dispositivo'} (${status || err?.message})`);
                }
            }
        })
    );

    if (deadHashes.size > 0) {
        await runSerialized(async () => {
            const latest = await loadSubsState();
            latest.subscriptions = latest.subscriptions.filter((s) => !deadHashes.has(s.endpointHash));
            await writeConfigDoc(PUSH_SUBS_STORE_ID, latest);
        });
    }

    return { sent, failed, removed: deadHashes.size, totalTargets: targets.length };
};

/**
 * Executa disparo agendado de forma idempotente (evita duplicidade em caso de restart PM2).
 */
export const dispatchScheduledPushOnce = async (slotKey, payload, filter = {}) => {
    const alreadySent = await runSerialized(async () => {
        const state = await loadSubsState();
        if (state.sentLog && state.sentLog[slotKey]) return true;
        state.sentLog = state.sentLog || {};
        state.sentLog[slotKey] = new Date().toISOString();
        // Limpa chaves antigas (mantém últimas 150 entradas)
        const keys = Object.keys(state.sentLog);
        if (keys.length > 150) {
            keys.slice(0, keys.length - 150).forEach((k) => delete state.sentLog[k]);
        }
        await writeConfigDoc(PUSH_SUBS_STORE_ID, state);
        return false;
    });

    if (alreadySent) return { skipped: true };
    return broadcastPush({ payload, ...filter });
};

/**
 * Retorna a lista única de lojas que possuem dispositivos inscritos no Web Push.
 */
export const getSubscribedStoreIds = async () => {
    const state = await loadSubsState();
    const set = new Set();
    state.subscriptions.forEach((s) => {
        if (s?.storeId && s.storeId !== 'DEFAULT') set.add(s.storeId);
    });
    return Array.from(set);
};

/**
 * Anuncia automaticamente nova versão do sistema para todos os dispositivos inscritos (1x por versão).
 */
export const announceNewVersionIfNeeded = async (systemVersion) => {
    if (!systemVersion) return;
    try {
        await ensureVapidKeys();
        const state = await loadSubsState();
        if (state.sentLog?.lastAnnouncedVersion === systemVersion) return;
        if (state.subscriptions.length === 0) return;

        const res = await broadcastPush({
            payload: {
                title: `Nova Atualização WorkFlow ${systemVersion}!`,
                body: 'Novidades já prontas e rodando na plataforma. Toque para conferir.',
                tag: `wf-release-${systemVersion}`,
                url: '/',
                targetTab: 'INÍCIO',
                requireInteraction: true
            }
        });

        await runSerialized(async () => {
            const latest = await loadSubsState();
            latest.sentLog = latest.sentLog || {};
            latest.sentLog.lastAnnouncedVersion = systemVersion;
            await writeConfigDoc(PUSH_SUBS_STORE_ID, latest);
        });

        console.log(`📣 [WEB-PUSH] Atualização ${systemVersion} disparada em segundo plano (${res.sent} enviados).`);
    } catch (err) {
        console.warn('⚠️ [WEB-PUSH] Erro ao anunciar nova versão:', err?.message || err);
    }
};

export const getPushStatsForUser = async (username, storeId) => {
    const state = await loadSubsState();
    const cleanUser = String(username || '').trim().toUpperCase();
    const canonicalStore = resolveCanonicalStoreId(storeId || 'DEFAULT');
    const userDevices = state.subscriptions.filter((s) => s.username === cleanUser).length;
    const storeDevices = state.subscriptions.filter((s) => s.storeId === canonicalStore).length;
    return {
        userDevices,
        storeDevices,
        totalDevices: state.subscriptions.length
    };
};
