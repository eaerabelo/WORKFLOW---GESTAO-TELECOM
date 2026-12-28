import express from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { 
    login, 
    solicitarRecuperacao, 
    resetarSenha, 
    solicitarCadastro, 
    efetivarCadastro,
    consultarPreCadastro,
    logout,
    getTermsStatus,
    acceptTerms,
    getTermsAudit
} from '../controllers/authController.js';

const router = express.Router();

router.post('/login', login);
router.post('/esqueci-senha/solicitar', solicitarRecuperacao);
router.post('/esqueci-senha/resetar', resetarSenha);
router.post('/cadastro/solicitar', solicitarCadastro);
router.post('/cadastro/efetivar', efetivarCadastro);
router.post('/precadastro/consultar', consultarPreCadastro);
router.post('/logout', logout);

// Termos de Uso Enterprise & Tabela de Auditoria USUARIOS_TERMO_CIENCIA
router.get('/terms/status', requireAuth, getTermsStatus);
router.post('/terms/accept', requireAuth, acceptTerms);
router.get('/terms/audit', requireAuth, getTermsAudit);

export default router;
