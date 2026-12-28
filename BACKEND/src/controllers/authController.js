import oracledb from 'oracledb';
import { getOracleConnection } from '../config/oracle.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import fs from 'fs';
import { STORES, findStore } from '../config/stores.js';
import { findColaboradorPreCadastro, vincularColaboradorAoCadastrar } from '../services/colaboradoresService.js';
import { ensureStoreSpaceInDB } from '../services/storeSpaceService.js';
import {
    recordUserTermsAcceptance,
    getUserTermsStatus,
    listTermsAcceptances,
    extractClientIp
} from '../services/termsService.js';
import {
    findStoreByExactCode,
    validateStoreInvite,
    consumeStoreInvite,
    createPendingUser,
    getPendingUser,
    logSecurityEvent
} from '../services/securityShieldService.js';

const validarSenha = (password) => {
    if (password.length < 8) return 'A senha deve ter no mínimo 8 caracteres.';
    if (!/[A-Z]/.test(password)) return 'A senha deve ter pelo menos 1 letra maiúscula.';
    if (!/[a-z]/.test(password)) return 'A senha deve ter pelo menos 1 letra minúscula.';
    if (!/[0-9]/.test(password)) return 'A senha deve ter pelo menos 1 número.';
    if (!/[(,!.*@#%$&/\-+=)]/.test(password)) return 'A senha deve ter pelo menos 1 caractere especial permitido: (,!.*@#%$&/-+=)';
    return null;
};

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    console.warn("ATENÇÃO: JWT_SECRET não definido no arquivo .env! A segurança da aplicação está comprometida.");
}

const getUserFromDB = async (username = null, email = null, storeId = null) => {
    const conn = await getOracleConnection();
    try {
        let query = `SELECT * FROM USUARIOS WHERE 1=1`;
        let params = {};

        if (username) {
            query += ` AND USERNAME = :username`;
            params.username = username.toUpperCase();
        }

        if (storeId) {
            query += ` AND STORE_ID = :storeId`;
            params.storeId = storeId;
        }
        
        if (email) {
            query += ` AND LOWER(EMAIL) = :email`;
            params.email = email.toLowerCase().trim();
        }

        const result = await conn.execute(query, params);
        if (!result.rows || result.rows.length === 0) return null;
        
        const row = result.rows[0];
        
        return {
            username: row.USERNAME,
            storeId: row.STORE_ID,
            role: row.ROLE,
            name: row.NAME,
            pass: row.PASS,
            phone: row.PHONE,
            email: row.EMAIL,
            birthDate: row.BIRTH_DATE,
            vacationStart: row.VACATION_START,
            vacationEnd: row.VACATION_END
        };
    } finally {
        await conn.close();
    }
};

const updateUserPasswordInDB = async (username, newPass) => {
    const conn = await getOracleConnection();
    try {
        const hashedPass = await bcrypt.hash(newPass, 10);
        await conn.execute(`UPDATE USUARIOS SET PASS = :newPass WHERE USERNAME = :username`, { newPass: hashedPass, username: username.toUpperCase() }, { autoCommit: true });
    } finally {
        await conn.close();
    }
};

// Proteção contra força bruta e excesso de requisições: 5 erros seguidos -> bloqueio de 1 minuto por usuário
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 60 * 1000;
const loginAttemptsMap = new Map();

const getLoginAttemptState = (userKey) => {
    const now = Date.now();
    // Limpeza periódica para evitar crescimento ilimitado em memória
    if (loginAttemptsMap.size > 500) {
        for (const [k, v] of loginAttemptsMap.entries()) {
            if ((v.lockedUntil && v.lockedUntil <= now) || (now - (v.lastAttemptAt || 0) > 15 * 60 * 1000)) {
                loginAttemptsMap.delete(k);
            }
        }
    }
    const current = loginAttemptsMap.get(userKey);
    if (!current) return { count: 0, lockedUntil: 0, lastAttemptAt: 0 };
    if (current.lockedUntil && current.lockedUntil <= now) {
        loginAttemptsMap.delete(userKey);
        return { count: 0, lockedUntil: 0, lastAttemptAt: 0 };
    }
    return current;
};

const registerFailedLoginAttempt = (userKey) => {
    const now = Date.now();
    const state = getLoginAttemptState(userKey);
    const nextCount = state.count + 1;
    const lockedUntil = nextCount >= MAX_LOGIN_ATTEMPTS ? now + LOGIN_LOCKOUT_MS : 0;
    const nextState = { count: nextCount, lockedUntil, lastAttemptAt: now };
    loginAttemptsMap.set(userKey, nextState);
    return nextState;
};

export const login = async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: "Preencha usuário e senha." });
        }

        const userUpper = username.toUpperCase().trim();

        // Bloqueia imediatamente em memória ANTES de consultar o Oracle ou rodar bcrypt
        const attemptState = getLoginAttemptState(userUpper);
        if (attemptState.lockedUntil > Date.now()) {
            const retryAfterSeconds = Math.max(1, Math.ceil((attemptState.lockedUntil - Date.now()) / 1000));
            return res.status(429).json({
                error: `Muitas tentativas incorretas (${MAX_LOGIN_ATTEMPTS}/${MAX_LOGIN_ATTEMPTS}). Login bloqueado temporariamente. Aguarde ${retryAfterSeconds}s.`,
                lockedUntil: attemptState.lockedUntil,
                retryAfterSeconds,
                attemptsUsed: MAX_LOGIN_ATTEMPTS,
                attemptsLeft: 0,
                maxAttempts: MAX_LOGIN_ATTEMPTS
            });
        }

        const user = await getUserFromDB(userUpper);

        if (!user) {
            try {
                const pendingUser = await getPendingUser(userUpper);
                if (pendingUser && String(pendingUser.STATUS || '').toUpperCase() === 'PENDENTE') {
                    return res.status(403).json({
                        error: 'Seu cadastro foi enviado e está aguardando aprovação da Liderança da loja. Assim que o Gerente aprovar na aba Acessos, seu login será liberado.',
                        pendingApproval: true
                    });
                }
                if (pendingUser && String(pendingUser.STATUS || '').toUpperCase() === 'RECUSADO') {
                    return res.status(403).json({
                        error: 'Seu pedido de cadastro foi recusado pela Liderança da loja. Procure o Gerente da sua unidade.'
                    });
                }
            } catch (pendingErr) {
                console.warn('⚠️ Aviso ao consultar fila de pendentes no login:', pendingErr?.message || pendingErr);
            }

            const failed = registerFailedLoginAttempt(userUpper);
            import('fs').then(fs => fs.appendFileSync('requests.log', `FALHA LOGIN (Invalido ${failed.count}/${MAX_LOGIN_ATTEMPTS}): ${userUpper}\n`)).catch(()=>{});
            if (failed.lockedUntil > Date.now()) {
                return res.status(429).json({
                    error: `5 tentativas incorretas seguidas. Login bloqueado por 1 minuto para proteção do servidor.`,
                    lockedUntil: failed.lockedUntil,
                    retryAfterSeconds: Math.ceil(LOGIN_LOCKOUT_MS / 1000),
                    attemptsUsed: MAX_LOGIN_ATTEMPTS,
                    attemptsLeft: 0,
                    maxAttempts: MAX_LOGIN_ATTEMPTS
                });
            }
            const attemptsLeft = MAX_LOGIN_ATTEMPTS - failed.count;
            return res.status(401).json({
                error: `Usuário ou senha inválidos. Restam ${attemptsLeft} tentativa(s) antes do bloqueio de 1 minuto.`,
                attemptsUsed: failed.count,
                attemptsLeft,
                maxAttempts: MAX_LOGIN_ATTEMPTS
            });
        }

        // Verifica a senha
        let isMatch = false;
        
        if (user.pass && user.pass.startsWith('$2b$')) {
            isMatch = await bcrypt.compare(password, user.pass);
        } else {
            if (user.pass === password) {
                isMatch = true;
                const hashedPass = await bcrypt.hash(password, 10);
                const conn = await getOracleConnection();
                try {
                    await conn.execute(`UPDATE USUARIOS SET PASS = :newPass WHERE USERNAME = :username`, { newPass: hashedPass, username: userUpper }, { autoCommit: true });
                } catch(e) { console.error("Erro ao migrar senha para bcrypt no login:", e); }
                finally { try { await conn.close(); } catch (_) {} }
                user.pass = hashedPass;
            }
        }
        
        if (!isMatch) {
            const failed = registerFailedLoginAttempt(userUpper);
            import('fs').then(fs => fs.appendFileSync('requests.log', `FALHA LOGIN (Senha errada ${failed.count}/${MAX_LOGIN_ATTEMPTS}): ${userUpper}\n`)).catch(()=>{});
            if (failed.lockedUntil > Date.now()) {
                return res.status(429).json({
                    error: `5 tentativas incorretas seguidas. Login bloqueado por 1 minuto para proteção do servidor.`,
                    lockedUntil: failed.lockedUntil,
                    retryAfterSeconds: Math.ceil(LOGIN_LOCKOUT_MS / 1000),
                    attemptsUsed: MAX_LOGIN_ATTEMPTS,
                    attemptsLeft: 0,
                    maxAttempts: MAX_LOGIN_ATTEMPTS
                });
            }
            const attemptsLeft = MAX_LOGIN_ATTEMPTS - failed.count;
            return res.status(401).json({
                error: `Usuário ou senha inválidos. Restam ${attemptsLeft} tentativa(s) antes do bloqueio de 1 minuto.`,
                attemptsUsed: failed.count,
                attemptsLeft,
                maxAttempts: MAX_LOGIN_ATTEMPTS
            });
        }

        // Login bem-sucedido: limpa contador de falhas do usuário
        loginAttemptsMap.delete(userUpper);

        // Verifica se o colaborador consta na base pré-cadastrada e sincroniza cargo caso estivesse como VENDEDOR
        try {
            if (!user.role || user.role === 'VENDEDOR') {
                const colabMatch = await findColaboradorPreCadastro({ nome: user.name, phone: user.phone, email: user.email });
                if (colabMatch && colabMatch.role && colabMatch.role !== 'VENDEDOR') {
                    user.role = colabMatch.role;
                    const conn = await getOracleConnection();
                    try {
                        await conn.execute(
                            `UPDATE USUARIOS SET ROLE = :newRole WHERE USERNAME = :username`,
                            { newRole: colabMatch.role, username: userUpper },
                            { autoCommit: true }
                        );
                    } finally {
                        await conn.close();
                    }
                    await vincularColaboradorAoCadastrar({
                        colabId: colabMatch.id,
                        nome: user.name,
                        phone: user.phone,
                        email: user.email,
                        username: userUpper,
                        storeId: user.storeId
                    });
                    console.log(`✅ [LOGIN] Cargo sincronizado automaticamente para ${userUpper}: ${user.role}`);
                }
            }
        } catch (roleSyncErr) {
            console.error("Aviso ao conferir cargo no login:", roleSyncErr.message);
        }

        // Garante que o espaço da loja existe no banco de dados Oracle e normaliza STORE_ID canônico
        const matchedStore = findStore(user.storeId);
        if (matchedStore) {
            if (user.storeId !== matchedStore.id) {
                const connFix = await getOracleConnection();
                try {
                    await connFix.execute(
                        `UPDATE USUARIOS SET STORE_ID = :canonicalId WHERE USERNAME = :username`,
                        { canonicalId: matchedStore.id, username: userUpper },
                        { autoCommit: true }
                    );
                } catch (_) {}
                finally { try { await connFix.close(); } catch (_) {} }
            }
            user.storeId = matchedStore.id;
            ensureStoreSpaceInDB(matchedStore).catch(() => {});
        }

        import('fs').then(fs => fs.appendFileSync('requests.log', `SUCESSO LOGIN: ${userUpper} (${user.role}) vinculado na loja ${user.storeId}\n`)).catch(()=>{});

        // Verifica Férias
        if (user.vacationStart && user.vacationEnd) {
            const today = new Date();
            const start = new Date(user.vacationStart + 'T00:00:00');
            const end = new Date(user.vacationEnd + 'T23:59:59');
            if (today >= start && today <= end) {
                return res.status(403).json({ error: `Acesso bloqueado por Férias. Retorno previsto para após ${user.vacationEnd}.` });
            }
        }

        // Gera o Token JWT (Dura 8 horas)
        const token = jwt.sign(
            { username: userUpper, role: user.role, storeId: user.storeId },
            JWT_SECRET,
            { expiresIn: '8h' }
        );

        // Remove a senha antes de retornar os dados do usuário pro front
        const safeUser = {
            ...user,
            storeName: matchedStore ? matchedStore.name : 'LP UNIÃO OSASCO',
            storeCode: matchedStore ? matchedStore.code : 'AT1M',
            storeSap: matchedStore ? matchedStore.sap : '1150'
        };
        delete safeUser.pass;

        // Calcula isBirthday
        safeUser.isBirthday = false;
        if (safeUser.birthDate) {
            const today = new Date();
            const [year, month, day] = safeUser.birthDate.split('-');
            if (today.getMonth() + 1 === parseInt(month, 10) && today.getDate() === parseInt(day, 10)) {
                safeUser.isBirthday = true;
            }
        }

        // Define Cookie HttpOnly com o JWT (Proteção XSS e CSRF)
        res.cookie('jwt_token', token, {
            httpOnly: true,
            secure: true,
            sameSite: 'none',
            maxAge: 8 * 60 * 60 * 1000 // 8 horas
        });

        res.json({ success: true, user: safeUser, token });

    } catch (error) {
        console.error("Erro no login:", error);
        res.status(500).json({ error: "Erro interno no servidor ao realizar login." });
    }
};

