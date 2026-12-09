// ============================================================================
// DADOS E REGRAS DE ARQUITETURA DA SEÇÃO PRINCIPAL "INÍCIO" (BACKEND)
// Centraliza o catálogo oficial de seções, matriz RBAC de permissões por cargo
// validada via JWT e metadados contextuais de saudação/operação.
// ============================================================================

export const INICIO_CATEGORIES = [
    { id: 'TODOS', label: 'Todos os Módulos' },
    { id: 'FAVORITOS', label: 'Fixados' },
    { id: 'COMERCIAL', label: 'Comercial & Metas' },
    { id: 'OPERACIONAL', label: 'Operação & Suporte' },
    { id: 'GESTAO', label: 'Gestão & Liderança' }
];

export const INICIO_SECTIONS_CATALOG = [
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

export const evaluateRolePermissions = (roleRaw) => {
    const userRoleUpper = String(roleRaw || 'VENDEDOR').trim().toUpperCase();
    const isDesenvolvedor = userRoleUpper === 'DESENVOLVEDOR';
    const isGerente = isDesenvolvedor || ['GERENTE', 'COORDENADOR', 'ESPECIALISTA'].includes(userRoleUpper);
    const hasScheduleAccess = isDesenvolvedor || ['GERENTE', 'GEEK', 'COORDENADOR', 'ESPECIALISTA'].includes(userRoleUpper);
    const hasMetaAccess = isDesenvolvedor || [
        'GERENTE', 'SENIOR', 'SÊNIOR', 'ADMINISTRAÇÃO', 'ADMINISTRACAO', 'ADM',
        'GEEK', 'JOVEM APRENDIZ', 'ASSISTENTE RELACIONAMENTO', 'COORDENADOR', 'ESPECIALISTA'
    ].includes(userRoleUpper);
    const hasParcialAccess = isDesenvolvedor || [
        'GERENTE', 'SENIOR', 'SÊNIOR', 'GEEK', 'ASSISTENTE RELACIONAMENTO',
        'ADMINISTRAÇÃO', 'ADMINISTRACAO', 'ADM', 'COORDENADOR', 'ESPECIALISTA'
    ].includes(userRoleUpper);
    const isVendedor = !isDesenvolvedor && (!userRoleUpper || userRoleUpper === 'VENDEDOR' || userRoleUpper.includes('VENDEDOR'));

    return {
        userRoleUpper,
        isDesenvolvedor,
        isGerente,
        hasScheduleAccess,
        hasMetaAccess,
        hasParcialAccess,
        isVendedor
    };
};

export const getAuthorizedSectionsForRole = (roleRaw) => {
    const perms = evaluateRolePermissions(roleRaw);
    return INICIO_SECTIONS_CATALOG.filter((sec) => {
        if (sec.accessRule === 'ALL') return true;
        if (sec.accessRule === 'GERENTE_ONLY') return perms.isGerente;
        if (sec.accessRule === 'META_ACCESS') return perms.hasMetaAccess;
        if (sec.accessRule === 'SCHEDULE_ACCESS') return perms.hasScheduleAccess;
        if (sec.accessRule === 'PARCIAL_ACCESS') return perms.hasParcialAccess;
        return false;
    });
};

export const getSaoPauloDateContext = () => {
    const now = new Date();
    const spParts = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    }).formatToParts(now);

    const partMap = {};
    spParts.forEach((p) => {
        partMap[p.type] = p.value;
    });

    const year = partMap.year || String(now.getFullYear());
    const month = partMap.month || String(now.getMonth() + 1).padStart(2, '0');
    const day = partMap.day || String(now.getDate()).padStart(2, '0');
    const hour = Number(partMap.hour ?? now.getHours());

    let greeting = 'Bom dia';
    if (hour >= 12 && hour < 18) greeting = 'Boa tarde';
    else if (hour >= 18 || hour < 5) greeting = 'Boa noite';

    const longDate = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric'
    }).format(now);

    const formattedLongDate = longDate.charAt(0).toUpperCase() + longDate.slice(1);

    return {
        greeting,
        hour,
        isoDate: `${year}-${month}-${day}`,
        brDate: `${day}/${month}/${year}`,
        isoMonth: `${year}-${month}`,
        dayNumber: Number(day),
        formattedLongDate
    };
};
