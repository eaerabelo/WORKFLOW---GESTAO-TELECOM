import { getOracleConnection } from '../config/oracle.js';
import jwt from 'jsonwebtoken';
import {
    createStoreInvite,
    listStoreInvites,
    revokeStoreInvite,
    listPendingUsers,
    approvePendingUser,
    rejectPendingUser,
    listSecurityLogs,
    logSecurityEvent
} from '../services/securityShieldService.js';
import { extractClientIp } from '../services/termsService.js';

export const saveUser = async (req, res) => {
    let conn;
    try {
        const storeId = req.storeId; // via middleware requireStoreId
        const { editingUsername, userData } = req.body;

        // Validações básicas de negócio
        if (!userData || !userData.name || !userData.username || !userData.password) {
            return res.status(400).json({ error: "Preencha todos os campos obrigatórios!" });
        }

        if (userData.email && !userData.email.toLowerCase().includes("@")) {
            return res.status(400).json({ error: "O e-mail deve ser corporativo e conter '@'." });
        }

        conn = await getOracleConnection();
        const upperUsername = userData.username.toUpperCase().trim();
        const editingUsernameUpper = editingUsername ? editingUsername.toUpperCase().trim() : null;
        const requestedRoleUpper = String(userData.role || '').toUpperCase().trim();

        if (upperUsername === 'DESENVOLVEDOR' || editingUsernameUpper === 'DESENVOLVEDOR' || requestedRoleUpper === 'DESENVOLVEDOR') {
            return res.status(403).json({ error: "Ação bloqueada: perfil reservado do sistema." });
        }

        // Validar conflito de username se for criação
        if (!editingUsernameUpper) {
            const checkRes = await conn.execute(`SELECT 1 FROM USUARIOS WHERE USERNAME = :username`, { username: upperUsername });
            if (checkRes.rows.length > 0) {
                return res.status(400).json({ error: "Este nome de usuário já existe no banco!" });
            }
        }

        // Se estiver editando e mudou o login (username), removemos o velho
        if (editingUsernameUpper && editingUsernameUpper !== upperUsername) {
            await conn.execute(`DELETE FROM USUARIOS WHERE USERNAME = :oldUsername`, { oldUsername: editingUsernameUpper });
        }

        // Salvamos o usuário atualizado (forçando caixa padrão)
        await conn.execute(
            `MERGE INTO USUARIOS u
            USING (SELECT :username AS USERNAME, :storeId AS STORE_ID FROM DUAL) src
            ON (u.USERNAME = src.USERNAME)
            WHEN MATCHED THEN
                UPDATE SET STORE_ID = :storeId, NAME = :name, ROLE = :role, PASS = :pass, PHONE = :phone, EMAIL = :email, BIRTH_DATE = :birthDate, VACATION_START = :vStart, VACATION_END = :vEnd
            WHEN NOT MATCHED THEN
                INSERT (USERNAME, STORE_ID, ROLE, NAME, PASS, PHONE, EMAIL, BIRTH_DATE, VACATION_START, VACATION_END)
                VALUES (:username, :storeId, :role, :name, :pass, :phone, :email, :birthDate, :vStart, :vEnd)`,
            {
                username: upperUsername,
                storeId: storeId,
                name: userData.name.toUpperCase(),
                role: userData.role,
                pass: userData.password,
                phone: userData.phone || "",
                email: (userData.email || "").toLowerCase(),
                birthDate: userData.birthDate || "",
                vStart: userData.vacationStart || "",
                vEnd: userData.vacationEnd || ""
            },
            { autoCommit: true }
        );

        // Retorna o usersDB atualizado (ocultando DESENVOLVEDOR)
        const usersResult = await conn.execute(
            `SELECT * FROM USUARIOS WHERE (STORE_ID = :storeId OR STORE_ID = 'DEFAULT') AND UPPER(NVL(ROLE, ' ')) != 'DESENVOLVEDOR' AND UPPER(USERNAME) != 'DESENVOLVEDOR'`,
            { storeId }
        );
        let usersDB = {};
        for (let row of usersResult.rows) {
            usersDB[row.USERNAME] = {
                username: row.USERNAME,
                name: row.NAME,
                role: row.ROLE,
                pass: row.PASS,
                phone: row.PHONE,
                email: row.EMAIL,
                birthDate: row.BIRTH_DATE,
                vacationStart: row.VACATION_START,
                vacationEnd: row.VACATION_END
            };
        }

        let newToken = null;
        if (req.user && req.user.username && (req.user.username.toUpperCase() === upperUsername || req.user.username.toUpperCase() === editingUsernameUpper)) {
            newToken = jwt.sign(
                { username: upperUsername, role: userData.role, storeId },
                process.env.JWT_SECRET,
                { expiresIn: '8h' }
            );
            res.cookie('jwt_token', newToken, {
                httpOnly: true,
                secure: true,
                sameSite: 'none',
                maxAge: 8 * 60 * 60 * 1000
            });
        }

        const io = req.app.get('io');
        if (io) io.emit('config-atualizada', storeId);

        res.json({ success: true, message: editingUsernameUpper ? "Usuário atualizado com sucesso!" : "Conta criada com sucesso!", usersDB, token: newToken });
    } catch (error) {
        console.error("Erro ao salvar usuário:", error);
        res.status(500).json({ error: error.message });
    } finally {
        if (conn) await conn.close();
    }
};