const sendCodeEmail = async (email, nome, subject, codigo, templateId = 'template_6wuyizw') => {
    const templateParams = {
        to_name: nome || 'Usuário',
        to_email: email,
        codigo: codigo,
        message: codigo
    };

    const privateKey = (process.env.EMAILJS_PRIVATE_KEY && process.env.EMAILJS_PRIVATE_KEY.trim()) 
        ? process.env.EMAILJS_PRIVATE_KEY.trim() 
        : 'H5l_daPUXm0mgqmcdg_cf';

    const payload = {
        service_id: process.env.EMAILJS_SERVICE_ID || 'service_kpr1ksb',
        template_id: templateId,
        user_id: process.env.EMAILJS_PUBLIC_KEY || 'tRgcNBg8P036AeS_l',
        accessToken: privateKey,
        template_params: templateParams
    };

    try {
        const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`EmailJS HTTP ${response.status}: ${errText}`);
        }
        console.log(`[AUTH] E-mail com código enviado com sucesso para ${email}! Código: ${codigo}`);
    } catch (error) {
        console.error("[AUTH] Erro no envio via EmailJS:", error.message);
        console.warn(`[AUTH BACKUP] CÓDIGO DE SEGURANÇA GERADO PARA ${email}: [ ${codigo} ]`);
    }
};

