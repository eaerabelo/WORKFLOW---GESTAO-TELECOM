// ============================================================================
// ARQUITETURA FRONTEND DA SEÇÃO PRINCIPAL "INÍCIO"
// Camada dedicada de contratos REST, autenticação JWT (Bearer + Cookie),
// cache de sessão por colaborador/unidade e fallback resiliente de módulos.
// ============================================================================

import { API_URL, authFetch, handleResponse, getActiveStoreId, getAuthToken } from './api.js';
import { getCurrentStoreName, getCurrentStoreCode } from '../utils/stores.js';

export const INICIO_ENDPOINTS = {
    OVERVIEW: '/api/inicio',
    FAVORITOS: '/api/inicio/favoritos'
};

export const FALLBACK_CATEGORIES = [
    { id: 'TODOS', label: 'Todos os Módulos' },
    { id: 'FAVORITOS', label: 'Fixados' },
    { id: 'COMERCIAL', label: 'Comercial & Metas' },
    { id: 'OPERACIONAL', label: 'Operação & Suporte' },
    { id: 'GESTAO', label: 'Gestão & Liderança' }
];

const FALLBACK_SECTIONS = [
    {
        id: 'venda',
        tab: 'VENDA',
        title: 'Venda',
        subtitle: 'Registro diário de vendas individuais, combos Multi e Fibra PME.',
        category: 'COMERCIAL',
        categoryLabel: 'Comercial',
        iconKey: 'CreditCard',
        accessRule: 'ALL',
        priority: 1
    },
    {
        id: 'ur-residencial',
        tab: 'UR-RESIDENCIAL',
        title: 'UR Residencial',
        subtitle: 'Agenda de instalações, status de conexão Fibra/TV e alertas de prazo.',
        category: 'COMERCIAL',
        categoryLabel: 'Comercial',
        iconKey: 'Briefcase',
        accessRule: 'ALL',
        priority: 2
    },
    {
        id: 'fator-rv',
        tab: 'FATOR RV',
        title: 'Fator RV',
        subtitle: 'Simulador de remuneração variável, faixas 1 a 4 e aceleradores.',
        category: 'COMERCIAL',
        categoryLabel: 'Comercial',
        iconKey: 'Calculator',
        accessRule: 'ALL',
        priority: 3
    },
    {
        id: 'visao-360',
        tab: 'VISÃO 360°',
        title: 'Visão 360°',
        subtitle: 'Desempenho detalhado por indicador, ritmo diário e evolução.',
        category: 'COMERCIAL',
        categoryLabel: 'Comercial',
        iconKey: 'Users',
        accessRule: 'ALL',
        priority: 4
    },
    {
        id: 'campanhas',
        tab: 'CAMPANHAS',
        title: 'Campanhas',
        subtitle: 'Incentivos ativos da loja, ranking de pontuação e ganhadores.',
        category: 'COMERCIAL',
        categoryLabel: 'Comercial',
        iconKey: 'Megaphone',
        accessRule: 'ALL',
        priority: 5
    },
    {
        id: 'geek',
        tab: 'GEEK',
        title: 'Geek',
        subtitle: 'Ofertas conjuntas, bundles de aparelhos, preços e códigos SAP.',
        category: 'OPERACIONAL',
        categoryLabel: 'Operação',
        iconKey: 'Cpu',
        accessRule: 'ALL',
        priority: 6
    },
    {
        id: 'simcards',
        tab: "SIMCARD'S",
        title: "SimCard's",
        subtitle: 'Inventário de chips físicos e eSIM com selo digital de uso.',
        category: 'OPERACIONAL',
        categoryLabel: 'Operação',
        iconKey: 'SimCard',
        accessRule: 'ALL',
        priority: 7
    },
    {
        id: 'retencao',
        tab: 'RETENÇÃO',
        title: 'Retenção',
        subtitle: 'Gestão de carteira de clientes e oportunidades para Combo Multi.',
        category: 'OPERACIONAL',
        categoryLabel: 'Operação',
        iconKey: 'ShieldCheck',
        accessRule: 'ALL',
        priority: 8
    },
    {
        id: 'reprovados',
        tab: 'REPROVADOS',
        title: 'Reprovados',
        subtitle: 'Mapeamento de inviabilidade técnica ou crédito por CEP.',
        category: 'OPERACIONAL',
        categoryLabel: 'Operação',
        iconKey: 'AlertOctagon',
        accessRule: 'ALL',
        priority: 9
    },
    {
        id: 'scripts',
        tab: 'SCRIPTS',
        title: 'Scripts',
        subtitle: 'Mensagens padronizadas para atendimento, pós-venda e contestação.',
        category: 'OPERACIONAL',
        categoryLabel: 'Operação',
        iconKey: 'Copy',
        accessRule: 'ALL',
        priority: 10
    },
    {
        id: 'parcial-fechamento',
        tab: 'PARCIAL & FECHAMENTO',
        title: 'Parcial & Fechamento',
        subtitle: 'Apuração horária da loja e resumo pronto para envio à equipe.',
        category: 'GESTAO',
        categoryLabel: 'Gestão',
        iconKey: 'ClipboardCheck',
        accessRule: 'PARCIAL_ACCESS',
        priority: 11
    },
    {
        id: 'gestao',
        tab: 'GESTÃO',
        title: 'Gestão',
        subtitle: 'Distribuição de metas mensais, comparativos MxM/SxS e resultado.',
        category: 'GESTAO',
        categoryLabel: 'Gestão',
        iconKey: 'Target',
        accessRule: 'META_ACCESS',
        priority: 12
    },
    {
        id: 'escala-trabalho',
        tab: 'ESCALA DE TRABALHO',
        title: 'Escala de Trabalho',
        subtitle: 'Grade mensal de turnos (6x1 e 5x2), folgas e cobertura de equipe.',
        category: 'GESTAO',
        categoryLabel: 'Gestão',
        iconKey: 'CalendarDays',
        accessRule: 'SCHEDULE_ACCESS',
        priority: 13
    },
    {
        id: 'acessos',
        tab: 'ACESSOS',
        title: 'Acessos',
        subtitle: 'Controle de usuários, cargos, férias e cofre de senhas da unidade.',
        category: 'GESTAO',
        categoryLabel: 'Gestão',
        iconKey: 'Key',
        accessRule: 'GERENTE_ONLY',
        priority: 14
    }
];