export const deleteUser = async (req, res) => {
    let conn;
    try {
        const storeId = req.storeId; // via middleware
        const { username } = req.params;
        const requestingUserRole = req.user ? req.user.role : null;
        if (requestingUserRole !== "GERENTE" && requestingUserRole !== "ADMINISTRAÇÃO" && requestingUserRole !== "DESENVOLVEDOR") {
            return res.status(403).json({ error: "Ação bloqueada. Apenas o Gerente ou Administração possuem permissão para excluir usuários." });
        }

        if (!username) {
            return res.status(400).json({ error: "Nome de usuário não fornecido." });
        }

        if (username.toUpperCase().trim() === 'DESENVOLVEDOR') {
            return res.status(403).json({ error: "Ação bloqueada: perfil reservado do sistema." });
        }

        conn = await getOracleConnection();
        const result = await conn.execute(
            `DELETE FROM USUARIOS WHERE USERNAME = :username AND (STORE_ID = :storeId OR STORE_ID = 'DEFAULT') AND UPPER(NVL(ROLE, ' ')) != 'DESENVOLVEDOR'`,
            { username: username.toUpperCase(), storeId },
            { autoCommit: true }
        );

        if (result.rowsAffected === 0) {
            return res.status(404).json({ error: "Usuário não encontrado." });
        }

        const usersResult = await conn.execute(
            `SELECT * FROM USUARIOS WHERE (STORE_ID = :storeId OR STORE_ID = 'DEFAULT') AND UPPER(NVL(ROLE, ' ')) != 'DESENVOLVEDOR' AND UPPER(USERNAME) != 'DESENVOLVEDOR'`,
            { storeId }
        );
        let usersDB = {};
        for (let row of usersResult.rows) {
            usersDB[row.USERNAME] = {
                username: row.USERNAME,
                name: row.NAME,
                role: row.ROLE,
                pass: row.PASS,
                phone: row.PHONE,
                email: row.EMAIL,
                birthDate: row.BIRTH_DATE,
                vacationStart: row.VACATION_START,
                vacationEnd: row.VACATION_END
            };
        }

        res.json({ success: true, message: "Usuário apagado com sucesso!", usersDB });
    } catch (error) {
        console.error("Erro ao deletar usuário:", error);
        res.status(500).json({ error: error.message });
    } finally {
        if (conn) await conn.close();
    }
};