export const solicitarRecuperacao = async (req, res) => {
    try {
        const { username, email: rawEmail } = req.body;
        if (!username || !rawEmail) return res.status(400).json({ error: "Usuário e E-mail são obrigatórios." });

        const email = rawEmail.trim().replace(/\.$/, '');

        // Lookup user by username and email
        const user = await getUserFromDB(username, email);
        if (!user) return res.status(404).json({ error: "Usuário não encontrado ou e-mail não confere com o cadastro." });

        const codigo = Math.floor(1000 + Math.random() * 9000).toString();
        const otpHash = bcrypt.hashSync(codigo, 10);
        const recoveryToken = jwt.sign({ email: email.toLowerCase(), otpHash }, JWT_SECRET, { expiresIn: '15m' });

        await sendCodeEmail(email, user.name, `Recuperação de Senha - Workflow [${codigo}]`, codigo, 'template_6wuyizw');
        res.status(200).json({ success: true, message: "Código de recuperação enviado com sucesso.", recoveryToken });
    } catch (error) {
        console.error("Erro ao solicitar recuperação:", error);
        res.status(500).json({ error: "Erro ao enviar e-mail de recuperação: " + (error.message || "Falha interna.") });
    }
};

export const resetarSenha = async (req, res) => {
    try {
        const { username, email: rawEmail, codigo, newPass, recoveryToken } = req.body;
        if (!username || !rawEmail || !codigo || !newPass || !recoveryToken) return res.status(400).json({ error: "Todos os campos são obrigatórios." });

        const email = rawEmail.trim().replace(/\.$/, '');

        const passError = validarSenha(newPass);
        if (passError) return res.status(400).json({ error: passError });

        let decoded;
        try {
            decoded = jwt.verify(recoveryToken, JWT_SECRET);
        } catch (err) {
            return res.status(400).json({ error: "Sessão expirada ou código inválido." });
        }

        if (decoded.email !== email.toLowerCase()) {
            return res.status(400).json({ error: "E-mail inválido para esta sessão." });
        }

        if (!bcrypt.compareSync(codigo, decoded.otpHash)) {
            return res.status(400).json({ error: "Código inválido." });
        }

        const user = await getUserFromDB(username, email);
        if (!user) {
            return res.status(404).json({ error: "Usuário não encontrado ou e-mail não confere." });
        }

        await updateUserPasswordInDB(username, newPass);

        res.status(200).json({ success: true, message: "Senha alterada com sucesso." });
    } catch (error) {
        console.error("Erro ao resetar senha:", error);
        res.status(500).json({ error: "Erro interno ao redefinir a senha: " + (error.message || "Falha interna.") });
    }
};

