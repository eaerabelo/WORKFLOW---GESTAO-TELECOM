import express from 'express';
import {
    saveUser,
    deleteUser,
    unlockCofre,
    getSecurityDashboard,
    createInviteCode,
    revokeInviteCode,
    approvePendingRegistration,
    rejectPendingRegistration
} from '../controllers/acessosController.js';
import { requireStoreId } from '../middlewares/requireStoreId.js';

const router = express.Router();

router.use(requireStoreId);

// Blindagem da Loja: Convites Temporários, Fila de Aprovação e Alertas de Segurança
router.get('/security', getSecurityDashboard);
router.post('/invites', createInviteCode);
router.delete('/invites/:code', revokeInviteCode);
router.post('/pendentes/:username/aprovar', approvePendingRegistration);
router.post('/pendentes/:username/recusar', rejectPendingRegistration);

router.post('/', saveUser);
router.delete('/:username', deleteUser);
router.post('/unlock', unlockCofre);

export default router;
