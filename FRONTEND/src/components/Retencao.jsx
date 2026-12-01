import React, { useState, useMemo } from 'react';
import {
    ShieldCheck, Phone, User, Smartphone, Tv, Wifi, Zap, Plus, Search,
    Sparkles, MessageCircle, Copy, Check, Trash2, Edit3,
    CheckCircle2, Clock, Flame, Layers, FileText, X, Tag, Lock
} from 'lucide-react';
import toast from 'react-hot-toast';
import { applyPhoneMask } from '../utils/masks';

const SERVICOS_CATALOGO = [
    {
        id: 'MOVEL',
        label: 'MÓVEL',
        sub: 'Pós / Controle',
        icon: Smartphone,
        activeClass: 'bg-red-50 dark:bg-[#E3000F]/15 border-[#E3000F] text-[#E3000F] shadow-sm',
        badgeClass: 'bg-red-500/10 text-[#E3000F] border-red-500/20'
    },
    {
        id: 'TVBOX',
        label: 'TVBOX',
        sub: 'Claro TV+ / Box',
        icon: Tv,
        activeClass: 'bg-purple-50 dark:bg-purple-500/15 border-purple-500 text-purple-600 dark:text-purple-400 shadow-sm',
        badgeClass: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
    },
    {
        id: 'FIBRA',
        label: 'FIBRA',
        sub: 'Banda Larga Fixa',
        icon: Wifi,
        activeClass: 'bg-blue-50 dark:bg-blue-500/15 border-blue-500 text-blue-600 dark:text-blue-400 shadow-sm',
        badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
    },
    {
        id: 'COMBO_MULTI',
        label: 'COMBO MULTI',
        sub: 'Móvel + TVBox + Fibra',
        icon: Zap,
        activeClass: 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300 shadow-sm',
        badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
    }
];

const BASE_SERVICOS_IDS = ['MOVEL', 'TVBOX', 'FIBRA'];

/**
 * Normaliza a lista de serviços garantindo que COMBO_MULTI seja sempre a soma dos 3 outros (MOVEL + TVBOX + FIBRA)
 */
const normalizeServicosList = (servicos = []) => {
    const list = Array.isArray(servicos) ? servicos : [];
    const hasAllThree = BASE_SERVICOS_IDS.every(id => list.includes(id));
    if (list.includes('COMBO_MULTI') || hasAllThree) {
        return ['MOVEL', 'TVBOX', 'FIBRA', 'COMBO_MULTI'];
    }
    return list.filter(id => BASE_SERVICOS_IDS.includes(id));
};

const STATUS_TRABALHO = {
    PARA_TRABALHAR: {
        id: 'PARA_TRABALHAR',
        label: 'Para Trabalhar',
        shortLabel: 'Trabalhar',
        badge: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
        icon: Clock
    },
    EM_CONTATO: {
        id: 'EM_CONTATO',
        label: 'Em Negociação',
        shortLabel: 'Negociando',
        badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
        icon: Flame
    },
    CONVERTIDO: {
        id: 'CONVERTIDO',
        label: 'Convertido',
        shortLabel: 'Convertido',
        badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
        icon: CheckCircle2
    }
};

/**
 * Calcula automaticamente a recomendação de oferta futura com base no que o cliente já possui
 */
const gerarSugestaoFutura = (servicos = []) => {
    const normalized = normalizeServicosList(servicos);
    const hasMovel = normalized.includes('MOVEL');
    const hasFibra = normalized.includes('FIBRA');
    const hasTv = normalized.includes('TVBOX');
    const hasMulti = normalized.includes('COMBO_MULTI');

    const faltantes = [];
    if (!hasMovel) faltantes.push('MÓVEL');
    if (!hasFibra) faltantes.push('FIBRA');
    if (!hasTv) faltantes.push('TVBOX');

    if (hasMulti || faltantes.length === 0 || (hasMovel && hasFibra && hasTv)) {
        return {
            titulo: 'Cliente Combo Multi Completo (Móvel + TVBox + Fibra) • Ofertar Upgrade / Dependente / Aparelho',
            descricao: 'Cliente já possui a soma dos 3 produtos (Móvel, TVBox e Fibra). Trabalhar linha dependente, aparelho ou seguro.',
            destaque: 'COMBO MULTI COMPLETO • UPGRADE',
            faltantes: []
        };
    }

    if (hasMovel && !hasFibra && !hasTv) {
        return {
            titulo: 'Ofertar FIBRA + TVBOX (Migrar p/ Combo Multi)',
            descricao: 'Cliente já tem linha Móvel. Oportunidade para ofertar Banda Larga Fibra e Claro TV Box.',
            destaque: 'OFERTAR FIBRA + TVBOX',
            faltantes
        };
    }

    if (hasFibra && !hasMovel) {
        return {
            titulo: 'Ofertar Linha MÓVEL Pós/Controle no Combo Multi',
            descricao: 'Cliente já possui Fibra instalada. Trabalhar portabilidade ou ativação Móvel com bônus Multi.',
            destaque: 'OFERTAR MÓVEL MULTI',
            faltantes
        };
    }

    if (hasMovel && hasFibra && !hasTv) {
        return {
            titulo: 'Ofertar TVBOX / Claro TV+ e Blindar Combo Multi',
            descricao: 'Cliente já possui Móvel e Fibra. Ofertar Claro TV Box para completar a residência.',
            destaque: 'OFERTAR TVBOX',
            faltantes
        };
    }

    return {
        titulo: `Ofertar ${faltantes.join(' + ')} ${!hasMulti ? 'no Combo Multi' : ''}`,
        descricao: `Trabalhar abordagem futura para inclusão de ${faltantes.join(' e ')}.`,
        destaque: `OFERTAR ${faltantes.join(' + ')}`,
        faltantes
    };
};