export const solicitarCadastro = async (req, res) => {
    try {
        const { username, email: rawEmail, nome, storeCode, inviteCode, pass, birthDate, phone } = req.body;
        if (!username || !rawEmail || !storeCode || !inviteCode || !pass || !birthDate) {
            return res.status(400).json({ error: "Dados incompletos para o cadastro. Informe também o Código de Convite da loja." });
        }

        const email = rawEmail.trim().replace(/\.$/, '');
        const clientIp = extractClientIp(req);
        const userAgent = req.headers['user-agent'] || '';

        // Validação do Prefixo (sem backdoor de setupKey)
        const userUpper = username.toUpperCase().trim();
        if (!userUpper.startsWith('9') && !userUpper.startsWith('F') && !userUpper.startsWith('T') && !userUpper.startsWith('Z')) {
            return res.status(400).json({ error: "O Login deve iniciar com 9, F, T ou Z." });
        }

        // Validação de E-mail
        if (!email.toLowerCase().includes('@')) {
            return res.status(400).json({ error: "O e-mail de cadastro deve conter '@'." });
        }

        // Validação de Idade (18 anos)
        const birthDateObj = new Date(birthDate + 'T12:00:00');
        const today = new Date();
        let age = today.getFullYear() - birthDateObj.getFullYear();
        const monthDiff = today.getMonth() - birthDateObj.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDateObj.getDate())) {
            age--;
        }
        if (age < 18) {
            return res.status(400).json({ error: "É necessário ter pelo menos 18 anos para se cadastrar no sistema." });
        }

        // Validação de Senha
        const passError = validarSenha(pass);
        if (passError) {
            return res.status(400).json({ error: passError });
        }

        // 1. Blindagem (Opção 4): Aceita APENAS Código ID exato (ex: AT1M, LB31, K7W8) ou SAP exato (ex: 1150, 1119)
        const matchedStore = findStoreByExactCode(storeCode);
        if (!matchedStore) {
            logSecurityEvent({
                storeId: 'DEFAULT',
                evento: 'LOJA_INVALIDA',
                username: userUpper,
                ipAddress: clientIp,
                userAgent,
                detalhes: `Tentativa de cadastro com código de loja inválido: "${String(storeCode || '').slice(0, 40)}"`
            }).catch(() => {});
            return res.status(400).json({
                error: "Código da loja inválido. Informe o Código ID exato (ex: AT1M, LB31) ou SAP exato (ex: 1150, 1119). Nomes de shopping não são aceitos."
            });
        }

        const storeId = matchedStore.id;

        // 2. Blindagem (Opção 2): Validação obrigatória do Código de Convite rotativo da loja
        const inviteCheck = await validateStoreInvite({ code: inviteCode, storeId });
        if (!inviteCheck.valid) {
            logSecurityEvent({
                storeId,
                evento: 'CONVITE_INVALIDO',
                username: userUpper,
                ipAddress: clientIp,
                userAgent,
                detalhes: `${inviteCheck.error} (Convite informado: ${String(inviteCode || '').trim().toUpperCase().slice(0, 24)})`,
                notifyLeaders: true,
                io: req.app.get('io'),
                alertTitle: 'Tentativa de Cadastro Bloqueada 🔒',
                alertBody: `Tentativa bloqueada na loja ${matchedStore.name} (usuário ${userUpper}): ${inviteCheck.error}`
            }).catch(() => {});
            return res.status(403).json({ error: inviteCheck.error });
        }

        console.log(`🏬 [CADASTRO] Loja validada: ${matchedStore.name} (ID: ${matchedStore.code} | SAP: ${matchedStore.sap}) -> storeId: ${storeId}`);
        await ensureStoreSpaceInDB(matchedStore);

        // 3. Busca se o colaborador possui cargo pré-cadastrado na base (para reconhecimento automático de cargo)
        const colabPre = await findColaboradorPreCadastro({ nome, phone, email });
        let role = 'VENDEDOR';
        if (colabPre && colabPre.role) {
            role = colabPre.role;
            console.log(`✅ [CADASTRO] Colaborador reconhecido na base: ${colabPre.nome} -> Cargo: ${colabPre.cargo} (Role: ${role})`);
        }

        // Verifica se o usuário já existe globalmente ou já está na fila de aprovação
        const user = await getUserFromDB(userUpper);
        if (user) {
            return res.status(400).json({ error: "Este nome de usuário já está em uso no sistema." });
        }
        const pendingExisting = await getPendingUser(userUpper);
        if (pendingExisting && String(pendingExisting.STATUS || '').toUpperCase() === 'PENDENTE') {
            return res.status(400).json({ error: "Já existe um pedido de cadastro aguardando aprovação da Liderança para este login." });
        }

        const codigo = Math.floor(1000 + Math.random() * 9000).toString();
        const otpHash = bcrypt.hashSync(codigo, 10);
        const hashedPass = bcrypt.hashSync(pass, 10);

        const tokenPayload = {
            email: email.toLowerCase(),
            otpHash,
            userData: {
                username: userUpper,
                name: (nome || userUpper).toUpperCase().trim(),
                pass: hashedPass,
                phone: phone ? phone.replace(/\D/g, '') : null,
                birthDate,
                role,
                storeId,
                colaboradorId: colabPre ? colabPre.id : null,
                inviteCode: inviteCheck.code
            }
        };

        const registrationToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '15m' });

        await sendCodeEmail(email, nome, `Código de Confirmação - Workflow [${codigo}]`, codigo, 'template_1dn6s55');
        res.status(200).json({ 
            success: true, 
            message: "Código enviado para o e-mail.", 
            registrationToken,
            cargoAtribuido: role,
            colaboradorReconhecido: !!colabPre,
            nomeColaborador: colabPre?.nome || null,
            storeId,
            storeName: matchedStore?.name || null,
            storeCode: matchedStore?.code || null,
            storeSap: matchedStore?.sap || null
        });
    } catch (error) {
        console.error("Erro ao solicitar cadastro:", error);
        res.status(500).json({ error: "Erro ao enviar e-mail de validação: " + (error.message || "Falha interna.") });
    }
};

