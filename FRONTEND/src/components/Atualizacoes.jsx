import React, { useState, useEffect } from 'react';
import {
    Phone, BookOpen, Zap, Lock, Users, Rocket, Sparkles, Check, Calculator, Edit3,
    CalendarDays, Megaphone, Globe, ClipboardList, Presentation, LineChart, FileText,
    Home, Printer, Target, MonitorPlay, Layers, ShieldCheck, ZoomIn, X
} from 'lucide-react';
import { getLatestUpdateAPI } from '../services/api.js';
import imgBoasVindas from '../assets/tutoriais/work_boasvindas.jpeg';
import imgAtualizacao from '../assets/atualizacao_v280.png';
import '../styles/Atualizacoes/Atualizacoes.css';

const ICON_MAP = {
    Phone, BookOpen, Zap, Lock, Users, Rocket, Sparkles, Check, Calculator, Edit3,
    CalendarDays, Megaphone, Globe, ClipboardList, Presentation, LineChart, FileText,
    Home, Printer, Target, MonitorPlay, Layers, ShieldCheck
};

// Versão da recepção de Boas-Vindas e Atualizações (exibida para novos usuários e novas versões)
export const CURRENT_WELCOME_VERSION = 'v2.8.0';

const DEFAULT_WELCOME_UPDATES = {
    version: CURRENT_WELCOME_VERSION,
    title: 'NOVIDADES DO WORKFLOW • v2.8.0',
    subtitle: 'Atualização já pronta e rodando! Confira as novas ferramentas liberadas para a sua operação.',
    features: [
        {
            icon: 'LineChart',
            color: 'text-[#E3000F]',
            title: 'Gestão — Novo Painel Analítico de Indicadores (Torre & Pizza)',
            desc: 'A aba [Indicadores] agora abre em 1º lugar na seção Gestão! Traz KPIs executivos, gráfico Torre (Atingimento % e Real x Meta), gráfico Pizza (Mix de Categorias e Equipe), Diagnóstico Automático de destaques/gaps e tabela completa com clique para ranking.',
            roles: ['ALL']
        },
        {
            icon: 'Zap',
            color: 'text-amber-500',
            title: 'Seção Venda — Pergunta Sistema SOLAR, Fluxo Guiado & Item UPGRADE',
            desc: 'Ao abrir [Nova Venda], o sistema pergunta primeiro se a venda foi realizada pelo Sistema SOLAR (SIM/NÃO). Além do preenchimento sequencial guiado (Individual e Conjunta), agora existe a opção UPGRADE em Móvel com receita manual espelhada em todas as seções.',
            roles: ['ALL']
        },
        {
            icon: 'Target',
            color: 'text-emerald-500',
            title: 'Visão 360° — Faixas na Necessidade Diária & Nova Aba Auditar Vendas (GED°)',
            desc: 'Escolha sua faixa alvo (80%, 100%, 120%, 150%, 160% ou % personalizada) para recalcular a necessidade diária de todos os indicadores. Na nova aba [Auditar Vendas], confira suas vendas do dia 01 ao 30/31 e registre o ID GED°, Informação Pessoal e Acessórios de Gestão.',
            roles: ['ALL']
        },
        {
            icon: 'ShieldCheck',
            color: 'text-blue-500',
            title: 'Simcards em Lote & Mais Estabilidade no Navegador',
            desc: 'Novo seletor para exclusão em lote de Chips na aba [Simcards] e proteção reforçada contra erros de armazenamento local (IndexedDB), garantindo operação mais rápida e estável.',
            roles: ['ALL']
        }
    ]
};

