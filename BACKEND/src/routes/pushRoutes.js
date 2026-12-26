import express from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middlewares/authMiddleware.js';
import {
    getVapidPublicKeyController,
    registerCookieConsentController,
    subscribePushController,
    unsubscribePushController,
    getPushStatusController,
    sendSelfTestPushController,
    broadcastPushController
} from '../controllers/pushController.js';

const router = express.Router();

// Rate limiter dedicado para impedir abuso em disparos de push
const pushDispatchLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Limite de disparos de notificação atingido. Aguarde alguns minutos.' }
});

// Rotas públicas seguras (apenas chave pública VAPID e registro de consentimento de cookies)
router.get('/vapid-public-key', getVapidPublicKeyController);
router.post('/consent', registerCookieConsentController);

// Rotas estritamente autenticadas via JWT
router.post('/subscribe', requireAuth, subscribePushController);
router.post('/unsubscribe', requireAuth, unsubscribePushController);
router.get('/status', requireAuth, getPushStatusController);
router.post('/test', requireAuth, pushDispatchLimiter, sendSelfTestPushController);
router.post('/broadcast', requireAuth, pushDispatchLimiter, broadcastPushController);

export default router;