export const efetivarCadastro = async (req, res) => {
    try {
        const { email: rawEmail, codigo, registrationToken } = req.body;
        if (!rawEmail || !codigo || !registrationToken) return res.status(400).json({ error: "Dados incompletos." });

        const email = rawEmail.trim().replace(/\.$/, '');
        const clientIp = extractClientIp(req);
        const userAgent = req.headers['user-agent'] || '';

        let decoded;
        try {
            decoded = jwt.verify(registrationToken, JWT_SECRET);
        } catch (err) {
            return res.status(400).json({ error: "Sessão expirada ou código inválido." });
        }

        if (decoded.email !== email.toLowerCase()) {
            return res.status(400).json({ error: "E-mail inválido para esta sessão." });
        }

        if (!bcrypt.compareSync(codigo, decoded.otpHash)) {
            return res.status(400).json({ error: "Código inválido." });
        }

        const { username, storeId, role: initialRole, name, pass, phone, birthDate, colaboradorId, inviteCode } = decoded.userData;

        // Revalida o Código de Convite no momento da efetivação (evita uso de convite revogado/esgotado)
        const matchedStore = await ensureStoreSpaceInDB(storeId);
        const resolvedStoreId = matchedStore ? matchedStore.id : (storeId || 'uniao_osasco');

        const inviteRecheck = await validateStoreInvite({ code: inviteCode, storeId: resolvedStoreId });
        if (!inviteRecheck.valid) {
            return res.status(403).json({ error: inviteRecheck.error });
        }

        // Confirma novamente se o colaborador consta na base para garantir atribuição do cargo
        let finalRole = initialRole || 'VENDEDOR';
        let finalColabId = colaboradorId || null;
        if (!finalColabId || finalRole === 'VENDEDOR') {
            const colabCheck = await findColaboradorPreCadastro({ nome: name, phone, email: decoded.email });
            if (colabCheck) {
                finalRole = colabCheck.role;
                finalColabId = colabCheck.id;
            }
        }

        // Consome 1 uso do convite
        await consumeStoreInvite(inviteRecheck.code);

        // Blindagem (Opção 1): Salva na fila USUARIOS_PENDENTES para aprovação obrigatória da Liderança
        await createPendingUser({
            username,
            storeId: resolvedStoreId,
            role: finalRole,
            name,
            pass,
            email: decoded.email,
            phone: phone || null,
            birthDate: birthDate || null,
            colaboradorId: finalColabId,
            inviteCode: inviteRecheck.code,
            ipAddress: clientIp,
            userAgent
        });

        // Registra permanentemente o Termo de Ciência e Aceite na tabela USUARIOS_TERMO_CIENCIA (Origem: CADASTRO)
        try {
            await recordUserTermsAcceptance({
                username,
                nome: name,
                email: decoded.email,
                storeId: resolvedStoreId,
                role: finalRole,
                origem: 'CADASTRO',
                ipAddress: clientIp,
                userAgent
            });
        } catch (termoErr) {
            console.warn('⚠️ Aviso: Falha ao gravar ciência de termos no cadastro:', termoErr?.message || termoErr);
        }

        // Blindagem (Opção 5): Alerta em tempo real + Web Push para a Liderança da loja
        logSecurityEvent({
            storeId: resolvedStoreId,
            evento: 'CADASTRO_PENDENTE',
            username,
            ipAddress: clientIp,
            userAgent,
            detalhes: `Novo cadastro de ${name} (${username}) com convite ${inviteRecheck.code} aguardando aprovação.`,
            notifyLeaders: true,
            io: req.app.get('io'),
            alertTitle: 'Novo Cadastro Aguardando Aprovação 🛡️',
            alertBody: `${name} (${username}) solicitou acesso à loja ${matchedStore?.name || resolvedStoreId}. Aprove ou recuse na aba Acessos.`
        }).catch(() => {});

        console.log(`🛡️ [CADASTRO PENDENTE] ${username} (${name}) enviado para fila de aprovação da loja ${resolvedStoreId}`);

        res.status(200).json({
            success: true,
            pendingApproval: true,
            message: "Cadastro enviado com sucesso! Aguarde a aprovação do Gerente da sua loja na aba Acessos para liberar seu login.",
            roleAtribuido: finalRole,
            storeId: resolvedStoreId,
            storeName: matchedStore?.name || resolvedStoreId
        });
    } catch (error) {
        console.error("Erro ao efetivar cadastro:", error);
        res.status(500).json({ error: "Erro interno ao salvar o pedido de cadastro." });
    }
};

