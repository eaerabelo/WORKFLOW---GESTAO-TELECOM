import React, { useState, useMemo } from 'react';
import {
    Trophy, Medal, Crown, ChevronLeft, Target, TrendingUp, TrendingDown,
    Calendar, BarChart3, PieChart as PieChartIcon, AlertTriangle, CheckCircle2,
    Sparkles, Users, ArrowUpRight, Layers
} from 'lucide-react';
import { applyCurrencyMask, getTodaySP } from '../utils/masks';

const PIE_PALETTE = [
    '#E3000F', // Vermelho Claro / WorkFlow
    '#171717', // Preto Executivo
    '#F59E0B', // Âmbar
    '#10B981', // Esmeralda
    '#0EA5E9', // Azul Sky
    '#8B5CF6', // Violeta
    '#EC4899', // Rosa
    '#64748B'  // Slate
];

const shortLabelMap = {
    receita: 'Receita',
    gross: 'Gross',
    posTotal: 'Pós',
    controleTotal: 'Controle',
    upgrade: 'Upgrade',
    urTotal: 'UR Total',
    fibra: 'Fibra',
    tv: 'TV+',
    aparelho: 'Aparelho',
    claroUp: 'Claro Up',
    acessorio: 'Acessório',
    seguro: 'Seguro',
    pelicula: 'Película',
    mplay: 'M-Play'
};

