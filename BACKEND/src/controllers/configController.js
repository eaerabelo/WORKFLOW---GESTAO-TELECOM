import oracledb from 'oracledb';
import { getOracleConnection } from '../config/oracle.js';
import { findStore, resolveCanonicalStoreId } from '../config/stores.js';
import { broadcastPush } from '../services/webPushService.js';
// O QUE FAZ : Busca as configuracoes na tabela CONFIGURACOES e os usuarios na tabela USUARIOS
export const getConfig = async (req, res) => {
    let conn;
    try {
        const storeId = resolveCanonicalStoreId(req.query.storeId);
        
        conn = await getOracleConnection();
        const result = await conn.execute(`SELECT DOCUMENT_DATA FROM CONFIGURACOES WHERE STORE_ID = :storeId`, { storeId });
        
        let configData = {};
        if (result.rows.length > 0) {
            configData = JSON.parse(result.rows[0].DOCUMENT_DATA);
        }

        // Buscar usuários reais da tabela SQL USUARIOS (ocultando completamente o perfil invisível DESENVOLVEDOR)
        const usersResult = await conn.execute(
            `SELECT * FROM USUARIOS WHERE (STORE_ID = :storeId OR STORE_ID = 'DEFAULT') AND UPPER(NVL(ROLE, ' ')) != 'DESENVOLVEDOR' AND UPPER(USERNAME) != 'DESENVOLVEDOR'`,
            { storeId }
        );
        
        let usersDB = {};
        const today = new Date();

        for (let row of usersResult.rows) {
            let user = {
                username: row.USERNAME,
                name: row.NAME,
                role: row.ROLE,
                phone: row.PHONE,
                email: row.EMAIL,
                birthDate: row.BIRTH_DATE,
                vacationStart: row.VACATION_START,
                vacationEnd: row.VACATION_END
            };

            // Lógica de Férias (Bloqueio Dinâmico)
            if (user.vacationStart && user.vacationEnd) {
                const start = new Date(user.vacationStart + 'T00:00:00');
                const end = new Date(user.vacationEnd + 'T23:59:59');
                user.onVacation = (today >= start && today <= end);
            } else {
                user.onVacation = false;
            }

            // Mesclar preferências do usuário, se existirem no configData (lookup case-insensitive)
            if (configData && configData.userPreferences) {
                const upperKey = String(row.USERNAME || '').toUpperCase();
                const prefs =
                    configData.userPreferences[row.USERNAME] ||
                    configData.userPreferences[upperKey] ||
                    Object.entries(configData.userPreferences).find(([k]) => String(k).toUpperCase() === upperKey)?.[1];
                if (prefs) {
                    if (prefs.viewedCampanhas) user.viewedCampanhas = prefs.viewedCampanhas;
                    if (prefs.viewedGeekDocs) user.viewedGeekDocs = prefs.viewedGeekDocs;
                    if (prefs.lastSeenUpdateVersion) user.lastSeenUpdateVersion = prefs.lastSeenUpdateVersion;
                }
            }

            // Mesclar foto e destaque do perfil (profilesDB)
            if (configData && configData.profilesDB) {
                const prof = configData.profilesDB[row.USERNAME] || configData.profilesDB[String(row.USERNAME || '').toUpperCase()];
                if (prof) {
                    if (prof.photoUrl) user.photoUrl = prof.photoUrl;
                    if (prof.customHighlight) user.customHighlight = prof.customHighlight;
                }
            }

            usersDB[row.USERNAME] = user;
        }

        configData.usersDB = usersDB;
        res.json(configData);
    } catch (error) {
        console.error("Erro ao buscar configuracoes:", error);
        res.status(500).json({ error: error.message });
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
};

// O QUE FAZ : Sincroniza as configuracoes na tabela CONFIGURACOES (Ignorando usersDB)
export const syncConfig = async (req, res) => {
    let conn;
    try {
        const { storeId: rawStoreId, configData } = req.body;
        const storeId = resolveCanonicalStoreId(rawStoreId);

        if (!storeId || !configData) {
            return res.status(400).json({ error: 'Faltam dados: storeId ou configData' });
        }

        // Extrai apenas preferências realmente preenchidas antes de deletar usersDB
        const incomingUserPrefs = {};
        if (configData.usersDB) {
            for (const [username, userData] of Object.entries(configData.usersDB)) {
                if (!userData || typeof userData !== 'object') continue;
                const upperKey = String(username || '').toUpperCase();
                if (!upperKey) continue;
                const extracted = {};
                if (userData.viewedCampanhas && Object.keys(userData.viewedCampanhas).length > 0) {
                    extracted.viewedCampanhas = userData.viewedCampanhas;
                }
                if (userData.viewedGeekDocs && Object.keys(userData.viewedGeekDocs).length > 0) {
                    extracted.viewedGeekDocs = userData.viewedGeekDocs;
                }
                if (userData.lastSeenUpdateVersion) {
                    extracted.lastSeenUpdateVersion = userData.lastSeenUpdateVersion;
                }
                if (Object.keys(extracted).length > 0) {
                    incomingUserPrefs[upperKey] = extracted;
                }
            }
            delete configData.usersDB;
        }

        conn = await getOracleConnection();

        // Preserva profilesDB, customArgumentacoes, ideiasScripts e faz merge profundo de userPreferences sem apagar dados de outros usuários
        const existingRes = await conn.execute(
            `SELECT DOCUMENT_DATA FROM CONFIGURACOES WHERE STORE_ID = :storeId`,
            { storeId }
        );
        const mergedUserPreferences = {};
        let parsedExistingDoc = null;
        if (existingRes.rows.length > 0 && existingRes.rows[0].DOCUMENT_DATA) {
            try {
                const existingDoc = JSON.parse(existingRes.rows[0].DOCUMENT_DATA);
                parsedExistingDoc = existingDoc;
                if (existingDoc.profilesDB && !configData.profilesDB) {
                    configData.profilesDB = existingDoc.profilesDB;
                }
                if (existingDoc.customArgumentacoes && !configData.customArgumentacoes) {
                    configData.customArgumentacoes = existingDoc.customArgumentacoes;
                }
                if (existingDoc.ideiasScripts && !configData.ideiasScripts) {
                    configData.ideiasScripts = existingDoc.ideiasScripts;
                }
                if (existingDoc.retencaoData && !configData.retencaoData) {
                    configData.retencaoData = existingDoc.retencaoData;
                }
                if (existingDoc.simcardSellerTabs && !configData.simcardSellerTabs) {
                    configData.simcardSellerTabs = existingDoc.simcardSellerTabs;
                }
                if (existingDoc.userPreferences && typeof existingDoc.userPreferences === 'object') {
                    for (const [k, v] of Object.entries(existingDoc.userPreferences)) {
                        const upperKey = String(k || '').toUpperCase();
                        if (!upperKey || !v || typeof v !== 'object') continue;
                        mergedUserPreferences[upperKey] = {
                            ...(mergedUserPreferences[upperKey] || {}),
                            ...v
                        };
                    }
                }
            } catch (e) {
                console.error("Erro ao mesclar config existente:", e);
            }
        }

        // Mescla preferências enviadas por campo (nunca apaga lastSeenUpdateVersion/viewed existentes com objeto vazio)
        for (const [upperKey, incoming] of Object.entries(incomingUserPrefs)) {
            const current = mergedUserPreferences[upperKey] || {};
            mergedUserPreferences[upperKey] = {
                ...current,
                ...(incoming.lastSeenUpdateVersion ? { lastSeenUpdateVersion: incoming.lastSeenUpdateVersion } : {}),
                ...(incoming.viewedCampanhas ? { viewedCampanhas: { ...(current.viewedCampanhas || {}), ...incoming.viewedCampanhas } } : {}),
                ...(incoming.viewedGeekDocs ? { viewedGeekDocs: { ...(current.viewedGeekDocs || {}), ...incoming.viewedGeekDocs } } : {})
            };
        }
        configData.userPreferences = mergedUserPreferences;

        // Garante que o bloco oficial storeInfo (id, name, code, sap) seja sempre preservado na loja
        const officialStore = findStore(storeId);
        if (officialStore) {
            configData.storeInfo = {
                id: officialStore.id,
                name: officialStore.name,
                code: officialStore.code,
                sap: officialStore.sap
            };
        }

        const docString = JSON.stringify(configData);
        await conn.execute(
            `MERGE INTO CONFIGURACOES c
            USING (SELECT :storeId AS STORE_ID FROM DUAL) src
            ON (c.STORE_ID = src.STORE_ID)
            WHEN MATCHED THEN
                UPDATE SET DOCUMENT_DATA = :docUpdate
            WHEN NOT MATCHED THEN
                INSERT (ID, STORE_ID, DOCUMENT_DATA) VALUES ('config', :storeId, :docInsert)`,
            {
                storeId: storeId,
                docUpdate: { val: docString, type: oracledb.CLOB },
                docInsert: { val: docString, type: oracledb.CLOB }
            },
            { autoCommit: true }
        );

        // O QUE FAZ : Emite um evento para atualizar as configuracoes
        const io = req.app.get('io');
        if (io) io.emit('config-atualizada', storeId);

        // Espelha em 2º plano (Web Push) quando a Gestão atualiza Metas ou Tabela de Preços
        try {
            if (parsedExistingDoc) {
                const prevGoals = parsedExistingDoc.goalsDB || {};
                const nextGoals = configData.goalsDB || {};
                const updatedGoalMonth = Object.keys(nextGoals).find((m) => {
                    const nextTs = Number(nextGoals[m]?.lastUpdated || 0);
                    const prevTs = Number(prevGoals[m]?.lastUpdated || 0);
                    return nextTs > 0 && nextTs > prevTs;
                });
                if (updatedGoalMonth) {
                    broadcastPush({
                        storeId,
                        payload: {
                            title: 'Novas Metas Definidas!',
                            body: 'O espelho de metas para o mês foi atualizado pela Gestão.',
                            tag: `metas-${nextGoals[updatedGoalMonth].lastUpdated}`,
                            url: '/',
                            targetTab: 'GESTÃO'
                        }
                    }).catch(() => {});
                }

                const nextPricingTs = Number(configData.pricingData?.lastUpdated || 0);
                const prevPricingTs = Number(parsedExistingDoc.pricingData?.lastUpdated || 0);
                if (nextPricingTs > 0 && nextPricingTs > prevPricingTs) {
                    broadcastPush({
                        storeId,
                        payload: {
                            title: 'Tabela de Preços Atualizada!',
                            body: 'Os planos e valores foram atualizados pela Gestão.',
                            tag: `pricing-${nextPricingTs}`,
                            url: '/',
                            targetTab: 'VENDA'
                        }
                    }).catch(() => {});
                }
            }
        } catch (_) {}
       
        res.json({ success: true, message: 'Configuracoes sincronizadas na Oracle!' });
    } catch (error) {
        console.error("Erro ao sincronizar config:", error);
        res.status(500).json({ error: error.message });
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
};
