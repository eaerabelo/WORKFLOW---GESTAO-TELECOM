import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    CreditCard, Briefcase, Calculator, Users, Megaphone, Cpu,
    ShieldCheck, AlertOctagon, Copy, ClipboardCheck, Target,
    CalendarDays, Key, Search, ArrowUpRight, Star, RefreshCw,
    User, BookOpen, Building2, Crown, UserCircle, X, TrendingUp,
    Cake, CheckCircle2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { SimCardIcon } from './SimCardIcon.jsx';
import {
    buildLocalInicioFallback,
    requestInicioOverviewJWT,
    requestToggleInicioFavoritoJWT,
    writeInicioSessionCache
} from '../services/inicioArchitecture.js';
import { getActiveStoreId } from '../services/api.js';
import '../styles/Inicio/InicioStyle.css';

const formatBRL = (val) =>
    Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const getInitials = (fullName) => {
    const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'WF';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const renderSectionIcon = (iconKey, size = 20) => {
    switch (iconKey) {
        case 'CreditCard':
            return <CreditCard size={size} />;
        case 'Briefcase':
            return <Briefcase size={size} />;
        case 'Calculator':
            return <Calculator size={size} />;
        case 'Users':
            return <Users size={size} />;
        case 'Megaphone':
            return <Megaphone size={size} />;
        case 'Cpu':
            return <Cpu size={size} />;
        case 'SimCard':
            return <SimCardIcon size={size} />;
        case 'ShieldCheck':
            return <ShieldCheck size={size} />;
        case 'AlertOctagon':
            return <AlertOctagon size={size} />;
        case 'Copy':
            return <Copy size={size} />;
        case 'ClipboardCheck':
            return <ClipboardCheck size={size} />;
        case 'Target':
            return <Target size={size} />;
        case 'CalendarDays':
            return <CalendarDays size={size} />;
        case 'Key':
            return <Key size={size} />;
        default:
            return <CreditCard size={size} />;
    }
};

export const Inicio = ({
    globalUser,
    usersDB = {},
    onNavigateTab,
    onOpenProfile,
    onOpenTutorial,
    hasNewCampanha = false,
    hasNewGeek = false
}) => {
    const [overview, setOverview] = useState(() => buildLocalInicioFallback(globalUser));
    const [isSyncing, setIsSyncing] = useState(false);
    const [activeCategory, setActiveCategory] = useState('TODOS');
    const [searchQuery, setSearchQuery] = useState('');
    const [togglingTab, setTogglingTab] = useState(null);

    const activeStoreId = getActiveStoreId();

    const syncInicioFromBackend = useCallback(async (showFeedback = false) => {
        setIsSyncing(true);
        try {
            const payload = await requestInicioOverviewJWT();
            if (payload && payload.success) {
                setOverview(payload);
                if (showFeedback) {
                    toast.success('Painel sincronizado!');
                }
            }
        } catch (err) {
            if (showFeedback) {
                toast.error(err?.message || 'Não foi possível atualizar os dados agora.');
            }
        } finally {
            setIsSyncing(false);
        }
    }, []);

    useEffect(() => {
        syncInicioFromBackend(false);
    }, [syncInicioFromBackend, globalUser?.username, globalUser?.role, activeStoreId]);

    const colaborador = overview?.colaborador || {};
    const loja = overview?.loja || {};
    const contexto = overview?.contexto || {};
    const resumo = overview?.resumo || {};
    const ritmoDiario = overview?.ritmoDiario || {};
    const aniversariantes = overview?.aniversariantes || { mesNome: '', lista: [] };

    const displayName = String(colaborador.name || globalUser?.name || 'Colaborador').trim();
    const displayLogin = String(colaborador.username || globalUser?.username || 'LOGIN').trim().toUpperCase();
    const displayRole = String(colaborador.role || globalUser?.role || 'COLABORADOR').trim().toUpperCase();
    const isLeaderIcon = ['GERENTE', 'COORDENADOR', 'ESPECIALISTA', 'DESENVOLVEDOR'].includes(displayRole);

    const resolvedPhoto =
        colaborador.photoUrl ||
        globalUser?.photoUrl ||
        usersDB?.[displayLogin]?.photoUrl ||
        '';

    const initials = useMemo(() => getInitials(displayName), [displayName]);

    const handleToggleFavorite = async (e, tab) => {
        e.stopPropagation();
        if (togglingTab === tab) return;
        setTogglingTab(tab);

        setOverview((prev) => {
            if (!prev || !Array.isArray(prev.secoes)) return prev;
            const nextSections = prev.secoes.map((s) =>
                s.tab === tab ? { ...s, isFavorite: !s.isFavorite } : s
            );
            const nextFavTabs = nextSections.filter((s) => s.isFavorite).map((s) => s.tab);
            const nextState = {
                ...prev,
                colaborador: { ...(prev.colaborador || {}), favoriteTabs: nextFavTabs },
                secoes: nextSections
            };
            writeInicioSessionCache(displayLogin, activeStoreId, nextState);
            return nextState;
        });

        try {
            const res = await requestToggleInicioFavoritoJWT(tab);
            if (res && Array.isArray(res.favoriteTabs)) {
                setOverview((prev) => {
                    if (!prev || !Array.isArray(prev.secoes)) return prev;
                    const nextState = {
                        ...prev,
                        colaborador: { ...(prev.colaborador || {}), favoriteTabs: res.favoriteTabs },
                        secoes: prev.secoes.map((s) => ({
                            ...s,
                            isFavorite: res.favoriteTabs.includes(s.tab)
                        }))
                    };
                    writeInicioSessionCache(displayLogin, activeStoreId, nextState);
                    return nextState;
                });
            }
        } catch (_) {
            // Mantém estado otimista caso haja oscilação pontual
        } finally {
            setTogglingTab(null);
        }
    };

    const allSections = useMemo(() => {
        const base = Array.isArray(overview?.secoes) ? overview.secoes : [];
        return [...base].sort((a, b) => {
            if (Boolean(a.isFavorite) !== Boolean(b.isFavorite)) {
                return a.isFavorite ? -1 : 1;
            }
            return (a.priority || 99) - (b.priority || 99);
        });
    }, [overview?.secoes]);

    const hasFavorites = useMemo(() => allSections.some((s) => s.isFavorite), [allSections]);
    const hasGestaoSections = useMemo(() => allSections.some((s) => s.category === 'GESTAO'), [allSections]);

    const visibleCategories = useMemo(() => {
        const cats = Array.isArray(overview?.categorias) ? overview.categorias : [];
        return cats.filter((c) => {
            if (c.id === 'FAVORITOS' && !hasFavorites && activeCategory !== 'FAVORITOS') return false;
            if (c.id === 'GESTAO' && !hasGestaoSections) return false;
            return true;
        });
    }, [overview?.categorias, hasFavorites, hasGestaoSections, activeCategory]);

    const filteredSections = useMemo(() => {
        const term = searchQuery.trim().toLowerCase();
        return allSections.filter((sec) => {
            if (activeCategory === 'FAVORITOS' && !sec.isFavorite) return false;
            if (
                activeCategory !== 'TODOS' &&
                activeCategory !== 'FAVORITOS' &&
                sec.category !== activeCategory
            ) {
                return false;
            }
            if (!term) return true;
            return (
                String(sec.title || '').toLowerCase().includes(term) ||
                String(sec.subtitle || '').toLowerCase().includes(term) ||
                String(sec.categoryLabel || '').toLowerCase().includes(term)
            );
        });
    }, [allSections, activeCategory, searchQuery]);

    const scopeLabel = resumo.escopoVisao === 'INDIVIDUAL' ? 'Seus indicadores' : 'Visão da unidade';
    const isIndividualPacing = ritmoDiario?.escopo === 'INDIVIDUAL';

    const pacingItems = useMemo(() => {
        const rec = ritmoDiario?.receita || { realizado: 0, meta: 0, falta: 0, percentual: 0 };
        const mov = ritmoDiario?.grossMovel || { realizado: 0, meta: 0, falta: 0, percentual: 0 };
        const res = ritmoDiario?.residencial || { realizado: 0, meta: 0, falta: 0, percentual: 0 };

        return [
            {
                id: 'receita',
                label: 'Receita do Dia',
                realizadoLabel: formatBRL(rec.realizado),
                metaLabel: formatBRL(rec.meta),
                pct: rec.percentual || 0,
                hasMeta: (rec.meta || 0) > 0,
                achieved: (rec.meta || 0) > 0 && rec.realizado >= rec.meta,
                helper:
                    (rec.meta || 0) <= 0
                        ? 'Sem meta definida'
                        : rec.realizado >= rec.meta
                            ? 'Meta do dia batida!'
                            : `Faltam ${formatBRL(rec.falta)} hoje`
            },
            {
                id: 'grossMovel',
                label: 'Gross Móvel (Pós + Ctrl)',
                realizadoLabel: `${mov.realizado || 0}`,
                metaLabel: `${mov.meta || 0} un.`,
                pct: mov.percentual || 0,
                hasMeta: (mov.meta || 0) > 0,
                achieved: (mov.meta || 0) > 0 && mov.realizado >= mov.meta,
                helper:
                    (mov.meta || 0) <= 0
                        ? 'Sem meta definida'
                        : mov.realizado >= mov.meta
                            ? 'Meta do dia batida!'
                            : `Faltam ${mov.falta} ${mov.falta === 1 ? 'linha' : 'linhas'} hoje`
            },
            {
                id: 'residencial',
                label: 'Residencial (Fibra + TV)',
                realizadoLabel: `${res.realizado || 0}`,
                metaLabel: `${res.meta || 0} un.`,
                pct: res.percentual || 0,
                hasMeta: (res.meta || 0) > 0,
                achieved: (res.meta || 0) > 0 && res.realizado >= res.meta,
                helper:
                    (res.meta || 0) <= 0
                        ? 'Sem meta definida'
                        : res.realizado >= res.meta
                            ? 'Meta do dia batida!'
                            : `Faltam ${res.falta} ${res.falta === 1 ? 'contrato' : 'contratos'} hoje`
            }
        ];
    }, [ritmoDiario]);

    const birthdayList = Array.isArray(aniversariantes?.lista) ? aniversariantes.lista : [];

    return (
        <section className="inicio-wrapper" aria-label="Painel Principal Início">
            {/* Cartão Principal de Identidade do Colaborador */}
            <div className="inicio-hero-card">
                <div className="p-4 sm:p-6 lg:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
                    <div className="flex items-start sm:items-center gap-3.5 sm:gap-5 min-w-0">
                        <button
                            type="button"
                            onClick={() => onOpenProfile && onOpenProfile()}
                            className="inicio-avatar-frame group focus:outline-none focus:ring-2 focus:ring-[#E3000F]/40"
                            title="Abrir meu perfil"
                        >
                            {resolvedPhoto ? (
                                <img
                                    src={resolvedPhoto}
                                    alt={displayName}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                />
                            ) : initials ? (
                                <span className="text-base sm:text-lg font-extrabold tracking-tight">
                                    {initials}
                                </span>
                            ) : isLeaderIcon ? (
                                <Crown size={24} />
                            ) : (
                                <UserCircle size={26} />
                            )}
                        </button>

                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400 font-medium mb-1">
                                <span>{contexto.greeting || 'Olá'}, bem-vindo(a) ao WorkFlow</span>
                                {contexto.formattedLongDate && (
                                    <>
                                        <span className="hidden sm:inline text-neutral-300 dark:text-neutral-700">•</span>
                                        <span className="hidden sm:inline">{contexto.formattedLongDate}</span>
                                    </>
                                )}
                            </div>

                            {/* Nome do Colaborador em texto grande e elegante, sem exagero */}
                            <h2 className="text-lg sm:text-xl md:text-[22px] font-bold text-neutral-900 dark:text-neutral-50 tracking-tight leading-snug break-words">
                                {displayName}
                            </h2>

                            {/* Login do Colaborador + Cargo + Unidade */}
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                <span
                                    id="inicio-user-login"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50/90 dark:bg-[#E3000F]/15 border border-red-100 dark:border-[#E3000F]/25 text-xs sm:text-sm font-semibold text-neutral-700 dark:text-neutral-200"
                                >
                                    <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-neutral-400 dark:text-neutral-400 font-bold">
                                        Login
                                    </span>
                                    <span className="font-mono font-bold text-[#E3000F] dark:text-red-400 tracking-tight">
                                        @{displayLogin}
                                    </span>
                                </span>

                                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-[11px] sm:text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wide">
                                    {displayRole}
                                </span>

                                {loja.name && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/70 dark:border-neutral-700/70 text-[11px] sm:text-xs font-medium text-neutral-600 dark:text-neutral-400">
                                        <Building2 size={13} className="text-[#E3000F] shrink-0" />
                                        <span className="truncate max-w-[180px] sm:max-w-none">
                                            {loja.name}
                                            {loja.code && loja.code !== '-' ? ` • ${loja.code}` : ''}
                                        </span>
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Ações Utilitárias Rápidas */}
                    <div className="flex items-center gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-neutral-100 dark:border-neutral-800/80 shrink-0">
                        {onOpenProfile && (
                            <button
                                id="inicio-btn-perfil"
                                type="button"
                                onClick={onOpenProfile}
                                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-100/90 dark:bg-neutral-800 hover:bg-neutral-200/80 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-semibold transition-colors"
                            >
                                <User size={14} className="text-[#E3000F]" />
                                <span>Meu Perfil</span>
                            </button>
                        )}
                        {onOpenTutorial && (
                            <button
                                id="inicio-btn-guia"
                                type="button"
                                onClick={onOpenTutorial}
                                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-100/90 dark:bg-neutral-800 hover:bg-neutral-200/80 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-semibold transition-colors"
                            >
                                <BookOpen size={14} className="text-[#E3000F]" />
                                <span>Guia Rápido</span>
                            </button>
                        )}
                        <button
                            id="inicio-btn-sync"
                            type="button"
                            onClick={() => syncInicioFromBackend(true)}
                            disabled={isSyncing}
                            className="p-2 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 hover:text-[#E3000F] transition-colors disabled:opacity-50"
                            title="Atualizar dados via servidor"
                        >
                            <RefreshCw size={15} className={isSyncing ? 'animate-spin text-[#E3000F]' : ''} />
                        </button>
                    </div>
                </div>

                {/* Faixa Compacta de Indicadores do Endpoint JWT */}
                <div className="inicio-stat-strip">
                    <div
                        onClick={() => onNavigateTab && onNavigateTab('VENDA')}
                        className="inicio-stat-cell inicio-stat-cell-interactive"
                        title="Ir para Venda"
                    >
                        <div>
                            <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                                Vendas Hoje
                            </div>
                            <div className="text-base sm:text-lg font-extrabold text-neutral-900 dark:text-white mt-0.5 leading-none">
                                {resumo.vendasHoje ?? 0}
                            </div>
                        </div>
                        <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500 hidden md:inline">
                            {scopeLabel}
                        </span>
                    </div>

                    <div
                        onClick={() => onNavigateTab && onNavigateTab('VISÃO 360°')}
                        className="inicio-stat-cell inicio-stat-cell-interactive"
                        title="Ir para Visão 360°"
                    >
                        <div>
                            <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                                No Mês
                            </div>
                            <div className="text-base sm:text-lg font-extrabold text-neutral-900 dark:text-white mt-0.5 leading-none">
                                {resumo.vendasMes ?? 0}
                            </div>
                        </div>
                        <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500 hidden md:inline">
                            Registros
                        </span>
                    </div>

                    <div
                        onClick={() => onNavigateTab && onNavigateTab('UR-RESIDENCIAL')}
                        className="inicio-stat-cell inicio-stat-cell-interactive"
                        title="Ir para UR Residencial"
                    >
                        <div>
                            <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                                UR Pendentes
                            </div>
                            <div className={`text-base sm:text-lg font-extrabold mt-0.5 leading-none ${(resumo.urPendentes || 0) > 0 ? 'text-[#E3000F] dark:text-red-400' : 'text-neutral-900 dark:text-white'}`}>
                                {resumo.urPendentes ?? 0}
                            </div>
                        </div>
                        <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500 hidden md:inline">
                            Instalações
                        </span>
                    </div>

                    <div
                        onClick={() => onNavigateTab && onNavigateTab('CAMPANHAS')}
                        className="inicio-stat-cell inicio-stat-cell-interactive"
                        title="Ir para Campanhas"
                    >
                        <div>
                            <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                                Campanhas Ativas
                            </div>
                            <div className="text-base sm:text-lg font-extrabold text-neutral-900 dark:text-white mt-0.5 leading-none">
                                {resumo.campanhasAtivas ?? 0}
                            </div>
                        </div>
                        <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500 hidden md:inline">
                            Vigentes
                        </span>
                    </div>
                </div>
            </div>

            {/* Painel de Ritmo da Meta Diária (Pacing do Dia) & Aniversariantes do Mês */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                {/* Barra de Ritmo da Meta Diária */}
                <div className="inicio-panel-card xl:col-span-8 flex flex-col justify-between">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                        <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F] dark:text-red-400 flex items-center justify-center shrink-0">
                                <TrendingUp size={15} />
                            </span>
                            <div>
                                <h3 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100 leading-tight">
                                    Ritmo da Meta Diária
                                </h3>
                                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                    {isIndividualPacing
                                        ? 'Seu acompanhamento individual de hoje frente à meta diária'
                                        : 'Acompanhamento consolidado da unidade frente à meta de hoje'}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => onNavigateTab && onNavigateTab('VISÃO 360°')}
                            className="text-[11px] font-semibold text-[#E3000F] dark:text-red-400 hover:underline inline-flex items-center gap-1"
                        >
                            <span>Ver Visão 360°</span>
                            <ArrowUpRight size={12} />
                        </button>
                    </div>

                    {!ritmoDiario?.hasMetaConfigurada ? (
                        <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200/70 dark:border-neutral-800 px-4 py-3 flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                As metas deste mês ainda não foram definidas na aba <strong>Gestão</strong>. Seus lançamentos de hoje já estão sendo contabilizados normalmente.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
                            {pacingItems.map((item) => {
                                const widthPct = item.hasMeta ? Math.min(100, Math.max(0, item.pct)) : 0;
                                return (
                                    <div
                                        key={item.id}
                                        className="rounded-xl bg-neutral-50/80 dark:bg-neutral-800/40 border border-neutral-100 dark:border-neutral-800 p-3 flex flex-col justify-between gap-2"
                                    >
                                        <div className="flex items-center justify-between gap-1.5">
                                            <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 truncate">
                                                {item.label}
                                            </span>
                                            <span
                                                className={`text-[11px] font-extrabold shrink-0 inline-flex items-center gap-1 ${
                                                    item.achieved
                                                        ? 'text-emerald-600 dark:text-emerald-400'
                                                        : 'text-[#E3000F] dark:text-red-400'
                                                }`}
                                            >
                                                {item.achieved && <CheckCircle2 size={12} />}
                                                {item.hasMeta ? `${item.pct}%` : '—'}
                                            </span>
                                        </div>

                                        <div className="flex items-baseline justify-between gap-1">
                                            <span className="text-sm font-extrabold text-neutral-900 dark:text-white">
                                                {item.realizadoLabel}
                                            </span>
                                            <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500">
                                                / {item.metaLabel}
                                            </span>
                                        </div>

                                        <div className="inicio-pacing-track">
                                            <div
                                                className={`inicio-pacing-fill ${
                                                    item.achieved ? 'bg-emerald-500' : 'bg-[#E3000F]'
                                                }`}
                                                style={{ width: `${widthPct}%` }}
                                            />
                                        </div>

                                        <span
                                            className={`text-[10.5px] font-semibold ${
                                                item.achieved
                                                    ? 'text-emerald-600 dark:text-emerald-400'
                                                    : 'text-neutral-500 dark:text-neutral-400'
                                            }`}
                                        >
                                            {item.helper}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Aniversariantes do Mês na Unidade */}
                <div className="inicio-panel-card xl:col-span-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F] dark:text-red-400 flex items-center justify-center shrink-0">
                                <Cake size={15} />
                            </span>
                            <div>
                                <h3 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100 leading-tight">
                                    Aniversariantes{aniversariantes?.mesNome ? ` • ${aniversariantes.mesNome}` : ''}
                                </h3>
                                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                    Celebrações da equipe neste mês
                                </p>
                            </div>
                        </div>
                        {birthdayList.length > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[10px] font-bold text-neutral-600 dark:text-neutral-300">
                                {birthdayList.length}
                            </span>
                        )}
                    </div>

                    {birthdayList.length === 0 ? (
                        <div className="flex-1 rounded-xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-100 dark:border-neutral-800 px-3.5 py-4 flex items-center justify-center text-center">
                            <p className="text-xs text-neutral-400 dark:text-neutral-500 font-medium">
                                Nenhum aniversariante cadastrado neste mês na unidade.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2 max-h-[152px] overflow-y-auto custom-scrollbar pr-0.5">
                            {birthdayList.map((b) => (
                                <div
                                    key={`${b.username}-${b.dayMonth}`}
                                    className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border transition-colors ${
                                        b.isToday
                                            ? 'bg-red-50/80 dark:bg-[#E3000F]/15 border-red-200 dark:border-[#E3000F]/35'
                                            : 'bg-neutral-50/70 dark:bg-neutral-800/40 border-neutral-100 dark:border-neutral-800'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-8 h-8 rounded-xl bg-white dark:bg-neutral-800 border border-neutral-200/80 dark:border-neutral-700 text-[#E3000F] dark:text-red-400 flex items-center justify-center text-xs font-extrabold shrink-0 overflow-hidden">
                                            {b.photoUrl ? (
                                                <img src={b.photoUrl} alt={b.shortName} className="w-full h-full object-cover" />
                                            ) : (
                                                getInitials(b.name)
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100 truncate">
                                                {b.shortName}
                                            </div>
                                            <div className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase truncate">
                                                {b.role}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        {b.isToday && (
                                            <span className="px-2 py-0.5 rounded-md bg-[#E3000F] text-white text-[10px] font-extrabold uppercase tracking-wider">
                                                Hoje!
                                            </span>
                                        )}
                                        <span className="px-2 py-0.5 rounded-md bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-700 text-[11px] font-mono font-bold text-neutral-700 dark:text-neutral-300">
                                            {b.dayMonth}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Barra de Filtro e Busca de Acesso Rápido */}
            <div className="inicio-filter-bar">
                <div className="inicio-pills-row" role="tablist" aria-label="Categorias de módulos">
                    {visibleCategories.map((cat) => {
                        const isActive = activeCategory === cat.id;
                        return (
                            <button
                                key={cat.id}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => setActiveCategory(cat.id)}
                                className={`inicio-filter-pill ${isActive ? 'inicio-filter-pill-active' : 'inicio-filter-pill-idle'}`}
                            >
                                {cat.id === 'FAVORITOS' ? `★ ${cat.label}` : cat.label}
                            </button>
                        );
                    })}
                </div>

                <div className="relative w-full sm:w-60 shrink-0">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
                    <input
                        id="inicio-search-modulos"
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Buscar seção..."
                        className="w-full pl-9 pr-8 py-1.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200/85 dark:border-neutral-800 text-xs sm:text-sm text-neutral-800 dark:text-neutral-100 outline-none focus:border-[#E3000F] transition-colors"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
                            title="Limpar busca"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>
            </div>

            {/* Grade de Caixinhas de Acesso Rápido às Seções */}
            {filteredSections.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-8 text-center">
                    <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                        Nenhuma seção encontrada para o filtro atual.
                    </p>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveCategory('TODOS');
                            setSearchQuery('');
                        }}
                        className="mt-3 px-4 py-1.5 rounded-xl bg-[#E3000F] text-white text-xs font-semibold hover:bg-red-700 transition-colors"
                    >
                        Mostrar todas as seções
                    </button>
                </div>
            ) : (
                <div className="inicio-cards-grid">
                    {filteredSections.map((sec) => {
                        const isNewAlert =
                            (sec.tab === 'CAMPANHAS' && hasNewCampanha) ||
                            (sec.tab === 'GEEK' && hasNewGeek);

                        return (
                            <div
                                key={sec.id || sec.tab}
                                id={`inicio-card-${sec.id}`}
                                role="button"
                                tabIndex={0}
                                onClick={() => onNavigateTab && onNavigateTab(sec.tab)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        if (onNavigateTab) onNavigateTab(sec.tab);
                                    }
                                }}
                                className="inicio-quick-card group"
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-2 mb-3.5">
                                        <div className="inicio-card-icon">
                                            {renderSectionIcon(sec.iconKey, 20)}
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            {isNewAlert ? (
                                                <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-[#E3000F] text-white">
                                                    Novo
                                                </span>
                                            ) : sec.badgeText ? (
                                                <span
                                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide ${
                                                        sec.badgeTone === 'brand' || sec.badgeTone === 'warning'
                                                            ? 'bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F] dark:text-red-400'
                                                            : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                                                    }`}
                                                >
                                                    {sec.badgeText}
                                                </span>
                                            ) : null}

                                            <button
                                                type="button"
                                                onClick={(e) => handleToggleFavorite(e, sec.tab)}
                                                title={sec.isFavorite ? 'Desafixar do topo' : 'Fixar no topo'}
                                                className={`p-1.5 rounded-lg transition-colors ${
                                                    sec.isFavorite
                                                        ? 'text-[#E3000F] dark:text-red-400 bg-red-50/80 dark:bg-[#E3000F]/15'
                                                        : 'text-neutral-300 dark:text-neutral-600 hover:text-neutral-500 dark:hover:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                                }`}
                                            >
                                                <Star size={14} fill={sec.isFavorite ? 'currentColor' : 'none'} />
                                            </button>
                                        </div>
                                    </div>

                                    <h3 className="text-sm sm:text-[15px] font-bold text-neutral-900 dark:text-neutral-100 group-hover:text-[#E3000F] dark:group-hover:text-red-400 transition-colors leading-snug">
                                        {sec.title}
                                    </h3>

                                    <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed line-clamp-2">
                                        {sec.subtitle}
                                    </p>
                                </div>

                                <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between text-[11px] font-semibold">
                                    <span className="text-neutral-400 dark:text-neutral-500 uppercase tracking-wider text-[10px]">
                                        {sec.categoryLabel || sec.category}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-neutral-500 dark:text-neutral-400 group-hover:text-[#E3000F] dark:group-hover:text-red-400 transition-colors">
                                        <span>Abrir</span>
                                        <ArrowUpRight
                                            size={13}
                                            className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                                        />
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
};