const getCacheKey = (username, storeId) =>
    `wf_inicio_cache_v2_${String(username || 'anon').toUpperCase()}_${String(storeId || 'default').toLowerCase()}`;

export const readInicioSessionCache = (username, storeId) => {
    if (typeof sessionStorage === 'undefined') return null;
    try {
        const raw = sessionStorage.getItem(getCacheKey(username, storeId));
        return raw ? JSON.parse(raw) : null;
    } catch (_) {
        return null;
    }
};

export const writeInicioSessionCache = (username, storeId, payload) => {
    if (typeof sessionStorage === 'undefined' || !payload) return;
    try {
        sessionStorage.setItem(getCacheKey(username, storeId), JSON.stringify(payload));
    } catch (_) {}
};

export const filterSectionsByRoleClient = (roleRaw) => {
    const r = String(roleRaw || 'VENDEDOR').trim().toUpperCase();
    const isDev = r === 'DESENVOLVEDOR';
    const isGerente = isDev || ['GERENTE', 'COORDENADOR', 'ESPECIALISTA'].includes(r);
    const hasSchedule = isDev || ['GERENTE', 'GEEK', 'COORDENADOR', 'ESPECIALISTA'].includes(r);
    const hasMeta = isDev || [
        'GERENTE', 'SENIOR', 'SÊNIOR', 'ADMINISTRAÇÃO', 'ADMINISTRACAO', 'ADM',
        'GEEK', 'JOVEM APRENDIZ', 'ASSISTENTE RELACIONAMENTO', 'COORDENADOR', 'ESPECIALISTA'
    ].includes(r);
    const hasParcial = isDev || [
        'GERENTE', 'SENIOR', 'SÊNIOR', 'GEEK', 'ASSISTENTE RELACIONAMENTO',
        'ADMINISTRAÇÃO', 'ADMINISTRACAO', 'ADM', 'COORDENADOR', 'ESPECIALISTA'
    ].includes(r);

    return FALLBACK_SECTIONS.filter((sec) => {
        if (sec.accessRule === 'ALL') return true;
        if (sec.accessRule === 'GERENTE_ONLY') return isGerente;
        if (sec.accessRule === 'META_ACCESS') return hasMeta;
        if (sec.accessRule === 'SCHEDULE_ACCESS') return hasSchedule;
        if (sec.accessRule === 'PARCIAL_ACCESS') return hasParcial;
        return false;
    });
};

