import express from 'express';
import {
  requireDeveloper,
  getDevStoresHealth,
  getDevInfraErrors,
  clearDevInfraErrors,
  reportClientError
} from '../controllers/devController.js';

const router = express.Router();

// Diagnóstico e logs de infra — 100% exclusivos do perfil DESENVOLVEDOR
router.get('/stores-health', requireDeveloper, getDevStoresHealth);
router.get('/infra-errors', requireDeveloper, getDevInfraErrors);
router.delete('/infra-errors', requireDeveloper, clearDevInfraErrors);

// Telemetria silenciosa de erros de tela (qualquer sessão autenticada pode reportar crash para o DESENVOLVEDOR ver)
router.post('/report-client-error', reportClientError);

export default router;
