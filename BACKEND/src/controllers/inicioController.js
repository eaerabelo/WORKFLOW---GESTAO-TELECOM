import oracledb from 'oracledb';
import { getOracleConnection } from '../config/oracle.js';
import { findStore, resolveCanonicalStoreId } from '../config/stores.js';
import {
    INICIO_CATEGORIES,
    INICIO_SECTIONS_CATALOG,
    evaluateRolePermissions,
    getAuthorizedSectionsForRole,
    getSaoPauloDateContext
} from '../data/inicioData.js';

const MONTH_NAMES_PT = {
    '01': 'Janeiro',
    '02': 'Fevereiro',
    '03': 'Março',
    '04': 'Abril',
    '05': 'Maio',
    '06': 'Junho',
    '07': 'Julho',
    '08': 'Agosto',
    '09': 'Setembro',
    '10': 'Outubro',
    '11': 'Novembro',
    '12': 'Dezembro'
};

const normalizeSaleIsoDate = (rawDate) => {
    if (!rawDate || typeof rawDate !== 'string') return '';
    const trimmed = rawDate.trim();
    if (trimmed.includes('/')) {
        const parts = trimmed.split('/');
        if (parts.length === 3) {
            const yr = parts[2].length === 2 ? `20${parts[2]}` : parts[2].slice(0, 4);
            return `${yr}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
    }
    if (trimmed.includes('-')) return trimmed.slice(0, 10);
    return '';
};

const parseBirthDayMonth = (rawBirthDate) => {
    if (!rawBirthDate || typeof rawBirthDate !== 'string') return null;
    const trimmed = rawBirthDate.trim();
    let day = 0;
    let month = 0;

    if (trimmed.includes('-')) {
        const parts = trimmed.split('-');
        if (parts.length >= 3) {
            month = Number(parts[1]);
            day = Number(parts[2].slice(0, 2));
        }
    } else if (trimmed.includes('/')) {
        const parts = trimmed.split('/');
        if (parts.length >= 2) {
            day = Number(parts[0]);
            month = Number(parts[1]);
        }
    }

    if (!Number.isInteger(day) || !Number.isInteger(month) || day < 1 || day > 31 || month < 1 || month > 12) {
        return null;
    }
    return {
        day,
        month,
        dayMonth: `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`
    };
};

const isResidentialProduct = (produto) => {
    const p = String(produto || '').toUpperCase();
    return (
        p.includes('FIBRA') ||
        p.includes('TV') ||
        p.includes('SOUNDBOX') ||
        p.includes('FIXO') ||
        p.includes('RESIDENCIAL') ||
        p.includes('MESH') ||
        p.includes('PONTO ADICIONAL')
    );
};

const isMovelGrossProduct = (produto, produtoBase) => {
    const p = String(produto || '').toUpperCase();
    const pb = String(produtoBase || produto || '').toUpperCase();
    if (isResidentialProduct(pb)) return false;
    return (
        p.includes('POS') ||
        p.includes('PÓS') ||
        p.includes('CONTROLE') ||
        p.includes('DEPENDENTE') ||
        p.includes('FLEX') ||
        p.includes('BANDA LARGA') ||
        pb === 'BL' ||
        pb === 'PME'
    );
};

// ============================================================================
// GET /api/inicio
// Endpoint autenticado via JWT que retorna dados do colaborador, unidade,
// ritmo da meta diária, aniversariantes do mês e catálogo autorizado de seções.
// ============================================================================
export const getInicioOverview = async (req, res) => {
    const jwtUsername = String(req.user?.username || '').trim().toUpperCase();
    const jwtRole = String(req.user?.role || 'VENDEDOR').trim().toUpperCase();
    const rawStoreId = req.storeId || req.query?.storeId || req.user?.storeId || 'uniao_osasco';
    const storeId = resolveCanonicalStoreId(rawStoreId);

    if (!jwtUsername) {
        return res.status(401).json({ error: 'Identidade do colaborador não encontrada no token JWT.' });
    }

    let conn;
    try {
        conn = await getOracleConnection();
        const dateCtx = getSaoPauloDateContext();
        const [yearStr, monthStr] = dateCtx.isoMonth.split('-');
        const currentMonthNum = Number(monthStr);
        const currentMonthName = MONTH_NAMES_PT[monthStr] || monthStr;

        // 1. Consulta colaboradores da unidade + usuário autenticado em USUARIOS
        let dbUser = {};
        let storeUsersRows = [];
        try {
            const userRes = await conn.execute(
                `SELECT USERNAME, NAME, ROLE, EMAIL, PHONE, BIRTH_DATE, STORE_ID
                 FROM USUARIOS
                 WHERE STORE_ID = :s OR UPPER(USERNAME) = :u`,
                { s: storeId, u: jwtUsername },
                { outFormat: oracledb.OUT_FORMAT_OBJECT }
            );
            for (const row of userRes.rows || []) {
                const rowUserUpper = String(row.USERNAME || '').trim().toUpperCase();
                if (rowUserUpper === jwtUsername) {
                    dbUser = row;
                }
                if (
                    String(row.STORE_ID || '').trim() === storeId &&
                    rowUserUpper !== 'DESENVOLVEDOR' &&
                    !['DESENVOLVEDOR', 'SUSPENDER'].includes(String(row.ROLE || '').trim().toUpperCase())
                ) {
                    storeUsersRows.push(row);
                }
            }
        } catch (uErr) {
            console.warn('⚠️ [INICIO] Falha parcial ao consultar USUARIOS:', uErr.message);
        }

        // 2. Consulta CONFIGURACOES da unidade (perfis, favoritos, metas, usuários locais)
        let configObj = {};
        try {
            const cfgRes = await conn.execute(
                `SELECT DOCUMENT_DATA FROM CONFIGURACOES WHERE STORE_ID = :s`,
                { s: storeId },
                { fetchInfo: { DOCUMENT_DATA: { type: oracledb.STRING } } }
            );
            if (cfgRes.rows && cfgRes.rows.length > 0 && cfgRes.rows[0].DOCUMENT_DATA) {
                configObj = JSON.parse(cfgRes.rows[0].DOCUMENT_DATA);
            }
        } catch (cErr) {
            console.warn('⚠️ [INICIO] Falha parcial ao consultar CONFIGURACOES:', cErr.message);
        }

        const profilesDB = configObj.profilesDB || {};
        const usersConfigDB = configObj.usersDB || {};
        const goalsDB = configObj.goalsDB || {};
        const activeMetas = goalsDB[dateCtx.isoMonth] || {};

        const savedProfile = profilesDB[jwtUsername] || {};
        const cfgUser =
            usersConfigDB[jwtUsername] ||
            Object.values(usersConfigDB).find((u) => String(u?.username || '').trim().toUpperCase() === jwtUsername) ||
            {};

        const effectiveRole = String(dbUser.ROLE || cfgUser.role || jwtRole || 'VENDEDOR').trim().toUpperCase();
        const effectiveName = String(
            dbUser.NAME || savedProfile.name || cfgUser.name || jwtUsername
        ).trim();
        const firstName = effectiveName.split(/\s+/)[0] || effectiveName;
        const photoUrl = String(savedProfile.photoUrl || cfgUser.photoUrl || '').trim();
        const specialty = String(savedProfile.specialty || '').trim();
        const favoriteTabs = Array.isArray(savedProfile.favoriteTabs)
            ? savedProfile.favoriteTabs.filter((t) => typeof t === 'string')
            : [];

        const perms = evaluateRolePermissions(effectiveRole);
        const storeMeta = findStore(storeId) || {
            id: storeId,
            name: String(storeId).replace(/_/g, ' ').toUpperCase(),
            code: '-',
            sap: '-'
        };

        // 3. Consolida colaboradores da loja para contagem de vendedores (metas) e Aniversariantes do Mês
        const mergedTeamMap = new Map();
        storeUsersRows.forEach((row) => {
            const uKey = String(row.USERNAME || '').trim().toUpperCase();
            if (!uKey) return;
            const prof = profilesDB[uKey] || profilesDB[row.USERNAME] || {};
            const cfgU = usersConfigDB[uKey] || usersConfigDB[row.USERNAME] || {};
            mergedTeamMap.set(uKey, {
                username: uKey,
                name: String(row.NAME || prof.name || cfgU.name || uKey).trim(),
                role: String(row.ROLE || cfgU.role || 'COLABORADOR').trim().toUpperCase(),
                birthDate: String(prof.birthDate || row.BIRTH_DATE || cfgU.birthDate || '').trim(),
                photoUrl: String(prof.photoUrl || cfgU.photoUrl || '').trim()
            });
        });

        Object.entries(usersConfigDB).forEach(([rawKey, uVal]) => {
            if (!uVal || typeof uVal !== 'object') return;
            const uKey = String(uVal.username || rawKey || '').trim().toUpperCase();
            const roleUpper = String(uVal.role || 'VENDEDOR').trim().toUpperCase();
            if (!uKey || uKey === 'DESENVOLVEDOR' || roleUpper === 'DESENVOLVEDOR' || roleUpper === 'SUSPENDER') return;
            if (!mergedTeamMap.has(uKey)) {
                const prof = profilesDB[uKey] || {};
                mergedTeamMap.set(uKey, {
                    username: uKey,
                    name: String(uVal.name || prof.name || uKey).trim(),
                    role: roleUpper,
                    birthDate: String(prof.birthDate || uVal.birthDate || '').trim(),
                    photoUrl: String(prof.photoUrl || uVal.photoUrl || '').trim()
                });
            }
        });

        const teamList = Array.from(mergedTeamMap.values());
        const activeSellersCount = Math.max(
            1,
            teamList.filter((u) => !u.role || u.role === 'VENDEDOR' || u.role.includes('VENDEDOR')).length
        );

        const aniversariantesLista = teamList
            .map((member) => {
                const parsed = parseBirthDayMonth(member.birthDate);
                if (!parsed || parsed.month !== currentMonthNum) return null;
                const nameParts = member.name.split(/\s+/).filter(Boolean);
                const shortName =
                    nameParts.length > 1
                        ? `${nameParts[0]} ${nameParts[nameParts.length - 1]}`
                        : member.name;
                return {
                    username: member.username,
                    name: member.name,
                    shortName,
                    role: member.role,
                    photoUrl: member.photoUrl,
                    day: parsed.day,
                    dayMonth: parsed.dayMonth,
                    isToday: parsed.day === dateCtx.dayNumber,
                    daysUntil: parsed.day >= dateCtx.dayNumber ? parsed.day - dateCtx.dayNumber : null
                };
            })
            .filter(Boolean)
            .sort((a, b) => {
                if (a.isToday !== b.isToday) return a.isToday ? -1 : 1;
                return a.day - b.day;
            });

        // 4. Resumo operacional & Ritmo da Meta Diária (Pacing do Dia) respeitando sigilo
        let vendasHoje = 0;
        let vendasMes = 0;
        let urPendentes = 0;
        let campanhasAtivas = 0;
        let materiaisGeek = 0;

        let receitaHoje = 0;
        let grossMovelHoje = 0;
        let residencialHoje = 0;

        try {
            const salesRes = await conn.execute(
                `SELECT DOCUMENT_DATA FROM VENDAS WHERE STORE_ID = :s`,
                { s: storeId },
                { fetchInfo: { DOCUMENT_DATA: { type: oracledb.STRING } } }
            );

            const sellerUpper = effectiveName.toUpperCase();
            const previousNamesUpper = new Set(
                (Array.isArray(savedProfile.previousNames) ? savedProfile.previousNames : [])
                    .map((n) => String(n || '').trim().toUpperCase())
                    .filter(Boolean)
            );

            for (const row of salesRes.rows || []) {
                if (!row?.DOCUMENT_DATA) continue;
                let sale;
                try {
                    sale = JSON.parse(row.DOCUMENT_DATA);
                } catch (_) {
                    continue;
                }
                if (!sale) continue;

                // Sigilo estrito: Vendedor enxerga exclusivamente suas próprias vendas
                if (perms.isVendedor) {
                    const saleUserUpper = String(sale.vendedorUsername || '').trim().toUpperCase();
                    const saleVendedorUpper = String(sale.vendedor || '').trim().toUpperCase();
                    const matchesByUsername = saleUserUpper && saleUserUpper === jwtUsername;
                    const matchesByName =
                        saleVendedorUpper === sellerUpper || previousNamesUpper.has(saleVendedorUpper);
                    if (!matchesByUsername && !matchesByName) continue;
                }

                const isoSaleDate = normalizeSaleIsoDate(sale.data);
                const qty = sale.qtda === 0 || sale.qtda === '0' ? 0 : (Number(sale.qtda) || 1);
                const rec = Number(sale.comissao !== undefined ? sale.comissao : sale.receita) || 0;
                const prod = sale.produto || '';
                const prodBase = sale.produtoBase || sale.produto || '';

                if (isoSaleDate === dateCtx.isoDate) {
                    vendasHoje += qty;
                    receitaHoje += rec;
                    if (isResidentialProduct(prodBase)) {
                        residencialHoje += qty;
                    } else if (isMovelGrossProduct(prod, prodBase)) {
                        grossMovelHoje += qty;
                    }
                }
                if (isoSaleDate.startsWith(dateCtx.isoMonth)) {
                    vendasMes += qty;
                    if (isResidentialProduct(prodBase)) {
                        const st = String(sale.statusUr || 'PENDENTE').trim().toUpperCase();
                        if (st !== 'CONECTADO' && st !== 'INSTALADO' && st !== 'CANCELADO') {
                            urPendentes += 1;
                        }
                    }
                }
            }
        } catch (sErr) {
            console.warn('⚠️ [INICIO] Falha parcial ao computar VENDAS:', sErr.message);
        }

        // Cálculo da Meta Diária (Individual para Vendedor | Unidade para Gestão)
        const daysInMonth = new Date(Number(yearStr), Number(monthStr), 0).getDate() || 30;
        const duMovel = Math.max(1, Number(activeMetas.diasUteisMovel) || daysInMonth);
        const duFibra = Math.max(1, Number(activeMetas.diasUteisFibra) || daysInMonth);

        const rawStoreReceita = Number(activeMetas.receita) || 0;
        const rawStoreGrossMovel =
            Number(activeMetas.posTotal) ||
            (Number(activeMetas.posPago) || 0) + (Number(activeMetas.controle) || 0);
        const rawStoreResidencial =
            (Number(activeMetas.fibra) || 0) + (Number(activeMetas.tv) || 0);

        const divisorSellers = perms.isVendedor ? activeSellersCount : 1;

        const metaReceitaDia = rawStoreReceita > 0
            ? Number(((rawStoreReceita / divisorSellers) / duMovel).toFixed(2))
            : 0;
        const metaGrossMovelDia = rawStoreGrossMovel > 0
            ? Math.ceil(Math.ceil(rawStoreGrossMovel / divisorSellers) / duMovel)
            : 0;
        const metaResidencialDia = rawStoreResidencial > 0
            ? Math.ceil(Math.ceil(rawStoreResidencial / divisorSellers) / duFibra)
            : 0;

        const hasMetaConfigurada =
            metaReceitaDia > 0 || metaGrossMovelDia > 0 || metaResidencialDia > 0;

        const ritmoDiario = {
            escopo: perms.isVendedor ? 'INDIVIDUAL' : 'UNIDADE',
            hasMetaConfigurada,
            receita: {
                realizado: Number(receitaHoje.toFixed(2)),
                meta: metaReceitaDia,
                falta: Number(Math.max(0, metaReceitaDia - receitaHoje).toFixed(2)),
                percentual: metaReceitaDia > 0 ? Math.min(999, Math.round((receitaHoje / metaReceitaDia) * 100)) : 0
            },
            grossMovel: {
                realizado: grossMovelHoje,
                meta: metaGrossMovelDia,
                falta: Math.max(0, metaGrossMovelDia - grossMovelHoje),
                percentual: metaGrossMovelDia > 0 ? Math.min(999, Math.round((grossMovelHoje / metaGrossMovelDia) * 100)) : 0
            },
            residencial: {
                realizado: residencialHoje,
                meta: metaResidencialDia,
                falta: Math.max(0, metaResidencialDia - residencialHoje),
                percentual: metaResidencialDia > 0 ? Math.min(999, Math.round((residencialHoje / metaResidencialDia) * 100)) : 0
            }
        };

        try {
            const campRes = await conn.execute(
                `SELECT DOCUMENT_DATA FROM CAMPANHAS WHERE STORE_ID = :s`,
                { s: storeId },
                { fetchInfo: { DOCUMENT_DATA: { type: oracledb.STRING } } }
            );
            for (const row of campRes.rows || []) {
                if (!row?.DOCUMENT_DATA) continue;
                try {
                    const camp = JSON.parse(row.DOCUMENT_DATA);
                    if (camp && String(camp.status || '').toUpperCase() === 'ATIVA') {
                        if (!camp.dataFim || camp.dataFim >= dateCtx.isoDate) {
                            campanhasAtivas += 1;
                        }
                    }
                } catch (_) {}
            }
        } catch (campErr) {
            console.warn('⚠️ [INICIO] Falha parcial ao computar CAMPANHAS:', campErr.message);
        }

        try {
            const geekRes = await conn.execute(
                `SELECT COUNT(*) AS TOTAL FROM GEEK_DOCS WHERE STORE_ID = :s`,
                { s: storeId },
                { outFormat: oracledb.OUT_FORMAT_OBJECT }
            );
            if (geekRes.rows && geekRes.rows[0]) {
                materiaisGeek = Number(geekRes.rows[0].TOTAL) || 0;
            }
        } catch (gErr) {
            console.warn('⚠️ [INICIO] Falha parcial ao computar GEEK_DOCS:', gErr.message);
        }

        // 5. Monta catálogo autorizado de caixinhas com status de favorito e indicadores
        const authorizedSections = getAuthorizedSectionsForRole(effectiveRole).map((sec) => {
            let badgeText = '';
            let badgeTone = 'neutral';

            if (sec.tab === 'VENDA' && vendasHoje > 0) {
                badgeText = `${vendasHoje} hoje`;
                badgeTone = 'brand';
            } else if (sec.tab === 'UR-RESIDENCIAL' && urPendentes > 0) {
                badgeText = `${urPendentes} pend.`;
                badgeTone = 'warning';
            } else if (sec.tab === 'CAMPANHAS' && campanhasAtivas > 0) {
                badgeText = `${campanhasAtivas} ${campanhasAtivas === 1 ? 'ativa' : 'ativas'}`;
                badgeTone = 'brand';
            } else if (sec.tab === 'GEEK' && materiaisGeek > 0) {
                badgeText = `${materiaisGeek} itens`;
                badgeTone = 'neutral';
            }

            return {
                ...sec,
                isFavorite: favoriteTabs.includes(sec.tab),
                badgeText,
                badgeTone
            };
        });

        return res.json({
            success: true,
            timestamp: new Date().toISOString(),
            colaborador: {
                username: jwtUsername,
                name: effectiveName,
                firstName,
                role: effectiveRole,
                email: String(dbUser.EMAIL || savedProfile.email || '').trim(),
                photoUrl,
                specialty,
                favoriteTabs
            },
            loja: {
                id: storeMeta.id,
                name: storeMeta.name,
                code: storeMeta.code || '',
                sap: storeMeta.sap || ''
            },
            contexto: dateCtx,
            resumo: {
                escopoVisao: perms.isVendedor ? 'INDIVIDUAL' : 'UNIDADE',
                vendasHoje,
                vendasMes,
                urPendentes,
                campanhasAtivas,
                materiaisGeek,
                totalModulosLiberados: authorizedSections.length
            },
            ritmoDiario,
            aniversariantes: {
                mesNome: currentMonthName,
                lista: aniversariantesLista
            },
            categorias: INICIO_CATEGORIES,
            secoes: authorizedSections
        });
    } catch (error) {
        console.error('Erro em getInicioOverview:', error);
        return res.status(500).json({ error: 'Erro ao carregar os dados da seção Início.' });
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
};

// ============================================================================
// POST /api/inicio/favoritos
// Permite fixar/desafixar caixinhas de acesso rápido do colaborador via JWT.
// ============================================================================
export const toggleInicioFavorito = async (req, res) => {
    const jwtUsername = String(req.user?.username || '').trim().toUpperCase();
    const rawStoreId = req.storeId || req.body?.storeId || req.user?.storeId || 'uniao_osasco';
    const storeId = resolveCanonicalStoreId(rawStoreId);
    const targetTab = String(req.body?.tab || '').trim();

    if (!jwtUsername) {
        return res.status(401).json({ error: 'Colaborador não autenticado.' });
    }
    if (!targetTab || !INICIO_SECTIONS_CATALOG.some((s) => s.tab === targetTab)) {
        return res.status(400).json({ error: 'Seção inválida para favoritar.' });
    }

    let conn;
    try {
        conn = await getOracleConnection();

        const cfgRes = await conn.execute(
            `SELECT DOCUMENT_DATA FROM CONFIGURACOES WHERE STORE_ID = :s`,
            { s: storeId },
            { fetchInfo: { DOCUMENT_DATA: { type: oracledb.STRING } } }
        );

        let configObj = {};
        if (cfgRes.rows && cfgRes.rows.length > 0 && cfgRes.rows[0].DOCUMENT_DATA) {
            try {
                configObj = JSON.parse(cfgRes.rows[0].DOCUMENT_DATA);
            } catch (_) {
                configObj = {};
            }
        }

        if (!configObj.profilesDB) configObj.profilesDB = {};
        const prevProfile = configObj.profilesDB[jwtUsername] || {};
        const currentFavs = Array.isArray(prevProfile.favoriteTabs)
            ? prevProfile.favoriteTabs.filter((t) => typeof t === 'string')
            : [];

        const nextFavs = currentFavs.includes(targetTab)
            ? currentFavs.filter((t) => t !== targetTab)
            : [...currentFavs, targetTab];

        configObj.profilesDB[jwtUsername] = {
            ...prevProfile,
            favoriteTabs: nextFavs,
            updatedAt: new Date().toISOString()
        };

        await conn.execute(
            `MERGE INTO CONFIGURACOES c
             USING (SELECT :s AS STORE_ID FROM dual) src
             ON (c.STORE_ID = src.STORE_ID)
             WHEN MATCHED THEN
               UPDATE SET c.DOCUMENT_DATA = :doc
             WHEN NOT MATCHED THEN
               INSERT (ID, STORE_ID, DOCUMENT_DATA) VALUES ('config', :s, :doc)`,
            {
                s: storeId,
                doc: { type: oracledb.CLOB, dir: oracledb.BIND_IN, val: JSON.stringify(configObj) }
            },
            { autoCommit: true }
        );

        return res.json({
            success: true,
            tab: targetTab,
            isFavorite: nextFavs.includes(targetTab),
            favoriteTabs: nextFavs
        });
    } catch (error) {
        console.error('Erro em toggleInicioFavorito:', error);
        return res.status(500).json({ error: 'Não foi possível atualizar os atalhos fixados.' });
    } finally {
        if (conn) {
            try { await conn.close(); } catch (_) {}
        }
    }
};