/**
 * Consulta pré-cadastro por Nome ou Telefone (com retorno JWT assinado)
 * Válido para o momento de cadastro e para conferência no reset de senha
 */
export const consultarPreCadastro = async (req, res) => {
    try {
        const { nome, phone } = req.body;
        if (!nome && !phone) {
            return res.status(400).json({ error: "Informe o nome completo ou telefone para consulta." });
        }

        const colab = await findColaboradorPreCadastro({ nome, phone });
        if (!colab) {
            return res.status(200).json({ encontrado: false });
        }

        const preCadastroToken = jwt.sign(
            { 
                id: colab.id, 
                nome: colab.nome, 
                cargo: colab.cargo, 
                role: colab.role,
                numeroLimpo: colab.numeroLimpo
            }, 
            JWT_SECRET, 
            { expiresIn: '30m' }
        );

        return res.status(200).json({
            encontrado: true,
            id: colab.id,
            nome: colab.nome,
            cargo: colab.cargo,
            role: colab.role,
            numero: colab.numero,
            status: colab.status,
            token: preCadastroToken
        });
    } catch (error) {
        console.error("Erro ao consultar pré-cadastro:", error);
        res.status(500).json({ error: "Erro interno ao consultar pré-cadastro." });
    }
};

export const logout = (req, res) => {
    res.clearCookie('jwt_token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict'
    });
    res.status(200).json({ success: true, message: 'Logout realizado com sucesso.' });
};