export const buildLocalInicioFallback = (globalUser = {}) => {
    const storeId = getActiveStoreId();
    const username = String(globalUser?.username || '').trim().toUpperCase();
    const name = String(globalUser?.name || username || 'Colaborador').trim();
    const role = String(globalUser?.role || 'VENDEDOR').trim().toUpperCase();
    const cached = readInicioSessionCache(username, storeId);
    if (cached && cached.colaborador && Array.isArray(cached.secoes)) {
        return cached;
    }

    const now = new Date();
    const hour = now.getHours();
    const greeting = hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite';
    const longDate = now.toLocaleDateString('pt-BR', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric'
    });
    const monthName = now.toLocaleDateString('pt-BR', { month: 'long' });

    const authorized = filterSectionsByRoleClient(role).map((sec) => ({
        ...sec,
        isFavorite: false,
        badgeText: '',
        badgeTone: 'neutral'
    }));

    const isSeller = role.includes('VENDEDOR');

    return {
        success: true,
        isFallback: true,
        colaborador: {
            username,
            name,
            firstName: name.split(/\s+/)[0] || name,
            role,
            photoUrl: globalUser?.photoUrl || '',
            specialty: '',
            favoriteTabs: []
        },
        loja: {
            id: storeId,
            name: getCurrentStoreName(),
            code: getCurrentStoreCode(),
            sap: ''
        },
        contexto: {
            greeting,
            formattedLongDate: longDate.charAt(0).toUpperCase() + longDate.slice(1)
        },
        resumo: {
            escopoVisao: isSeller ? 'INDIVIDUAL' : 'UNIDADE',
            vendasHoje: 0,
            vendasMes: 0,
            urPendentes: 0,
            campanhasAtivas: 0,
            materiaisGeek: 0,
            totalModulosLiberados: authorized.length
        },
        ritmoDiario: {
            escopo: isSeller ? 'INDIVIDUAL' : 'UNIDADE',
            hasMetaConfigurada: false,
            receita: { realizado: 0, meta: 0, falta: 0, percentual: 0 },
            grossMovel: { realizado: 0, meta: 0, falta: 0, percentual: 0 },
            residencial: { realizado: 0, meta: 0, falta: 0, percentual: 0 }
        },
        aniversariantes: {
            mesNome: monthName.charAt(0).toUpperCase() + monthName.slice(1),
            lista: []
        },
        categorias: FALLBACK_CATEGORIES,
        secoes: authorized
    };
};

/**
 * Busca os dados consolidados da seção Início no Backend via JWT (Authorization: Bearer <token>)
 */
export const requestInicioOverviewJWT = async () => {
    const token = getAuthToken();
    const storeId = getActiveStoreId();
    if (!token) {
        throw new Error('Sessão JWT não localizada para carregar o painel Início.');
    }
    const url = `${API_URL}${INICIO_ENDPOINTS.OVERVIEW}?storeId=${encodeURIComponent(storeId)}&_t=${Date.now()}`;
    const res = await authFetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' }
    });
    const data = await handleResponse(res);
    if (data?.colaborador?.username) {
        writeInicioSessionCache(data.colaborador.username, storeId, data);
    }
    return data;
};

/**
 * Fixa ou desafixa uma caixinha de acesso rápido para o colaborador autenticado via JWT
 */
export const requestToggleInicioFavoritoJWT = async (tab) => {
    const storeId = getActiveStoreId();
    const res = await authFetch(`${API_URL}${INICIO_ENDPOINTS.FAVORITOS}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
        },
        body: JSON.stringify({ tab, storeId })
    });
    return handleResponse(res);
};