export function Atualizacoes({ globalUser, updateUserProfile, usersDB = {}, isBackendReady = true, manualOpenCounter = 0 }) {
    const [isOpen, setIsOpen] = useState(false);
    const [timeLeft, setTimeLeft] = useState(5);
    const [hasBeenClosedInSession, setHasBeenClosedInSession] = useState(false);
    const [systemUpdates, setSystemUpdates] = useState(DEFAULT_WELCOME_UPDATES);
    const [activeView, setActiveView] = useState('NOVIDADES'); // 'BOAS_VINDAS' | 'NOVIDADES'
    const [zoomImageSrc, setZoomImageSrc] = useState(null);
    const checkedUserRef = React.useRef(null);

    const loggedUsernameKey = String(globalUser?.username || '').trim().toUpperCase();

    useEffect(() => {
        if (manualOpenCounter > 0) {
            setActiveView('NOVIDADES');
            setTimeLeft(0);
            setIsOpen(true);
        }
    }, [manualOpenCounter]);

    useEffect(() => {
        if (!loggedUsernameKey || !isBackendReady || hasBeenClosedInSession) return;
        // Evita re-executar a consulta e reabrir a tela a cada evento Socket.IO de outros usuários
        if (checkedUserRef.current === loggedUsernameKey) return;
        checkedUserRef.current = loggedUsernameKey;

        const localStorageKey = `wf_seen_welcome_${loggedUsernameKey}`;

        const checkUpdates = async () => {
            let effectiveUpdates = DEFAULT_WELCOME_UPDATES;

            try {
                const remote = await getLatestUpdateAPI();
                if (remote && remote.version) {
                    const targetVersion =
                        remote.version > CURRENT_WELCOME_VERSION ? remote.version : CURRENT_WELCOME_VERSION;
                    effectiveUpdates = {
                        ...remote,
                        version: targetVersion,
                        features:
                            Array.isArray(remote.features) && remote.features.length > 0 && remote.version >= CURRENT_WELCOME_VERSION
                                ? remote.features
                                : DEFAULT_WELCOME_UPDATES.features
                    };
                }
            } catch (error) {
                // Mantém DEFAULT_WELCOME_UPDATES em caso de indisponibilidade pontual
            }

            setSystemUpdates(effectiveUpdates);

            const dbUser =
                usersDB[loggedUsernameKey] ||
                usersDB[globalUser?.username] ||
                Object.values(usersDB || {}).find(
                    (u) => String(u?.username || '').toUpperCase() === loggedUsernameKey
                );

            const lastSeenDb = dbUser?.lastSeenUpdateVersion || globalUser?.lastSeenUpdateVersion;
            const lastSeenLocal =
                typeof window !== 'undefined' ? localStorage.getItem(localStorageKey) : null;

            if (lastSeenDb === effectiveUpdates.version && typeof window !== 'undefined') {
                localStorage.setItem(localStorageKey, effectiveUpdates.version);
            }

            if (lastSeenDb !== effectiveUpdates.version && lastSeenLocal !== effectiveUpdates.version) {
                // Se já era usuário ativo de versão anterior, abre direto na aba de Novidades da nova versão
                setActiveView(lastSeenDb || lastSeenLocal ? 'NOVIDADES' : 'BOAS_VINDAS');
                setTimeLeft(5);
                setIsOpen(true);
            } else {
                setIsOpen(false);
            }
        };

        checkUpdates();
    }, [loggedUsernameKey, isBackendReady, hasBeenClosedInSession]);

    useEffect(() => {
        if (isOpen && timeLeft > 0) {
            const timer = setTimeout(() => setTimeLeft((prev) => prev - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [isOpen, timeLeft]);

    const handleClose = () => {
        if (timeLeft > 0 || !systemUpdates) return;
        const userKey = String(globalUser?.username || '').toUpperCase();
        if (typeof window !== 'undefined' && userKey) {
            localStorage.setItem(`wf_seen_welcome_${userKey}`, systemUpdates.version);
        }
        updateUserProfile({ lastSeenUpdateVersion: systemUpdates.version });
        setHasBeenClosedInSession(true);
        setIsOpen(false);
    };

    if (!isOpen || !globalUser || !systemUpdates) return null;

    return (
        <>
            <div className="atualizacoes-overlay">
                <div className="bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden border border-neutral-200 dark:border-neutral-800">
                    {/* CABEÇALHO COMPACTO COM ABAS: BOAS-VINDAS (IMAGEM) | RESUMO DE ATUALIZAÇÕES */}
                    <div className="bg-gradient-to-r from-neutral-950 via-[#2a070b] to-[#E3000F] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shrink-0">
                                <Sparkles size={20} />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-base sm:text-lg font-black text-white tracking-tight uppercase">
                                        Bem-vindo ao WorkFlow
                                    </h2>
                                    <span className="px-2 py-0.5 rounded-full bg-black/35 border border-white/20 text-[10px] font-black text-amber-300 uppercase tracking-wider">
                                        {systemUpdates.version}
                                    </span>
                                </div>
                                <p className="text-xs text-red-100/90 font-medium">
                                    Recepção oficial e guia rápido de atualizações da plataforma
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center bg-black/30 p-1 rounded-xl border border-white/15 self-start sm:self-auto">
                            <button
                                type="button"
                                onClick={() => setActiveView('BOAS_VINDAS')}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                                    activeView === 'BOAS_VINDAS'
                                        ? 'bg-white text-[#E3000F] shadow-sm'
                                        : 'text-white/80 hover:text-white'
                                }`}
                            >
                                Visão Geral
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveView('NOVIDADES')}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                                    activeView === 'NOVIDADES'
                                        ? 'bg-white text-[#E3000F] shadow-sm'
                                        : 'text-white/80 hover:text-white'
                                }`}
                            >
                                Novidades ({systemUpdates.version})
                            </button>
                        </div>
                    </div>

                    {/* CORPO: IMAGEM OFICIAL WORK_BOASVINDAS OU BANNER + LISTA DE NOVIDADES */}
                    <div className="flex-1 overflow-y-auto p-3 sm:p-5 bg-neutral-100 dark:bg-neutral-950 flex flex-col items-center">
                        {activeView === 'BOAS_VINDAS' ? (
                            <div className="relative group w-full rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 shadow-lg bg-neutral-950 my-auto">
                                <img
                                    src={imgBoasVindas}
                                    alt="Bem-vindo ao WorkFlow — Entenda o Sistema"
                                    onClick={() => setZoomImageSrc(imgBoasVindas)}
                                    className="w-full h-auto max-h-[65vh] object-contain mx-auto cursor-zoom-in block"
                                />
                                <button
                                    type="button"
                                    onClick={() => setZoomImageSrc(imgBoasVindas)}
                                    className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-black/70 hover:bg-black/90 text-white text-[11px] font-bold flex items-center gap-1.5 backdrop-blur-md border border-white/15 transition-all cursor-pointer"
                                >
                                    <ZoomIn size={14} />
                                    <span>Ampliar Imagem</span>
                                </button>
                            </div>
                        ) : (
                            <div className="w-full space-y-4 p-1 sm:p-2">
                                {/* BANNER OFICIAL DA ATUALIZAÇÃO */}
                                <div className="relative group w-full rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 shadow-lg bg-neutral-950">
                                    <img
                                        src={imgAtualizacao}
                                        alt={`WorkFlow ${systemUpdates.version} — Atualização pronta e rodando`}
                                        onClick={() => setZoomImageSrc(imgAtualizacao)}
                                        className="w-full h-auto max-h-[38vh] object-cover mx-auto cursor-zoom-in block"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setZoomImageSrc(imgAtualizacao)}
                                        className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-black/75 hover:bg-black/90 text-white text-[11px] font-bold flex items-center gap-1.5 backdrop-blur-md border border-white/15 transition-all cursor-pointer"
                                    >
                                        <ZoomIn size={14} />
                                        <span>Ampliar</span>
                                    </button>
                                </div>

                                {(systemUpdates.features || []).map((feature, idx) => {
                                    if (
                                        Array.isArray(feature.roles) &&
                                        !feature.roles.includes('ALL') &&
                                        !feature.roles.includes(globalUser?.role)
                                    ) {
                                        return null;
                                    }
                                    const IconComponent = ICON_MAP[feature.icon] || Sparkles;
                                    return (
                                        <div
                                            key={idx}
                                            className="flex gap-3.5 p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-sm"
                                        >
                                            <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0 border border-neutral-200 dark:border-neutral-700">
                                                <IconComponent size={18} className={feature.color} />
                                            </div>
                                            <div>
                                                <h4 className="text-sm font-bold text-neutral-800 dark:text-neutral-100 mb-0.5">
                                                    {feature.title}
                                                </h4>
                                                <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                                                    {feature.desc}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* RODAPÉ DE CONFIRMAÇÃO */}
                    <div className="px-5 py-4 border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                        <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium text-center sm:text-left">
                            Você pode rever este guia e as regras a qualquer momento clicando em <strong className="text-[#E3000F]">Tutorial</strong> no topo.
                        </span>
                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={timeLeft > 0}
                            className={`w-full sm:w-auto px-8 py-3 rounded-xl text-white text-xs sm:text-sm font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                                timeLeft > 0
                                    ? 'bg-neutral-400 dark:bg-neutral-700 cursor-not-allowed opacity-80'
                                    : 'bg-[#E3000F] hover:bg-red-700 shadow-lg shadow-red-500/30 cursor-pointer'
                            }`}
                        >
                            {timeLeft > 0 ? (
                                `AGUARDE (${timeLeft}s)`
                            ) : (
                                <>
                                    <Check size={18} />
                                    <span>CIENTE • ACESSAR SISTEMA</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* LIGHTBOX DE ZOOM EM TELA CHEIA */}
            {zoomImageSrc && (
                <div
                    className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-md p-3 sm:p-6 flex items-center justify-center animate-fade-in cursor-zoom-out"
                    onClick={() => setZoomImageSrc(null)}
                >
                    <button
                        type="button"
                        onClick={() => setZoomImageSrc(null)}
                        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <X size={22} />
                    </button>
                    <img
                        src={zoomImageSrc}
                        alt="WorkFlow Ampliado"
                        className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl"
                    />
                </div>
            )}
        </>
    );
}