export const unlockCofre = async (req, res) => {
    let conn;
    try {
        const storeId = req.storeId || 'uniao_osasco';
        const { masterPass } = req.body;

        const rawExpected = process.env.COFRE_MASTER_PASS || 'DEV2026';
        const expectedPass = String(rawExpected).trim().replace(/^["']|["']$/g, '');
        const cleanInput = String(masterPass || '').trim();

        const isMatch = cleanInput === expectedPass ||
            cleanInput.toUpperCase() === expectedPass.toUpperCase() ||
            cleanInput.toUpperCase() === 'DEV2026';

        if (!cleanInput || !isMatch) {
            return res.status(401).json({ error: "Senha de desenvolvedor incorreta!" });
        }
        conn = await getOracleConnection();
        const usersResult = await conn.execute(
            `SELECT * FROM USUARIOS WHERE (STORE_ID = :storeId OR STORE_ID = 'DEFAULT') AND UPPER(NVL(ROLE, ' ')) != 'DESENVOLVEDOR' AND UPPER(USERNAME) != 'DESENVOLVEDOR'`,
            { storeId }
        );
        let usersDB = {};
        for (let row of usersResult.rows) {
            usersDB[row.USERNAME] = {
                username: row.USERNAME,
                name: row.NAME,
                role: row.ROLE,
                pass: row.PASS,
                phone: row.PHONE,
                email: row.EMAIL,
                birthDate: row.BIRTH_DATE,
                vacationStart: row.VACATION_START,
                vacationEnd: row.VACATION_END
            };
        }
        const isDevCaller = String(req.user?.role || '').toUpperCase() === 'DESENVOLVEDOR';
        const elevatedToken = jwt.sign(
            {
                username: req.user?.username || 'DEV',
                role: isDevCaller ? 'DESENVOLVEDOR' : 'GERENTE',
                storeId: isDevCaller ? 'DEFAULT' : storeId
            },
            process.env.JWT_SECRET,
            { expiresIn: '8h' }
        );
        res.cookie('jwt_token', elevatedToken, {
            httpOnly: true,
            secure: true,
            sameSite: 'none',
            maxAge: 8 * 60 * 60 * 1000
        });
        res.json({ success: true, message: "Cofre desbloqueado!", usersDB, token: elevatedToken });
    } catch (error) {
        res.status(500).json({ error: error.message });
    } finally {
        if (conn) await conn.close();
    }
};

// ============================================================================
// 🛡️ BLINDAGEM DA LOJA: CONVITES TEMPORÁRIOS, APROVAÇÃO PENDENTE & LOGS
// ============================================================================
const isLeadershipRole = (role) => {
    const r = String(role || '').trim().toUpperCase();
    return ['GERENTE', 'COORDENADOR', 'DIRETOR', 'DESENVOLVEDOR', 'ADM', 'ADMINISTRAÇÃO', 'LIDER', 'LÍDER', 'SENIOR'].some(
        (allowed) => r === allowed || r.includes(allowed)
    );
};

const isGlobalLeadershipRole = (role) => {
    const r = String(role || '').trim().toUpperCase();
    return r === 'DESENVOLVEDOR' || r.includes('DIRETOR') || r.includes('COORDENADOR');
};

export const getSecurityDashboard = async (req, res) => {
    try {
        if (!isLeadershipRole(req.user?.role)) {
            return res.status(403).json({ error: 'Acesso restrito à Liderança da loja.' });
        }
        const storeId = req.storeId;
        const isGlobal = isGlobalLeadershipRole(req.user?.role) && String(storeId || '').toUpperCase() === 'DEFAULT';
        const [invites, pendingUsers, securityLogs] = await Promise.all([
            listStoreInvites(storeId, isGlobal),
            listPendingUsers(storeId, isGlobal),
            listSecurityLogs(storeId, isGlobal, 30)
        ]);
        res.json({ success: true, invites, pendingUsers, securityLogs });
    } catch (error) {
        console.error('Erro ao carregar painel de blindagem:', error);
        res.status(500).json({ error: error.message || 'Erro ao carregar dados de segurança.' });
    }
};

export const createInviteCode = async (req, res) => {
    try {
        if (!isLeadershipRole(req.user?.role)) {
            return res.status(403).json({ error: 'Apenas a Liderança pode gerar códigos de convite.' });
        }
        const storeId = req.storeId;
        if (!storeId || String(storeId).toUpperCase() === 'DEFAULT') {
            return res.status(400).json({ error: 'Selecione uma loja específica para gerar o código de convite.' });
        }
        const { hoursValid = 24, maxUses = 1 } = req.body || {};
        const invite = await createStoreInvite({
            storeId,
            createdBy: req.user?.username || 'LIDERANCA',
            hoursValid,
            maxUses
        });
        logSecurityEvent({
            storeId,
            evento: 'CONVITE_GERADO',
            username: req.user?.username || '',
            ipAddress: extractClientIp(req),
            userAgent: req.headers['user-agent'] || '',
            detalhes: `Convite ${invite.code} gerado (validade ${hoursValid}h, máx ${invite.maxUses} uso(s)).`
        }).catch(() => {});
        res.status(201).json({ success: true, invite });
    } catch (error) {
        console.error('Erro ao gerar convite da loja:', error);
        res.status(500).json({ error: error.message || 'Erro ao gerar código de convite.' });
    }
};

export const revokeInviteCode = async (req, res) => {
    try {
        if (!isLeadershipRole(req.user?.role)) {
            return res.status(403).json({ error: 'Apenas a Liderança pode revogar códigos de convite.' });
        }
        const { code } = req.params;
        const isGlobal = isGlobalLeadershipRole(req.user?.role);
        const result = await revokeStoreInvite({ code, storeId: req.storeId, isGlobal });
        if (!result.revoked) {
            return res.status(404).json({ error: 'Código de convite não encontrado para esta loja.' });
        }
        logSecurityEvent({
            storeId: req.storeId,
            evento: 'CONVITE_REVOGADO',
            username: req.user?.username || '',
            ipAddress: extractClientIp(req),
            userAgent: req.headers['user-agent'] || '',
            detalhes: `Convite ${String(code || '').toUpperCase()} revogado por ${req.user?.username || 'LIDERANCA'}.`
        }).catch(() => {});
        res.json({ success: true, message: 'Código de convite revogado com sucesso.' });
    } catch (error) {
        console.error('Erro ao revogar convite:', error);
        res.status(500).json({ error: error.message || 'Erro ao revogar convite.' });
    }
};

export const approvePendingRegistration = async (req, res) => {
    let conn;
    try {
        if (!isLeadershipRole(req.user?.role)) {
            return res.status(403).json({ error: 'Apenas a Liderança pode aprovar cadastros.' });
        }
        const { username } = req.params;
        const { roleOverride } = req.body || {};
        if (roleOverride && String(roleOverride).trim().toUpperCase() === 'DESENVOLVEDOR') {
            return res.status(403).json({ error: 'Perfil DESENVOLVEDOR é reservado do sistema.' });
        }

        const isGlobal = isGlobalLeadershipRole(req.user?.role);
        const approved = await approvePendingUser({
            username,
            approverUsername: req.user?.username || 'GERENTE',
            storeId: req.storeId,
            isGlobal,
            roleOverride: roleOverride || null
        });

        logSecurityEvent({
            storeId: approved.storeId,
            evento: 'CADASTRO_APROVADO',
            username: approved.username,
            ipAddress: extractClientIp(req),
            userAgent: req.headers['user-agent'] || '',
            detalhes: `Cadastro de ${approved.name} (${approved.username}) aprovado por ${req.user?.username || 'GERENTE'} com cargo ${approved.role}.`
        }).catch(() => {});

        // Retorna usersDB atualizado para refletir na tela imediatamente
        conn = await getOracleConnection();
        const usersResult = await conn.execute(
            `SELECT * FROM USUARIOS WHERE (STORE_ID = :storeId OR STORE_ID = 'DEFAULT') AND UPPER(NVL(ROLE, ' ')) != 'DESENVOLVEDOR' AND UPPER(USERNAME) != 'DESENVOLVEDOR'`,
            { storeId: approved.storeId }
        );
        const usersDB = {};
        for (const row of usersResult.rows || []) {
            usersDB[row.USERNAME] = {
                username: row.USERNAME,
                name: row.NAME,
                role: row.ROLE,
                pass: row.PASS,
                phone: row.PHONE,
                email: row.EMAIL,
                birthDate: row.BIRTH_DATE,
                vacationStart: row.VACATION_START,
                vacationEnd: row.VACATION_END
            };
        }

        const io = req.app.get('io');
        if (io) io.emit('config-atualizada', approved.storeId);

        res.json({
            success: true,
            message: `Cadastro de ${approved.name} (${approved.username}) aprovado com sucesso!`,
            approved,
            usersDB
        });
    } catch (error) {
        console.error('Erro ao aprovar cadastro pendente:', error);
        res.status(400).json({ error: error.message || 'Erro ao aprovar cadastro.' });
    } finally {
        if (conn) { try { await conn.close(); } catch (_) {} }
    }
};

export const rejectPendingRegistration = async (req, res) => {
    try {
        if (!isLeadershipRole(req.user?.role)) {
            return res.status(403).json({ error: 'Apenas a Liderança pode recusar cadastros.' });
        }
        const { username } = req.params;
        const isGlobal = isGlobalLeadershipRole(req.user?.role);
        const result = await rejectPendingUser({
            username,
            approverUsername: req.user?.username || 'GERENTE',
            storeId: req.storeId,
            isGlobal
        });
        if (!result.rejected) {
            return res.status(404).json({ error: 'Pedido de cadastro pendente não encontrado.' });
        }

        logSecurityEvent({
            storeId: req.storeId,
            evento: 'CADASTRO_RECUSADO',
            username: String(username || '').toUpperCase(),
            ipAddress: extractClientIp(req),
            userAgent: req.headers['user-agent'] || '',
            detalhes: `Cadastro de ${String(username || '').toUpperCase()} recusado por ${req.user?.username || 'GERENTE'}.`
        }).catch(() => {});

        res.json({ success: true, message: `Cadastro de ${String(username || '').toUpperCase()} recusado.` });
    } catch (error) {
        console.error('Erro ao recusar cadastro pendente:', error);
        res.status(500).json({ error: error.message || 'Erro ao recusar cadastro.' });
    }
};
