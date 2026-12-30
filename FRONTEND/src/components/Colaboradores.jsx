import React, { useState } from 'react';
import { ArrowLeft, Smartphone, Home, Watch, ShieldCheck, Zap, MonitorPlay, Calendar, Lock, Users, Crown, Medal, FileText, Target, Activity, ClipboardCheck, Search, Save, CheckCircle2, Copy, Sun, TrendingUp, StickyNote, Tag, ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react';
import { applyCurrencyMask, getTodaySP } from '../utils/masks';
import { ProgressBar } from './ProgressBar.jsx';
import toast from 'react-hot-toast';
import { METAS_PADRAO } from '../utils/constants';
import { fetchColaboradoresDashboard } from '../services/api';

const FAIXAS_NECESSIDADE = [
    { id: 'FAIXA_1', pct: 80, nome: 'Faixa 1', desc: 'Gatilho RV • 4,5%' },
    { id: 'FAIXA_2', pct: 100, nome: 'Faixa 2', desc: 'Meta Cheia • 7,0%' },
    { id: 'FAIXA_3', pct: 120, nome: 'Faixa 3', desc: 'Superação • 9,0%' },
    { id: 'FAIXA_4', pct: 150, nome: 'Faixa 4', desc: 'Faixa Máxima • 11,0%' },
    { id: 'FAIXA_SUPER', pct: 160, nome: 'Super Multi', desc: 'Acelerador • 1.8x' }
];

export const Colaboradores = ({ selectedSeller, setSelectedSeller, isVendedor, globalUser, salesData = [], setSalesData, goalsDB = {}, setAuthModal, globalMonth, setGlobalMonth, usersDB = {} }) => {
    const [activeSubTab, setActiveSubTab] = useState('DESEMPENHO');
    const [targetFaixaPct, setTargetFaixaPct] = useState(100);
    const [auditSearch, setAuditSearch] = useState('');
    const [auditFilterGed, setAuditFilterGed] = useState('TODOS'); // 'TODOS' | 'COM_GED' | 'SEM_GED'
    const [selectedAuditDay, setSelectedAuditDay] = useState(null);
    const [auditShowAllSearch, setAuditShowAllSearch] = useState(false);
    const [auditDrafts, setAuditDrafts] = useState({});
    const auditDayListRef = React.useRef(null);
    const monthFilter = globalMonth;
    const setMonthFilter = setGlobalMonth;

    React.useEffect(() => {
        setSelectedAuditDay(null);
        setAuditShowAllSearch(false);
    }, [monthFilter, selectedSeller]);

    const [dashboardData, setDashboardData] = useState(null);
    const [loading, setLoading] = useState(false);

    React.useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            try {
                const data = await fetchColaboradoresDashboard(monthFilter);
                if (data) {
                    setDashboardData(data);
                }
            } catch (error) {
                console.error("Erro ao buscar dashboard:", error);
                toast.error("Erro ao carregar dados dos colaboradores");
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [monthFilter, globalUser?.name, globalUser?.photoUrl, salesData?.length, goalsDB?.[monthFilter]?.lastUpdated, goalsDB?.[monthFilter]?.claroUp]);

    const safeVendedores = dashboardData?.safeVendedores || [];
    const baseIndividualMetas = dashboardData?.individualMetas || METAS_PADRAO;
    const liveClaroUpGoal = goalsDB?.[monthFilter]?.claroUp !== undefined
        ? Math.ceil((Number(goalsDB[monthFilter].claroUp) || 0) / Math.max(1, safeVendedores.length || 1))
        : (Number(baseIndividualMetas.claroUp) || 0);
    const individualMetas = {
        ...baseIndividualMetas,
        claroUp: liveClaroUpGoal
    };
    const sellerMetricsMap = dashboardData?.sellerMetricsMap || {};
    const rankings = dashboardData?.rankings || {};
    const sellerDailyData = dashboardData?.sellerDailyData || {};
    const sellerProfilesMap = dashboardData?.sellerProfilesMap || {};

    const getSellerPhoto = (sellerName) => {
        if (!sellerName) return '';
        const targetUpper = String(sellerName).trim().toUpperCase();
        if (globalUser?.name && String(globalUser.name).trim().toUpperCase() === targetUpper && globalUser?.photoUrl !== undefined) {
            return globalUser.photoUrl || '';
        }
        const matchedUser = Object.values(usersDB || {}).find(u => u && String(u.name || '').trim().toUpperCase() === targetUpper);
        if (matchedUser && matchedUser.photoUrl !== undefined) {
            return matchedUser.photoUrl || '';
        }
        if (sellerProfilesMap[sellerName]?.photoUrl) {
            return sellerProfilesMap[sellerName].photoUrl;
        }
        const matchedProfileKey = Object.keys(sellerProfilesMap).find(k => String(k).trim().toUpperCase() === targetUpper);
        return matchedProfileKey ? (sellerProfilesMap[matchedProfileKey]?.photoUrl || '') : '';
    };

    const {
        topReceitaName, topReceitaName2, topReceitaName3,
        topPosName, topControleName, topAcessorioName,
        topAparelhoName, topResidencialName
    } = rankings;

    const getSellerMetrics = (sellerName) => {
        const base = sellerMetricsMap[sellerName] || {
            totalReceita: 0, volControle: 0, volPosPago: 0, volPosTotal: 0,
            volFibra: 0, volTv: 0, volUrTotal: 0, volAparelho: 0, volClaroUp: 0, volUpgrade: 0, volAcessorio: 0,
            volPelicula: 0, volSeguro: 0, volMesh: 0, volTrocafy: 0, volMPlay: 0
        };

        // Garante cálculo em tempo real de Claro Up, Upgrades, Migrações, Ativações e Portabilidade assim que lançado
        let volMigracao = base.volMigracao;
        let volAtivacao = base.volAtivacao;
        let volPortabilidade = base.volPortabilidade;
        let liveClaroUp = 0;
        let liveUpgrade = 0;
        let hasLiveSalesForSeller = false;

        (salesData || []).forEach(sale => {
            if (String(sale.vendedor || '').trim().toUpperCase() !== String(sellerName || '').trim().toUpperCase() || !sale.data) return;
            let saleMonth = '';
            if (sale.data.includes('/')) {
                const parts = sale.data.split('/');
                if (parts.length === 3) saleMonth = `${parts[2]}-${parts[1].padStart(2, '0')}`;
            } else if (sale.data.includes('-')) {
                saleMonth = sale.data.slice(0, 7);
            }
            if (saleMonth !== monthFilter) return;
            hasLiveSalesForSeller = true;

            const pBase = String(sale.produtoBase || sale.produto || '').toUpperCase();
            const op = String(sale.tipoOperacao || sale.operacao || '').toUpperCase();
            const sub = String(sale.subOption || sale.subtipo || '').toUpperCase();
            const addsStr = Array.isArray(sale.adicionais) ? sale.adicionais.join(' ').toUpperCase() : String(sale.adicionais || '').toUpperCase();
            const isClaroUp = addsStr.includes('CLARO UP') || addsStr.includes('CLAROUP') || pBase.includes('CLARO UP');
            const isUpgrade = !isClaroUp && (op.includes('UPGRADE') || pBase.includes('UPGRADE') || sub.includes('UPGRADE') || addsStr.includes('UPGRADE'));
            const q = sale.qtda === 0 || sale.qtda === '0' ? 0 : (Number(sale.qtda) || 1);
            if (isClaroUp) liveClaroUp += q;
            if (isUpgrade) liveUpgrade += q;
        });

        const volClaroUp = Math.max(Number(base.volClaroUp) || 0, hasLiveSalesForSeller ? liveClaroUp : 0);
        const volUpgrade = Math.max(Number(base.volUpgrade) || 0, hasLiveSalesForSeller ? liveUpgrade : 0);

        if (volMigracao === undefined || volAtivacao === undefined || volPortabilidade === undefined) {
            volMigracao = 0;
            volAtivacao = 0;
            volPortabilidade = 0;
            (salesData || []).forEach(sale => {
                if (String(sale.vendedor || '') !== sellerName || !sale.data) return;
                let saleMonth = '';
                if (sale.data.includes('/')) {
                    const parts = sale.data.split('/');
                    if (parts.length === 3) saleMonth = `${parts[2]}-${parts[1].padStart(2, '0')}`;
                } else if (sale.data.includes('-')) {
                    saleMonth = sale.data.slice(0, 7);
                }
                if (saleMonth !== monthFilter) return;

                const p = String(sale.produto || '').toUpperCase();
                const pBase = String(sale.produtoBase || sale.produto || '').toUpperCase();
                const op = String(sale.tipoOperacao || sale.operacao || '').toUpperCase();
                const sub = String(sale.subOption || sale.subtipo || '').toUpperCase();
                const port = String(sale.portabilidade || '').toUpperCase();
                const addsStr = Array.isArray(sale.adicionais) ? sale.adicionais.join(' ').toUpperCase() : String(sale.adicionais || '').toUpperCase();
                const isClaroUp = addsStr.includes('CLARO UP') || addsStr.includes('CLAROUP') || pBase.includes('CLARO UP');
                const isUpgrade = !isClaroUp && (op.includes('UPGRADE') || pBase.includes('UPGRADE') || sub.includes('UPGRADE') || addsStr.includes('UPGRADE'));
                const isDirectUpgradeOnly = !isClaroUp && (pBase === 'UPGRADE' || pBase.startsWith('UPGRADE '));
                const q = sale.qtda === 0 || sale.qtda === '0' ? 0 : (Number(sale.qtda) || 1);

                const isMovelLine = !isDirectUpgradeOnly && (p.includes('POS') || p.includes('PÓS') || p.includes('CONTROLE') || p.includes('DEPENDENTE') || p.includes('BANDA LARGA') || p.includes('FLEX') || pBase.includes('PME'));
                const isMigra = op.includes('MIGRA') || pBase.includes('MIGRA') || sub.includes('MIGRA');
                const isPort = port === 'SIM' || op.includes('PORT');

                // Regra de Operações: Ativação não deve entrar Portabilidade ou Upgrade puro
                if (isPort && !isDirectUpgradeOnly) {
                    volPortabilidade += q;
                } else if (isMigra && !isDirectUpgradeOnly) {
                    volMigracao += q;
                } else if (!isUpgrade && (op.includes('ATIVA') || isMovelLine)) {
                    volAtivacao += q;
                }
            });
        }

        return { ...base, volClaroUp, volUpgrade, volMigracao, volAtivacao, volPortabilidade };
    };

    const handleSellerClick = (seller) => {
        if (isVendedor && seller !== globalUser?.name && seller !== String(globalUser?.name || '')) {
            toast.error("Acesso restrito! Solicite a senha da Liderança para visualizar outro colaborador.");
            setAuthModal({ isOpen: true, pendingAction: null, pendingId: null, requiredRole: 'SENIOR' });
        } else {
            setSelectedSeller(seller);
        }
    };

    // ================================================================
    // CÁLCULO DE TENDÊNCIA DE META (RUN RATE)
    // Ritmo Diário = Realizado ÷ Dias Corridos
    // Projeção = Ritmo Diário × Dias Totais do Mês
    // Tendência % = (Projeção ÷ Meta) × 100
    // ================================================================
    const { trendElapsedDays, trendTotalDays, isCurrentMonth } = (() => {
        const [yStr, mStr] = String(monthFilter || '').split('-');
        const yy = parseInt(yStr, 10);
        const mm = parseInt(mStr, 10);
        if (!yy || !mm) return { trendElapsedDays: null, trendTotalDays: null, isCurrentMonth: false };
        const total = new Date(yy, mm, 0).getDate();

        // Uso estrito do horário de São Paulo para evitar distorções de fuso horário
        const todayStr = getTodaySP();
        const [cyStr, cmStr, cdStr] = todayStr.split('-');
        const cy = parseInt(cyStr, 10);
        const cm = parseInt(cmStr, 10);
        const cd = parseInt(cdStr, 10);

        if (yy === cy && mm === cm) {
            return { trendElapsedDays: Math.max(1, cd), trendTotalDays: total, isCurrentMonth: true };
        }
        return { trendElapsedDays: null, trendTotalDays: null, isCurrentMonth: false };
    })();
    const trendProps = { elapsedDays: trendElapsedDays, totalDays: trendTotalDays, isCurrentMonth };

    const dailyDataForSeller = selectedSeller ? sellerDailyData[selectedSeller] : null;
    const dailyRows = dailyDataForSeller ? dailyDataForSeller.dailyRows : [];
    const dailyTotals = dailyDataForSeller ? dailyDataForSeller.dailyTotals : {};

    const DAILY_COLUMNS = [
        { key: 'grossDia', label: 'GROSS DIA', highlight: true },
        { key: 'posPagoTotal', label: 'PÓS-PAGO' },
        { key: 'controleTotal', label: 'CONTROLE' },
        { key: 'upgrade', label: 'UPGRADE' },
        { key: 'urTotal', label: 'UR TOTAL', highlight: true },
        { key: 'fibra', label: 'FIBRA' },
        { key: 'tv', label: 'TV+' },
        { key: 'aparelho', label: 'APARELHOS' },
        { key: 'claroUp', label: 'CLARO UP' },
        { key: 'acessorio', label: 'ACESSÓRIOS' },
        { key: 'pelicula', label: 'PELÍCULAS' },
        { key: 'seguro', label: 'SEGURO' },
        { key: 'mplay', label: 'M-PLAY' },
        { key: 'receita', label: 'RECEITA (R$)', isCurrency: true, highlight: true }
    ];

    const renderValue = (val, isCurrency) => {
        if (val === null || val === undefined || val === 0) return <span className="text-neutral-400 dark:text-neutral-600">-</span>;
        return isCurrency ? applyCurrencyMask(val) : val;
    };

    return (
        <div className="flex flex-col min-h-full w-full max-w-full min-w-0 animate-fade-in transition-colors">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-3.5 sm:mb-6 gap-2.5 sm:gap-4 bg-white dark:bg-neutral-900 p-3 sm:p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm shrink-0">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-red-50 dark:bg-[#E3000F]/10 flex items-center justify-center text-[#E3000F] shrink-0">
                        <Users size={20} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-sm sm:text-lg font-bold text-neutral-800 dark:text-neutral-100 truncate">VISÃO 360° — Desempenho da Equipe</h2>
                            <span className="bg-[#E3000F] text-white text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full shadow-sm shrink-0">
                                {safeVendedores.length} Vendedores
                            </span>
                        </div>
                        <p className="text-[10px] sm:text-xs text-neutral-500 dark:text-neutral-400 font-medium truncate">Acompanhe o atingimento de metas mês a mês.</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-3 bg-neutral-50 dark:bg-neutral-800 p-1.5 sm:p-2 rounded-xl border border-neutral-200 dark:border-neutral-700 w-full sm:w-auto">
                    <Calendar size={16} className="text-neutral-500 dark:text-neutral-400 ml-1.5 sm:ml-2 shrink-0" />
                    <input
                        type="month"
                        value={monthFilter}
                        onChange={(e) => setMonthFilter(e.target.value)}
                        className="bg-transparent text-xs sm:text-sm font-bold text-neutral-700 dark:text-neutral-100 outline-none pr-2 cursor-pointer focus:text-[#E3000F] w-full sm:w-auto"
                    />
                </div>
            </div>

            {!selectedSeller ? (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-6">
                        {safeVendedores.map(seller => {
                            const isRestricted = isVendedor && seller !== globalUser?.name && seller !== String(globalUser?.name || '');
                            const metrics = isRestricted ? null : sellerMetricsMap[seller];
                            const isTopReceita = seller === topReceitaName;
                            const isTopReceita2 = seller === topReceitaName2;
                            const isTopReceita3 = seller === topReceitaName3;
                            const isTopPos = seller === topPosName;
                            const isTopControle = seller === topControleName;
                            const isTopAcessorio = seller === topAcessorioName;
                            const isTopAparelho = seller === topAparelhoName;
                            const isTopResidencial = seller === topResidencialName;
                            const pctRecMobile = (!isRestricted && metrics && individualMetas.receita > 0)
                                ? Math.round((metrics.totalReceita / individualMetas.receita) * 100)
                                : 0;
                            return (
                                <div key={seller} onClick={() => handleSellerClick(seller)} className="bg-white dark:bg-neutral-900 rounded-2xl p-3 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm hover:shadow-lg hover:border-[#E3000F]/30 dark:hover:border-[#E3000F]/50 active:scale-[0.98] sm:active:scale-100 transition-all cursor-pointer group relative overflow-hidden">
                                    {isRestricted && (
                                        <div className="absolute top-3 right-3 sm:top-4 sm:right-4 text-neutral-300 dark:text-neutral-600 group-hover:text-[#E3000F] dark:group-hover:text-[#E3000F] transition-colors" title="Acesso Sigiloso">
                                            <Lock size={15} />
                                        </div>
                                    )}
                                    {!isRestricted && metrics && (
                                        <div className="sm:hidden absolute top-3 right-3">
                                            <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${pctRecMobile >= 100 ? 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800' : 'bg-red-50 text-[#E3000F] border-red-200/70 dark:bg-[#E3000F]/15 dark:text-red-400 dark:border-[#E3000F]/30'}`}>
                                                {pctRecMobile}% Meta
                                            </span>
                                        </div>
                                    )}
                                    <div className="flex items-center gap-2.5 sm:gap-4 mb-2.5 sm:mb-4">
                                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-[#E3000F] font-bold text-sm sm:text-lg group-hover:bg-[#E3000F] group-hover:text-white transition-colors shrink-0 overflow-hidden border border-neutral-200 dark:border-neutral-700 ring-2 ring-[#E3000F]/15 sm:ring-0">
                                            {getSellerPhoto(seller) ? (
                                                <img src={getSellerPhoto(seller)} alt={seller} className="w-full h-full object-cover rounded-full" />
                                            ) : (
                                                seller.charAt(0)
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0 pr-14 sm:pr-2">
                                            <h3 className="font-extrabold sm:font-bold text-neutral-800 dark:text-neutral-100 text-sm sm:text-lg truncate leading-tight" title={seller}>{seller.split(' ').slice(0, 2).join(' ')}</h3>
                                            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 mt-1">
                                                <span className="text-[8.5px] sm:text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-1.5 sm:px-2 py-0.5 rounded uppercase tracking-wider">Vendedor</span>
                                                {isTopReceita && <span className="text-[8.5px] sm:text-[10px] font-bold text-yellow-700 bg-yellow-100 dark:bg-yellow-900/30 dark:text-yellow-400 px-1.5 py-0.5 rounded flex items-center gap-0.5 sm:gap-1" title="Vendedor com maior Receita"><Crown size={11} className="text-yellow-600 dark:text-yellow-500" /> Top 1</span>}
                                                {isTopReceita2 && <span className="text-[8.5px] sm:text-[10px] font-bold text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-300 px-1.5 py-0.5 rounded flex items-center gap-0.5 sm:gap-1" title="Vendedor com a 2ª maior Receita"><Medal size={11} className="text-slate-500 dark:text-slate-400" /> Top 2</span>}
                                                {isTopReceita3 && <span className="text-[8.5px] sm:text-[10px] font-bold text-amber-800 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400 px-1.5 py-0.5 rounded flex items-center gap-0.5 sm:gap-1" title="Vendedor com a 3ª maior Receita"><Medal size={11} className="text-amber-600 dark:text-amber-500" /> Top 3</span>}
                                                {isTopPos && <span className="text-[8.5px] sm:text-[10px] font-bold text-blue-700 bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 px-1.5 py-0.5 rounded flex items-center gap-0.5 sm:gap-1" title="Vendedor com mais Pós-pago"><Medal size={11} className="text-blue-600 dark:text-blue-500" /> Destaque Pós</span>}
                                                {isTopControle && <span className="text-[8.5px] sm:text-[10px] font-bold text-purple-700 bg-purple-100 dark:bg-purple-900/30 dark:text-purple-400 px-1.5 py-0.5 rounded flex items-center gap-0.5 sm:gap-1" title="Vendedor com mais Controle"><Medal size={11} className="text-purple-600 dark:text-purple-500" /> Destaque Controle</span>}
                                                {isTopAparelho && <span className="text-[8.5px] sm:text-[10px] font-bold text-pink-700 bg-pink-100 dark:bg-pink-900/30 dark:text-pink-400 px-1.5 py-0.5 rounded flex items-center gap-0.5 sm:gap-1" title="Vendedor com mais Aparelhos"><Medal size={11} className="text-pink-600 dark:text-pink-500" /> Destaque Aparelho</span>}
                                                {isTopAcessorio && <span className="text-[8.5px] sm:text-[10px] font-bold text-orange-700 bg-orange-100 dark:bg-orange-900/30 dark:text-orange-400 px-1.5 py-0.5 rounded flex items-center gap-0.5 sm:gap-1" title="Vendedor com mais Acessórios"><Medal size={11} className="text-orange-600 dark:text-orange-500" /> Destaque Acessórios</span>}
                                                {isTopResidencial && <span className="text-[8.5px] sm:text-[10px] font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400 px-1.5 py-0.5 rounded flex items-center gap-0.5 sm:gap-1" title="Vendedor com mais Vendas Residenciais"><Medal size={11} className="text-emerald-600 dark:text-emerald-500" /> Destaque Residencial</span>}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="pt-2.5 sm:pt-4 border-t border-neutral-100 dark:border-neutral-800">
                                        {isRestricted ? (
                                            <div className="flex sm:flex-col items-center justify-center gap-2 sm:gap-0 py-1 sm:py-2 opacity-50">
                                                <Lock size={16} className="sm:mb-1 text-neutral-400 dark:text-neutral-500" />
                                                <span className="text-[9.5px] sm:text-[10px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-widest">Acesso Sigiloso</span>
                                            </div>
                                        ) : (
                                            <>
                                                {/* VISUAL LÚDICO DE APLICATIVO SOMENTE NO CELULAR (< 640px) */}
                                                <div className="sm:hidden space-y-2">
                                                    <div className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full transition-all duration-700 ${pctRecMobile >= 100 ? 'bg-emerald-500' : 'bg-gradient-to-r from-[#E3000F] to-rose-500'}`}
                                                            style={{ width: `${Math.min(pctRecMobile, 100)}%` }}
                                                        />
                                                    </div>
                                                    <div className="grid grid-cols-3 gap-1.5">
                                                        <div className="bg-red-50/60 dark:bg-[#E3000F]/10 border border-red-100/80 dark:border-[#E3000F]/20 rounded-xl p-1.5 text-center min-w-0">
                                                            <div className="text-[8px] font-extrabold uppercase tracking-wider text-[#E3000F] truncate">Receita</div>
                                                            <div className="text-[11px] font-black text-neutral-900 dark:text-white truncate mt-0.5">{applyCurrencyMask(metrics.totalReceita)}</div>
                                                            <div className="text-[7.5px] font-semibold text-neutral-400 dark:text-neutral-500 truncate">/ {applyCurrencyMask(individualMetas.receita)}</div>
                                                        </div>
                                                        <div className="bg-blue-50/60 dark:bg-blue-950/25 border border-blue-100/80 dark:border-blue-900/30 rounded-xl p-1.5 text-center min-w-0">
                                                            <div className="text-[8px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400 truncate">Pós Total</div>
                                                            <div className="text-xs font-black text-neutral-900 dark:text-white leading-tight mt-0.5">
                                                                {metrics.volPosTotal} <span className="text-[8.5px] font-bold text-neutral-400">/ {Number.isInteger(individualMetas.posTotal) ? individualMetas.posTotal : individualMetas.posTotal.toFixed(1)}</span>
                                                            </div>
                                                        </div>
                                                        <div className="bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-100/80 dark:border-emerald-900/30 rounded-xl p-1.5 text-center min-w-0">
                                                            <div className="text-[8px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 truncate">UR Total</div>
                                                            <div className="text-xs font-black text-neutral-900 dark:text-white leading-tight mt-0.5">
                                                                {metrics.volUrTotal} <span className="text-[8.5px] font-bold text-neutral-400">/ {Number.isInteger(individualMetas.urTotal) ? individualMetas.urTotal : individualMetas.urTotal.toFixed(1)}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* VISUAL PADRÃO DESKTOP / TABLET (>= 640px) */}
                                                <div className="hidden sm:block space-y-3">
                                                    <div className="flex justify-between items-end mb-2 gap-2">
                                                        <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase">Receita (Mês)</span>
                                                        <div className="text-right shrink-0">
                                                            <span className="text-xl font-bold text-neutral-800 dark:text-neutral-100">{applyCurrencyMask(metrics.totalReceita)}</span>
                                                            <span className="text-xs font-bold text-neutral-400 dark:text-neutral-500 ml-1">/ {applyCurrencyMask(individualMetas.receita)}</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex justify-between items-end gap-2">
                                                        <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase">Pós Total</span>
                                                        <div className="text-right shrink-0">
                                                            <span className="text-xl font-bold text-neutral-800 dark:text-neutral-100">{metrics.volPosTotal}</span>
                                                            <span className="text-xs font-bold text-neutral-400 dark:text-neutral-500 ml-1">/ {Number.isInteger(individualMetas.posTotal) ? individualMetas.posTotal : individualMetas.posTotal.toFixed(1)}</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex justify-between items-end gap-2">
                                                        <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase">UR Total</span>
                                                        <div className="text-right shrink-0">
                                                            <span className="text-xl font-bold text-neutral-800 dark:text-neutral-100">{metrics.volUrTotal}</span>
                                                            <span className="text-xs font-bold text-neutral-400 dark:text-neutral-500 ml-1">/ {Number.isInteger(individualMetas.urTotal) ? individualMetas.urTotal : individualMetas.urTotal.toFixed(1)}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            ) : (
                <div className="flex flex-col h-full w-full max-w-full min-w-0 animate-fade-in transition-colors">
                    <div className="flex flex-col md:flex-row md:items-center justify-between mb-3.5 sm:mb-4 bg-white dark:bg-neutral-900 p-3.5 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm gap-3 sm:gap-4 shrink-0">
                        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                            <button onClick={() => setSelectedSeller(null)} className="p-2 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-full text-neutral-600 dark:text-neutral-300 transition-colors shrink-0">
                                <ArrowLeft size={18} />
                            </button>
                            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-[#E3000F] font-bold text-sm sm:text-base shrink-0 overflow-hidden border border-neutral-200 dark:border-neutral-700">
                                {getSellerPhoto(selectedSeller) ? (
                                    <img src={getSellerPhoto(selectedSeller)} alt={selectedSeller} className="w-full h-full object-cover rounded-full" />
                                ) : (
                                    String(selectedSeller || '').charAt(0)
                                )}
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-sm sm:text-xl font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5 flex-wrap truncate">Desempenho: <span className="text-[#E3000F] uppercase truncate">{selectedSeller}</span></h2>
                                <p className="text-[10px] sm:text-xs text-neutral-500 dark:text-neutral-400 font-medium truncate">Acompanhamento detalhado de Meta x Realizado.</p>
                            </div>
                        </div>
                        <div className="md:min-w-[300px] lg:min-w-[340px] w-full md:w-auto mt-1 md:mt-0">
                            <ProgressBar label="RECEITA TOTAL" realizado={getSellerMetrics(selectedSeller).totalReceita} meta={individualMetas.receita} isCurrency={true} isDark={false} {...trendProps} />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:flex overflow-x-auto scrollbar-hide bg-neutral-200/70 dark:bg-neutral-900 sm:bg-transparent p-1 sm:p-0 rounded-xl sm:rounded-none sm:border-b border-neutral-200 dark:border-neutral-800 mb-4 sm:mb-6 shrink-0 gap-1 sm:gap-0" onWheel={(e) => e.currentTarget.scrollLeft += e.deltaY}>
                        <button onClick={() => setActiveSubTab('DESEMPENHO')} className={`px-2 sm:px-6 py-2 sm:py-3 text-[10px] sm:text-sm font-black sm:font-bold uppercase tracking-tight sm:tracking-wider transition-all rounded-lg sm:rounded-none sm:border-b-2 truncate ${activeSubTab === 'DESEMPENHO' ? 'bg-white dark:bg-neutral-800 sm:bg-white sm:dark:bg-neutral-900 text-[#E3000F] shadow-sm sm:shadow-none sm:border-[#E3000F]' : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'}`}>DASHBOARD</button>
                        <button onClick={() => setActiveSubTab('DIARIO')} className={`px-2 sm:px-6 py-2 sm:py-3 text-[10px] sm:text-sm font-black sm:font-bold uppercase tracking-tight sm:tracking-wider transition-all rounded-lg sm:rounded-none sm:border-b-2 truncate ${activeSubTab === 'DIARIO' ? 'bg-white dark:bg-neutral-800 sm:bg-white sm:dark:bg-neutral-900 text-[#E3000F] shadow-sm sm:shadow-none sm:border-[#E3000F]' : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'}`}>Resultado Diário</button>
                        <button onClick={() => setActiveSubTab('NECESSIDADE_DIARIA')} className={`px-2 sm:px-6 py-2 sm:py-3 text-[10px] sm:text-sm font-black sm:font-bold uppercase tracking-tight sm:tracking-wider transition-all rounded-lg sm:rounded-none sm:border-b-2 truncate ${activeSubTab === 'NECESSIDADE_DIARIA' ? 'bg-white dark:bg-neutral-800 sm:bg-white sm:dark:bg-neutral-900 text-[#E3000F] shadow-sm sm:shadow-none sm:border-[#E3000F]' : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'}`}>Necessidade Diária</button>
                        <button onClick={() => setActiveSubTab('AUDITAR_VENDAS')} className={`px-2 sm:px-6 py-2 sm:py-3 text-[10px] sm:text-sm font-black sm:font-bold uppercase tracking-tight sm:tracking-wider transition-all rounded-lg sm:rounded-none sm:border-b-2 truncate flex items-center justify-center gap-1.5 ${activeSubTab === 'AUDITAR_VENDAS' ? 'bg-white dark:bg-neutral-800 sm:bg-white sm:dark:bg-neutral-900 text-[#E3000F] shadow-sm sm:shadow-none sm:border-[#E3000F]' : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'}`}>
                            <ClipboardCheck size={14} className="shrink-0 hidden sm:inline" />
                            Auditar Vendas
                        </button>
                    </div>

                    {activeSubTab === 'NECESSIDADE_DIARIA' ? (() => {
                        // Cálculos Extratos para Necessidade Diária por Faixa de Atingimento
                        let remainingDays = 0;
                        const [yearStr, monthStr] = (monthFilter || '').split('-');
                        if (yearStr && monthStr) {
                            const year = parseInt(yearStr, 10);
                            const month = parseInt(monthStr, 10);
                            const daysInMonth = new Date(year, month, 0).getDate();
                            const todayStr = getTodaySP();
                            const [cyStr, cmStr, cdStr] = todayStr.split('-');
                            const currentY = parseInt(cyStr, 10);
                            const currentM = parseInt(cmStr, 10);
                            const currentD = parseInt(cdStr, 10);
                            if (year > currentY || (year === currentY && month > currentM)) remainingDays = daysInMonth;
                            else if (year === currentY && month === currentM) remainingDays = Math.max(1, daysInMonth - currentD + 1);
                        }

                        const safePct = Math.max(1, Math.min(500, Number(targetFaixaPct) || 100));
                        const faixaMult = safePct / 100;
                        const activeFaixaObj = FAIXAS_NECESSIDADE.find(f => f.pct === safePct);

                        const buildIndicator = (label, baseMeta, real, isCurrency) => {
                            const metaBase = Number(baseMeta) || 0;
                            const metaAlvo = isCurrency ? (metaBase * faixaMult) : Math.ceil(metaBase * faixaMult);
                            const diff = metaAlvo - real;
                            const atingidoBasePct = metaBase > 0 ? Math.round((real / metaBase) * 100) : 0;
                            const progressoAlvoPct = metaAlvo > 0 ? Math.min(100, Math.round((real / metaAlvo) * 100)) : (real > 0 ? 100 : 0);

                            let nec;
                            if (metaAlvo <= 0) {
                                nec = { faltam: 0, porDia: 0, isBatida: false, isSemMeta: true };
                            } else if (diff <= 0) {
                                nec = { faltam: 0, porDia: 0, isBatida: true };
                            } else if (remainingDays === 0) {
                                nec = { faltam: diff, porDia: 0, isEncerrado: true };
                            } else {
                                const pd = isCurrency ? (diff / remainingDays) : Math.ceil(diff / remainingDays);
                                nec = { faltam: diff, porDia: pd, isBatida: false };
                            }
                            return { label, metaBase, metaAlvo, real, isCurrency, atingidoBasePct, progressoAlvoPct, nec };
                        };

                        const metrics = getSellerMetrics(selectedSeller);

                        const necessidadeData = [
                            buildIndicator('Receita (R$)', individualMetas.receita, metrics.totalReceita, true),
                            buildIndicator('Pós Total', individualMetas.posTotal, metrics.volPosTotal, false),
                            buildIndicator('Pós-Pago', individualMetas.posPago, metrics.volPosPago, false),
                            buildIndicator('Controle', individualMetas.controle, metrics.volControle, false),
                            buildIndicator('Upgrade', individualMetas.upgrade || 0, metrics.volUpgrade || 0, false),
                            buildIndicator('UR Total', individualMetas.urTotal, metrics.volUrTotal, false),
                            buildIndicator('Fibra', individualMetas.fibra, metrics.volFibra, false),
                            buildIndicator('TV+ / Box', individualMetas.tv, metrics.volTv, false),
                            buildIndicator('Aparelhos', individualMetas.aparelho, metrics.volAparelho, false),
                            buildIndicator('Claro Up', individualMetas.claroUp || 0, metrics.volClaroUp || 0, false),
                            buildIndicator('Acessórios', individualMetas.acessorio, metrics.volAcessorio, false),
                            buildIndicator('Películas', individualMetas.pelicula, metrics.volPelicula, false),
                            buildIndicator('Seguro', individualMetas.seguro, metrics.volSeguro, false),
                            buildIndicator('M-Play', individualMetas.mplay, metrics.volMPlay, false),
                            buildIndicator('Trocafy', individualMetas.trocafy, metrics.volTrocafy, false),
                            buildIndicator('Mesh', individualMetas.mesh, metrics.volMesh, false)
                        ];

                        const comMeta = necessidadeData.filter(d => !d.nec.isSemMeta);
                        const batidosNaFaixa = comMeta.filter(d => d.nec.isBatida).length;

                        return (
                            <div className="flex-1 pb-6 space-y-4 sm:space-y-6 overflow-y-auto scrollbar-thin">
                                <div className="bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm flex flex-col relative overflow-hidden">
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
                                        <div className="flex items-center gap-2.5">
                                            <div className="p-2 bg-red-50 dark:bg-[#E3000F]/10 text-[#E3000F] rounded-lg shrink-0"><Target size={18} /></div>
                                            <div>
                                                <h3 className="font-bold text-neutral-800 dark:text-neutral-100 text-sm sm:text-lg uppercase tracking-wide flex items-center gap-2 flex-wrap">
                                                    Necessidade Diária
                                                    <span className="text-[10px] sm:text-xs font-black px-2.5 py-0.5 rounded-full bg-[#E3000F]/10 text-[#E3000F] border border-[#E3000F]/20">
                                                        Alvo: {safePct}% {activeFaixaObj ? `(${activeFaixaObj.nome})` : '(Personalizado)'}
                                                    </span>
                                                </h3>
                                                <p className="text-[11px] sm:text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                                                    Selecione a faixa de atingimento que você busca alcançar para recalcular a necessidade diária de todos os indicadores (ex: 150% de Fibra, Receita, Pós...).
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 flex-wrap shrink-0">
                                            <span className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-[11px] font-bold text-neutral-700 dark:text-neutral-200">
                                                {remainingDays > 0 ? `${remainingDays} dia${remainingDays > 1 ? 's' : ''} restante${remainingDays > 1 ? 's' : ''}` : 'Mês encerrado'}
                                            </span>
                                            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/50 text-[11px] font-black">
                                                {batidosNaFaixa}/{comMeta.length} na faixa {safePct}%
                                            </span>
                                        </div>
                                    </div>

                                    {/* SELETOR DE FAIXA DE ATINGIMENTO */}
                                    <div className="mb-5 p-3 sm:p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700/80">
                                        <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
                                            <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-neutral-600 dark:text-neutral-300 flex items-center gap-1.5">
                                                <TrendingUp size={14} className="text-[#E3000F]" />
                                                Selecione sua Faixa Alvo de Atingimento
                                            </span>
                                            <div className="flex items-center gap-1.5 bg-white dark:bg-neutral-900 px-2.5 py-1 rounded-xl border border-neutral-200 dark:border-neutral-700">
                                                <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 uppercase">Outra %:</span>
                                                <input
                                                    type="number"
                                                    min={50}
                                                    max={300}
                                                    step={5}
                                                    value={targetFaixaPct}
                                                    onChange={(e) => {
                                                        const v = parseInt(e.target.value, 10);
                                                        setTargetFaixaPct(Number.isNaN(v) ? 100 : v);
                                                    }}
                                                    className="w-14 text-center text-xs font-black text-[#E3000F] bg-transparent outline-none"
                                                    title="Digite qualquer percentual alvo (ex: 115, 130, 150, 200)"
                                                />
                                                <span className="text-xs font-black text-neutral-400">%</span>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                                            {FAIXAS_NECESSIDADE.map((faixa) => {
                                                const isSelected = safePct === faixa.pct;
                                                return (
                                                    <button
                                                        key={faixa.id}
                                                        type="button"
                                                        onClick={() => setTargetFaixaPct(faixa.pct)}
                                                        className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                                                            isSelected
                                                                ? 'bg-[#E3000F] border-[#E3000F] text-white shadow-md shadow-red-500/20'
                                                                : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:border-[#E3000F]/50'
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between gap-1">
                                                            <span className={`text-[10px] font-black uppercase tracking-wider ${isSelected ? 'text-red-100' : 'text-neutral-500 dark:text-neutral-400'}`}>
                                                                {faixa.nome}
                                                            </span>
                                                            <span className={`text-sm font-black ${isSelected ? 'text-white' : 'text-[#E3000F]'}`}>
                                                                {faixa.pct}%
                                                            </span>
                                                        </div>
                                                        <span className={`text-[10px] font-semibold mt-1 truncate ${isSelected ? 'text-white/90' : 'text-neutral-400 dark:text-neutral-500'}`}>
                                                            {faixa.desc}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
                                        {necessidadeData.map((ind, i) => (
                                            <div key={i} className={`p-3 sm:p-4 rounded-xl border transition-colors min-w-0 flex flex-col justify-between ${
                                                ind.nec.isBatida
                                                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                                                    : 'bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-700 hover:border-[#E3000F]/30'
                                            }`}>
                                                <div>
                                                    <div className="flex items-center justify-between gap-1 mb-1">
                                                        <span className="text-[9px] sm:text-[10px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider truncate">{ind.label}</span>
                                                        {!ind.nec.isSemMeta && (
                                                            <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md shrink-0 ${
                                                                ind.atingidoBasePct >= safePct
                                                                    ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400'
                                                                    : ind.atingidoBasePct >= 100
                                                                        ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400'
                                                                        : 'bg-neutral-200/80 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300'
                                                            }`}>
                                                                {ind.atingidoBasePct}%
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className={`text-sm sm:text-xl font-black truncate ${ind.label === 'Receita (R$)' ? 'text-[#E3000F]' : 'text-neutral-800 dark:text-neutral-100'}`}>
                                                        {ind.nec.isSemMeta ? <span className="text-xs font-bold text-neutral-400">Sem meta</span> :
                                                            ind.nec.isBatida ? <span className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400">Faixa {safePct}% Batida 🎉</span> :
                                                                ind.nec.isEncerrado ? <span className="text-xs sm:text-sm font-bold text-neutral-400">Mês encerrado</span> :
                                                                    (ind.isCurrency ? applyCurrencyMask(ind.nec.porDia) + ' /dia' : Math.ceil(ind.nec.porDia) + ' /dia')}
                                                    </div>
                                                </div>

                                                <div className="mt-2.5">
                                                    {!ind.nec.isSemMeta && (
                                                        <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden mb-1.5">
                                                            <div
                                                                className={`h-full rounded-full transition-all duration-500 ${ind.nec.isBatida ? 'bg-emerald-500' : 'bg-[#E3000F]'}`}
                                                                style={{ width: `${ind.progressoAlvoPct}%` }}
                                                            />
                                                        </div>
                                                    )}
                                                    <div className="flex items-center justify-between gap-1 text-[8.5px] sm:text-[9px] text-neutral-500 dark:text-neutral-400 font-bold">
                                                        <span className="truncate">
                                                            Real: {ind.isCurrency ? applyCurrencyMask(ind.real) : ind.real}
                                                        </span>
                                                        <span className="truncate text-right">
                                                            Alvo ({safePct}%): {ind.isCurrency ? applyCurrencyMask(ind.metaAlvo) : ind.metaAlvo}
                                                        </span>
                                                    </div>
                                                    <div className="text-[8.5px] sm:text-[9px] text-neutral-400 dark:text-neutral-500 mt-0.5 font-bold truncate">
                                                        Faltam: {ind.isCurrency ? applyCurrencyMask(ind.nec.faltam) : Math.ceil(ind.nec.faltam)}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        );
                    })() : activeSubTab === 'AUDITAR_VENDAS' ? (() => {
                        const [yearStr, monthStr] = (monthFilter || '').split('-');
                        const year = parseInt(yearStr, 10) || new Date().getFullYear();
                        const month = parseInt(monthStr, 10) || (new Date().getMonth() + 1);
                        const daysInMonth = new Date(year, month, 0).getDate();
                        const firstWeekDay = new Date(year, month - 1, 1).getDay(); // 0 = Dom .. 6 = Sáb
                        const targetSellerUpper = String(selectedSeller || '').trim().toUpperCase();

                        const todayStrSP = getTodaySP();
                        const [tyStr, tmStr, tdStr] = String(todayStrSP || '').split('-');
                        const isCurrentAuditMonth = parseInt(tyStr, 10) === year && parseInt(tmStr, 10) === month;
                        const todayDayNum = isCurrentAuditMonth ? (parseInt(tdStr, 10) || 1) : null;

                        const MONTH_NAMES_PT = [
                            'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
                            'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
                        ];
                        const weekDayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
                        const weekDayFullNames = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

                        const sellerMonthSales = (salesData || []).filter((sale) => {
                            if (!sale || !sale.data) return false;
                            if (String(sale.vendedor || '').trim().toUpperCase() !== targetSellerUpper) return false;
                            const d = String(sale.data).trim();
                            let saleMonth = '';
                            if (d.includes('/')) {
                                const parts = d.split('/');
                                if (parts.length === 3) saleMonth = `${parts[2].slice(0, 4)}-${parts[1].padStart(2, '0')}`;
                            } else if (d.includes('-')) {
                                saleMonth = d.slice(0, 7);
                            }
                            return saleMonth === monthFilter;
                        });

                        const extractDayNum = (dateStr) => {
                            const d = String(dateStr || '').trim();
                            if (d.includes('/')) return parseInt(d.split('/')[0], 10) || 0;
                            if (d.includes('-')) return parseInt(d.slice(8, 10), 10) || 0;
                            return 0;
                        };

                        const allSalesByDay = {};
                        sellerMonthSales.forEach((sale) => {
                            const dayNum = extractDayNum(sale.data);
                            if (dayNum >= 1 && dayNum <= daysInMonth) {
                                if (!allSalesByDay[dayNum]) allSalesByDay[dayNum] = [];
                                allSalesByDay[dayNum].push(sale);
                            }
                        });

                        const searchLower = auditSearch.trim().toLowerCase();
                        const hasActiveFilter = Boolean(searchLower) || auditFilterGed !== 'TODOS';

                        const filteredAuditSales = sellerMonthSales.filter((sale) => {
                            const hasGed = Boolean(String(sale.ged || '').trim());
                            if (auditFilterGed === 'COM_GED' && !hasGed) return false;
                            if (auditFilterGed === 'SEM_GED' && hasGed) return false;
                            if (!searchLower) return true;
                            const hay = [
                                sale.produto,
                                sale.produtoBase,
                                sale.ged,
                                sale.infoPessoal,
                                sale.acessorioGestao,
                                sale.celular,
                                sale.contrato,
                                sale.tipoOperacao,
                                sale.data
                            ].map(v => String(v || '').toLowerCase()).join(' ');
                            return hay.includes(searchLower);
                        });

                        const filteredSalesByDay = {};
                        filteredAuditSales.forEach((sale) => {
                            const dayNum = extractDayNum(sale.data);
                            if (dayNum >= 1 && dayNum <= daysInMonth) {
                                if (!filteredSalesByDay[dayNum]) filteredSalesByDay[dayNum] = [];
                                filteredSalesByDay[dayNum].push(sale);
                            }
                        });

                        const daysWithFilteredSales = Object.keys(filteredSalesByDay).map(Number).sort((a, b) => a - b);
                        const daysWithAnySales = Object.keys(allSalesByDay).map(Number).sort((a, b) => a - b);

                        // Define o dia ativo no calendário
                        const activeDay = (() => {
                            if (selectedAuditDay && selectedAuditDay >= 1 && selectedAuditDay <= daysInMonth) {
                                return selectedAuditDay;
                            }
                            if (hasActiveFilter && daysWithFilteredSales.length > 0) {
                                return daysWithFilteredSales[daysWithFilteredSales.length - 1];
                            }
                            if (todayDayNum && (allSalesByDay[todayDayNum] || []).length > 0) {
                                return todayDayNum;
                            }
                            if (daysWithAnySales.length > 0) {
                                return daysWithAnySales[daysWithAnySales.length - 1];
                            }
                            return todayDayNum || 1;
                        })();

                        const totalVendasMes = sellerMonthSales.length;
                        const totalComGed = sellerMonthSales.filter(s => Boolean(String(s.ged || '').trim())).length;
                        const totalSemGed = totalVendasMes - totalComGed;
                        const totalReceitaMes = sellerMonthSales.reduce((acc, s) => acc + (Number(s.receita) || 0), 0);

                        const daysPendingGedList = daysWithAnySales.filter((d) =>
                            (allSalesByDay[d] || []).some((s) => !String(s.ged || '').trim())
                        );

                        const getDraft = (sale) => {
                            const d = auditDrafts[sale.id];
                            return {
                                ged: d?.ged !== undefined ? d.ged : (sale.ged || ''),
                                infoPessoal: d?.infoPessoal !== undefined ? d.infoPessoal : (sale.infoPessoal || ''),
                                acessorioGestao: d?.acessorioGestao !== undefined ? d.acessorioGestao : (sale.acessorioGestao || '')
                            };
                        };

                        const updateDraft = (saleId, field, value) => {
                            setAuditDrafts(prev => ({
                                ...prev,
                                [saleId]: {
                                    ...(prev[saleId] || {}),
                                    [field]: value
                                }
                            }));
                        };

                        const isDirtySale = (sale) => {
                            const d = auditDrafts[sale.id];
                            if (!d) return false;
                            const gedCur = d.ged !== undefined ? d.ged : (sale.ged || '');
                            const infoCur = d.infoPessoal !== undefined ? d.infoPessoal : (sale.infoPessoal || '');
                            const acessCur = d.acessorioGestao !== undefined ? d.acessorioGestao : (sale.acessorioGestao || '');
                            return gedCur !== (sale.ged || '') || infoCur !== (sale.infoPessoal || '') || acessCur !== (sale.acessorioGestao || '');
                        };

                        const saveAuditSale = (sale) => {
                            if (typeof setSalesData !== 'function') {
                                toast.error('Não foi possível salvar a auditoria no momento.');
                                return;
                            }
                            const draft = getDraft(sale);
                            const gedTrim = String(draft.ged || '').trim();
                            const infoTrim = String(draft.infoPessoal || '').trim();
                            const acessTrim = String(draft.acessorioGestao || '').trim();

                            setSalesData(prev => (prev || []).map(s =>
                                s.id === sale.id
                                    ? { ...s, ged: gedTrim, infoPessoal: infoTrim, acessorioGestao: acessTrim }
                                    : s
                            ));
                            setAuditDrafts(prev => {
                                const next = { ...prev };
                                delete next[sale.id];
                                return next;
                            });
                            toast.success('GED° e auditoria da venda salvos!');
                        };

                        const saveMultipleAuditSales = (salesList) => {
                            if (typeof setSalesData !== 'function') return;
                            const dirtyItems = (salesList || []).filter(isDirtySale);
                            if (dirtyItems.length === 0) return;

                            const updatesMap = new Map();
                            dirtyItems.forEach((s) => {
                                const d = getDraft(s);
                                updatesMap.set(s.id, {
                                    ged: String(d.ged || '').trim(),
                                    infoPessoal: String(d.infoPessoal || '').trim(),
                                    acessorioGestao: String(d.acessorioGestao || '').trim()
                                });
                            });

                            setSalesData(prev => (prev || []).map(s =>
                                updatesMap.has(s.id) ? { ...s, ...updatesMap.get(s.id) } : s
                            ));
                            setAuditDrafts(prev => {
                                const next = { ...prev };
                                dirtyItems.forEach((s) => { delete next[s.id]; });
                                return next;
                            });
                            toast.success(`${dirtyItems.length} venda(s) atualizada(s) com sucesso!`);
                        };

                        const handleSelectCalendarDay = (dayNum) => {
                            setSelectedAuditDay(dayNum);
                            setAuditShowAllSearch(false);
                            setTimeout(() => {
                                auditDayListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                            }, 60);
                        };

                        const changeAuditMonth = (delta) => {
                            if (typeof setMonthFilter !== 'function') return;
                            const d = new Date(year, month - 1 + delta, 1);
                            const nextYm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                            setMonthFilter(nextYm);
                        };

                        const calendarCells = [
                            ...Array.from({ length: firstWeekDay }, () => null),
                            ...Array.from({ length: daysInMonth }, (_, idx) => idx + 1)
                        ];

                        const monthPadded = String(month).padStart(2, '0');
                        const activeDayPadded = String(activeDay).padStart(2, '0');
                        const activeDateObj = new Date(year, month - 1, activeDay);
                        const activeWeekDayFull = weekDayFullNames[activeDateObj.getDay()];

                        const selectedDaySales = hasActiveFilter
                            ? (filteredSalesByDay[activeDay] || [])
                            : (allSalesByDay[activeDay] || []);
                        const selectedDayAllCount = (allSalesByDay[activeDay] || []).length;
                        const selectedDayReceita = selectedDaySales.reduce((acc, s) => acc + (Number(s.receita) || 0), 0);
                        const selectedDayDirtyCount = selectedDaySales.filter(isDirtySale).length;

                        const renderAuditSaleRow = (sale, showDateBadge = false) => {
                            const draft = getDraft(sale);
                            const dirty = isDirtySale(sale);
                            const hasSavedGed = Boolean(String(sale.ged || '').trim());
                            const saleDayNum = extractDayNum(sale.data);

                            return (
                                <div key={sale.id} className="p-3.5 sm:p-4 hover:bg-neutral-50/60 dark:hover:bg-neutral-800/25 transition-colors">
                                    {/* CABEÇALHO DA VENDA */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                                            {showDateBadge && saleDayNum > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleSelectCalendarDay(saleDayNum)}
                                                    className="px-2 py-0.5 rounded-md bg-[#E3000F] text-white text-[10px] font-black cursor-pointer"
                                                >
                                                    Dia {String(saleDayNum).padStart(2, '0')}/{monthPadded}
                                                </button>
                                            )}
                                            <span className="font-black text-xs sm:text-sm text-neutral-900 dark:text-neutral-100">
                                                {sale.produto || sale.produtoBase || 'Venda'}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[10px] font-bold text-neutral-600 dark:text-neutral-300">
                                                Qtd: {sale.qtda || 1}
                                            </span>
                                            {sale.tipoOperacao && (
                                                <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 text-[10px] font-bold uppercase">
                                                    {sale.tipoOperacao}
                                                </span>
                                            )}
                                            {sale.portabilidade === 'SIM' && (
                                                <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold uppercase">
                                                    PORT{sale.operadoraOrigem ? ` • ${sale.operadoraOrigem}` : ''}
                                                </span>
                                            )}
                                            {sale.sistemaSolar === 'SIM' && (
                                                <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-[10px] font-black uppercase inline-flex items-center gap-1">
                                                    <Sun size={10} /> SOLAR
                                                </span>
                                            )}
                                            {sale.celular && (
                                                <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                                                    CEL: {sale.celular}
                                                </span>
                                            )}
                                            {sale.contrato && sale.contrato !== '-' && (
                                                <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                                                    CTR: {sale.contrato}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            {hasSavedGed && !dirty ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-[10px] font-black">
                                                    <CheckCircle2 size={11} /> GED° OK
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 text-[10px] font-black">
                                                    <AlertCircle size={11} /> {dirty ? 'Não salvo' : 'Sem GED°'}
                                                </span>
                                            )}
                                            <span className="text-sm font-black text-[#E3000F]">
                                                {applyCurrencyMask(sale.receita || 0)}
                                            </span>
                                        </div>
                                    </div>

                                    {/* CAMPOS EXCLUSIVOS DA VISÃO 360: GED°, INFORMAÇÃO PESSOAL E ACESSÓRIOS DE GESTÃO */}
                                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                                        <div className="md:col-span-3">
                                            <label className="text-[10px] font-black uppercase tracking-wider text-[#E3000F] mb-1 flex items-center gap-1">
                                                <Tag size={11} /> GED°:
                                            </label>
                                            <div className="relative flex items-center">
                                                <input
                                                    type="text"
                                                    value={draft.ged}
                                                    onChange={(e) => updateDraft(sale.id, 'ged', e.target.value)}
                                                    onKeyDown={(e) => { if (e.key === 'Enter') saveAuditSale(sale); }}
                                                    placeholder="Digite o nº do GED°..."
                                                    className="w-full px-3 py-2 pr-8 text-xs font-mono font-bold bg-red-50/40 dark:bg-[#E3000F]/5 border border-[#E3000F]/30 dark:border-[#E3000F]/40 rounded-xl outline-none focus:border-[#E3000F] focus:ring-2 focus:ring-[#E3000F]/15 text-neutral-900 dark:text-neutral-100"
                                                />
                                                {draft.ged && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            navigator.clipboard?.writeText(draft.ged);
                                                            toast.success('GED° copiado!');
                                                        }}
                                                        title="Copiar GED°"
                                                        className="absolute right-2 text-neutral-400 hover:text-[#E3000F] transition-colors cursor-pointer"
                                                    >
                                                        <Copy size={13} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        <div className="md:col-span-4">
                                            <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1 flex items-center gap-1">
                                                <StickyNote size={11} /> Informação Pessoal
                                            </label>
                                            <input
                                                type="text"
                                                value={draft.infoPessoal}
                                                onChange={(e) => updateDraft(sale.id, 'infoPessoal', e.target.value)}
                                                onKeyDown={(e) => { if (e.key === 'Enter') saveAuditSale(sale); }}
                                                placeholder="Anotação pessoal desta venda..."
                                                className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl outline-none focus:border-[#E3000F] text-neutral-800 dark:text-neutral-100"
                                            />
                                        </div>

                                        <div className="md:col-span-3">
                                            <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1 block">
                                                Acessórios de Gestão
                                            </label>
                                            <input
                                                type="text"
                                                value={draft.acessorioGestao}
                                                onChange={(e) => updateDraft(sale.id, 'acessorioGestao', e.target.value)}
                                                onKeyDown={(e) => { if (e.key === 'Enter') saveAuditSale(sale); }}
                                                placeholder="Ex: Creditado, Conferir, Pendência..."
                                                className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl outline-none focus:border-[#E3000F] text-neutral-800 dark:text-neutral-100"
                                            />
                                        </div>

                                        <div className="md:col-span-2">
                                            <button
                                                type="button"
                                                onClick={() => saveAuditSale(sale)}
                                                disabled={!dirty}
                                                className={`w-full py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                                                    dirty
                                                        ? 'bg-[#E3000F] hover:bg-red-700 text-white shadow-sm shadow-red-500/30 cursor-pointer'
                                                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-500 cursor-default'
                                                }`}
                                            >
                                                <Save size={13} />
                                                {dirty ? 'Salvar GED°' : 'Salvo'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        };

                        return (
                            <div className="flex-1 pb-6 space-y-4 overflow-y-auto scrollbar-thin">
                                <div className="bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-5">
                                    {/* TOPO: TÍTULO + RESUMO DO MÊS */}
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className="p-2 bg-red-50 dark:bg-[#E3000F]/10 text-[#E3000F] rounded-lg shrink-0"><Calendar size={18} /></div>
                                            <div>
                                                <h3 className="font-bold text-neutral-800 dark:text-neutral-100 text-sm sm:text-lg uppercase tracking-wide">
                                                    Calendário de Auditoria — GED° &amp; Controle Pessoal
                                                </h3>
                                                <p className="text-[11px] sm:text-xs text-neutral-500 dark:text-neutral-400">
                                                    Clique em qualquer dia do calendário para abrir a lista de vendas lançadas e adicionar o <strong>GED°</strong>.
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="px-2.5 py-1 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-[11px] font-bold text-neutral-700 dark:text-neutral-200">
                                                Vendas no Mês: {totalVendasMes}
                                            </span>
                                            <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/50 text-[11px] font-black">
                                                Com GED°: {totalComGed}
                                            </span>
                                            <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/50 text-[11px] font-black">
                                                Sem GED°: {totalSemGed}
                                            </span>
                                            <span className="px-2.5 py-1 rounded-xl bg-red-50 dark:bg-[#E3000F]/10 text-[#E3000F] text-[11px] font-black">
                                                {applyCurrencyMask(totalReceitaMes)}
                                            </span>
                                        </div>
                                    </div>

                                    {/* BARRA DE BUSCA E FILTROS */}
                                    <div className="flex flex-col sm:flex-row gap-2.5 p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700/80">
                                        <div className="relative flex-1">
                                            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                                            <input
                                                type="text"
                                                value={auditSearch}
                                                onChange={(e) => {
                                                    setAuditSearch(e.target.value);
                                                    setAuditShowAllSearch(Boolean(e.target.value.trim()));
                                                }}
                                                placeholder="Buscar por GED°, produto, celular, contrato ou anotação..."
                                                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl outline-none focus:border-[#E3000F] text-neutral-800 dark:text-neutral-100"
                                            />
                                        </div>
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            {[
                                                { id: 'TODOS', label: 'Todas' },
                                                { id: 'COM_GED', label: 'Com GED°' },
                                                { id: 'SEM_GED', label: 'Sem GED°' }
                                            ].map(opt => (
                                                <button
                                                    key={opt.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setAuditFilterGed(opt.id);
                                                        setAuditShowAllSearch(false);
                                                    }}
                                                    className={`px-3 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                                                        auditFilterGed === opt.id
                                                            ? 'bg-[#E3000F] text-white shadow-sm'
                                                            : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 hover:border-[#E3000F]/40'
                                                    }`}
                                                >
                                                    {opt.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* MOLDURA DO CALENDÁRIO MENSAL INTERATIVO */}
                                    <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 p-3 sm:p-4 space-y-3">
                                        {/* CABEÇALHO DO MÊS + LEGENDA */}
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-neutral-200/80 dark:border-neutral-800">
                                            <div className="flex items-center justify-between sm:justify-start gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => changeAuditMonth(-1)}
                                                    className="p-1.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-[#E3000F] text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                                                    title="Mês anterior"
                                                >
                                                    <ChevronLeft size={16} />
                                                </button>
                                                <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-neutral-900 dark:text-white px-2">
                                                    {MONTH_NAMES_PT[(month - 1 + 12) % 12]} de {year}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => changeAuditMonth(1)}
                                                    className="p-1.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-[#E3000F] text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                                                    title="Próximo mês"
                                                >
                                                    <ChevronRight size={16} />
                                                </button>
                                                {todayDayNum && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSelectCalendarDay(todayDayNum)}
                                                        className="ml-1 px-2.5 py-1 rounded-lg bg-[#E3000F]/10 text-[#E3000F] hover:bg-[#E3000F] hover:text-white text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer"
                                                    >
                                                        Hoje ({String(todayDayNum).padStart(2, '0')})
                                                    </button>
                                                )}
                                            </div>

                                            {/* LEGENDA RÁPIDA */}
                                            <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold text-neutral-500 dark:text-neutral-400">
                                                <span className="inline-flex items-center gap-1">
                                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                                                    GED° completo
                                                </span>
                                                <span className="inline-flex items-center gap-1">
                                                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                                                    Falta GED°
                                                </span>
                                                <span className="inline-flex items-center gap-1">
                                                    <span className="w-2.5 h-2.5 rounded-full bg-[#E3000F] inline-block" />
                                                    Dia selecionado
                                                </span>
                                            </div>
                                        </div>

                                        {/* CABEÇALHO DOS DIAS DA SEMANA (DOM - SÁB) */}
                                        <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center">
                                            {weekDayNames.map((wd, idx) => (
                                                <div
                                                    key={wd}
                                                    className={`py-1 text-[10px] sm:text-[11px] font-black uppercase tracking-wider ${
                                                        idx === 0
                                                            ? 'text-[#E3000F]'
                                                            : 'text-neutral-500 dark:text-neutral-400'
                                                    }`}
                                                >
                                                    {wd}
                                                </div>
                                            ))}
                                        </div>

                                        {/* GRADE DO CALENDÁRIO (7 COLUNAS) */}
                                        <div className="grid grid-cols-7 gap-1 sm:gap-2">
                                            {calendarCells.map((dayNum, cellIdx) => {
                                                if (!dayNum) {
                                                    return (
                                                        <div
                                                            key={`empty-${cellIdx}`}
                                                            className="min-h-[54px] sm:min-h-[82px] rounded-xl sm:rounded-2xl bg-transparent"
                                                        />
                                                    );
                                                }

                                                const dayAll = allSalesByDay[dayNum] || [];
                                                const dayFiltered = filteredSalesByDay[dayNum] || [];
                                                const totalCount = dayAll.length;
                                                const gedDoneCount = dayAll.filter(s => Boolean(String(s.ged || '').trim())).length;
                                                const allGedOk = totalCount > 0 && gedDoneCount === totalCount;
                                                const hasPendingGed = totalCount > 0 && gedDoneCount < totalCount;
                                                const dayReceita = dayAll.reduce((acc, s) => acc + (Number(s.receita) || 0), 0);

                                                const isSelectedDay = !auditShowAllSearch && activeDay === dayNum;
                                                const isToday = todayDayNum === dayNum;
                                                const dimmedByFilter = hasActiveFilter && dayFiltered.length === 0;

                                                const cellStyle = isSelectedDay
                                                    ? 'border-[#E3000F] bg-red-50/90 dark:bg-[#E3000F]/20 ring-2 ring-[#E3000F] shadow-md shadow-red-500/15'
                                                    : allGedOk
                                                    ? 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/65 dark:bg-emerald-950/30 hover:border-emerald-500'
                                                    : hasPendingGed
                                                    ? 'border-amber-300 dark:border-amber-700/80 bg-amber-50/75 dark:bg-amber-950/30 hover:border-amber-500'
                                                    : 'border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 hover:border-neutral-400 dark:hover:border-neutral-600';

                                                return (
                                                    <button
                                                        key={`day-${dayNum}`}
                                                        type="button"
                                                        onClick={() => handleSelectCalendarDay(dayNum)}
                                                        className={`min-h-[56px] sm:min-h-[84px] p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer active:scale-[0.97] ${cellStyle} ${
                                                            dimmedByFilter ? 'opacity-35' : 'opacity-100'
                                                        }`}
                                                    >
                                                        {/* TOPO DO DIA: NÚMERO + STATUS */}
                                                        <div className="flex items-center justify-between gap-1 w-full">
                                                            <span
                                                                className={`text-xs sm:text-sm font-black leading-none ${
                                                                    isSelectedDay
                                                                        ? 'text-[#E3000F]'
                                                                        : totalCount > 0
                                                                        ? 'text-neutral-900 dark:text-white'
                                                                        : 'text-neutral-400 dark:text-neutral-500'
                                                                }`}
                                                            >
                                                                {String(dayNum).padStart(2, '0')}
                                                            </span>

                                                            {isToday ? (
                                                                <span className="px-1.5 py-0.5 rounded bg-[#E3000F] text-white text-[8px] font-black uppercase leading-none">
                                                                    Hoje
                                                                </span>
                                                            ) : allGedOk ? (
                                                                <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-emerald-500 shrink-0" title="Todas as vendas do dia com GED° preenchido" />
                                                            ) : hasPendingGed ? (
                                                                <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" title="Há vendas sem GED° neste dia" />
                                                            ) : null}
                                                        </div>

                                                        {/* RODAPÉ DO DIA: QTD VENDAS + GED° + RECEITA */}
                                                        {totalCount > 0 ? (
                                                            <div className="mt-1 space-y-0.5 w-full min-w-0">
                                                                <div className="flex items-center justify-between gap-1">
                                                                    <span
                                                                        className={`text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-md truncate leading-none ${
                                                                            allGedOk
                                                                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                                                                : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                                                        }`}
                                                                    >
                                                                        {totalCount} {totalCount === 1 ? 'venda' : 'vendas'}
                                                                    </span>
                                                                    <span className="hidden md:inline text-[9px] font-extrabold text-neutral-500 dark:text-neutral-400 shrink-0">
                                                                        {gedDoneCount}/{totalCount} GED°
                                                                    </span>
                                                                </div>
                                                                <div className="hidden sm:block text-[10px] font-black text-neutral-700 dark:text-neutral-200 truncate">
                                                                    {applyCurrencyMask(dayReceita)}
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <span className="hidden sm:block text-[9.5px] text-neutral-300 dark:text-neutral-600 font-medium">
                                                                —
                                                            </span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        {/* ATALHOS RÁPIDOS PARA DIAS COM GED° PENDENTE */}
                                        {daysPendingGedList.length > 0 && (
                                            <div className="pt-2 border-t border-neutral-200/70 dark:border-neutral-800 flex items-center gap-1.5 flex-wrap">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 mr-1">
                                                    ⚡ Dias pendentes de GED°:
                                                </span>
                                                {daysPendingGedList.map((dNum) => (
                                                    <button
                                                        key={`pend-${dNum}`}
                                                        type="button"
                                                        onClick={() => handleSelectCalendarDay(dNum)}
                                                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                                            activeDay === dNum && !auditShowAllSearch
                                                                ? 'bg-[#E3000F] text-white shadow-sm'
                                                                : 'bg-amber-100 dark:bg-amber-900/35 text-amber-800 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-800/50'
                                                        }`}
                                                    >
                                                        Dia {String(dNum).padStart(2, '0')}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* PAINEL DE VENDAS EM LISTA DO DIA CLICADO (OU RESULTADOS GERAIS DA BUSCA) */}
                                    <div ref={auditDayListRef} className="rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden bg-white dark:bg-neutral-900 shadow-sm">
                                        {auditShowAllSearch && searchLower ? (
                                            <>
                                                <div className="px-4 py-3 bg-neutral-100/90 dark:bg-neutral-800/80 border-b border-neutral-200 dark:border-neutral-700/80 flex items-center justify-between gap-2 flex-wrap">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="px-2.5 py-1 rounded-lg bg-[#E3000F] text-white text-xs font-black">
                                                            Resultado da Busca ({filteredAuditSales.length})
                                                        </span>
                                                        <span className="text-xs text-neutral-500 dark:text-neutral-400">
                                                            Clique em um dia no calendário acima para filtrar apenas aquele dia.
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setAuditShowAllSearch(false)}
                                                        className="px-3 py-1 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-200 cursor-pointer"
                                                    >
                                                        Voltar ao Dia {activeDayPadded}/{monthPadded}
                                                    </button>
                                                </div>
                                                {filteredAuditSales.length === 0 ? (
                                                    <div className="py-10 text-center text-neutral-400 dark:text-neutral-500 text-xs font-bold">
                                                        Nenhuma venda encontrada para "{auditSearch}".
                                                    </div>
                                                ) : (
                                                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                                                        {filteredAuditSales.map((sale) => renderAuditSaleRow(sale, true))}
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <>
                                                {/* CABEÇALHO DO DIA SELECIONADO */}
                                                <div className="px-4 py-3 bg-neutral-100/90 dark:bg-neutral-800/80 border-b border-neutral-200 dark:border-neutral-700/80 flex items-center justify-between gap-3 flex-wrap">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <button
                                                            type="button"
                                                            disabled={activeDay <= 1}
                                                            onClick={() => handleSelectCalendarDay(Math.max(1, activeDay - 1))}
                                                            className="p-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 disabled:opacity-35 cursor-pointer"
                                                            title="Dia anterior"
                                                        >
                                                            <ChevronLeft size={14} />
                                                        </button>
                                                        <span className="px-2.5 py-1 rounded-lg bg-[#E3000F] text-white text-xs font-black">
                                                            Dia {activeDayPadded}/{monthPadded}/{year}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            disabled={activeDay >= daysInMonth}
                                                            onClick={() => handleSelectCalendarDay(Math.min(daysInMonth, activeDay + 1))}
                                                            className="p-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 disabled:opacity-35 cursor-pointer"
                                                            title="Próximo dia"
                                                        >
                                                            <ChevronRight size={14} />
                                                        </button>
                                                        <span className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
                                                            {activeWeekDayFull}
                                                        </span>
                                                        <span className="text-xs font-extrabold text-neutral-800 dark:text-neutral-100">
                                                            • {selectedDaySales.length} {selectedDaySales.length === 1 ? 'venda' : 'vendas'}
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        {searchLower && filteredAuditSales.length > 0 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setAuditShowAllSearch(true)}
                                                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-[11px] font-bold text-[#E3000F] cursor-pointer"
                                                            >
                                                                Ver todas da busca ({filteredAuditSales.length})
                                                            </button>
                                                        )}
                                                        {selectedDayDirtyCount > 1 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => saveMultipleAuditSales(selectedDaySales)}
                                                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                                                            >
                                                                <Save size={13} />
                                                                Salvar Todos do Dia ({selectedDayDirtyCount})
                                                            </button>
                                                        )}
                                                        <span className="text-xs sm:text-sm font-black text-neutral-900 dark:text-white">
                                                            {applyCurrencyMask(selectedDayReceita)}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* LISTA DE VENDAS DO DIA CLICADO */}
                                                {selectedDaySales.length === 0 ? (
                                                    <div className="py-10 px-4 text-center space-y-2">
                                                        <ClipboardCheck size={32} className="mx-auto text-neutral-300 dark:text-neutral-600" />
                                                        <p className="text-xs sm:text-sm font-bold text-neutral-500 dark:text-neutral-400">
                                                            {selectedDayAllCount > 0 && hasActiveFilter
                                                                ? `Nenhuma venda do Dia ${activeDayPadded}/${monthPadded} corresponde ao filtro ativo.`
                                                                : `Nenhuma venda lançada no Dia ${activeDayPadded}/${monthPadded}.`}
                                                        </p>
                                                        {daysWithAnySales.length > 0 && (
                                                            <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
                                                                Clique em um dos dias destacados em verde ou amarelo no calendário acima para ver as vendas e adicionar o <strong>GED°</strong>.
                                                            </p>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                                                        {selectedDaySales.map((sale) => renderAuditSaleRow(sale, false))}
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })() : activeSubTab === 'DESEMPENHO' ? (
                        <div className="flex-1 pb-6 space-y-4 sm:space-y-6 overflow-y-auto">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
                                <div className="bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm lg:col-span-2 flex flex-col relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none"><Smartphone size={150} /></div>
                                    <div className="flex items-center gap-2 mb-4 sm:mb-6">
                                        <div className="p-2 bg-red-50 dark:bg-[#E3000F]/10 text-[#E3000F] rounded-lg"><Smartphone size={18} /></div>
                                        <h3 className="font-bold text-neutral-800 dark:text-neutral-100 text-sm sm:text-lg uppercase tracking-wide">GROSS TOTAL</h3>
                                    </div>
                                    <div className="mb-5 sm:mb-8">
                                        <ProgressBar label="PÓS TOTAL (Pós + Controle + Dependentes + Flex)" realizado={getSellerMetrics(selectedSeller).volPosTotal} meta={individualMetas.posTotal} {...trendProps} />
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3.5 sm:gap-y-4 pt-4 sm:pt-6 border-t border-neutral-100 dark:border-neutral-800 mt-auto">
                                        <ProgressBar label="Individual: PÓS-PAGO" realizado={getSellerMetrics(selectedSeller).volPosPago} meta={individualMetas.posPago} {...trendProps} />
                                        <ProgressBar label="Individual: CONTROLE" realizado={getSellerMetrics(selectedSeller).volControle} meta={individualMetas.controle} {...trendProps} />
                                    </div>
                                </div>

                                <div className="bg-neutral-900 dark:bg-neutral-950 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-sm text-white flex flex-col relative overflow-hidden">
                                    <div className="absolute -bottom-4 -right-4 p-8 opacity-10 pointer-events-none"><Home size={120} /></div>
                                    <div className="flex items-center gap-2 mb-4 sm:mb-6">
                                        <div className="p-2 bg-neutral-700 text-white rounded-lg"><Home size={18} /></div>
                                        <h3 className="font-bold text-white text-sm sm:text-lg uppercase tracking-wide">UR-Residencial</h3>
                                    </div>
                                    <div className="mb-5 sm:mb-8"><ProgressBar label="UR TOTAL (Fibra + TV)" realizado={getSellerMetrics(selectedSeller).volUrTotal} meta={individualMetas.urTotal} isDark={true} {...trendProps} /></div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 mt-auto pt-4 sm:pt-6 border-t border-neutral-700 dark:border-neutral-800">
                                        {[
                                            {
                                                key: 'fibra',
                                                label: 'Fibras',
                                                icon: <Zap size={13} className="text-[#E3000F]" />,
                                                real: Number(getSellerMetrics(selectedSeller).volFibra) || 0,
                                                meta: Number(individualMetas.fibra) || 0
                                            },
                                            {
                                                key: 'tv',
                                                label: 'TV BOX',
                                                icon: <MonitorPlay size={13} className="text-[#E3000F]" />,
                                                real: Number(getSellerMetrics(selectedSeller).volTv) || 0,
                                                meta: Number(individualMetas.tv) || 0
                                            }
                                        ].map((item) => {
                                            const pct = item.meta > 0 ? Math.round((item.real / item.meta) * 100) : 0;
                                            const barPct = Math.min(pct, 100);
                                            const hasTrend = isCurrentMonth && trendElapsedDays > 0 && trendTotalDays > 0 && item.meta > 0;
                                            const ritmo = hasTrend ? (item.real / trendElapsedDays) : 0;
                                            const projecao = hasTrend ? Math.round(ritmo * trendTotalDays) : item.real;
                                            const tendenciaPct = hasTrend ? Math.round((projecao / item.meta) * 100) : pct;
                                            const badgeClass = tendenciaPct >= 100
                                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                                : tendenciaPct >= 80
                                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                                    : 'bg-rose-500/20 text-rose-300 border-rose-500/30';

                                            return (
                                                <div key={item.key} className="flex flex-col justify-between bg-neutral-800/80 dark:bg-neutral-800 p-3 sm:p-4 rounded-2xl border border-neutral-700/50 hover:bg-neutral-800 transition-colors">
                                                    <div>
                                                        <div className="flex items-center justify-between gap-1.5 mb-1.5 sm:mb-2">
                                                            <span className="text-[10px] sm:text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-1">
                                                                {item.icon} {item.label}
                                                            </span>
                                                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${pct >= 100 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
                                                                {pct}%
                                                            </span>
                                                        </div>
                                                        <div className="flex items-baseline gap-1 mb-2">
                                                            <span className="text-2xl sm:text-3xl font-black text-white leading-none">{item.real}</span>
                                                            <span className="text-xs sm:text-sm font-bold text-neutral-400 mb-0.5">
                                                                / {Number.isInteger(item.meta) ? item.meta : item.meta.toFixed(1)}
                                                            </span>
                                                        </div>
                                                        <div className="w-full bg-neutral-700/70 rounded-full h-1.5 overflow-hidden">
                                                            <div className={`${pct >= 100 ? 'bg-green-500' : 'bg-[#E3000F]'} h-full rounded-full transition-all duration-1000`} style={{ width: `${barPct}%` }} />
                                                        </div>
                                                    </div>

                                                    {hasTrend && (
                                                        <div className="mt-2.5 pt-2 border-t border-neutral-700/60 flex flex-col gap-1.5">
                                                            <div className="flex items-center justify-between gap-1 text-[10px] text-neutral-300">
                                                                <span>Projeção: <strong className="text-white font-black">{projecao}</strong></span>
                                                                <span className="text-neutral-400">({ritmo.toFixed(1)}/dia)</span>
                                                            </div>
                                                            <span className={`text-[9.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border text-center ${badgeClass}`}>
                                                                Tendência: {tendenciaPct}%
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm flex flex-col">
                                    {(() => {
                                        const mDev = getSellerMetrics(selectedSeller);
                                        const qtdClaroUp = Number(mDev.volClaroUp) || 0;
                                        const metaClaroUpVal = Number(individualMetas.claroUp) || 0;
                                        const totalDevices = (Number(mDev.volAparelho) || 0) + (Number(mDev.volAcessorio) || 0) + (Number(mDev.volPelicula) || 0);
                                        return (
                                            <>
                                                <div className="flex items-center justify-between gap-2 mb-4 sm:mb-5 flex-wrap">
                                                    <div className="flex items-center gap-2">
                                                        <div className="p-2 bg-orange-50 dark:bg-orange-900/20 text-orange-500 dark:text-orange-400 rounded-lg"><Watch size={18} /></div>
                                                        <div>
                                                            <h3 className="font-bold text-neutral-800 dark:text-neutral-100 text-xs sm:text-sm uppercase tracking-wide">DEVICES</h3>
                                                            <p className="text-[9.5px] sm:text-[10px] font-semibold text-neutral-400 dark:text-neutral-500">{totalDevices} itens vendidos no mês</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 dark:bg-[#E3000F]/15 border border-red-200/80 dark:border-[#E3000F]/30 shrink-0" title="Contagem automática de vendas com Claro Up">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-[#E3000F] animate-pulse" />
                                                        <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-[#E3000F] dark:text-red-400">
                                                            Claro Up: {qtdClaroUp}{metaClaroUpVal > 0 ? ` / ${metaClaroUpVal}` : ''}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="space-y-3.5 sm:space-y-4 mt-auto">
                                                    <ProgressBar label="Aparelhos" realizado={mDev.volAparelho} meta={individualMetas.aparelho} {...trendProps} />
                                                    <ProgressBar label="Claro Up" realizado={qtdClaroUp} meta={metaClaroUpVal} {...trendProps} />
                                                    <ProgressBar label="Acessórios" realizado={mDev.volAcessorio} meta={individualMetas.acessorio} {...trendProps} />
                                                    <ProgressBar label="Películas" realizado={mDev.volPelicula} meta={individualMetas.pelicula} {...trendProps} />
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>

                                <div className="bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm flex flex-col">
                                    <div className="flex items-center gap-2 mb-4 sm:mb-6">
                                        <div className="p-2 bg-blue-50 dark:bg-blue-900/20 text-blue-500 dark:text-blue-400 rounded-lg"><ShieldCheck size={18} /></div>
                                        <h3 className="font-bold text-neutral-800 dark:text-neutral-100 text-xs sm:text-sm uppercase tracking-wide">SERVIÇOS ADICIONAIS</h3>
                                    </div>
                                    <div className="space-y-3.5 sm:space-y-4 mt-auto">
                                        <ProgressBar label="Seguro (Proteção Móvel)" realizado={getSellerMetrics(selectedSeller).volSeguro} meta={individualMetas.seguro} {...trendProps} />
                                        <ProgressBar label="M-Play" realizado={getSellerMetrics(selectedSeller).volMPlay} meta={individualMetas.mplay} {...trendProps} />
                                        <ProgressBar label="Trocafy" realizado={getSellerMetrics(selectedSeller).volTrocafy} meta={individualMetas.trocafy} {...trendProps} />
                                        <ProgressBar label="Equipamento MESH" realizado={getSellerMetrics(selectedSeller).volMesh} meta={individualMetas.mesh} {...trendProps} />
                                    </div>
                                </div>

                                {(() => {
                                    const m = getSellerMetrics(selectedSeller);
                                    const qtdAtivacao = Number(m.volAtivacao) || 0;
                                    const qtdMigracao = Number(m.volMigracao) || 0;
                                    const qtdPortabilidade = Number(m.volPortabilidade) || 0;
                                    const qtdUpgrade = Number(m.volUpgrade) || 0;
                                    const totalOp = (qtdAtivacao + qtdMigracao + qtdPortabilidade + qtdUpgrade) || 0;

                                    const pctAtivacao = totalOp > 0 ? Math.round((qtdAtivacao / totalOp) * 100) : 0;
                                    const pctMigracao = totalOp > 0 ? Math.round((qtdMigracao / totalOp) * 100) : 0;
                                    const pctPortabilidade = totalOp > 0 ? Math.round((qtdPortabilidade / totalOp) * 100) : 0;
                                    const pctUpgrade = totalOp > 0 ? Math.round((qtdUpgrade / totalOp) * 100) : 0;

                                    const statusItems = [
                                        {
                                            label: 'ATIVAÇÕES',
                                            qtd: qtdAtivacao,
                                            pct: pctAtivacao,
                                            barColor: 'bg-[#E3000F]',
                                            badgeStyle: 'bg-red-100 text-[#E3000F] dark:bg-[#E3000F]/20 dark:text-red-400'
                                        },
                                        {
                                            label: 'MIGRAÇÕES',
                                            qtd: qtdMigracao,
                                            pct: pctMigracao,
                                            barColor: 'bg-amber-500',
                                            badgeStyle: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                        },
                                        {
                                            label: 'PORTABILIDADE',
                                            qtd: qtdPortabilidade,
                                            pct: pctPortabilidade,
                                            barColor: 'bg-emerald-500',
                                            badgeStyle: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                                        },
                                        {
                                            label: 'UPGRADES',
                                            qtd: qtdUpgrade,
                                            pct: pctUpgrade,
                                            barColor: 'bg-sky-500',
                                            badgeStyle: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400'
                                        }
                                    ];

                                    return (
                                        <div className="bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm flex flex-col relative overflow-hidden">
                                            <div className="flex items-center justify-between gap-2 mb-4 sm:mb-6">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <div className="p-2 bg-red-50 dark:bg-[#E3000F]/10 text-[#E3000F] rounded-lg shrink-0">
                                                        <Activity size={18} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h3 className="font-bold text-neutral-800 dark:text-neutral-100 text-xs sm:text-sm uppercase tracking-wide truncate">STATUS DE OPERAÇÕES</h3>
                                                        <p className="text-[9.5px] sm:text-[10px] font-medium text-neutral-400 dark:text-neutral-500 truncate">Ativações, Migrações e Portabilidade</p>
                                                    </div>
                                                </div>
                                                <span className="text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider px-2 sm:px-2.5 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 shrink-0">
                                                    {totalOp} Gross
                                                </span>
                                            </div>

                                            <div className="space-y-3 sm:space-y-5 mt-auto">
                                                {statusItems.map((st, idx) => (
                                                    <div key={idx} className="bg-neutral-50/70 dark:bg-neutral-800/40 p-2.5 sm:p-3.5 rounded-2xl border border-neutral-100 dark:border-neutral-800">
                                                        <div className="flex justify-between items-end mb-1.5 sm:mb-2 gap-2">
                                                            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 truncate">{st.label}</span>
                                                            <div className="flex items-baseline gap-1.5 sm:gap-2 shrink-0">
                                                                <span className="text-lg sm:text-2xl font-black text-neutral-800 dark:text-neutral-100 leading-none">{st.qtd}</span>
                                                                <span className="text-[9px] sm:text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500">un</span>
                                                                <span className={`text-[10px] sm:text-xs font-extrabold px-1.5 sm:px-2 py-0.5 rounded-md ${st.badgeStyle}`}>
                                                                    {st.pct}%
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="w-full bg-neutral-200/80 dark:bg-neutral-700 rounded-full h-2 sm:h-2.5 overflow-hidden">
                                                            <div
                                                                className={`${st.barColor} h-full rounded-full transition-all duration-1000`}
                                                                style={{ width: `${Math.min(st.pct, 100)}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })()}

                                {/* ===================== ANÁLISE DETALHADA DE ANEXAÇÃO ===================== */}
                                {(() => {
                                    const m = getSellerMetrics(selectedSeller);
                                    const aparelhos = Number(m.volAparelho) || 0;
                                    // Regras de anexação por aparelho vendido
                                    const regras = [
                                        { key: 'pelicula', label: 'Películas', ratio: 1, real: Number(m.volPelicula) || 0, regra: '1 película por aparelho', color: 'bg-sky-500' },
                                        { key: 'acessorio', label: 'Acessórios', ratio: 3, real: Number(m.volAcessorio) || 0, regra: '3 acessórios por aparelho', color: 'bg-orange-500' },
                                        { key: 'seguro', label: 'Seguro', ratio: 1, real: Number(m.volSeguro) || 0, regra: '1 seguro por aparelho (1:1)', color: 'bg-blue-600' },
                                        { key: 'trocafy', label: 'Trocafy', ratio: 1, real: Number(m.volTrocafy) || 0, regra: '1 Trocafy por aparelho (1:1)', color: 'bg-violet-500' }
                                    ].map(r => {
                                        const esperado = aparelhos * r.ratio;
                                        const perdido = Math.max(0, esperado - r.real);
                                        const pct = esperado > 0 ? Math.round((r.real / esperado) * 100) : 0;
                                        return { ...r, esperado, perdido, pct };
                                    });
                                    const totalEsperado = regras.reduce((a, r) => a + r.esperado, 0);
                                    const totalReal = regras.reduce((a, r) => a + Math.min(r.real, r.esperado), 0);
                                    const totalPerdido = regras.reduce((a, r) => a + r.perdido, 0);
                                    const indiceGeral = totalEsperado > 0 ? Math.round((totalReal / totalEsperado) * 100) : 0;

                                    return (
                                        <div className="lg:col-span-2 bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm flex flex-col min-w-0">
                                            <div className="flex items-center justify-between gap-2 mb-4 sm:mb-5 min-w-0">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <div className="p-2 bg-orange-50 dark:bg-orange-900/20 text-orange-500 dark:text-orange-400 rounded-lg shrink-0"><Watch size={18} /></div>
                                                    <div className="min-w-0">
                                                        <h3 className="font-bold text-neutral-800 dark:text-neutral-100 text-xs sm:text-sm uppercase tracking-wide truncate">ANÁLISE DE ANEXAÇÃO</h3>
                                                        <p className="text-[9.5px] sm:text-[10px] font-medium text-neutral-400 dark:text-neutral-500 truncate">Base: {aparelhos} aparelho(s) vendido(s) no mês</p>
                                                    </div>
                                                </div>
                                                <span className={`text-[10px] sm:text-xs font-black uppercase tracking-wider px-2.5 py-1 rounded-full border shrink-0 whitespace-nowrap ${indiceGeral >= 100 ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800' : indiceGeral >= 60 ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800' : 'bg-red-50 text-[#E3000F] border-red-200 dark:bg-[#E3000F]/15 dark:text-red-400 dark:border-[#E3000F]/30'}`}>
                                                    Índice: {indiceGeral}%
                                                </span>
                                            </div>

                                            {aparelhos === 0 ? (
                                                <div className="flex-1 flex flex-col items-center justify-center text-center py-6 text-neutral-400 dark:text-neutral-500">
                                                    <Smartphone size={28} className="mb-2 opacity-40" />
                                                    <span className="text-xs font-bold">Nenhum aparelho vendido no período.</span>
                                                    <span className="text-[10px]">A anexação é calculada a partir de cada aparelho vendido.</span>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                                                        {regras.map(r => (
                                                            <div key={r.key} className="bg-neutral-50/70 dark:bg-neutral-800/40 p-3 rounded-2xl border border-neutral-100 dark:border-neutral-800 min-w-0">
                                                                <div className="flex justify-between items-center gap-2 mb-1">
                                                                    <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-neutral-700 dark:text-neutral-200 whitespace-nowrap truncate">{r.label}</span>
                                                                    <span className={`text-[10px] sm:text-xs font-extrabold px-1.5 py-0.5 rounded-md shrink-0 ${r.pct >= 100 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-[#E3000F] dark:bg-red-900/30 dark:text-red-400'}`}>{r.pct}%</span>
                                                                </div>
                                                                <div className="text-[9px] sm:text-[10px] text-neutral-400 dark:text-neutral-500 font-semibold mb-2 whitespace-nowrap truncate">Regra: {r.regra}</div>
                                                                <div className="w-full bg-neutral-200/80 dark:bg-neutral-700 rounded-full h-2 overflow-hidden mb-2">
                                                                    <div className={`${r.pct >= 100 ? 'bg-green-500' : r.color} h-full rounded-full transition-all duration-1000`} style={{ width: `${Math.min(r.pct, 100)}%` }} />
                                                                </div>
                                                                <div className="flex justify-between items-center gap-2 text-[10px] sm:text-[11px] font-bold">
                                                                    <span className="text-neutral-600 dark:text-neutral-300 whitespace-nowrap">Feito: <strong className="text-neutral-900 dark:text-white">{r.real}</strong> / {r.esperado}</span>
                                                                    {r.perdido > 0 ? (
                                                                        <span className="text-[#E3000F] dark:text-red-400 whitespace-nowrap">Deixou de anexar: {r.perdido}</span>
                                                                    ) : (
                                                                        <span className="text-emerald-600 dark:text-emerald-400 whitespace-nowrap">Anexação completa ✓</span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <div className="mt-3 sm:mt-4 p-3 rounded-2xl bg-neutral-900 dark:bg-neutral-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                                        <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-neutral-300">Oportunidades não anexadas no mês</span>
                                                        <span className="text-sm sm:text-base font-black text-amber-300 whitespace-nowrap">{totalPerdido} itens ({totalReal} de {totalEsperado} esperados)</span>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    );
                                })()}

                                {/* ===================== RANKING DE OPERADORAS (PORTABILIDADE) ===================== */}
                                {(() => {
                                    const counts = {};
                                    (salesData || []).forEach(sale => {
                                        if (String(sale.vendedor || '').trim().toUpperCase() !== String(selectedSeller || '').trim().toUpperCase()) return;
                                        if (String(sale.portabilidade || '').toUpperCase() !== 'SIM' || !sale.data) return;
                                        let saleMonth = '';
                                        if (sale.data.includes('/')) {
                                            const parts = sale.data.split('/');
                                            if (parts.length === 3) saleMonth = `${parts[2]}-${parts[1].padStart(2, '0')}`;
                                        } else if (sale.data.includes('-')) {
                                            saleMonth = sale.data.slice(0, 7);
                                        }
                                        if (saleMonth !== monthFilter) return;
                                        const op = String(sale.operadoraOrigem || 'NÃO INFORMADA').trim().toUpperCase() || 'NÃO INFORMADA';
                                        const q = sale.qtda === 0 || sale.qtda === '0' ? 0 : (Number(sale.qtda) || 1);
                                        counts[op] = (counts[op] || 0) + q;
                                    });
                                    const lista = Object.entries(counts).sort((a, b) => b[1] - a[1]);
                                    const totalPort = lista.reduce((a, [, v]) => a + v, 0);
                                    const lider = lista[0];

                                    return (
                                        <div className="bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm flex flex-col min-w-0">
                                            <div className="flex items-center justify-between gap-2 mb-4 sm:mb-5 min-w-0">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-lg shrink-0"><Target size={18} /></div>
                                                    <div className="min-w-0">
                                                        <h3 className="font-bold text-neutral-800 dark:text-neutral-100 text-xs sm:text-sm uppercase tracking-wide truncate">PORTABILIDADE POR OPERADORA</h3>
                                                        <p className="text-[9.5px] sm:text-[10px] font-medium text-neutral-400 dark:text-neutral-500 truncate">De onde vêm os clientes portados</p>
                                                    </div>
                                                </div>
                                                <span className="text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 shrink-0 whitespace-nowrap">{totalPort} Port.</span>
                                            </div>

                                            {lista.length === 0 ? (
                                                <div className="flex-1 flex flex-col items-center justify-center text-center py-6 text-neutral-400 dark:text-neutral-500">
                                                    <Target size={28} className="mb-2 opacity-40" />
                                                    <span className="text-xs font-bold">Nenhuma portabilidade no período.</span>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="mb-3 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <span className="block text-[9px] font-black uppercase tracking-widest text-emerald-700 dark:text-emerald-400">Mais pedidos de portabilidade</span>
                                                            <span className="text-base sm:text-lg font-black text-neutral-900 dark:text-white whitespace-nowrap truncate">{lider[0]}</span>
                                                        </div>
                                                        <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 shrink-0">{totalPort > 0 ? Math.round((lider[1] / totalPort) * 100) : 0}%</span>
                                                    </div>
                                                    <div className="space-y-2.5">
                                                        {lista.map(([op, qtd], idx) => {
                                                            const pct = totalPort > 0 ? Math.round((qtd / totalPort) * 100) : 0;
                                                            return (
                                                                <div key={op} className="min-w-0">
                                                                    <div className="flex justify-between items-center mb-1 gap-2">
                                                                        <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 whitespace-nowrap truncate">{idx + 1}º {op}</span>
                                                                        <span className="text-[10px] sm:text-xs font-black text-neutral-800 dark:text-neutral-100 shrink-0 whitespace-nowrap">{qtd} un • {pct}%</span>
                                                                    </div>
                                                                    <div className="w-full bg-neutral-200/80 dark:bg-neutral-700 rounded-full h-2 overflow-hidden">
                                                                        <div className={`${idx === 0 ? 'bg-emerald-500' : 'bg-neutral-400 dark:bg-neutral-500'} h-full rounded-full transition-all duration-1000`} style={{ width: `${pct}%` }} />
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 overflow-auto bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-sm scrollbar-thin">
                            <table className="w-full text-center border-collapse text-[10px] whitespace-nowrap min-w-max">
                                <thead className="bg-neutral-800 dark:bg-neutral-950 text-white uppercase tracking-wider sticky top-0 z-20">
                                    <tr>
                                        <th className="border border-neutral-700 dark:border-neutral-800 px-3 py-2.5 font-bold sticky left-0 bg-neutral-900 dark:bg-neutral-950 shadow-[2px_0_5px_rgba(0,0,0,0.2)] z-30">DATA</th>
                                        {DAILY_COLUMNS.map(col => (
                                            <th key={col.key} className={`border border-neutral-700 dark:border-neutral-800 px-3 py-2.5 font-bold ${col.highlight ? 'bg-neutral-900 dark:bg-black text-yellow-500' : ''}`}>
                                                {col.label}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium">
                                    {dailyRows.map((row, idx) => (
                                        <tr key={idx} className="hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
                                            <td className="border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 sticky left-0 bg-white dark:bg-neutral-900 font-bold text-neutral-900 dark:text-neutral-100 shadow-[2px_0_5px_rgba(0,0,0,0.05)] z-10">{row.data}</td>
                                            {DAILY_COLUMNS.map(col => (
                                                <td key={col.key} className={`border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 ${col.highlight ? 'bg-yellow-50/30 dark:bg-yellow-900/10 font-bold' : ''}`}>
                                                    {renderValue(row[col.key], col.isCurrency)}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-neutral-50 dark:bg-neutral-900 sticky bottom-0 z-20 shadow-[0_-2px_10px_rgba(0,0,0,0.05)]">
                                    <tr className="text-neutral-900 dark:text-neutral-100 font-black uppercase text-[11px]">
                                        <td className="border-t-2 border-b border-neutral-300 dark:border-neutral-700 px-3 py-3 sticky left-0 bg-neutral-100 dark:bg-neutral-800 shadow-[2px_0_5px_rgba(0,0,0,0.05)] z-30 text-[#E3000F]">TOTAL MÊS</td>
                                        {DAILY_COLUMNS.map(col => (
                                            <td key={col.key} className={`border-t-2 border-b border-neutral-300 dark:border-neutral-700 px-3 py-3 ${col.highlight ? 'bg-yellow-100/50 dark:bg-yellow-900/20' : 'bg-neutral-50 dark:bg-neutral-900'}`}>
                                                {renderValue(dailyTotals[col.key], col.isCurrency)}
                                            </td>
                                        ))}
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};