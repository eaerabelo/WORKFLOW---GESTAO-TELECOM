import express from 'express';
import rateLimit from 'express-rate-limit';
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

const makeAuthLimiter = (max, message) => rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: message }
});

const loginLimiter = makeAuthLimiter(20, 'Muitas tentativas de login deste IP. Aguarde alguns minutos e tente novamente.');
const signupLimiter = makeAuthLimiter(8, 'Limite de tentativas de cadastro atingido. Aguarde 15 minutos antes de tentar novamente.');
const recoveryLimiter = makeAuthLimiter(8, 'Muitas solicitações de recuperação de senha. Aguarde 15 minutos.');
const lookupLimiter = makeAuthLimiter(12, 'Muitas consultas realizadas. Aguarde alguns minutos.');

router.post('/login', loginLimiter, login);
router.post('/esqueci-senha/solicitar', recoveryLimiter, solicitarRecuperacao);
router.post('/esqueci-senha/resetar', recoveryLimiter, resetarSenha);
router.post('/cadastro/solicitar', signupLimiter, solicitarCadastro);
router.post('/cadastro/efetivar', signupLimiter, efetivarCadastro);
router.post('/precadastro/consultar', lookupLimiter, consultarPreCadastro);
router.post('/logout', logout);

// Termos de Uso Enterprise & Tabela de Auditoria USUARIOS_TERMO_CIENCIA
router.get('/terms/status', requireAuth, getTermsStatus);
router.post('/terms/accept', requireAuth, acceptTerms);
router.get('/terms/audit', requireAuth, getTermsAudit);

export default router;