export function Retencao({
    retencaoData = [],
    setRetencaoData,
    globalUser,
    isGerente,
    usersDB = {}
}) {
    const loggedName = String(globalUser?.name || 'COLABORADOR').trim();
    const loggedUsernameUpper = String(globalUser?.username || '').trim().toUpperCase();
    const userRole = String(globalUser?.role || 'VENDEDOR').trim().toUpperCase();
    const isSellerRole = !userRole || userRole === 'VENDEDOR' || userRole.includes('VENDEDOR');
    // Somente cargos diferentes de Vendedor podem ver a carteira de todos; cada Vendedor vê exclusivamente seus próprios clientes
    const canViewAll = isGerente || !isSellerRole;

    const belongsToLoggedSeller = (item) => {
        if (!item) return false;
        const itemUserUpper = String(item.vendedorUsername || '').trim().toUpperCase();
        if (itemUserUpper && loggedUsernameUpper) {
            return itemUserUpper === loggedUsernameUpper;
        }
        return String(item.vendedor || '').trim().toUpperCase() === loggedName.toUpperCase();
    };

    // Base estrita: Vendedor NUNCA enxerga clientes de outros vendedores; Gestão/demais cargos enxergam todos
    const visibleRetencaoBase = useMemo(() => {
        const all = Array.isArray(retencaoData) ? retencaoData : [];
        if (canViewAll) return all;
        return all.filter(belongsToLoggedSeller);
    }, [retencaoData, canViewAll, loggedUsernameUpper, loggedName]);

    // Estados do Formulário de Cadastro / Edição
    const [editingId, setEditingId] = useState(null);
    const [nome, setNome] = useState('');
    const [celular, setCelular] = useState('');
    const [tipoOperacao, setTipoOperacao] = useState('SIMPLIFICA'); // 'SIMPLIFICA' | 'NETSALES'
    const [servicosAtuais, setServicosAtuais] = useState(['MOVEL']);
    const [observacao, setObservacao] = useState('');

    // Modal Específico: "LANÇAR DESCONTO RETENÇÃO" (para sinalização imediata à Gestão)
    const [isDescontoModalOpen, setIsDescontoModalOpen] = useState(false);
    const [descontoTargetId, setDescontoTargetId] = useState(null);
    const [descontoForm, setDescontoForm] = useState({
        nome: '',
        celular: '',
        tipoOperacao: 'SIMPLIFICA',
        servicos: ['MOVEL'],
        valorDesconto: '',
        motivo: ''
    });

    // Estados de Filtro da Carteira de Clientes
    const [searchTerm, setSearchTerm] = useState('');
    const [filterOperacao, setFilterOperacao] = useState('TODOS');
    const [filterStatus, setFilterStatus] = useState('TODOS');
    const [filterOportunidade, setFilterOportunidade] = useState('TODAS');
    const [filterDesconto, setFilterDesconto] = useState('TODOS'); // 'TODOS' | 'COM_DESCONTO'
    const [filterVendedor, setFilterVendedor] = useState('TODOS');
    const [copiedId, setCopiedId] = useState(null);
    const [activeNoteId, setActiveNoteId] = useState(null);
    const [noteDraft, setNoteDraft] = useState('');

    const computeNextServicos = (prev, servicoId) => {
        const currentBase = (prev || []).filter(s => BASE_SERVICOS_IDS.includes(s));
        const isCurrentlyMulti = (prev || []).includes('COMBO_MULTI') || BASE_SERVICOS_IDS.every(id => currentBase.includes(id));

        if (servicoId === 'COMBO_MULTI') {
            if (isCurrentlyMulti) return [];
            return ['MOVEL', 'TVBOX', 'FIBRA', 'COMBO_MULTI'];
        }

        let nextBase;
        if (currentBase.includes(servicoId)) {
            nextBase = currentBase.filter(s => s !== servicoId);
        } else {
            nextBase = [...currentBase, servicoId];
        }

        const hasAllThreeNow = BASE_SERVICOS_IDS.every(id => nextBase.includes(id));
        if (hasAllThreeNow) {
            return ['MOVEL', 'TVBOX', 'FIBRA', 'COMBO_MULTI'];
        }
        return nextBase;
    };

    const toggleServico = (servicoId) => {
        setServicosAtuais(prev => computeNextServicos(prev, servicoId));
    };

    const toggleDescontoServico = (servicoId) => {
        setDescontoForm(prev => ({
            ...prev,
            servicos: computeNextServicos(prev.servicos, servicoId)
        }));
    };

    const previewSugestao = useMemo(() => gerarSugestaoFutura(servicosAtuais), [servicosAtuais]);

    const resetForm = () => {
        setEditingId(null);
        setNome('');
        setCelular('');
        setTipoOperacao('SIMPLIFICA');
        setServicosAtuais(['MOVEL']);
        setObservacao('');
    };

    const handleOpenDescontoModal = (existingItem = null) => {
        if (existingItem) {
            setDescontoTargetId(existingItem.id);
            setDescontoForm({
                nome: existingItem.nome === 'CLIENTE PÓS-VENDA' ? '' : (existingItem.nome || ''),
                celular: existingItem.celular || '',
                tipoOperacao: existingItem.tipoOperacao || 'SIMPLIFICA',
                servicos: Array.isArray(existingItem.servicos) && existingItem.servicos.length > 0
                    ? normalizeServicosList(existingItem.servicos)
                    : ['MOVEL'],
                valorDesconto: existingItem.valorDescontoRetencao || '',
                motivo: existingItem.observacao || ''
            });
        } else {
            setDescontoTargetId(null);
            setDescontoForm({
                nome: '',
                celular: '',
                tipoOperacao: 'SIMPLIFICA',
                servicos: ['MOVEL'],
                valorDesconto: '',
                motivo: ''
            });
        }
        setIsDescontoModalOpen(true);
    };

    const handleSubmitDescontoRetencao = (e) => {
        e.preventDefault();
        const digits = String(descontoForm.celular || '').replace(/\D/g, '');
        if (digits.length < 10) {
            toast.error('Informe o número de celular (Linha Titular) com DDD.');
            return;
        }
        if (!descontoForm.valorDesconto.trim()) {
            toast.error('Informe o desconto ou benefício de retenção aplicado.');
            return;
        }
        if (!descontoForm.servicos || descontoForm.servicos.length === 0) {
            toast.error('Selecione pelo menos 1 produto do cliente.');
            return;
        }

        const normalizedServicos = normalizeServicosList(descontoForm.servicos);
        const sugestao = gerarSugestaoFutura(normalizedServicos);
        const nowDate = new Date();
        const nowFormatted = nowDate.toLocaleDateString('pt-BR');
        const nowDateTime = nowDate.toLocaleString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

        if (descontoTargetId) {
            setRetencaoData(prev => (prev || []).map(item => {
                if (item.id !== descontoTargetId) return item;
                return {
                    ...item,
                    nome: descontoForm.nome.trim() ? descontoForm.nome.trim().toUpperCase() : (item.nome || 'CLIENTE PÓS-VENDA'),
                    celular: descontoForm.celular.trim(),
                    tipoOperacao: descontoForm.tipoOperacao,
                    servicos: normalizedServicos,
                    descontoRetencaoLancado: true,
                    valorDescontoRetencao: descontoForm.valorDesconto.trim().toUpperCase(),
                    dataHoraDesconto: nowDateTime,
                    observacao: descontoForm.motivo.trim() || item.observacao || '',
                    sugestaoFutura: sugestao.destaque,
                    updatedAt: Date.now()
                };
            }));
            toast.success('Desconto de Retenção registrado e sinalizado para a Gestão!');
        } else {
            const novoLancamento = {
                id: Date.now(),
                nome: descontoForm.nome.trim() ? descontoForm.nome.trim().toUpperCase() : 'CLIENTE PÓS-VENDA',
                celular: descontoForm.celular.trim(),
                tipoOperacao: descontoForm.tipoOperacao,
                servicos: normalizedServicos,
                descontoRetencaoLancado: true,
                valorDescontoRetencao: descontoForm.valorDesconto.trim().toUpperCase(),
                dataHoraDesconto: nowDateTime,
                observacao: descontoForm.motivo.trim(),
                sugestaoFutura: sugestao.destaque,
                statusTrabalho: 'PARA_TRABALHAR',
                notaFutura: '',
                vendedor: loggedName,
                vendedorUsername: globalUser?.username || '',
                dataCadastro: nowFormatted,
                createdAt: Date.now(),
                updatedAt: Date.now()
            };
            setRetencaoData(prev => [novoLancamento, ...(Array.isArray(prev) ? prev : [])]);
            toast.success('Desconto de Retenção lançado com sucesso! A Gestão já visualiza este registro.');
        }

        setIsDescontoModalOpen(false);
        setDescontoTargetId(null);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const digits = String(celular || '').replace(/\D/g, '');
        if (digits.length < 10) {
            toast.error('Informe um número de celular (Linha Titular) válido com DDD.');
            return;
        }
        if (servicosAtuais.length === 0) {
            toast.error('Selecione pelo menos 1 serviço que o cliente possui (Móvel, TVBox, Fibra ou Combo Multi).');
            return;
        }

        const normalizedServicos = normalizeServicosList(servicosAtuais);
        const sugestao = gerarSugestaoFutura(normalizedServicos);
        const nowFormatted = new Date().toLocaleDateString('pt-BR');

        if (editingId) {
            setRetencaoData(prev => (prev || []).map(item => {
                if (item.id !== editingId) return item;
                return {
                    ...item,
                    nome: nome.trim() ? nome.trim().toUpperCase() : 'CLIENTE PÓS-VENDA',
                    celular: celular.trim(),
                    tipoOperacao,
                    servicos: normalizedServicos,
                    observacao: observacao.trim(),
                    sugestaoFutura: sugestao.destaque,
                    updatedAt: Date.now()
                };
            }));
            toast.success('Ficha do cliente atualizada na carteira de retenção!');
        } else {
            const novoRegistro = {
                id: Date.now(),
                nome: nome.trim() ? nome.trim().toUpperCase() : 'CLIENTE PÓS-VENDA',
                celular: celular.trim(),
                tipoOperacao,
                servicos: normalizedServicos,
                observacao: observacao.trim(),
                sugestaoFutura: sugestao.destaque,
                statusTrabalho: 'PARA_TRABALHAR',
                notaFutura: '',
                vendedor: loggedName,
                vendedorUsername: globalUser?.username || '',
                dataCadastro: nowFormatted,
                createdAt: Date.now(),
                updatedAt: Date.now()
            };
            setRetencaoData(prev => [novoRegistro, ...(Array.isArray(prev) ? prev : [])]);
            toast.success('Cliente salvo na sua Carteira de Retenção!');
        }

        resetForm();
    };

    const handleEdit = (item) => {
        if (!canViewAll && !belongsToLoggedSeller(item)) return;
        setEditingId(item.id);
        setNome(item.nome === 'CLIENTE PÓS-VENDA' ? '' : (item.nome || ''));
        setCelular(item.celular || '');
        setTipoOperacao(item.tipoOperacao || 'SIMPLIFICA');
        setServicosAtuais(Array.isArray(item.servicos) && item.servicos.length > 0 ? normalizeServicosList(item.servicos) : ['MOVEL']);
        setObservacao(item.observacao || '');
    };

    const handleDelete = (id) => {
        const target = (retencaoData || []).find(i => i.id === id);
        if (!canViewAll && !belongsToLoggedSeller(target)) return;
        if (window.confirm('Deseja remover este cliente da carteira de retenção?')) {
            setRetencaoData(prev => (prev || []).filter(item => item.id !== id));
            toast.success('Registro removido da carteira.');
        }
    };

    const handleChangeStatus = (id, novoStatus) => {
        const target = (retencaoData || []).find(i => i.id === id);
        if (!canViewAll && !belongsToLoggedSeller(target)) return;
        setRetencaoData(prev => (prev || []).map(item => {
            if (item.id !== id) return item;
            return { ...item, statusTrabalho: novoStatus, updatedAt: Date.now() };
        }));
        const label = STATUS_TRABALHO[novoStatus]?.label || novoStatus;
        toast.success(`Status atualizado para: ${label}`);
    };

    const handleSaveFollowUpNote = (id) => {
        const target = (retencaoData || []).find(i => i.id === id);
        if (!canViewAll && !belongsToLoggedSeller(target)) return;
        setRetencaoData(prev => (prev || []).map(item => {
            if (item.id !== id) return item;
            return { ...item, notaFutura: noteDraft.trim(), updatedAt: Date.now() };
        }));
        setActiveNoteId(null);
        setNoteDraft('');
        toast.success('Anotação comercial salva no espaço do cliente!');
    };

    const handleCopyPhone = (id, phoneStr) => {
        const clean = String(phoneStr || '').replace(/\D/g, '');
        navigator.clipboard.writeText(clean || phoneStr);
        setCopiedId(id);
        toast.success('Linha titular copiada!');
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleOpenWhatsApp = (item) => {
        const digits = String(item.celular || '').replace(/\D/g, '');
        if (!digits) return;
        const fullPhone = digits.startsWith('55') ? digits : `55${digits}`;
        const primeiroNome = item.nome && item.nome !== 'CLIENTE PÓS-VENDA'
            ? item.nome.split(' ')[0]
            : 'Cliente';
        const msg = encodeURIComponent(
            `Olá ${primeiroNome}, tudo bem? Aqui é da Loja Claro! Passando para acompanhar o benefício aplicado na sua linha e verificar se posso te ajudar com uma condição exclusiva.`
        );
        window.open(`https://wa.me/${fullPhone}?text=${msg}`, '_blank', 'noopener,noreferrer');
    };

    // Lista de consultores para filtro (somente para Gestão / Outros Cargos)
    const listaVendedores = useMemo(() => {
        if (!canViewAll) return [loggedName];
        const fromDB = Object.values(usersDB || {})
            .filter(u => u?.role !== 'SUSPENDER')
            .map(u => String(u?.name || '').trim())
            .filter(Boolean);
        const fromCards = (retencaoData || []).map(r => String(r?.vendedor || '').trim()).filter(Boolean);
        return [...new Set([...fromDB, ...fromCards])].filter(Boolean).sort();
    }, [usersDB, retencaoData, loggedName, canViewAll]);

    // Filtragem dos clientes na carteira (já isolada por permissão em visibleRetencaoBase)
    const filteredList = useMemo(() => {
        return visibleRetencaoBase.filter(item => {
            if (canViewAll && filterVendedor !== 'TODOS') {
                if (String(item.vendedor || '').trim().toUpperCase() !== String(filterVendedor).trim().toUpperCase()) {
                    return false;
                }
            }
            if (filterDesconto === 'COM_DESCONTO' && !item.descontoRetencaoLancado) {
                return false;
            }
            if (filterOperacao !== 'TODOS' && item.tipoOperacao !== filterOperacao) {
                return false;
            }
            if (filterStatus !== 'TODOS' && (item.statusTrabalho || 'PARA_TRABALHAR') !== filterStatus) {
                return false;
            }
            if (filterOportunidade !== 'TODAS') {
                const servs = normalizeServicosList(item.servicos);
                if (filterOportunidade === 'FALTA_FIBRA' && servs.includes('FIBRA')) return false;
                if (filterOportunidade === 'FALTA_MOVEL' && servs.includes('MOVEL')) return false;
                if (filterOportunidade === 'FALTA_TVBOX' && servs.includes('TVBOX')) return false;
                if (filterOportunidade === 'JA_MULTI' && !servs.includes('COMBO_MULTI')) return false;
            }
            if (searchTerm.trim()) {
                const q = searchTerm.trim().toLowerCase();
                const matchNome = String(item.nome || '').toLowerCase().includes(q);
                const matchTel = String(item.celular || '').toLowerCase().includes(q) || String(item.celular || '').replace(/\D/g, '').includes(q);
                const matchVend = canViewAll && String(item.vendedor || '').toLowerCase().includes(q);
                const matchObs = String(item.observacao || '').toLowerCase().includes(q) || String(item.valorDescontoRetencao || '').toLowerCase().includes(q);
                if (!matchNome && !matchTel && !matchVend && !matchObs) return false;
            }
            return true;
        });
    }, [visibleRetencaoBase, canViewAll, filterVendedor, filterDesconto, filterOperacao, filterStatus, filterOportunidade, searchTerm]);

    // Métricas Resumo
    const stats = useMemo(() => {
        const base = (canViewAll && filterVendedor !== 'TODOS')
            ? visibleRetencaoBase.filter(i => String(i.vendedor || '').trim().toUpperCase() === String(filterVendedor).trim().toUpperCase())
            : visibleRetencaoBase;

        const total = base.length;
        const descontosLancados = base.filter(i => !!i.descontoRetencaoLancado).length;
        const simplifica = base.filter(i => i.tipoOperacao === 'SIMPLIFICA').length;
        const netsales = base.filter(i => i.tipoOperacao === 'NETSALES').length;
        const paraTrabalhar = base.filter(i => (i.statusTrabalho || 'PARA_TRABALHAR') === 'PARA_TRABALHAR').length;
        const convertidos = base.filter(i => i.statusTrabalho === 'CONVERTIDO').length;

        return { total, descontosLancados, simplifica, netsales, paraTrabalhar, convertidos };
    }, [visibleRetencaoBase, canViewAll, filterVendedor]);

    return (
        <div className="w-full max-w-full min-w-0 space-y-4 sm:space-y-5 pb-6 animate-fade-in font-sans">
            {/* CABEÇALHO, BOTÃO "LANÇAR DESCONTO RETENÇÃO" E KPIs */}
            <div className="w-full max-w-full bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-5 shadow-sm space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#E3000F] to-red-700 text-white flex items-center justify-center shadow-md shadow-red-600/20 shrink-0">
                            <ShieldCheck size={22} />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h2 className="text-lg sm:text-xl font-extrabold text-neutral-900 dark:text-white tracking-tight">
                                    Central de Retenção & Pós-Venda
                                </h2>
                                {!canViewAll ? (
                                    <span className="px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1">
                                        <Lock size={10} className="text-[#E3000F]" /> Minha Carteira Privada
                                    </span>
                                ) : (
                                    <span className="px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-[#E3000F]/10 text-[#E3000F] border border-[#E3000F]/20">
                                        Visão Consolidada da Gestão
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium mt-0.5 leading-relaxed">
                                {canViewAll
                                    ? 'Acompanhe todos os descontos de retenção lançados pela equipe e a carteira pós-venda da unidade.'
                                    : 'Carteira individual exclusiva: somente você e a gestão visualizam seus clientes e descontos lançados.'}
                            </p>
                        </div>
                    </div>

                    {/* BOTÃO ESPECÍFICO: LANÇAR DESCONTO RETENÇÃO */}
                    <button
                        type="button"
                        onClick={() => handleOpenDescontoModal(null)}
                        className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#E3000F] to-red-700 hover:from-red-600 hover:to-red-800 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-red-600/25 flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 active:scale-95 cursor-pointer shrink-0"
                    >
                        <Tag size={16} />
                        <span>Lançar Desconto Retenção</span>
                    </button>
                </div>

                {/* MINI CARDS DE MÉTRICAS RÁPIDAS (SEM COR AMARELA) */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 w-full">
                    <div className="px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/80 dark:border-neutral-700/70">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block truncate">
                            {canViewAll ? 'Carteira Total' : 'Minha Carteira'}
                        </span>
                        <span className="text-base sm:text-lg font-black text-neutral-900 dark:text-white tabular-nums">{stats.total}</span>
                    </div>
                    <div
                        onClick={() => setFilterDesconto(prev => prev === 'COM_DESCONTO' ? 'TODOS' : 'COM_DESCONTO')}
                        className={`px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                            filterDesconto === 'COM_DESCONTO'
                                ? 'bg-[#E3000F] text-white border-[#E3000F] shadow-sm'
                                : 'bg-rose-50/80 dark:bg-[#E3000F]/15 border-rose-200 dark:border-[#E3000F]/30'
                        }`}
                        title="Clique para filtrar os Descontos de Retenção lançados"
                    >
                        <span className={`text-[10px] font-extrabold uppercase tracking-wider block truncate ${
                            filterDesconto === 'COM_DESCONTO' ? 'text-white/90' : 'text-[#E3000F] dark:text-rose-300'
                        }`}>
                            Descontos Retenção
                        </span>
                        <span className={`text-base sm:text-lg font-black tabular-nums ${
                            filterDesconto === 'COM_DESCONTO' ? 'text-white' : 'text-[#E3000F] dark:text-rose-200'
                        }`}>
                            {stats.descontosLancados}
                        </span>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/35 border border-indigo-200/80 dark:border-indigo-800/60">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 block truncate">P/ Trabalhar</span>
                        <span className="text-base sm:text-lg font-black text-indigo-800 dark:text-indigo-200 tabular-nums">{stats.paraTrabalhar}</span>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/35 border border-sky-200/80 dark:border-sky-800/60">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-300 block truncate">Simplifica / Net</span>
                        <span className="text-base sm:text-lg font-black text-sky-800 dark:text-sky-200 tabular-nums">{stats.simplifica} / {stats.netsales}</span>
                    </div>
                    <div className="col-span-2 sm:col-span-1 px-3.5 py-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200/80 dark:border-emerald-800/60">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block truncate">Convertidos</span>
                        <span className="text-base sm:text-lg font-black text-emerald-800 dark:text-emerald-200 tabular-nums">{stats.convertidos}</span>
                    </div>
                </div>
            </div>

            {/* BLOCO 1: FORMULÁRIO DE REGISTRO NA CARTEIRA PÓS-VENDA */}
            <div className="w-full max-w-full bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
                <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-neutral-50 via-red-50/30 to-neutral-50 dark:from-neutral-800/70 dark:via-[#E3000F]/10 dark:to-neutral-800/70 border-b border-neutral-200 dark:border-neutral-800 rounded-t-2xl flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                        <Sparkles size={16} className="text-[#E3000F] shrink-0" />
                        <h3 className="text-xs sm:text-sm font-extrabold text-neutral-900 dark:text-white uppercase tracking-wider truncate">
                            {editingId ? 'Editar Ficha de Retenção do Cliente' : '1. Cadastrar Cliente na Carteira Pós-Venda'}
                        </h3>
                    </div>
                    {editingId && (
                        <button
                            type="button"
                            onClick={resetForm}
                            className="text-xs font-bold text-neutral-500 hover:text-[#E3000F] flex items-center gap-1 cursor-pointer shrink-0"
                        >
                            <X size={14} /> Cancelar Edição
                        </button>
                    )}
                </div>

                <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {/* CAMPO 1: NOME (OPCIONAL) */}
                        <div className="min-w-0 space-y-1.5">
                            <label className="text-xs font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 flex items-center justify-between gap-1">
                                <span className="flex items-center gap-1.5 truncate">
                                    <User size={13} className="text-[#E3000F] shrink-0" /> Nome do Cliente
                                </span>
                                <span className="text-[9px] font-bold text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded shrink-0">
                                    OPCIONAL
                                </span>
                            </label>
                            <input
                                type="text"
                                value={nome}
                                onChange={(e) => setNome(e.target.value)}
                                placeholder="Ex: Maria Aparecida (opcional)"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 text-xs sm:text-sm font-bold text-neutral-900 dark:text-white placeholder:font-normal placeholder:text-neutral-400 outline-none focus:border-[#E3000F] transition-all uppercase"
                            />
                        </div>

                        {/* CAMPO 2: CELULAR / LINHA TITULAR (OBRIGATÓRIO) */}
                        <div className="min-w-0 space-y-1.5">
                            <label className="text-xs font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 flex items-center justify-between gap-1">
                                <span className="flex items-center gap-1.5 truncate">
                                    <Phone size={13} className="text-[#E3000F] shrink-0" /> Celular (Linha Titular)
                                </span>
                                <span className="text-[9px] font-extrabold text-[#E3000F] bg-red-50 dark:bg-[#E3000F]/15 px-1.5 py-0.5 rounded shrink-0">
                                    OBRIGATÓRIO
                                </span>
                            </label>
                            <input
                                type="tel"
                                value={celular}
                                onChange={(e) => setCelular(applyPhoneMask(e.target.value))}
                                placeholder="(11) 99999-9999"
                                maxLength={15}
                                required
                                className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 text-xs sm:text-sm font-extrabold text-neutral-900 dark:text-white placeholder:font-normal placeholder:text-neutral-400 outline-none focus:border-[#E3000F] transition-all tabular-nums tracking-wide"
                            />
                        </div>

                        {/* CAMPO 3: TIPO DE OPERAÇÃO (SIMPLIFICA OU NETSALES) */}
                        <div className="min-w-0 sm:col-span-2 lg:col-span-1 space-y-1.5">
                            <label className="text-xs font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 flex items-center gap-1.5">
                                <Layers size={13} className="text-[#E3000F] shrink-0" /> Tipo de Operação <span className="text-[#E3000F]">*</span>
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                {['SIMPLIFICA', 'NETSALES'].map((op) => {
                                    const active = tipoOperacao === op;
                                    return (
                                        <button
                                            key={op}
                                            type="button"
                                            onClick={() => setTipoOperacao(op)}
                                            className={`py-2.5 px-2.5 rounded-xl border-2 font-extrabold text-xs tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1.5 truncate ${
                                                active
                                                    ? 'bg-[#E3000F] text-white border-[#E3000F] shadow-sm'
                                                    : 'bg-neutral-50 dark:bg-neutral-800/60 text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-[#E3000F]/50'
                                            }`}
                                        >
                                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${active ? 'bg-white' : 'bg-neutral-400'}`} />
                                            <span className="truncate">{op}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* CAMPO 4: SELEÇÃO DO QUE O CLIENTE POSSUI */}
                    <div className="space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <label className="text-xs font-extrabold uppercase tracking-wider text-neutral-700 dark:text-neutral-200 flex items-center gap-1.5">
                                <CheckCircle2 size={14} className="text-[#E3000F] shrink-0" />
                                <span>O que o cliente já possui atualmente?</span>
                            </label>
                            <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                                Selecione os produtos ativos do cliente
                            </span>
                        </div>

                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                            {SERVICOS_CATALOGO.map((serv) => {
                                const IconComp = serv.icon;
                                const isSelected = servicosAtuais.includes(serv.id);
                                return (
                                    <button
                                        key={serv.id}
                                        type="button"
                                        onClick={() => toggleServico(serv.id)}
                                        className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-2 min-w-0 ${
                                            isSelected
                                                ? serv.activeClass
                                                : 'bg-neutral-50/80 dark:bg-neutral-800/40 border-neutral-200 dark:border-neutral-700/80 text-neutral-600 dark:text-neutral-400 hover:border-neutral-300 dark:hover:border-neutral-600'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                                isSelected ? 'bg-white/90 dark:bg-neutral-900/80 shadow-sm' : 'bg-neutral-200/70 dark:bg-neutral-700/50'
                                            }`}>
                                                <IconComp size={16} />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-xs font-black uppercase tracking-wide truncate">
                                                    {serv.label}
                                                </div>
                                                <div className="text-[10px] font-medium opacity-80 truncate">
                                                    {serv.sub}
                                                </div>
                                            </div>
                                        </div>
                                        <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                            isSelected ? 'border-current bg-current' : 'border-neutral-300 dark:border-neutral-600'
                                        }`}>
                                            {isSelected && <Check size={10} strokeWidth={3} className="text-white dark:text-neutral-950" />}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* PREVIEW INTELIGENTE DE OPORTUNIDADE FUTURA (COR INDIGO/SLATE EXECUTIVA DE ALTO CONTRASTE — SEM AMARELO!) */}
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-center pt-1">
                        <div className="xl:col-span-6 p-3.5 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/45 border border-indigo-200 dark:border-indigo-800/70 flex items-center gap-3 min-w-0 shadow-sm">
                            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                                <Sparkles size={18} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-600 text-white shrink-0">
                                        Oferta Futura
                                    </span>
                                    <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                                        {previewSugestao.titulo}
                                    </span>
                                </div>
                                <p className="text-[11px] text-slate-600 dark:text-indigo-200/90 font-medium mt-0.5 line-clamp-1">
                                    {previewSugestao.descricao}
                                </p>
                            </div>
                        </div>

                        <div className="xl:col-span-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 min-w-0">
                            <input
                                type="text"
                                value={observacao}
                                onChange={(e) => setObservacao(e.target.value)}
                                placeholder="Observação opcional do atendimento..."
                                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 text-xs sm:text-sm font-semibold text-neutral-800 dark:text-neutral-100 placeholder:font-normal outline-none focus:border-[#E3000F]"
                            />
                            <button
                                type="submit"
                                className="px-5 py-2.5 rounded-xl bg-neutral-900 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 font-extrabold text-xs uppercase tracking-wider shadow-sm flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
                            >
                                <Plus size={16} />
                                <span>{editingId ? 'Salvar Alterações' : 'Criar Espaço do Cliente'}</span>
                            </button>
                        </div>
                    </div>
                </form>
            </div>

            {/* BLOCO 2: ESPAÇO DOS CLIENTES PARA TRABALHAR FUTURAMENTE */}
            <div className="w-full max-w-full bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-5 shadow-sm space-y-4">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3.5 border-b border-neutral-100 dark:border-neutral-800">
                    <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-extrabold text-neutral-900 dark:text-white flex items-center gap-2 flex-wrap">
                            <Flame size={18} className="text-[#E3000F] shrink-0" />
                            <span>
                                {canViewAll
                                    ? '2. Carteira Geral de Clientes & Descontos de Retenção'
                                    : '2. Minha Carteira de Clientes — Pós-Venda & Oferta Futura'}
                            </span>
                            <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                                {filteredList.length}
                            </span>
                        </h3>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium mt-0.5">
                            {canViewAll
                                ? 'Visão completa de todos os vendedores para acompanhamento gerencial dos descontos e conversões.'
                                : 'Seus clientes registrados não se misturam com os de outros vendedores.'}
                        </p>
                    </div>

                    {/* BARRA DE BUSCA E FILTROS RESPONSIVA */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 w-full xl:w-auto">
                        <div className="relative sm:col-span-2 lg:w-48">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Buscar nome ou celular..."
                                className="w-full pl-8 pr-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100 outline-none focus:border-[#E3000F]"
                            />
                        </div>

                        <select
                            value={filterDesconto}
                            onChange={(e) => setFilterDesconto(e.target.value)}
                            className="w-full lg:w-auto px-2.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-200 outline-none cursor-pointer"
                        >
                            <option value="TODOS">Retenção: Todos</option>
                            <option value="COM_DESCONTO">Com Desconto Lançado</option>
                        </select>

                        <select
                            value={filterOperacao}
                            onChange={(e) => setFilterOperacao(e.target.value)}
                            className="w-full lg:w-auto px-2.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-200 outline-none cursor-pointer"
                        >
                            <option value="TODOS">Operação: Todas</option>
                            <option value="SIMPLIFICA">SIMPLIFICA</option>
                            <option value="NETSALES">NETSALES</option>
                        </select>

                        <select
                            value={filterOportunidade}
                            onChange={(e) => setFilterOportunidade(e.target.value)}
                            className="w-full lg:w-auto px-2.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-200 outline-none cursor-pointer"
                        >
                            <option value="TODAS">Oportunidade: Todas</option>
                            <option value="FALTA_FIBRA">Ofertar FIBRA</option>
                            <option value="FALTA_MOVEL">Ofertar MÓVEL</option>
                            <option value="FALTA_TVBOX">Ofertar TVBOX</option>
                            <option value="JA_MULTI">Clientes Multi</option>
                        </select>

                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="w-full lg:w-auto px-2.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-200 outline-none cursor-pointer"
                        >
                            <option value="TODOS">Status: Todos</option>
                            <option value="PARA_TRABALHAR">Para Trabalhar</option>
                            <option value="EM_CONTATO">Em Negociação</option>
                            <option value="CONVERTIDO">Convertido</option>
                        </select>

                        {canViewAll && (
                            <select
                                value={filterVendedor}
                                onChange={(e) => setFilterVendedor(e.target.value)}
                                className="w-full lg:w-auto px-2.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-200 outline-none cursor-pointer"
                            >
                                <option value="TODOS">Consultor: Todos</option>
                                {listaVendedores.map(v => (
                                    <option key={v} value={v}>{v}</option>
                                ))}
                            </select>
                        )}
                    </div>
                </div>

                {/* GRADE DE ESPAÇOS DOS CLIENTES */}
                {filteredList.length === 0 ? (
                    <div className="py-12 px-4 text-center rounded-2xl border-2 border-dashed border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/30">
                        <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-[#E3000F]/10 text-[#E3000F] flex items-center justify-center mx-auto mb-2.5">
                            <ShieldCheck size={24} />
                        </div>
                        <h4 className="text-sm sm:text-base font-extrabold text-neutral-800 dark:text-neutral-100">
                            Nenhum cliente encontrado na carteira
                        </h4>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto mt-1">
                            Utilize o botão <strong>"Lançar Desconto Retenção"</strong> ou o formulário acima para registrar seus atendimentos.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
                        {filteredList.map((item) => {
                            const servicos = normalizeServicosList(item.servicos);
                            const sugestao = gerarSugestaoFutura(servicos);
                            const stKey = item.statusTrabalho || 'PARA_TRABALHAR';
                            const stObj = STATUS_TRABALHO[stKey] || STATUS_TRABALHO.PARA_TRABALHAR;
                            const StatusIcon = stObj.icon;

                            return (
                                <div
                                    key={item.id}
                                    className={`min-w-0 rounded-2xl border transition-all shadow-sm flex flex-col justify-between overflow-hidden ${
                                        item.descontoRetencaoLancado
                                            ? 'border-rose-300 dark:border-[#E3000F]/45 bg-white dark:bg-neutral-900'
                                            : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-950/40 hover:border-[#E3000F]/40'
                                    }`}
                                >
                                    {/* FAIXA DE SINALIZAÇÃO DE DESCONTO RETENÇÃO PARA A GESTÃO */}
                                    {item.descontoRetencaoLancado && (
                                        <div className="px-4 py-2 bg-gradient-to-r from-[#E3000F] to-red-700 text-white flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider">
                                            <span className="flex items-center gap-1.5 truncate">
                                                <Tag size={12} className="shrink-0" />
                                                Desconto Retenção: {item.valorDescontoRetencao || 'Aplicado'}
                                            </span>
                                            <span className="text-white/90 font-semibold shrink-0">
                                                {item.dataHoraDesconto || item.dataCadastro || ''}
                                            </span>
                                        </div>
                                    )}

                                    {/* TOPO DO CARD DO CLIENTE */}
                                    <div className="p-4 space-y-3 min-w-0">
                                        <div className="flex items-start justify-between gap-2 min-w-0">
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                                                        item.tipoOperacao === 'NETSALES'
                                                            ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25'
                                                            : 'bg-[#E3000F]/15 text-[#E3000F] border border-[#E3000F]/25'
                                                    }`}>
                                                        {item.tipoOperacao || 'SIMPLIFICA'}
                                                    </span>
                                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border inline-flex items-center gap-1 ${stObj.badge}`}>
                                                        <StatusIcon size={10} />
                                                        {stObj.label}
                                                    </span>
                                                </div>

                                                <h4 className="text-sm sm:text-base font-extrabold text-neutral-900 dark:text-white mt-1.5 truncate" title={item.nome}>
                                                    {item.nome || 'CLIENTE PÓS-VENDA'}
                                                </h4>

                                                {/* LINHA TITULAR COM COPIAR E WHATSAPP */}
                                                <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                                    <span className="text-xs sm:text-sm font-black text-[#E3000F] tabular-nums tracking-wide">
                                                        {item.celular}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopyPhone(item.id, item.celular)}
                                                        className="p-1 rounded-md bg-neutral-200/70 dark:bg-neutral-800 hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                                                        title="Copiar Linha Titular"
                                                    >
                                                        {copiedId === item.id ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenWhatsApp(item)}
                                                        className="px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-white text-[10px] font-extrabold flex items-center gap-1 transition-all cursor-pointer"
                                                        title="Chamar cliente no WhatsApp"
                                                    >
                                                        <MessageCircle size={11} />
                                                        <span>WhatsApp</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* AÇÕES DE DESCONTO, EDITAR E EXCLUIR */}
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenDescontoModal(item)}
                                                    className="p-1.5 rounded-lg text-[#E3000F] bg-red-50 dark:bg-[#E3000F]/15 hover:bg-[#E3000F] hover:text-white transition-colors cursor-pointer"
                                                    title={item.descontoRetencaoLancado ? 'Atualizar Desconto Retenção' : 'Lançar Desconto Retenção neste cliente'}
                                                >
                                                    <Tag size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleEdit(item)}
                                                    className="p-1.5 rounded-lg text-neutral-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors cursor-pointer"
                                                    title="Editar dados do cliente"
                                                >
                                                    <Edit3 size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(item.id)}
                                                    className="p-1.5 rounded-lg text-neutral-400 hover:text-[#E3000F] hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                                                    title="Remover da carteira"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>

                                        {/* SERVIÇOS QUE O CLIENTE JÁ POSSUI */}
                                        <div>
                                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-400 block mb-1">
                                                O que o cliente possui:
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                                {SERVICOS_CATALOGO.map(sc => {
                                                    if (!servicos.includes(sc.id)) return null;
                                                    const SIcon = sc.icon;
                                                    return (
                                                        <span
                                                            key={sc.id}
                                                            className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold border inline-flex items-center gap-1 ${sc.badgeClass}`}
                                                        >
                                                            <SIcon size={12} />
                                                            {sc.label}
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* RADAR DE TRABALHO FUTURO DO CLIENTE (COR INDIGO/SLATE LIMPA — SEM FUNDO AMARELO!) */}
                                        <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200/80 dark:border-indigo-800/60 space-y-1.5">
                                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
                                                    <Sparkles size={11} /> Próxima Oferta
                                                </span>
                                                <span className="text-[10px] font-extrabold text-[#E3000F] dark:text-rose-400 truncate">
                                                    {sugestao.destaque}
                                                </span>
                                            </div>
                                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-snug break-words">
                                                {sugestao.titulo}
                                            </p>

                                            {item.observacao && (
                                                <p className="text-[11px] text-slate-600 dark:text-slate-300 pt-1 border-t border-indigo-200/60 dark:border-indigo-800/50 break-words">
                                                    <strong>Retenção:</strong> {item.observacao}
                                                </p>
                                            )}

                                            {item.notaFutura && activeNoteId !== item.id && (
                                                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 pt-1 border-t border-indigo-200/60 dark:border-indigo-800/50 break-words">
                                                    <strong>Acompanhamento:</strong> {item.notaFutura}
                                                </p>
                                            )}

                                            {activeNoteId === item.id ? (
                                                <div className="pt-1.5 space-y-1.5">
                                                    <input
                                                        type="text"
                                                        value={noteDraft}
                                                        onChange={(e) => setNoteDraft(e.target.value)}
                                                        placeholder="Ex: Ligar dia 10 p/ ofertar Fibra..."
                                                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-indigo-300 dark:border-indigo-700 text-xs font-semibold text-neutral-900 dark:text-white outline-none focus:border-[#E3000F]"
                                                    />
                                                    <div className="flex justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => { setActiveNoteId(null); setNoteDraft(''); }}
                                                            className="px-2 py-1 rounded-md text-[10px] font-bold text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                                                        >
                                                            Cancelar
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSaveFollowUpNote(item.id)}
                                                            className="px-2.5 py-1 rounded-md bg-[#E3000F] text-white text-[10px] font-bold"
                                                        >
                                                            Salvar Nota
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveNoteId(item.id);
                                                        setNoteDraft(item.notaFutura || '');
                                                    }}
                                                    className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline flex items-center gap-1 pt-0.5 cursor-pointer"
                                                >
                                                    <FileText size={11} />
                                                    <span>{item.notaFutura ? 'Editar anotação futura' : '+ Anotar abordagem futura'}</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* RODAPÉ DO CARD: CONTROLE DE ESTÁGIO E METADADOS */}
                                    <div className="px-4 py-2.5 bg-neutral-100/70 dark:bg-neutral-900/90 border-t border-neutral-200/70 dark:border-neutral-800 flex flex-col gap-1.5">
                                        <div className="grid grid-cols-3 gap-1">
                                            {Object.values(STATUS_TRABALHO).map((st) => {
                                                const isCurrent = stKey === st.id;
                                                return (
                                                    <button
                                                        key={st.id}
                                                        type="button"
                                                        onClick={() => handleChangeStatus(item.id, st.id)}
                                                        className={`py-1 px-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide transition-all cursor-pointer truncate ${
                                                            isCurrent
                                                                ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-sm'
                                                                : 'bg-white/80 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                                                        }`}
                                                    >
                                                        {st.shortLabel}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <div className="flex items-center justify-between text-[10px] font-bold text-neutral-400 uppercase tracking-wider pt-0.5 gap-2">
                                            <span className="truncate">Consultor: {item.vendedor || loggedName}</span>
                                            <span className="shrink-0">{item.dataCadastro || ''}</span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* MODAL ESPECÍFICO: "LANÇAR DESCONTO RETENÇÃO" */}
            {isDescontoModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 no-print"
                    onClick={() => setIsDescontoModalOpen(false)}
                >
                    <div
                        className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-lg overflow-hidden animate-fade-in"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="p-5 bg-gradient-to-r from-[#E3000F] to-red-700 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                                    <Tag size={18} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black uppercase tracking-wider">
                                        Lançar Desconto Retenção
                                    </h3>
                                    <p className="text-[11px] text-white/85">
                                        Sinaliza imediatamente à Gestão o desconto aplicado pelo vendedor
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsDescontoModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitDescontoRetencao} className="p-5 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                                        Celular / Linha Titular <span className="text-[#E3000F]">*</span>
                                    </label>
                                    <input
                                        type="tel"
                                        value={descontoForm.celular}
                                        onChange={(e) => setDescontoForm({ ...descontoForm, celular: applyPhoneMask(e.target.value) })}
                                        placeholder="(11) 99999-9999"
                                        maxLength={15}
                                        required
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-black text-neutral-900 dark:text-white outline-none focus:border-[#E3000F]"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                                        Nome do Cliente
                                    </label>
                                    <input
                                        type="text"
                                        value={descontoForm.nome}
                                        onChange={(e) => setDescontoForm({ ...descontoForm, nome: e.target.value })}
                                        placeholder="Ex: João Silva"
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold uppercase text-neutral-900 dark:text-white outline-none focus:border-[#E3000F]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                                        Desconto / Benefício Aplicado <span className="text-[#E3000F]">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={descontoForm.valorDesconto}
                                        onChange={(e) => setDescontoForm({ ...descontoForm, valorDesconto: e.target.value })}
                                        placeholder="Ex: R$ 20,00 OFF / 12 meses"
                                        required
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-black uppercase text-[#E3000F] dark:text-rose-400 outline-none focus:border-[#E3000F]"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                                        Sistema Utilizado <span className="text-[#E3000F]">*</span>
                                    </label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {['SIMPLIFICA', 'NETSALES'].map(op => (
                                            <button
                                                key={op}
                                                type="button"
                                                onClick={() => setDescontoForm({ ...descontoForm, tipoOperacao: op })}
                                                className={`py-2.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                                                    descontoForm.tipoOperacao === op
                                                        ? 'bg-[#E3000F] text-white border-[#E3000F]'
                                                        : 'bg-neutral-50 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
                                                }`}
                                            >
                                                {op}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 block">
                                    Produtos Atuais do Cliente <span className="text-[#E3000F]">*</span>
                                </label>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {SERVICOS_CATALOGO.map(sc => {
                                        const active = (descontoForm.servicos || []).includes(sc.id);
                                        return (
                                            <button
                                                key={sc.id}
                                                type="button"
                                                onClick={() => toggleDescontoServico(sc.id)}
                                                className={`py-2 px-2.5 rounded-xl border text-[11px] font-black uppercase transition-all cursor-pointer ${
                                                    active
                                                        ? sc.activeClass
                                                        : 'bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-500 dark:text-neutral-400'
                                                }`}
                                            >
                                                {sc.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                                    Motivo / Observação da Retenção
                                </label>
                                <input
                                    type="text"
                                    value={descontoForm.motivo}
                                    onChange={(e) => setDescontoForm({ ...descontoForm, motivo: e.target.value })}
                                    placeholder="Ex: Cliente solicitou redução de fatura, fidelizado por 12 meses..."
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100 outline-none focus:border-[#E3000F]"
                                />
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-neutral-100 dark:border-neutral-800">
                                <button
                                    type="button"
                                    onClick={() => setIsDescontoModalOpen(false)}
                                    className="px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="px-6 py-2.5 rounded-xl bg-[#E3000F] hover:bg-red-700 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-red-500/20 flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Check size={15} />
                                    <span>Confirmar Desconto Retenção</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