export const Indicadores = ({ salesData = [], usersDB = {}, globalMonth, goalsDB = {} }) => {
    const [focusedIndicator, setFocusedIndicator] = useState(null);
    const [towerMode, setTowerMode] = useState('ATINGIMENTO'); // 'ATINGIMENTO' | 'VOLUME'
    const [pieMode, setPieMode] = useState('CATEGORIAS'); // 'CATEGORIAS' | 'VENDEDORES'
    const [hoveredTowerKey, setHoveredTowerKey] = useState(null);
    const [hoveredPieIndex, setHoveredPieIndex] = useState(null);

    const INDICATORS = [
        { key: 'receita', label: 'RECEITA (R$)', isCurrency: true, metaKey: 'receita', group: 'Financeiro' },
        { key: 'gross', label: 'GROSS TOTAL', metaKey: 'posTotal', group: 'Móvel' },
        { key: 'posTotal', label: 'PÓS-PAGO', metaKey: 'posPago', group: 'Móvel' },
        { key: 'controleTotal', label: 'CONTROLE', metaKey: 'controle', group: 'Móvel' },
        { key: 'upgrade', label: 'UPGRADE', metaKey: 'upgrade', group: 'Móvel' },
        { key: 'urTotal', label: 'UR TOTAL', metaKey: 'urTotal', group: 'Residencial' },
        { key: 'fibra', label: 'FIBRA', metaKey: 'fibra', group: 'Residencial' },
        { key: 'tv', label: 'TV+', metaKey: 'tv', group: 'Residencial' },
        { key: 'aparelho', label: 'APARELHO', metaKey: 'aparelho', group: 'Equipamentos' },
        { key: 'claroUp', label: 'CLARO UP', metaKey: 'claroUp', group: 'Equipamentos' },
        { key: 'acessorio', label: 'ACESSÓRIO', metaKey: 'acessorio', group: 'Acessórios' },
        { key: 'seguro', label: 'SEGURO', metaKey: 'seguro', group: 'Serviços' },
        { key: 'pelicula', label: 'PELÍCULA', metaKey: 'pelicula', group: 'Acessórios' },
        { key: 'mplay', label: 'M-PLAY', metaKey: 'mplay', group: 'Serviços' }
    ];

    const currentMonthMeta = useMemo(() => {
        return goalsDB[globalMonth] || {};
    }, [goalsDB, globalMonth]);

    const activeSellersCount = useMemo(() => {
        const count = Object.values(usersDB || {}).filter(u => !u?.role || u?.role === 'VENDEDOR').length;
        return count > 0 ? count : 1;
    }, [usersDB]);

    // Dados de calendário e dias para cálculo de projeção e tendência (Run Rate)
    const trendData = useMemo(() => {
        const todayStr = getTodaySP();
        const [cyStr, cmStr, cdStr] = todayStr.split('-');
        const currentMonthIso = `${cyStr}-${cmStr}`;
        const isCurrentMonth = globalMonth === currentMonthIso;

        const [yStr, mStr] = String(globalMonth || '').split('-');
        const yy = parseInt(yStr, 10);
        const mm = parseInt(mStr, 10);
        if (!yy || !mm) return { isCurrentMonth: false, elapsedDays: 1, totalDays: 30, remainingDays: 1, cd: 1 };

        const totalDays = new Date(yy, mm, 0).getDate();
        const cd = Math.max(1, parseInt(cdStr, 10));
        const elapsedDays = isCurrentMonth ? cd : totalDays;
        const remainingDays = isCurrentMonth ? Math.max(1, totalDays - cd + 1) : 0;

        return { isCurrentMonth, elapsedDays, totalDays, remainingDays, cd };
    }, [globalMonth]);

    const calcTrend = (realizado, meta) => {
        const real = Number(realizado) || 0;
        const m = Number(meta) || 0;
        if (!trendData.isCurrentMonth || trendData.elapsedDays <= 0 || trendData.totalDays <= 0 || m <= 0) {
            return { hasTrend: false, projecao: real, tendenciaPct: m > 0 ? Math.round((real / m) * 100) : 0, ritmoDiario: 0 };
        }
        const ritmoDiario = real / trendData.elapsedDays;
        const projecao = ritmoDiario * trendData.totalDays;
        const tendenciaPct = Math.round((projecao / m) * 100);
        return { hasTrend: true, projecao, tendenciaPct, ritmoDiario };
    };

    const getTrendBadgeStyle = (pct) => {
        if (pct >= 100) return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/60';
        if (pct >= 80) return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/60';
        return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/60';
    };

    const currentMonthSales = useMemo(() => {
        if (!salesData || !globalMonth) return [];
        return salesData.filter(s => {
            if (typeof s.data !== 'string') return false;
            if (s.data.includes('/')) {
                const parts = s.data.split('/');
                if (parts.length === 3) return `${parts[2]}-${parts[1]}` === globalMonth;
            }
            if (s.data.includes('-')) return s.data.slice(0, 7) === globalMonth;
            return false;
        });
    }, [salesData, globalMonth]);

    const metricsByVendedor = useMemo(() => {
        if (!currentMonthSales.length) return [];

        const sellerMap = {};

        currentMonthSales.forEach(sale => {
            const v = sale.vendedor;
            if (!v) return;

            if (!sellerMap[v]) {
                sellerMap[v] = {
                    nomeCompleto: v,
                    primeiroNome: v,
                    receita: 0,
                    gross: 0,
                    posTotal: 0,
                    controleTotal: 0,
                    upgrade: 0,
                    urTotal: 0,
                    fibra: 0,
                    tv: 0,
                    aparelho: 0,
                    claroUp: 0,
                    acessorio: 0,
                    pelicula: 0,
                    seguro: 0,
                    mplay: 0
                };
            }

            let valString = sale.receita !== undefined ? sale.receita : sale.valor_total;
            if (typeof valString === 'string') {
                if (valString.includes(',')) {
                    valString = valString.replace(/R\$\s?/, '').replace(/\./g, '').replace(',', '.');
                } else {
                    valString = valString.replace(/R\$\s?/, '');
                }
            }
            let receitaNum = Number(valString || 0);
            if (isNaN(receitaNum)) receitaNum = 0;
            sellerMap[v].receita += receitaNum;

            let posTt = 0, controle = 0, depPg = 0, depBl = 0, depGratis = 0, bl = 0, flex = 0;
            let migracaoPos = 0, migracaoControle = 0, grossPme = 0, urPme = 0;
            let fibra = 0, tv = 0, tvBox = 0, fixo = 0, aparelho = 0, acessorio = 0, pelicula = 0, seguro = 0, mplay = 0;

            const pBase = String(sale.produtoBase || sale.produto || '').toUpperCase();
            const q = sale.qtda === 0 || sale.qtda === '0' ? 0 : (Number(sale.qtda) || 1);
            const op = String(sale.tipoOperacao || sale.operacao || '').toUpperCase();
            const sub = String(sale.subOption || sale.subProduto || '').toUpperCase();
            const addsStr = Array.isArray(sale.adicionais) ? sale.adicionais.join(' ').toUpperCase() : String(sale.adicionais || '').toUpperCase();
            const isClaroUp = addsStr.includes('CLARO UP') || addsStr.includes('CLAROUP') || pBase.includes('CLARO UP');
            const isUpgradeServico = !isClaroUp && (pBase.includes('UPGRADE') || op.includes('UPGRADE') || sub.includes('UPGRADE') || addsStr.includes('UPGRADE'));

            if (pBase.includes('PME') && !pBase.includes('FIBRA')) { grossPme += q; }
            else if (pBase.includes('PÓS') || pBase.includes('POS')) { if (op.includes('MIGRA') || pBase.includes('MIGRA') || sub.includes('MIGRA')) migracaoPos += q; else posTt += q; }
            else if (pBase.includes('CONTROLE')) { if (op.includes('MIGRA') || pBase.includes('MIGRA') || sub.includes('MIGRA')) migracaoControle += q; else controle += q; }
            else if (pBase.includes('FLEX')) { if (op.includes('MIGRA') || pBase.includes('MIGRA') || sub.includes('MIGRA')) migracaoControle += q; else flex += q; }
            else if (pBase.includes('DEPENDENTE') || pBase.includes('DEP')) { if (sub.includes('GRATUITO') || sub.includes('GRÁTIS') || sub.includes('GRATIS') || pBase.includes('GRÁTIS')) depGratis += q; else if (sub.includes('BANDA-LARGA') || sub.includes('BANDA LARGA')) depBl += q; else depPg += q; }
            else if ((pBase.includes('BANDA LARGA') || pBase === 'BL') && !pBase.includes('RESIDENCIAL') && !pBase.includes('FIXA')) bl += q;
            else if (pBase.includes('FIBRA PME') || pBase.includes('UR PME')) urPme += q;
            else if (pBase.includes('FIBRA') || pBase.includes('BANDA LARGA RESIDENCIAL') || pBase.includes('BANDA LARGA FIXA') || pBase.includes('NET VIRTUA')) fibra += q;
            else if (pBase.includes('TV-BOX')) tvBox += q;
            else if (pBase.includes('TV+') || pBase.includes('TV')) tv += q;
            else if (pBase.includes('FIXO') || pBase.includes('NET FONE')) fixo += q;
            else if (pBase.includes('APARELHO')) { aparelho += q; }
            else if (pBase.includes('ACESSÓRIO') || pBase.includes('ACESSORIO')) { acessorio += q; }
            else if (pBase.includes('PELÍCULA') || pBase.includes('PELICULA')) { pelicula += q; }
            else if (pBase.includes('SEGURO')) seguro += q;

            if (sale.mplay === 'SIM') mplay += 1;

            sellerMap[v].gross += (posTt + controle + depPg + depBl + depGratis + migracaoPos + migracaoControle + grossPme + bl + flex);
            sellerMap[v].urTotal += (fibra + tv + tvBox + fixo + urPme);
            sellerMap[v].posTotal += (posTt + migracaoPos);
            sellerMap[v].controleTotal += (controle + migracaoControle);
            if (isUpgradeServico) sellerMap[v].upgrade += q;
            sellerMap[v].fibra += fibra;
            sellerMap[v].tv += (tv + tvBox);
            sellerMap[v].aparelho += aparelho;
            if (isClaroUp) sellerMap[v].claroUp += q;
            sellerMap[v].acessorio += acessorio;
            sellerMap[v].pelicula += pelicula;
            sellerMap[v].seguro += seguro;
            sellerMap[v].mplay += mplay;
        });

        return Object.values(sellerMap);
    }, [currentMonthSales]);

    const storeMetrics = useMemo(() => {
        const result = {
            receita: 0, gross: 0, posTotal: 0, controleTotal: 0, upgrade: 0, urTotal: 0,
            fibra: 0, tv: 0, aparelho: 0, claroUp: 0, acessorio: 0, pelicula: 0, seguro: 0, mplay: 0
        };
        currentMonthSales.forEach(sale => {
            let valString = sale.receita !== undefined ? sale.receita : sale.valor_total;
            if (typeof valString === 'string') {
                if (valString.includes(',')) {
                    valString = valString.replace(/R\$\s?/, '').replace(/\./g, '').replace(',', '.');
                } else {
                    valString = valString.replace(/R\$\s?/, '');
                }
            }
            let receitaNum = Number(valString || 0);
            if (isNaN(receitaNum)) receitaNum = 0;
            result.receita += receitaNum;

            const pBase = String(sale.produtoBase || sale.produto || '').toUpperCase();
            const q = sale.qtda === 0 || sale.qtda === '0' ? 0 : (Number(sale.qtda) || 1);
            const op = String(sale.tipoOperacao || sale.operacao || '').toUpperCase();
            const sub = String(sale.subOption || sale.subProduto || '').toUpperCase();
            const addsStr = Array.isArray(sale.adicionais) ? sale.adicionais.join(' ').toUpperCase() : String(sale.adicionais || '').toUpperCase();
            const isClaroUp = addsStr.includes('CLARO UP') || addsStr.includes('CLAROUP') || pBase.includes('CLARO UP');
            if (isClaroUp) result.claroUp += q;

            const isUpgradeServico = !isClaroUp && (pBase.includes('UPGRADE') || op.includes('UPGRADE') || sub.includes('UPGRADE') || addsStr.includes('UPGRADE'));
            if (isUpgradeServico) result.upgrade += q;

            let isGross = false, isPos = false, isControle = false;

            if (pBase.includes('PME') && !pBase.includes('FIBRA')) {
                isGross = true;
            } else if (pBase.includes('PÓS') || pBase.includes('POS')) {
                isGross = true;
                isPos = true;
            } else if (pBase.includes('CONTROLE')) {
                isGross = true;
                isControle = true;
            } else if (pBase.includes('DEPENDENTE') || pBase.includes('DEP')) {
                isGross = true;
            } else if ((pBase.includes('BANDA LARGA') || pBase === 'BL') && !pBase.includes('RESIDENCIAL') && !pBase.includes('FIXA')) {
                isGross = true;
            } else if (pBase.includes('FLEX')) {
                isGross = true;
            } else if (pBase.includes('FIBRA') || pBase.includes('BANDA LARGA RESIDENCIAL') || pBase.includes('BANDA LARGA FIXA') || pBase.includes('NET VIRTUA')) {
                result.fibra += q;
                result.urTotal += q;
            } else if (pBase.includes('TV') && !pBase.includes('TV BOX') && !pBase.includes('TV-BOX')) {
                result.tv += q;
                result.urTotal += q;
            } else if (pBase.includes('APARELHO')) {
                result.aparelho += q;
            } else if (pBase.includes('ACESSÓRIO') || pBase.includes('ACESSORIO')) {
                result.acessorio += q;
            } else if (pBase.includes('PELÍCULA') || pBase.includes('PELICULA')) {
                result.pelicula += q;
            } else if (pBase.includes('SEGURO')) {
                result.seguro += q;
            } else if (pBase.includes('M-PLAY') || pBase.includes('MPLAY')) {
                result.mplay += q;
            }

            if (isGross) result.gross += q;
            if (isPos) result.posTotal += q;
            if (isControle) result.controleTotal += q;
        });
        return result;
    }, [currentMonthSales]);

    const getRankedSellers = (key) => {
        return [...metricsByVendedor]
            .filter(v => v[key] > 0)
            .sort((a, b) => b[key] - a[key]);
    };

    const renderValue = (value, isCurrency) => {
        if (isCurrency) return applyCurrencyMask(value);
        return Number.isInteger(value) ? value : Number(value || 0).toFixed(1);
    };

    // Análise estatística consolidada de todos os indicadores
    const analyticsRows = useMemo(() => {
        return INDICATORS.map((ind) => {
            const realizado = storeMetrics[ind.key] || 0;
            const meta = Number(currentMonthMeta[ind.metaKey]) || 0;
            const atingimento = meta > 0 ? (realizado / meta) * 100 : 0;
            const gap = meta - realizado;
            const trend = calcTrend(realizado, meta);
            const ranking = getRankedSellers(ind.key);
            const lider = ranking[0] || null;
            const porDiaNecessario = gap > 0 && trendData.remainingDays > 0
                ? (ind.isCurrency ? gap / trendData.remainingDays : Math.ceil(gap / trendData.remainingDays))
                : 0;

            let status = 'SEM_META';
            if (meta > 0) {
                if (atingimento >= 100) status = 'BATIDA';
                else if (trend.tendenciaPct >= 100) status = 'NO_RITMO';
                else if (atingimento >= 80 || trend.tendenciaPct >= 80) status = 'ATENCAO';
                else status = 'CRITICO';
            }

            return {
                ...ind,
                shortLabel: shortLabelMap[ind.key] || ind.label,
                realizado,
                meta,
                atingimento,
                gap,
                trend,
                lider,
                porDiaNecessario,
                status
            };
        });
    }, [storeMetrics, currentMonthMeta, metricsByVendedor, trendData]);

    const summaryStats = useMemo(() => {
        const comMeta = analyticsRows.filter(r => r.meta > 0);
        const batidos = comMeta.filter(r => r.atingimento >= 100).length;
        const mediaAtingimento = comMeta.length > 0
            ? comMeta.reduce((acc, r) => acc + Math.min(200, r.atingimento), 0) / comMeta.length
            : 0;
        const destaquesPositivos = [...comMeta]
            .sort((a, b) => b.atingimento - a.atingimento)
            .slice(0, 3);
        const pontosAtencao = [...comMeta]
            .filter(r => r.atingimento < 100)
            .sort((a, b) => a.atingimento - b.atingimento)
            .slice(0, 3);

        return {
            totalComMeta: comMeta.length,
            batidos,
            mediaAtingimento,
            destaquesPositivos,
            pontosAtencao
        };
    }, [analyticsRows]);

    // Dados para o Gráfico Pizza / Donut
    const pieSlices = useMemo(() => {
        if (pieMode === 'VENDEDORES') {
            const ranked = [...metricsByVendedor]
                .filter(v => v.receita > 0)
                .sort((a, b) => b.receita - a.receita);
            const top5 = ranked.slice(0, 5);
            const othersSum = ranked.slice(5).reduce((acc, v) => acc + v.receita, 0);
            const items = top5.map((v, i) => ({
                label: v.nomeCompleto.split(' ').slice(0, 2).join(' '),
                fullLabel: v.nomeCompleto,
                value: v.receita,
                isCurrency: true,
                color: PIE_PALETTE[i % PIE_PALETTE.length]
            }));
            if (othersSum > 0) {
                items.push({
                    label: 'Outros',
                    fullLabel: 'Demais Vendedores',
                    value: othersSum,
                    isCurrency: true,
                    color: '#94A3B8'
                });
            }
            const total = items.reduce((acc, s) => acc + s.value, 0);
            return {
                total,
                isCurrency: true,
                centerLabel: 'Receita Total',
                items: items.map(item => ({ ...item, pct: total > 0 ? (item.value / total) * 100 : 0 }))
            };
        }

        // Modo CATEGORIAS (Mix de Volume)
        const rawCats = [
            { label: 'Móvel (Gross + Upg)', fullLabel: 'Móvel (Gross + Upgrade)', value: (storeMetrics.gross || 0) + (storeMetrics.upgrade || 0), color: '#E3000F' },
            { label: 'Residencial (UR)', fullLabel: 'Residencial (Fibra + TV+)', value: storeMetrics.urTotal || 0, color: '#171717' },
            { label: 'Aparelhos & Up', fullLabel: 'Aparelhos & Claro Up', value: (storeMetrics.aparelho || 0) + (storeMetrics.claroUp || 0), color: '#F59E0B' },
            { label: 'Acessórios & Pelíc.', fullLabel: 'Acessórios & Películas', value: (storeMetrics.acessorio || 0) + (storeMetrics.pelicula || 0), color: '#0EA5E9' },
            { label: 'Seguros & M-Play', fullLabel: 'Seguros & M-Play', value: (storeMetrics.seguro || 0) + (storeMetrics.mplay || 0), color: '#10B981' }
        ].filter(c => c.value > 0);

        const total = rawCats.reduce((acc, c) => acc + c.value, 0);
        return {
            total,
            isCurrency: false,
            centerLabel: 'Total Itens',
            items: rawCats.map(item => ({ ...item, isCurrency: false, pct: total > 0 ? (item.value / total) * 100 : 0 }))
        };
    }, [pieMode, metricsByVendedor, storeMetrics]);

    // Helper para gerar arcos SVG do gráfico Donut/Pizza
    const buildDonutArcs = (items) => {
        const radius = 74;
        const circumference = 2 * Math.PI * radius;
        let cumulativePct = 0;
        return items.map((item, idx) => {
            const pct = Math.max(0, item.pct);
            const dashLength = (pct / 100) * circumference;
            const dashOffset = -((cumulativePct / 100) * circumference);
            cumulativePct += pct;
            return {
                ...item,
                idx,
                radius,
                circumference,
                dashLength,
                dashOffset
            };
        });
    };

    const donutArcs = useMemo(() => buildDonutArcs(pieSlices.items), [pieSlices]);

    // Dados para o Gráfico Torre (mantidos antes de qualquer early return para respeitar Rules of Hooks)
    const towerItems = useMemo(() => {
        if (towerMode === 'VOLUME') {
            return analyticsRows.filter(r => !r.isCurrency);
        }
        return analyticsRows;
    }, [analyticsRows, towerMode]);

    const maxTowerVolume = useMemo(() => {
        const vals = towerItems.flatMap(i => [i.realizado || 0, i.meta || 0]);
        return Math.max(1, ...vals);
    }, [towerItems]);

    const maxTowerPct = useMemo(() => {
        const vals = towerItems.map(i => Math.min(200, i.atingimento || 0));
        return Math.max(120, Math.ceil(Math.max(...vals, 100) / 20) * 20);
    }, [towerItems]);

    const statusBadge = (status) => {
        switch (status) {
            case 'BATIDA':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/60">Meta Batida</span>;
            case 'NO_RITMO':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-800/60">No Ritmo</span>;
            case 'ATENCAO':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/60">Atenção</span>;
            case 'CRITICO':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-50 text-[#E3000F] border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/60">Crítico</span>;
            default:
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">Sem Meta</span>;
        }
    };

    // ================================================================
    // TELA FOCADA DE RANKING POR INDICADOR (DRILL-DOWN)
    // ================================================================
    if (focusedIndicator) {
        const ranking = getRankedSellers(focusedIndicator.key);
        const maxVal = ranking[0]?.[focusedIndicator.key] || 1;
        const totalRealizadoLoja = storeMetrics[focusedIndicator.key] || 0;
        const metaLoja = Number(currentMonthMeta[focusedIndicator.metaKey]) || 0;
        const atingimentoLoja = metaLoja > 0 ? (totalRealizadoLoja / metaLoja) * 100 : 0;
        const trendLoja = calcTrend(totalRealizadoLoja, metaLoja);

        return (
            <div className="flex-1 overflow-auto p-4 sm:p-6 md:p-8 bg-neutral-50/50 dark:bg-neutral-950/50 flex flex-col relative">
                <button
                    onClick={() => setFocusedIndicator(null)}
                    className="self-start mb-4 flex items-center gap-2 text-neutral-600 hover:text-[#E3000F] dark:text-neutral-300 dark:hover:text-white transition-colors bg-white dark:bg-neutral-900 px-3.5 py-2 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm font-bold"
                >
                    <ChevronLeft size={16} />
                    <span>Voltar ao Painel Analítico</span>
                </button>

                <div className="max-w-5xl mx-auto w-full">
                    <div className="text-center mb-6">
                        <h2 className="text-2xl sm:text-3xl font-black text-neutral-800 dark:text-neutral-100 flex items-center justify-center gap-2 sm:gap-3">
                            <Target className="text-[#E3000F] shrink-0" size={28} />
                            <span>ANÁLISE & RANKING: {focusedIndicator.label}</span>
                        </h2>
                        <p className="text-xs sm:text-sm text-neutral-500 mt-1">Classificação completa da equipe, gráfico comparativo e projeção de fechamento</p>
                    </div>

                    {/* Resumo Consolidado com Projeção e Tendência da Loja */}
                    <div className="bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-5 mb-6 shadow-sm">
                        <div className="flex items-center justify-between mb-3 border-b border-neutral-100 dark:border-neutral-800 pb-2.5">
                            <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider flex items-center gap-1.5">
                                <TrendingUp size={14} className="text-[#E3000F]" /> Consolidado da Loja
                            </span>
                            {trendData.isCurrentMonth && (
                                <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500">
                                    Dia {trendData.elapsedDays} de {trendData.totalDays} ({Math.round((trendData.elapsedDays / trendData.totalDays) * 100)}% do mês)
                                </span>
                            )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                            <div className="bg-neutral-50 dark:bg-neutral-800/50 p-2.5 rounded-xl border border-neutral-100 dark:border-neutral-800">
                                <span className="text-[9.5px] uppercase font-bold text-neutral-400 block">Realizado</span>
                                <span className="text-base sm:text-xl font-black text-neutral-900 dark:text-white">
                                    {renderValue(totalRealizadoLoja, focusedIndicator.isCurrency)}
                                </span>
                            </div>
                            <div className="bg-neutral-50 dark:bg-neutral-800/50 p-2.5 rounded-xl border border-neutral-100 dark:border-neutral-800">
                                <span className="text-[9.5px] uppercase font-bold text-neutral-400 block">Meta Loja</span>
                                <span className="text-base sm:text-xl font-bold text-neutral-700 dark:text-neutral-200">
                                    {renderValue(metaLoja, focusedIndicator.isCurrency)}
                                </span>
                            </div>
                            <div className="bg-neutral-50 dark:bg-neutral-800/50 p-2.5 rounded-xl border border-neutral-100 dark:border-neutral-800">
                                <span className="text-[9.5px] uppercase font-bold text-neutral-400 block">Atingimento</span>
                                <span className={`text-base sm:text-xl font-black ${atingimentoLoja >= 100 ? 'text-emerald-600' : 'text-[#E3000F]'}`}>
                                    {atingimentoLoja.toFixed(1)}%
                                </span>
                            </div>
                            <div className="bg-neutral-50 dark:bg-neutral-800/50 p-2.5 rounded-xl border border-neutral-100 dark:border-neutral-800">
                                <span className="text-[9.5px] uppercase font-bold text-neutral-400 block">Projeção Mês</span>
                                <span className="text-base sm:text-xl font-black text-neutral-900 dark:text-white">
                                    {trendLoja.hasTrend ? renderValue(trendLoja.projecao, focusedIndicator.isCurrency) : renderValue(totalRealizadoLoja, focusedIndicator.isCurrency)}
                                </span>
                            </div>
                            <div className="bg-neutral-50 dark:bg-neutral-800/50 p-2.5 rounded-xl border border-neutral-100 dark:border-neutral-800 flex flex-col justify-center items-center col-span-2 sm:col-span-1">
                                <span className="text-[9.5px] uppercase font-bold text-neutral-400 block">Tendência</span>
                                <span className={`text-xs sm:text-sm font-black px-2 py-0.5 rounded border mt-0.5 ${getTrendBadgeStyle(trendLoja.tendenciaPct)}`}>
                                    {trendLoja.tendenciaPct}%
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Mini Gráfico Torre Comparativo da Equipe */}
                    {ranking.length > 0 && (
                        <div className="bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 mb-6 shadow-sm">
                            <div className="flex items-center gap-2 mb-4">
                                <BarChart3 size={16} className="text-[#E3000F]" />
                                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-neutral-700 dark:text-neutral-200">Comparativo em Torre — Equipe</h3>
                            </div>
                            <div className="flex items-end gap-3 h-44 pt-6 overflow-x-auto pb-2 scrollbar-thin">
                                {ranking.map((seller, idx) => {
                                    const val = seller[focusedIndicator.key] || 0;
                                    const hPct = Math.max(8, (val / maxVal) * 100);
                                    const firstName = seller.nomeCompleto.split(' ')[0];
                                    return (
                                        <div key={seller.nomeCompleto} className="flex-1 min-w-[60px] max-w-[110px] flex flex-col items-center h-full justify-end group">
                                            <span className="text-[10px] font-black text-neutral-700 dark:text-neutral-200 mb-1 truncate max-w-full">
                                                {renderValue(val, focusedIndicator.isCurrency)}
                                            </span>
                                            <div className="w-full max-w-[44px] flex-1 flex items-end">
                                                <div
                                                    className={`w-full rounded-t-xl transition-all duration-700 ${
                                                        idx === 0
                                                            ? 'bg-gradient-to-t from-[#B8000C] to-[#E3000F] shadow-md shadow-red-500/20'
                                                            : idx === 1
                                                                ? 'bg-gradient-to-t from-neutral-800 to-neutral-600 dark:from-neutral-600 dark:to-neutral-400'
                                                                : 'bg-gradient-to-t from-neutral-400 to-neutral-300 dark:from-neutral-700 dark:to-neutral-600'
                                                    }`}
                                                    style={{ height: `${hPct}%` }}
                                                />
                                            </div>
                                            <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 mt-1.5 truncate max-w-full" title={seller.nomeCompleto}>
                                                {firstName}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 shadow-sm flex flex-col gap-4">
                        {ranking.length === 0 ? (
                            <div className="text-center p-8 text-neutral-500">Nenhuma venda registrada neste indicador.</div>
                        ) : (
                            ranking.map((seller, index) => {
                                const isTop1 = index === 0;
                                const isTop2 = index === 1;
                                const isTop3 = index === 2;

                                const indMetaStore = Number(currentMonthMeta[focusedIndicator.metaKey]) || 0;
                                const indMetaIndividual = indMetaStore / activeSellersCount;
                                const valReal = seller[focusedIndicator.key] || 0;
                                const atingimento = indMetaIndividual > 0 ? (valReal / indMetaIndividual) * 100 : 0;
                                const sellerTrend = calcTrend(valReal, indMetaIndividual);

                                const percentage = indMetaIndividual > 0
                                    ? Math.min(100, Math.max(5, atingimento))
                                    : Math.max(5, (valReal / maxVal) * 100);

                                return (
                                    <div key={seller.nomeCompleto} className="p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-800/20 flex flex-col gap-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="w-6 shrink-0 font-black text-sm text-center">
                                                    {isTop1 ? <Crown size={18} className="text-yellow-500 inline" /> :
                                                        isTop2 ? <Medal size={18} className="text-gray-400 inline" /> :
                                                            isTop3 ? <Medal size={18} className="text-amber-600 inline" /> :
                                                                <span className="text-neutral-400 text-xs">{index + 1}º</span>}
                                                </div>
                                                <span className={`font-bold text-sm truncate ${isTop1 ? 'text-yellow-600 dark:text-yellow-500' : 'text-neutral-700 dark:text-neutral-200'}`}>
                                                    {seller.nomeCompleto}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className="font-black text-base sm:text-lg text-neutral-800 dark:text-neutral-100">
                                                    {renderValue(valReal, focusedIndicator.isCurrency)}
                                                </span>
                                                {indMetaIndividual > 0 && (
                                                    <span className={`text-[10px] sm:text-xs font-bold px-1.5 py-0.5 rounded ${atingimento >= 100 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400'}`}>
                                                        {atingimento.toFixed(0)}%
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="h-2 w-full bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-1000 ${atingimento >= 100 ? 'bg-green-500' : isTop1 ? 'bg-yellow-500' : 'bg-[#E3000F]'}`}
                                                style={{ width: `${percentage}%` }}
                                            />
                                        </div>

                                        {sellerTrend.hasTrend && (
                                            <div className="flex flex-wrap items-center justify-between text-[9.5px] sm:text-[10px] text-neutral-400 dark:text-neutral-500 font-medium pt-1">
                                                <span>Projeção: <strong className="text-neutral-700 dark:text-neutral-300 font-bold">{renderValue(sellerTrend.projecao, focusedIndicator.isCurrency)}</strong></span>
                                                <span className={`font-bold px-1.5 py-0.5 rounded border ${getTrendBadgeStyle(sellerTrend.tendenciaPct)}`}>
                                                    Tendência: {sellerTrend.tendenciaPct}%
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
        );
    }

    const hoveredTowerObj = hoveredTowerKey
        ? analyticsRows.find(r => r.key === hoveredTowerKey)
        : analyticsRows[0];

    const activePieSlice = hoveredPieIndex !== null ? pieSlices.items[hoveredPieIndex] : null;

    const receitaRow = analyticsRows.find(r => r.key === 'receita') || {};
    const grossRow = analyticsRows.find(r => r.key === 'gross') || {};
    const urRow = analyticsRows.find(r => r.key === 'urTotal') || {};

    return (
        <div className="flex-1 overflow-auto p-4 sm:p-6 md:p-8 bg-neutral-50/50 dark:bg-neutral-950/50 scrollbar-thin">
            <div className="max-w-7xl mx-auto space-y-6">

                {/* CABEÇALHO EXECUTIVO */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-neutral-900 p-5 sm:p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
                    <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#E3000F] to-[#B0000B] text-white flex items-center justify-center shadow-lg shadow-red-500/20 shrink-0">
                            <BarChart3 size={24} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h2 className="text-xl sm:text-2xl font-black text-neutral-900 dark:text-white tracking-tight">
                                    Painel Analítico de Indicadores
                                </h2>
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F] border border-red-200/70 dark:border-[#E3000F]/30">
                                    Estatísticas & BI
                                </span>
                            </div>
                            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
                                Visão executiva em torre e pizza, tendência linear e análise detalhada de todos os indicadores da loja.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                        <div className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-bold flex items-center gap-2">
                            <Calendar size={14} className="text-[#E3000F]" />
                            {trendData.isCurrentMonth ? (
                                <>
                                    <span>Dia {trendData.elapsedDays}/{trendData.totalDays}</span>
                                    <span className="text-neutral-400 font-normal">({Math.round((trendData.elapsedDays / trendData.totalDays) * 100)}%)</span>
                                </>
                            ) : (
                                <span>Mês {globalMonth}</span>
                            )}
                        </div>
                        <div className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-bold flex items-center gap-1.5">
                            <Users size={14} className="text-[#E3000F]" />
                            <span>{activeSellersCount} Vendedores</span>
                        </div>
                    </div>
                </div>

                {/* 4 CARDS KPI PRINCIPAIS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {/* KPI 1: Receita */}
                    <div
                        onClick={() => setFocusedIndicator(INDICATORS[0])}
                        className="bg-gradient-to-br from-[#171717] to-[#262626] dark:from-neutral-900 dark:to-neutral-950 text-white rounded-3xl p-5 border border-neutral-800 shadow-sm cursor-pointer group hover:border-[#E3000F]/60 transition-all"
                    >
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-neutral-400">Receita Loja</span>
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#E3000F] text-white">
                                {(receitaRow.atingimento || 0).toFixed(1)}%
                            </span>
                        </div>
                        <div className="text-2xl font-black tracking-tight truncate">
                            {applyCurrencyMask(receitaRow.realizado || 0)}
                        </div>
                        <div className="mt-2 h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                            <div className="h-full bg-[#E3000F] rounded-full transition-all duration-700" style={{ width: `${Math.min(100, receitaRow.atingimento || 0)}%` }} />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-neutral-400 mt-2.5 font-semibold">
                            <span>Meta: {applyCurrencyMask(receitaRow.meta || 0)}</span>
                            <span className="text-neutral-200 flex items-center gap-0.5 group-hover:text-[#E3000F] transition-colors">
                                Proj: {applyCurrencyMask(receitaRow.trend?.projecao || 0)} <ArrowUpRight size={12} />
                            </span>
                        </div>
                    </div>

                    {/* KPI 2: Gross Total */}
                    <div
                        onClick={() => setFocusedIndicator(INDICATORS[1])}
                        className="bg-white dark:bg-neutral-900 rounded-3xl p-5 border border-neutral-200 dark:border-neutral-800 shadow-sm cursor-pointer group hover:border-[#E3000F]/50 transition-all"
                    >
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-neutral-500 dark:text-neutral-400">Gross Móvel Total</span>
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${getTrendBadgeStyle(grossRow.atingimento || 0)}`}>
                                {(grossRow.atingimento || 0).toFixed(1)}%
                            </span>
                        </div>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-black text-neutral-900 dark:text-white">{grossRow.realizado || 0}</span>
                            <span className="text-xs font-bold text-neutral-400">/ {grossRow.meta || 0} meta</span>
                        </div>
                        <div className="mt-2 h-1.5 w-full bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full transition-all duration-700 ${(grossRow.atingimento || 0) >= 100 ? 'bg-emerald-500' : 'bg-[#E3000F]'}`} style={{ width: `${Math.min(100, grossRow.atingimento || 0)}%` }} />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 mt-2.5 font-semibold">
                            <span>Pós: <strong className="text-neutral-800 dark:text-neutral-200">{storeMetrics.posTotal}</strong> • Ctrl: <strong className="text-neutral-800 dark:text-neutral-200">{storeMetrics.controleTotal}</strong></span>
                            <span>Upg: <strong className="text-sky-600 dark:text-sky-400">{storeMetrics.upgrade}</strong></span>
                        </div>
                    </div>

                    {/* KPI 3: UR Residencial */}
                    <div
                        onClick={() => setFocusedIndicator(INDICATORS[5])}
                        className="bg-white dark:bg-neutral-900 rounded-3xl p-5 border border-neutral-200 dark:border-neutral-800 shadow-sm cursor-pointer group hover:border-[#E3000F]/50 transition-all"
                    >
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-neutral-500 dark:text-neutral-400">UR Residencial</span>
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${getTrendBadgeStyle(urRow.atingimento || 0)}`}>
                                {(urRow.atingimento || 0).toFixed(1)}%
                            </span>
                        </div>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-black text-neutral-900 dark:text-white">{urRow.realizado || 0}</span>
                            <span className="text-xs font-bold text-neutral-400">/ {urRow.meta || 0} meta</span>
                        </div>
                        <div className="mt-2 h-1.5 w-full bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full transition-all duration-700 ${(urRow.atingimento || 0) >= 100 ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${Math.min(100, urRow.atingimento || 0)}%` }} />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 mt-2.5 font-semibold">
                            <span>Fibra: <strong className="text-neutral-800 dark:text-neutral-200">{storeMetrics.fibra}</strong> • TV+: <strong className="text-neutral-800 dark:text-neutral-200">{storeMetrics.tv}</strong></span>
                            <span>Tend: <strong className="text-neutral-800 dark:text-neutral-200">{urRow.trend?.tendenciaPct || 0}%</strong></span>
                        </div>
                    </div>

                    {/* KPI 4: Saúde Geral dos Indicadores */}
                    <div className="bg-white dark:bg-neutral-900 rounded-3xl p-5 border border-neutral-200 dark:border-neutral-800 shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-neutral-500 dark:text-neutral-400">Saúde dos Indicadores</span>
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                {summaryStats.batidos}/{summaryStats.totalComMeta} Batidas
                            </span>
                        </div>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-black text-neutral-900 dark:text-white">{summaryStats.mediaAtingimento.toFixed(1)}%</span>
                            <span className="text-xs font-bold text-neutral-400">média geral</span>
                        </div>
                        <div className="mt-2 h-1.5 w-full bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-[#E3000F] via-amber-500 to-emerald-500 rounded-full transition-all duration-700" style={{ width: `${Math.min(100, summaryStats.mediaAtingimento)}%` }} />
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-2.5 font-semibold truncate">
                            Destaque: <strong className="text-emerald-600 dark:text-emerald-400">{summaryStats.destaquesPositivos[0]?.shortLabel || '-'}</strong> ({(summaryStats.destaquesPositivos[0]?.atingimento || 0).toFixed(0)}%)
                        </div>
                    </div>
                </div>

                {/* PAINEL DE GRÁFICOS: TORRE + PIZZA (DONUT) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                    {/* GRÁFICO TORRE (7 colunas) */}
                    <div className="lg:col-span-7 bg-white dark:bg-neutral-900 rounded-3xl p-5 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm flex flex-col">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                            <div>
                                <h3 className="text-sm sm:text-base font-black text-neutral-900 dark:text-white uppercase tracking-wide flex items-center gap-2">
                                    <BarChart3 size={18} className="text-[#E3000F]" />
                                    Gráfico Torre — Desempenho por Indicador
                                </h3>
                                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                                    Passe o mouse para detalhar ou clique em qualquer torre para abrir o ranking da equipe.
                                </p>
                            </div>
                            <div className="flex bg-neutral-100 dark:bg-neutral-800 p-1 rounded-xl shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setTowerMode('ATINGIMENTO')}
                                    className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${
                                        towerMode === 'ATINGIMENTO'
                                            ? 'bg-[#E3000F] text-white shadow-sm'
                                            : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
                                    }`}
                                >
                                    Atingimento %
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setTowerMode('VOLUME')}
                                    className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${
                                        towerMode === 'VOLUME'
                                            ? 'bg-[#E3000F] text-white shadow-sm'
                                            : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
                                    }`}
                                >
                                    Real x Meta
                                </button>
                            </div>
                        </div>

                        {/* Área do Gráfico Torre */}
                        <div className="relative flex-1 min-h-[245px] pt-6 pb-2 flex flex-col justify-end">
                            {/* Linha de referência 100% no modo Atingimento */}
                            {towerMode === 'ATINGIMENTO' && (
                                <div
                                    className="absolute left-0 right-0 border-t border-dashed border-emerald-500/60 pointer-events-none z-10 flex justify-end"
                                    style={{ bottom: `${28 + (100 / maxTowerPct) * 185}px` }}
                                >
                                    <span className="text-[9px] font-black uppercase bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded -mt-2.5 border border-emerald-200 dark:border-emerald-800">
                                        100% Meta
                                    </span>
                                </div>
                            )}

                            <div className="flex items-end gap-1.5 sm:gap-2.5 overflow-x-auto pb-1 scrollbar-thin" style={{ height: '220px' }}>
                                {towerItems.map((item) => {
                                    const isHovered = hoveredTowerKey === item.key;

                                    if (towerMode === 'ATINGIMENTO') {
                                        const pctClamped = Math.min(maxTowerPct, Math.max(0, item.atingimento || 0));
                                        const barHeightPx = item.meta > 0 ? Math.max(8, (pctClamped / maxTowerPct) * 185) : 6;
                                        const barColor = item.meta <= 0
                                            ? 'from-neutral-300 to-neutral-200 dark:from-neutral-700 dark:to-neutral-600'
                                            : item.atingimento >= 100
                                                ? 'from-emerald-600 to-emerald-400'
                                                : item.atingimento >= 80
                                                    ? 'from-amber-500 to-amber-400'
                                                    : 'from-[#B5000C] to-[#E3000F]';

                                        return (
                                            <button
                                                key={item.key}
                                                type="button"
                                                onMouseEnter={() => setHoveredTowerKey(item.key)}
                                                onMouseLeave={() => setHoveredTowerKey(null)}
                                                onClick={() => setFocusedIndicator(item)}
                                                className="flex-1 min-w-[38px] flex flex-col items-center justify-end h-full group focus:outline-none"
                                            >
                                                <span className={`text-[9px] font-black mb-1 transition-transform ${isHovered ? 'scale-110 text-[#E3000F]' : 'text-neutral-600 dark:text-neutral-300'}`}>
                                                    {item.meta > 0 ? `${Math.round(item.atingimento)}%` : '-'}
                                                </span>
                                                <div className="w-full max-w-[32px] flex items-end justify-center">
                                                    <div
                                                        className={`w-full rounded-t-lg bg-gradient-to-t ${barColor} transition-all duration-500 ${isHovered ? 'brightness-110 ring-2 ring-[#E3000F]/30' : 'opacity-90 group-hover:opacity-100'}`}
                                                        style={{ height: `${barHeightPx}px` }}
                                                    />
                                                </div>
                                                <span className={`text-[9px] font-bold mt-1.5 truncate max-w-[46px] ${isHovered ? 'text-[#E3000F]' : 'text-neutral-500 dark:text-neutral-400'}`}>
                                                    {item.shortLabel}
                                                </span>
                                            </button>
                                        );
                                    }

                                    // Modo VOLUME: torres duplas Realizado x Meta
                                    const hReal = Math.max(4, ((item.realizado || 0) / maxTowerVolume) * 180);
                                    const hMeta = Math.max(4, ((item.meta || 0) / maxTowerVolume) * 180);

                                    return (
                                        <button
                                            key={item.key}
                                            type="button"
                                            onMouseEnter={() => setHoveredTowerKey(item.key)}
                                            onMouseLeave={() => setHoveredTowerKey(null)}
                                            onClick={() => setFocusedIndicator(item)}
                                            className="flex-1 min-w-[42px] flex flex-col items-center justify-end h-full group focus:outline-none"
                                        >
                                            <span className="text-[9px] font-black text-neutral-700 dark:text-neutral-200 mb-1">
                                                {item.realizado}
                                            </span>
                                            <div className="flex items-end gap-0.5 justify-center w-full max-w-[34px]">
                                                <div
                                                    className="w-1/2 rounded-t-md bg-gradient-to-t from-[#B5000C] to-[#E3000F] transition-all duration-500"
                                                    style={{ height: `${hReal}px` }}
                                                    title={`Realizado: ${item.realizado}`}
                                                />
                                                <div
                                                    className="w-1/2 rounded-t-md bg-neutral-300 dark:bg-neutral-700 transition-all duration-500"
                                                    style={{ height: `${hMeta}px` }}
                                                    title={`Meta: ${item.meta}`}
                                                />
                                            </div>
                                            <span className={`text-[9px] font-bold mt-1.5 truncate max-w-[48px] ${isHovered ? 'text-[#E3000F]' : 'text-neutral-500 dark:text-neutral-400'}`}>
                                                {item.shortLabel}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Faixa de Inspeção Dinâmica da Torre Selecionada */}
                        {hoveredTowerObj && (
                            <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs bg-neutral-50 dark:bg-neutral-800/50 px-3.5 py-2.5 rounded-2xl">
                                <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#E3000F]" />
                                    <span className="font-black text-neutral-900 dark:text-white">{hoveredTowerObj.label}</span>
                                    {statusBadge(hoveredTowerObj.status)}
                                </div>
                                <div className="flex items-center gap-3 sm:gap-4 flex-wrap text-[11px] font-bold text-neutral-600 dark:text-neutral-300">
                                    <span>Real: <strong className="text-neutral-900 dark:text-white">{renderValue(hoveredTowerObj.realizado, hoveredTowerObj.isCurrency)}</strong></span>
                                    <span>Meta: <strong className="text-neutral-900 dark:text-white">{renderValue(hoveredTowerObj.meta, hoveredTowerObj.isCurrency)}</strong></span>
                                    <span>Tend: <strong className="text-[#E3000F]">{hoveredTowerObj.trend.tendenciaPct}%</strong></span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* GRÁFICO PIZZA / DONUT (5 colunas) */}
                    <div className="lg:col-span-5 bg-white dark:bg-neutral-900 rounded-3xl p-5 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm flex flex-col">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
                            <div>
                                <h3 className="text-sm sm:text-base font-black text-neutral-900 dark:text-white uppercase tracking-wide flex items-center gap-2">
                                    <PieChartIcon size={18} className="text-[#E3000F]" />
                                    Gráfico Pizza — Distribuição
                                </h3>
                                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                                    Proporção por mix de categorias ou participação na receita.
                                </p>
                            </div>
                            <div className="flex bg-neutral-100 dark:bg-neutral-800 p-1 rounded-xl shrink-0 self-start sm:self-auto">
                                <button
                                    type="button"
                                    onClick={() => { setPieMode('CATEGORIAS'); setHoveredPieIndex(null); }}
                                    className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                        pieMode === 'CATEGORIAS'
                                            ? 'bg-[#E3000F] text-white shadow-sm'
                                            : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
                                    }`}
                                >
                                    Mix
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setPieMode('VENDEDORES'); setHoveredPieIndex(null); }}
                                    className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                        pieMode === 'VENDEDORES'
                                            ? 'bg-[#E3000F] text-white shadow-sm'
                                            : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
                                    }`}
                                >
                                    Equipe
                                </button>
                            </div>
                        </div>

                        {pieSlices.total === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center py-12 text-neutral-400 dark:text-neutral-500 text-xs font-bold">
                                <PieChartIcon size={36} className="mb-2 opacity-30" />
                                Sem vendas registradas neste mês para compor o gráfico.
                            </div>
                        ) : (
                            <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-5">
                                {/* SVG Donut Elegante */}
                                <div className="relative w-48 h-48 shrink-0 flex items-center justify-center">
                                    <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90">
                                        <circle
                                            cx="100"
                                            cy="100"
                                            r="74"
                                            fill="transparent"
                                            stroke="currentColor"
                                            strokeWidth="26"
                                            className="text-neutral-100 dark:text-neutral-800"
                                        />
                                        {donutArcs.map((arc) => {
                                            const isActive = hoveredPieIndex === arc.idx;
                                            return (
                                                <circle
                                                    key={arc.label}
                                                    cx="100"
                                                    cy="100"
                                                    r={arc.radius}
                                                    fill="transparent"
                                                    stroke={arc.color}
                                                    strokeWidth={isActive ? 31 : 25}
                                                    strokeDasharray={`${Math.max(0, arc.dashLength - 1.5)} ${arc.circumference}`}
                                                    strokeDashoffset={arc.dashOffset}
                                                    className="transition-all duration-300 cursor-pointer"
                                                    style={{ opacity: hoveredPieIndex !== null && !isActive ? 0.45 : 1 }}
                                                    onMouseEnter={() => setHoveredPieIndex(arc.idx)}
                                                    onMouseLeave={() => setHoveredPieIndex(null)}
                                                />
                                            );
                                        })}
                                    </svg>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                                        <span className="text-[9.5px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 truncate max-w-full">
                                            {activePieSlice ? activePieSlice.label : pieSlices.centerLabel}
                                        </span>
                                        <span className="text-base sm:text-lg font-black text-neutral-900 dark:text-white leading-tight mt-0.5 truncate max-w-full">
                                            {activePieSlice
                                                ? renderValue(activePieSlice.value, activePieSlice.isCurrency)
                                                : renderValue(pieSlices.total, pieSlices.isCurrency)}
                                        </span>
                                        {activePieSlice && (
                                            <span className="text-[11px] font-black text-[#E3000F] mt-0.5">
                                                {activePieSlice.pct.toFixed(1)}%
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Legenda Interativa */}
                                <div className="flex-1 w-full space-y-2 min-w-0">
                                    {pieSlices.items.map((item, idx) => {
                                        const isActive = hoveredPieIndex === idx;
                                        return (
                                            <div
                                                key={item.label}
                                                onMouseEnter={() => setHoveredPieIndex(idx)}
                                                onMouseLeave={() => setHoveredPieIndex(null)}
                                                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
                                                    isActive
                                                        ? 'bg-neutral-100 dark:bg-neutral-800'
                                                        : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                                                }`}
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                                    <span className="text-xs font-bold text-neutral-700 dark:text-neutral-200 truncate" title={item.fullLabel}>
                                                        {item.label}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <span className="text-xs font-black text-neutral-900 dark:text-white">
                                                        {renderValue(item.value, item.isCurrency)}
                                                    </span>
                                                    <span className="text-[10px] font-black text-neutral-400 w-10 text-right">
                                                        {item.pct.toFixed(0)}%
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* DIAGNÓSTICO AUTOMÁTICO: PONTOS FORTES & PRIORIDADES DE AÇÃO */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white dark:bg-neutral-900 rounded-3xl p-5 border border-neutral-200 dark:border-neutral-800 shadow-sm">
                        <div className="flex items-center gap-2 mb-3">
                            <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                                <Sparkles size={16} />
                            </div>
                            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-neutral-800 dark:text-neutral-100">
                                Destaques Positivos da Loja
                            </h3>
                        </div>
                        {summaryStats.destaquesPositivos.length === 0 ? (
                            <p className="text-xs text-neutral-400 italic">Defina as metas do mês para gerar o diagnóstico automático.</p>
                        ) : (
                            <div className="space-y-2">
                                {summaryStats.destaquesPositivos.map((item) => (
                                    <div
                                        key={item.key}
                                        onClick={() => setFocusedIndicator(item)}
                                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 cursor-pointer hover:border-emerald-400 transition-colors"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-xs font-black text-neutral-900 dark:text-white truncate">{item.label}</div>
                                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 font-semibold">
                                                    Real: {renderValue(item.realizado, item.isCurrency)} / Meta: {renderValue(item.meta, item.isCurrency)}
                                                </div>
                                            </div>
                                        </div>
                                        <span className="text-xs font-black text-emerald-700 dark:text-emerald-400 shrink-0">
                                            {item.atingimento.toFixed(1)}%
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="bg-white dark:bg-neutral-900 rounded-3xl p-5 border border-neutral-200 dark:border-neutral-800 shadow-sm">
                        <div className="flex items-center gap-2 mb-3">
                            <div className="p-1.5 rounded-lg bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F]">
                                <AlertTriangle size={16} />
                            </div>
                            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-neutral-800 dark:text-neutral-100">
                                Prioridades de Ação (Maior Gap)
                            </h3>
                        </div>
                        {summaryStats.pontosAtencao.length === 0 ? (
                            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">Todos os indicadores com meta foram batidos! 🎉</p>
                        ) : (
                            <div className="space-y-2">
                                {summaryStats.pontosAtencao.map((item) => (
                                    <div
                                        key={item.key}
                                        onClick={() => setFocusedIndicator(item)}
                                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/40 cursor-pointer hover:border-[#E3000F]/50 transition-colors"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <TrendingDown size={15} className="text-[#E3000F] shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-xs font-black text-neutral-900 dark:text-white truncate">{item.label}</div>
                                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 font-semibold">
                                                    Faltam {renderValue(item.gap, item.isCurrency)}
                                                    {item.porDiaNecessario > 0 && ` • Precisa ${renderValue(item.porDiaNecessario, item.isCurrency)}/dia`}
                                                </div>
                                            </div>
                                        </div>
                                        <span className="text-xs font-black text-[#E3000F] shrink-0">
                                            {item.atingimento.toFixed(1)}%
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* TABELA DE ANÁLISE DETALHADA DOS INDICADORES */}
                <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-sm overflow-hidden">
                    <div className="p-5 sm:p-6 border-b border-neutral-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h3 className="text-sm sm:text-base font-black text-neutral-900 dark:text-white uppercase tracking-wide flex items-center gap-2">
                                <Layers size={18} className="text-[#E3000F]" />
                                Análise Detalhada de Todos os Indicadores
                            </h3>
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                                Clique em qualquer linha para abrir o comparativo completo por vendedor.
                            </p>
                        </div>
                    </div>
                    <div className="overflow-x-auto scrollbar-thin">
                        <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                            <thead className="bg-neutral-900 dark:bg-neutral-950 text-white uppercase tracking-wider text-[10px]">
                                <tr>
                                    <th className="px-4 py-3 font-black">Indicador</th>
                                    <th className="px-4 py-3 font-black text-right">Realizado</th>
                                    <th className="px-4 py-3 font-black text-right">Meta Loja</th>
                                    <th className="px-4 py-3 font-black min-w-[140px]">Atingimento</th>
                                    <th className="px-4 py-3 font-black text-right">Saldo / Gap</th>
                                    <th className="px-4 py-3 font-black text-right">Projeção Mês</th>
                                    <th className="px-4 py-3 font-black text-center">Tendência</th>
                                    <th className="px-4 py-3 font-black">Líder (Top 1)</th>
                                    <th className="px-4 py-3 font-black text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 text-neutral-700 dark:text-neutral-200">
                                {analyticsRows.map((row) => (
                                    <tr
                                        key={row.key}
                                        onClick={() => setFocusedIndicator(row)}
                                        className="hover:bg-red-50/40 dark:hover:bg-[#E3000F]/10 transition-colors cursor-pointer"
                                    >
                                        <td className="px-4 py-3">
                                            <div className="font-black text-neutral-900 dark:text-white">{row.label}</div>
                                            <div className="text-[10px] text-neutral-400 font-semibold">{row.group}</div>
                                        </td>
                                        <td className="px-4 py-3 text-right font-black text-neutral-900 dark:text-white">
                                            {renderValue(row.realizado, row.isCurrency)}
                                        </td>
                                        <td className="px-4 py-3 text-right font-bold text-neutral-500 dark:text-neutral-400">
                                            {row.meta > 0 ? renderValue(row.meta, row.isCurrency) : '-'}
                                        </td>
                                        <td className="px-4 py-3">
                                            {row.meta > 0 ? (
                                                <div className="flex items-center gap-2">
                                                    <div className="flex-1 h-2 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full ${row.atingimento >= 100 ? 'bg-emerald-500' : row.atingimento >= 80 ? 'bg-amber-500' : 'bg-[#E3000F]'}`}
                                                            style={{ width: `${Math.min(100, row.atingimento)}%` }}
                                                        />
                                                    </div>
                                                    <span className="font-black text-[11px] w-11 text-right">
                                                        {row.atingimento.toFixed(0)}%
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-neutral-400">-</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right font-bold">
                                            {row.meta <= 0 ? (
                                                <span className="text-neutral-400">-</span>
                                            ) : row.gap <= 0 ? (
                                                <span className="text-emerald-600 dark:text-emerald-400">
                                                    +{renderValue(Math.abs(row.gap), row.isCurrency)}
                                                </span>
                                            ) : (
                                                <span className="text-[#E3000F]">
                                                    -{renderValue(row.gap, row.isCurrency)}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right font-bold text-neutral-800 dark:text-neutral-200">
                                            {row.trend.hasTrend ? renderValue(row.trend.projecao, row.isCurrency) : renderValue(row.realizado, row.isCurrency)}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            {row.meta > 0 ? (
                                                <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${getTrendBadgeStyle(row.trend.tendenciaPct)}`}>
                                                    {row.trend.tendenciaPct}%
                                                </span>
                                            ) : <span className="text-neutral-400">-</span>}
                                        </td>
                                        <td className="px-4 py-3">
                                            {row.lider ? (
                                                <div className="flex items-center gap-1.5">
                                                    <Crown size={13} className="text-yellow-500 shrink-0" />
                                                    <span className="font-bold truncate max-w-[120px]">{row.lider.nomeCompleto.split(' ')[0]}</span>
                                                    <span className="text-[10px] font-black text-neutral-400">({renderValue(row.lider[row.key], row.isCurrency)})</span>
                                                </div>
                                            ) : <span className="text-neutral-400 italic text-[11px]">Sem vendas</span>}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            {statusBadge(row.status)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* CARDS TOP 3 VENDEDORES POR INDICADOR */}
                <div className="pt-4">
                    <div className="mb-4 flex items-center justify-between gap-2">
                        <div>
                            <h3 className="text-lg font-black text-neutral-800 dark:text-neutral-100 flex items-center gap-2">
                                <Trophy size={18} className="text-[#E3000F]" />
                                Ranking Top 3 por Indicador
                            </h3>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                                Clique em qualquer cartão para ver a classificação completa da equipe.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {analyticsRows.map(ind => {
                            const ranking = getRankedSellers(ind.key).slice(0, 3);
                            return (
                                <div
                                    key={ind.key}
                                    onClick={() => setFocusedIndicator(ind)}
                                    className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-4 sm:p-5 hover:border-[#E3000F]/50 dark:hover:border-[#E3000F]/50 hover:shadow-lg transition-all cursor-pointer group flex flex-col h-full"
                                >
                                    <div className="flex justify-between items-center mb-3">
                                        <h4 className="font-black text-neutral-800 dark:text-neutral-100 text-sm sm:text-base group-hover:text-[#E3000F] transition-colors truncate">
                                            {ind.label}
                                        </h4>
                                        {ind.trend.hasTrend && (
                                            <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border shrink-0 ${getTrendBadgeStyle(ind.trend.tendenciaPct)}`}>
                                                {ind.trend.tendenciaPct}%
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex-1 flex flex-col gap-2.5">
                                        {ranking.length === 0 ? (
                                            <div className="text-xs text-neutral-400 italic text-center py-4">Sem vendas</div>
                                        ) : (
                                            ranking.map((seller, idx) => {
                                                const indMetaIndividual = ind.meta / activeSellersCount;
                                                const valRealSeller = seller[ind.key] || 0;
                                                const atingimento = indMetaIndividual > 0 ? (valRealSeller / indMetaIndividual) * 100 : 0;
                                                const sellerTrend = calcTrend(valRealSeller, indMetaIndividual);

                                                return (
                                                    <div key={seller.primeiroNome} className="flex justify-between items-center border-b border-neutral-100 dark:border-neutral-800 pb-2 last:border-0 last:pb-0">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            {idx === 0 ? (
                                                                <Crown size={15} className="text-yellow-500 shrink-0" />
                                                            ) : (
                                                                <span className="text-xs font-bold text-neutral-400 w-4 text-center shrink-0">{idx + 1}º</span>
                                                            )}
                                                            <span className={`text-xs font-bold truncate ${idx === 0 ? 'text-neutral-900 dark:text-white' : 'text-neutral-600 dark:text-neutral-400'}`}>
                                                                {seller.primeiroNome.split(' ')[0]}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            {sellerTrend.hasTrend ? (
                                                                <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded border ${getTrendBadgeStyle(sellerTrend.tendenciaPct)}`}>
                                                                    {sellerTrend.tendenciaPct}%
                                                                </span>
                                                            ) : indMetaIndividual > 0 ? (
                                                                <span className={`text-[10px] font-bold ${atingimento >= 100 ? 'text-emerald-600' : 'text-[#E3000F]'}`}>
                                                                    {atingimento.toFixed(0)}%
                                                                </span>
                                                            ) : null}
                                                            <span className="text-xs font-black text-neutral-900 dark:text-white bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded-md">
                                                                {renderValue(valRealSeller, ind.isCurrency)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
};