/**
 * GET /api/auth/terms/status — Verifica se o usuário autenticado já registrou ciência na versão atual dos Termos Enterprise
 */
export const getTermsStatus = async (req, res) => {
    try {
        const username = req.user?.username;
        if (!username) return res.status(401).json({ error: 'Usuário não autenticado.' });
        const status = await getUserTermsStatus(username);
        res.status(200).json(status);
    } catch (error) {
        console.error('Erro ao consultar status de ciência dos termos:', error);
        res.status(500).json({ error: 'Erro ao consultar status dos Termos de Uso.' });
    }
};

/**
 * POST /api/auth/terms/accept — Grava ciência e aceite formal do usuário autenticado na tabela USUARIOS_TERMO_CIENCIA
 */
export const acceptTerms = async (req, res) => {
    try {
        const username = req.user?.username;
        if (!username) return res.status(401).json({ error: 'Usuário não autenticado.' });

        const record = await recordUserTermsAcceptance({
            username,
            nome: req.body?.nome || '',
            email: req.body?.email || '',
            storeId: req.user?.storeId || 'DEFAULT',
            role: req.user?.role || 'VENDEDOR',
            origem: 'LOGIN_ATIVO',
            ipAddress: extractClientIp(req),
            userAgent: req.headers['user-agent'] || ''
        });

        res.status(200).json({
            success: true,
            message: 'Ciência e aceite dos Termos de Uso registrados com sucesso.',
            ...record
        });
    } catch (error) {
        console.error('Erro ao registrar aceite dos termos:', error);
        res.status(500).json({ error: 'Erro interno ao registrar ciência dos Termos de Uso.' });
    }
};

/**
 * GET /api/auth/terms/audit — Auditoria de ciência dos termos (exclusivo para liderança / desenvolvedor)
 */
export const getTermsAudit = async (req, res) => {
    try {
        const roleUpper = String(req.user?.role || '').trim().toUpperCase();
        const isAllowed = ['DESENVOLVEDOR', 'GERENTE', 'COORDENADOR', 'DIRETOR', 'ADM', 'ADMINISTRAÇÃO'].some(
            (r) => roleUpper === r || roleUpper.includes(r)
        );
        if (!isAllowed) {
            return res.status(403).json({ error: 'Acesso restrito à liderança.' });
        }
        const isGlobal = roleUpper === 'DESENVOLVEDOR' || roleUpper.includes('DIRETOR') || roleUpper.includes('COORDENADOR');
        const records = await listTermsAcceptances({ storeId: req.user?.storeId, isGlobal });
        res.status(200).json({ total: records.length, records });
    } catch (error) {
        console.error('Erro ao listar auditoria de termos:', error);
        res.status(500).json({ error: 'Erro ao consultar tabela USUARIOS_TERMO_CIENCIA.' });
    }
};
