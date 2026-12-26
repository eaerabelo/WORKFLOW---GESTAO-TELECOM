import React, { useState, useRef, useEffect } from 'react';
import { getFirstName, getFirstAndLastName } from '../utils/nameFormatter.js';
import { Plus, MonitorPlay, AlertCircle, X, Check, Lock, Briefcase, Trash2, Edit3, Calendar, Clock, Search, Upload, FileDown, FileText, ArrowRight, Sun } from 'lucide-react';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { PRODUTOS_CONTRATO_OBRIGATORIO, PRODUTOS, DEFAULT_SEGURO_OPTIONS, DEFAULT_DEPENDENTE_OPTIONS } from '../utils/constants';
import { usePricing } from '../context/PricingContext';
import { applyPhoneMask, applyCpfCnpjMask, applyContratoMask, applyCurrencyMask, parseCurrencyToFloat, getTodaySP } from '../utils/masks';
import { parseExcelSales } from '../utils/excelImporter';
import ClaroContractForm from '../utils/contrato.jsx';

const safeProdutos = Array.isArray(PRODUTOS) ? PRODUTOS : [];

export const CATEGORIAS_VENDA = ['MÓVEL', 'RESIDENCIAL', 'APARELHO & OUTROS'];
const AGENDAMENTO_HORARIOS = ['08:00 A 12:00', '12:00 A 15:00', '15:00 A 18:00'];

export const PRODUTOS_POR_CATEGORIA = {
    'MÓVEL': [
        'POS 50GB', 'POS 100GB', 'POS 150GB', 'POS 200GB', 'POS 300GB', 'POS 500GB',
        'CONTROLE 40GB', 'CONTROLE 45GB', 'CONTROLE 45GB GAMER',
        'DEPENDENTE', 'FLEX', 'POS PME', 'BANDA LARGA MÓVEL', 'UPGRADE',
        'POS 60GB', 'POS 50GB GAMING'
    ],
    'RESIDENCIAL': [
        'FIBRA', 'TV',
        'PONTO ADICIONAL BOX', 'PONTO ADICIONAL CABO', 'PONTO ADICIONAL SOUND',
        'FIXO', 'MESH', 'FIBRA PME'
    ],
    'APARELHO & OUTROS': [
        'APARELHO', 'ACESSORIO', 'PELICULA', 'SEGURO'
    ]
};

const detectCategoria = (prod) => {
    const p = String(prod || '').toUpperCase();
    if (p.includes('UPGRADE') || p.includes('MÓVEL') || p.includes('MOVEL') || p === 'BANDA LARGA' || p === 'BL') {
        return 'MÓVEL';
    }
    if (p.includes('FIBRA') || p.includes('TV') || p.includes('SOUNDBOX') || p.includes('PONTO ADICIONAL') || p.includes('FIXO') || p.includes('MESH')) {
        return 'RESIDENCIAL';
    }
    if (p.includes('APARELHO') || p.includes('ACESS') || p.includes('PELICULA') || p.includes('PELÍCULA') || p.includes('SEGURO')) {
        return 'APARELHO & OUTROS';
    }
    return 'MÓVEL';
};

export const Venda = ({ salesData, setSalesData, isVendedor, globalUser, usersDB = {}, globalMonth }) => {
    const { pricingData } = usePricing();
    const { PRICING_MOVEL = {}, FIBRA_OPTIONS = [], TV_BOX_OPTIONS = [], FIXO_OPTIONS = [], MESH_OPTIONS = [], DEPENDENTE_OPTIONS = [] } = pricingData || {};
    const safeSeguroOptions = DEFAULT_SEGURO_OPTIONS;
    const safeDependenteOptions = (Array.isArray(DEPENDENTE_OPTIONS) && DEPENDENTE_OPTIONS.length > 0) ? DEPENDENTE_OPTIONS : DEFAULT_DEPENDENTE_OPTIONS;

    const loggedName = String(globalUser?.name || '').trim();
    const loggedUsernameUpper = String(globalUser?.username || '').trim().toUpperCase();
    const userRoleUpper = String(globalUser?.role || 'VENDEDOR').trim().toUpperCase();
    const isSellerRestricted = Boolean(isVendedor) || !userRoleUpper || userRoleUpper === 'VENDEDOR' || userRoleUpper.includes('VENDEDOR');
    const canViewAllSales = !isSellerRestricted;

    const belongsToLoggedSeller = (sale) => {
        if (!sale) return false;
        const saleUserUpper = String(sale.vendedorUsername || '').trim().toUpperCase();
        if (saleUserUpper && loggedUsernameUpper) {
            return saleUserUpper === loggedUsernameUpper;
        }
        const saleVendedorUpper = String(sale.vendedor || '').trim().toUpperCase();
        return Boolean(loggedName) && saleVendedorUpper === loggedName.toUpperCase();
    };

    const resolveVendedorUsername = (vendedorName) => {
        const target = String(vendedorName || '').trim().toUpperCase();
        if (!target) return '';
        if (loggedName.toUpperCase() === target && loggedUsernameUpper) return loggedUsernameUpper;
        const matchedEntry = Object.entries(usersDB || {}).find(([, u]) => String(u?.name || '').trim().toUpperCase() === target);
        return matchedEntry ? String(matchedEntry[1]?.username || matchedEntry[0] || '').trim().toUpperCase() : '';
    };

    // Base estrita de sigilo: Vendedor visualiza apenas suas próprias vendas; Gestão visualiza todas
    const visibleSalesBase = canViewAllSales
        ? (salesData || [])
        : (salesData || []).filter(belongsToLoggedSeller);

    const activeVendedores = Object.values(usersDB || {})
        .filter(u => !u?.role || u?.role === 'VENDEDOR')
        .map(u => String(u?.name || ""))
        .filter(Boolean);

    const historicalVendedores = visibleSalesBase.map(s => String(s.vendedor || '')).filter(Boolean);

    const safeVendedores = isSellerRestricted
        ? (loggedName ? [loggedName] : [])
        : [...new Set([...activeVendedores, ...historicalVendedores])].sort();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formError, setFormError] = useState('');
    const [filterDate, setFilterDate] = useState(''); // Primeira data vazia por padrão
    const [filterDateEnd, setFilterDateEnd] = useState(getTodaySP()); // Segunda data com hoje por padrão
    const [editingId, setEditingId] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [isOptionsCollapsed, setIsOptionsCollapsed] = useState(false);
    const fileInputRef = useRef(null);
    const [contractSale, setContractSale] = useState(null);

    // --- ESTADOS DO COMBO ---
    const [vendaMode, setVendaMode] = useState('INDIVIDUAL'); // 'INDIVIDUAL' | 'COMBO'
    const [comboItems, setComboItems] = useState([]);
    const [comboGlobal, setComboGlobal] = useState({ celular: '', cpf: '', contrato: '', adicionais: [] });

    const [formData, setFormData] = useState({
        vendedor: '', data: getTodaySP(), qtda: 1, portabilidade: '', operadoraOrigem: '',
        combo: 'SINGLE', categoriaVenda: 'MÓVEL', produto: '', subOption: '', receita: '', isReceitaReadonly: false,
        celular: '', cpf: '', contrato: '', mplay: '', adicionais: [], tipoOperacao: '', seguroOption: '',
        dataInstalacao: '', agendamento: '', baixaImediata: false, sistemaSolar: ''
    });

    useEffect(() => {
        if (filterDate && globalMonth && !filterDate.startsWith(globalMonth)) {
            setFilterDate('');
        }
        if (filterDateEnd && globalMonth && !filterDateEnd.startsWith(globalMonth)) {
            setFilterDateEnd('');
        }
    }, [globalMonth]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && isModalOpen) {
                setIsModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isModalOpen]);

    const isResidencialProduct = (p) => {
        const prod = String(p || '').toUpperCase();
        return prod.includes('FIBRA') || prod.includes('TV') || prod.includes('SOUNDBOX') || prod.includes('PONTO ADICIONAL') || prod.includes('FIXO') || prod.includes('MESH');
    };

    const isMovelProduct = (p) => {
        const prod = String(p || '').toUpperCase();
        if ((prod.includes('BANDA LARGA') || prod === 'BL') && !prod.includes('RESIDENCIAL') && !prod.includes('FIXA')) {
            return true;
        }
        return ['POS', 'PÓS', 'CONTROLE', 'FLEX', 'PRÉ', 'PRE', 'DEPENDENTE', 'UPGRADE'].some(term => prod.includes(term));
    };

    const isTvProduct = (p) => {
        const prod = String(p || '').toUpperCase();
        return prod.includes('TV') || prod.includes('SOUNDBOX') || prod.includes('PONTO ADICIONAL');
    };

    const isComissionado = ['APARELHO', 'ACESSORIO', 'PELICULA'].includes(formData?.produto || '');
    const currentCategoria = formData?.categoriaVenda || detectCategoria(formData?.produto) || 'MÓVEL';
    const isResidencial = currentCategoria === 'RESIDENCIAL' || isResidencialProduct(formData?.produto);
    const isCurrentProdTv = isTvProduct(formData?.produto);
    const requiresContrato = isResidencial;
    const isMovel = currentCategoria === 'MÓVEL' || isMovelProduct(formData?.produto);
    const isMplayAlreadySelectedInCombo = vendaMode === 'COMBO' && comboItems.some(item => item.mplay === 'SIM');
    const showMplay = (isMovel || isResidencial) && !isMplayAlreadySelectedInCombo;
    const isServico = isMovel;

    const SEGURO_TABELA = {
        'SEGURO R$ 60,00': { bruto: 60.00, comissionavel: 24.00 },
        'SEGURO R$ 55,00': { bruto: 55.00, comissionavel: 22.00 },
        'SEGURO R$ 45,00': { bruto: 45.00, comissionavel: 18.00 },
        'SEGURO R$ 35,00': { bruto: 35.00, comissionavel: 14.00 }
    };

    const calcularComissaoDinamica = (produto, adicionaisList, valorBruto) => {
        const valor = parseFloat(valorBruto || 0);
        if (isNaN(valor)) return 0;
        // Aparelhos permanecem em 5% fixo com ou sem seguro
        if (produto === 'APARELHO') return valor * 0.05;
        if (produto === 'ACESSORIO' || produto === 'PELICULA') return valor * 0.15;
        return valor;
    };


    const FIBRA_PME_OPTIONS = [
        { label: '400 MEGA', prices: { SINGLE: 99.90, MULTI: 79.90, 'MULTI 3P': 79.90 } },
        { label: '600 MEGA', prices: { SINGLE: 99.90, MULTI: 79.90, 'MULTI 3P': 79.90 } },
        { label: '800 MEGA', prices: { SINGLE: 149.90, MULTI: 109.90, 'MULTI 3P': 109.90 } },
        { label: '1 GIGA', prices: { SINGLE: 299.90, MULTI: 199.90, 'MULTI 3P': 199.90 } }
    ];

    const calculatePrice = (produto, combo, subOption) => {
        // Banda Larga Móvel e Upgrade têm receita digitada manualmente pelo vendedor
        if (produto === 'BANDA LARGA MÓVEL' || produto === 'BANDA LARGA' || produto === 'UPGRADE') return null;
        if (PRICING_MOVEL[produto]) return PRICING_MOVEL[produto][combo] || PRICING_MOVEL[produto]['SINGLE'];
        if (produto === 'FIBRA' && subOption) {
            const fibraOverrides = {
                '350 MEGA': { SINGLE: 99.90, MULTI: 79.90, 'MULTI 3P': 59.90 },
                '500 MEGA': { SINGLE: 119.90, MULTI: 99.90, 'MULTI 3P': 69.90 },
                '600 MEGA': { SINGLE: 119.90, MULTI: 99.90, 'MULTI 3P': 79.90 },
                '750 MEGA': { SINGLE: 149.90, MULTI: 129.90, 'MULTI 3P': 119.90 },
                '1 GIGA': { SINGLE: 179.90, MULTI: 119.90, 'MULTI 3P': 119.90 },
                '5 GIGA': { SINGLE: 499.90, MULTI: 449.90, 'MULTI 3P': 449.90 },
                '10 GIGA': { SINGLE: 1999.90, MULTI: 1994.90, 'MULTI 3P': 1994.90 }
            };
            if (fibraOverrides[subOption]) return fibraOverrides[subOption][combo] || fibraOverrides[subOption]['SINGLE'];
            return FIBRA_OPTIONS.find(o => o.label === subOption)?.prices?.[combo] || FIBRA_OPTIONS.find(o => o.label === subOption)?.prices?.['SINGLE'] || FIBRA_OPTIONS.find(o => o.label === subOption)?.prices?.UNICO;
        }
        if (produto === 'FIBRA PME' && subOption) {
            const foundPme = FIBRA_PME_OPTIONS.find(o => o.label === subOption);
            if (foundPme) return foundPme.prices[combo] ?? foundPme.prices.SINGLE;
        }
        if ((produto === 'TV' || produto === 'TV-BOX' || produto === 'TVBOX' || produto === 'TV CABO' || produto === 'SOUNDBOX') && subOption) {
            const tvOverrides = {
                'TVBOX': { SINGLE: 159.90, MULTI: 139.90, 'MULTI 3P': 99.90 },
                'TV CABO': { SINGLE: 179.90, MULTI: 159.90, 'MULTI 3P': 149.90 },
                'SOUNDBOX': { SINGLE: 269.90, MULTI: 249.90, 'MULTI 3P': 229.90 },
                'TV BOX': { SINGLE: 159.90, MULTI: 139.90, 'MULTI 3P': 99.90 },
                'TV BOX CABO': { SINGLE: 179.90, MULTI: 159.90, 'MULTI 3P': 149.90 },
                'TV SOUNDBOX': { SINGLE: 269.90, MULTI: 249.90, 'MULTI 3P': 229.90 }
            };
            if (tvOverrides[subOption]) return tvOverrides[subOption][combo] || tvOverrides[subOption]['SINGLE'];
            return TV_BOX_OPTIONS.find(o => o.label === subOption)?.prices?.[combo] || TV_BOX_OPTIONS.find(o => o.label === subOption)?.prices?.['SINGLE'] || TV_BOX_OPTIONS.find(o => o.label === subOption)?.prices?.UNICO;
        }
        if (produto === 'PONTO ADICIONAL BOX' || subOption === 'BOX') return 69.90;
        if (produto === 'PONTO ADICIONAL CABO' || subOption === 'CABO') return 69.90;
        if (produto === 'PONTO ADICIONAL SOUND' || subOption === 'SOUND') return 199.90;
        if (produto === 'FIXO' && subOption) return FIXO_OPTIONS.find(o => o.label === subOption)?.prices?.UNICO;
        if (produto === 'MESH' && subOption) return MESH_OPTIONS.find(o => o.label === subOption)?.prices?.UNICO;
        if (produto === 'SEGURO' && subOption) {
            if (SEGURO_TABELA[subOption]) return SEGURO_TABELA[subOption].comissionavel;
            const found = safeSeguroOptions.find(o => o.label === subOption);
            if (found?.valorComissionavel !== undefined) return found.valorComissionavel;
            if (found?.prices?.UNICO !== undefined) return found.prices.UNICO;
            const match = String(subOption).match(/R\$\s*([\d,.]+)/);
            if (match) return parseFloat(match[1].replace(',', '.')) * 0.40;
            return 0;
        }
        if (produto === 'DEPENDENTE' && subOption) {
            if (subOption === 'DEPENDENTE ANTIGO') return 50.00;
            return safeDependenteOptions.find(o => o.label === subOption)?.prices?.UNICO || 0;
        }
        return null;
    };

    const getSubOptionsForProduct = (prodName) => {
        if (prodName === 'FIBRA') {
            const extended = [...(FIBRA_OPTIONS || [])];
            ['350 MEGA', '600 MEGA', '750 MEGA'].forEach(lbl => {
                if (!extended.some(o => o.label === lbl)) extended.push({ label: lbl });
            });
            return extended.sort((a, b) => (parseInt(a.label) * (a.label.includes('GIGA') || a.label.includes('GB') ? 1000 : 1)) - (parseInt(b.label) * (b.label.includes('GIGA') || b.label.includes('GB') ? 1000 : 1)));
        }
        if (prodName === 'FIBRA PME') return FIBRA_PME_OPTIONS;
        if (prodName === 'TV' || prodName === 'TV-BOX') {
            return [
                { label: 'TV BOX' },
                { label: 'TV CABO' },
                { label: 'SOUNDBOX' }
            ];
        }
        if (prodName === 'FIXO') return FIXO_OPTIONS;
        if (prodName === 'MESH') return MESH_OPTIONS;
        if (prodName === 'SEGURO') return safeSeguroOptions;
        if (prodName === 'DEPENDENTE') {
            const extended = [...(safeDependenteOptions || [])];
            if (!extended.some(o => o.label === 'DEPENDENTE ANTIGO')) extended.push({ label: 'DEPENDENTE ANTIGO', prices: { UNICO: 50.00 } });
            return extended;
        }
        return [];
    };

    const getSubOptions = () => getSubOptionsForProduct(formData.produto);

    const handleCategoriaChange = (cat) => {
        setFormData(prev => ({
            ...prev,
            categoriaVenda: cat,
            produto: '',
            subOption: '',
            receita: '',
            isReceitaReadonly: false,
            contrato: '',
            ...(vendaMode === 'COMBO' && cat !== 'MÓVEL' ? { celular: '' } : {}),
            tipoOperacao: '',
            portabilidade: '',
            operadoraOrigem: '',
            mplay: '',
            seguroOption: '',
            dataInstalacao: '',
            agendamento: '',
            baixaImediata: false
        }));
    };

    const openNovaVendaModal = () => {
        setFormError('');
        setEditingId(null);
        setVendaMode('INDIVIDUAL');
        setComboItems([]);
        setComboGlobal({ celular: '', cpf: '', contrato: '', adicionais: [] });
        setFormData({
            vendedor: isSellerRestricted && loggedName ? loggedName : '',
            data: filterDateEnd || getTodaySP(),
            qtda: 1,
            portabilidade: '',
            operadoraOrigem: '',
            combo: 'SINGLE',
            categoriaVenda: 'MÓVEL',
            produto: '',
            subOption: '',
            receita: '',
            isReceitaReadonly: false,
            celular: '',
            cpf: '',
            contrato: '',
            mplay: '',
            adicionais: [],
            tipoOperacao: '',
            seguroOption: '',
            dataInstalacao: '',
            agendamento: '',
            baixaImediata: false,
            sistemaSolar: ''
        });
        setIsModalOpen(true);
    };

    const handleEditSale = (sale) => {
        if (!canViewAllSales && !belongsToLoggedSeller(sale)) {
            toast.error('Você só pode editar suas próprias vendas.');
            return;
        }
        setFormError('');
        setEditingId(sale.id);
        setVendaMode('INDIVIDUAL');
        const prodBase = sale.produtoBase || (String(sale.produto || '').includes(' (') ? String(sale.produto || '').split(' (')[0] : sale.produto);
        const catDetected = detectCategoria(prodBase);
        setFormData({
            vendedor: sale.vendedor || '',
            data: (sale.data || '').includes('/') ? sale.data.split('/').reverse().join('-') : (sale.data || ''),
            qtda: sale.qtda || 1,
            portabilidade: sale.portabilidade || '',
            operadoraOrigem: sale.operadoraOrigem || '',
            combo: sale.combo || 'SINGLE',
            categoriaVenda: catDetected,
            produto: prodBase,
            subOption: sale.subOption || (String(sale.produto || '').includes('(') ? String(sale.produto || '').split('(')[1].replace(')', '') : ''),
            receita: applyCurrencyMask(sale.valorBruto || sale.receita),
            isReceitaReadonly: false,
            celular: sale.celular || '',
            cpf: sale.cpf || '',
            contrato: sale.contrato === '-' ? '' : sale.contrato,
            mplay: sale.mplay || '',
            adicionais: sale.adicionais || [],
            tipoOperacao: sale.tipoOperacao || '',
            seguroOption: prodBase === 'APARELHO' ? 'SEM_SEGURO' : '',
            dataInstalacao: sale.dataInstalacao || '',
            agendamento: sale.agendamento || '',
            baixaImediata: Boolean(sale.baixaImediata),
            sistemaSolar: sale.sistemaSolar || ''
        });
        setIsModalOpen(true);
    };

    const handleDeleteSale = (id) => {
        const targetSale = (salesData || []).find(s => s.id === id);
        if (!canViewAllSales && targetSale && !belongsToLoggedSeller(targetSale)) {
            toast.error('Você só pode excluir suas próprias vendas.');
            return;
        }
        if (window.confirm('Tem certeza que deseja excluir este registro de venda?')) {
            setSalesData(prev => prev.filter(sale => sale.id !== id));
            toast.success('Venda excluída com sucesso!');
        }
    };

    const handleFormChange = (e) => {
        let { name, value } = e.target;
        if (name === 'celular') value = applyPhoneMask(value);
        if (name === 'cpf') value = applyCpfCnpjMask(value);
        if (name === 'contrato') value = applyContratoMask(value);
        if (name === 'receita') value = applyCurrencyMask(value);
        setFormData(prev => {
            let next = { ...prev, [name]: value };
            if (['produto', 'combo', 'subOption'].includes(name)) {
                if (name === 'produto') {
                    next.subOption = '';
                    next.contrato = '';
                    next.baixaImediata = false;
                    next.dataInstalacao = '';
                    next.agendamento = '';
                    next.tipoOperacao = value === 'UPGRADE' ? 'UPGRADE' : '';
                    next.portabilidade = value === 'UPGRADE' ? 'NÃO' : '';
                    next.operadoraOrigem = '';
                    next.mplay = '';
                    next.seguroOption = '';
                }
                const prodHasSub = getSubOptionsForProduct(next.produto).length > 0;
                const price = (!next.produto || (prodHasSub && !next.subOption))
                    ? null
                    : calculatePrice(next.produto, next.combo, next.subOption);
                if (price !== null && price !== undefined) {
                    next.receita = applyCurrencyMask(price);
                    next.isReceitaReadonly = true;
                } else {
                    next.isReceitaReadonly = false;
                    if (name === 'produto' || name === 'subOption') next.receita = '';
                }
            }
            if (name === 'tipoOperacao' || name === 'portabilidade') {
                if (name === 'tipoOperacao') {
                    if (value === 'MIGRAÇÃO' || value === 'UPGRADE') {
                        next.portabilidade = 'NÃO';
                    } else {
                        next.portabilidade = '';
                    }
                    next.operadoraOrigem = '';
                }
                if (next.tipoOperacao !== 'ATIVAÇÃO' || next.portabilidade !== 'SIM') {
                    next.operadoraOrigem = '';
                }
            }
            return next;
        });
        if (formError) setFormError('');
    };

    const handleAdicionalToggle = (op) => {
        setFormData(prev => {
            let nextAdicionais = [...prev.adicionais];
            if (op === 'NENHUM') nextAdicionais = []; else { if (nextAdicionais.includes(op)) nextAdicionais = nextAdicionais.filter(item => item !== op); else nextAdicionais.push(op); }
            return { ...prev, adicionais: nextAdicionais };
        });
    };

    const handleGlobalAdicionalToggle = (op) => {
        setComboGlobal(prev => {
            let nextAdicionais = [...prev.adicionais];
            if (op === 'NENHUM') {
                nextAdicionais = [];
            } else {
                if (nextAdicionais.includes(op)) nextAdicionais = nextAdicionais.filter(item => item !== op);
                else nextAdicionais.push(op);
            }
            return { ...prev, adicionais: nextAdicionais };
        });
    };

    const convertToBRDate = (isoStr) => {
        if (!isoStr || typeof isoStr !== 'string' || !isoStr.includes('-')) return isoStr;
        const parts = isoStr.split('-');
        if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
        return isoStr;
    };

    const normalizeSeguroOption = (opt) => (opt && opt !== 'SEM_SEGURO' ? opt : '');

    const handleSubmitSale = (e) => {
        e.preventDefault();
        const { vendedor, data, qtda, portabilidade, produto, receita, cpf, contrato, mplay, adicionais, tipoOperacao, subOption } = formData;
        const effectiveVendedor = isSellerRestricted && loggedName ? loggedName : vendedor;
        const effectiveVendedorUsername = resolveVendedorUsername(effectiveVendedor);

        const finalTipoOperacao = produto === 'UPGRADE' ? 'UPGRADE' : tipoOperacao;
        const finalPortabilidade = isMovel ? ((finalTipoOperacao === 'MIGRAÇÃO' || finalTipoOperacao === 'UPGRADE') ? 'NÃO' : portabilidade) : 'NÃO';
        const finalOperadoraOrigem = (isMovel && finalPortabilidade === 'SIM' && finalTipoOperacao === 'ATIVAÇÃO') ? formData.operadoraOrigem : '';
        const finalMplay = showMplay ? mplay : 'NÃO';
        const validSeguroOption = normalizeSeguroOption(formData.seguroOption);

        if (!effectiveVendedor || !data || !qtda || !produto || receita === '' || (isMovel && !finalPortabilidade) || (showMplay && !mplay)) { setFormError('Atenção: Você precisa preencher todas as informações obrigatórias para incluir a venda.'); return; }
        if (isMovel && finalPortabilidade === 'SIM' && finalTipoOperacao === 'ATIVAÇÃO' && !formData.operadoraOrigem) { setFormError('Atenção: Selecione a operadora de origem da portabilidade.'); return; }
        if (getSubOptions().length > 0 && !subOption) { setFormError('Atenção: Selecione a especificação (Plano/Velocidade) do produto.'); return; }
        if (isServico && !finalTipoOperacao) { setFormError('Atenção: Selecione o Tipo de Operação (Ativação, Upgrade, etc).'); return; }
        if (produto === 'APARELHO' && !editingId && !formData.seguroOption) { setFormError('Atenção: Selecione se o Aparelho possui Seguro ou Sem Seguro.'); return; }
        const celularDigits = String(formData.celular || '').replace(/\D/g, '');
        if (celularDigits.length < 10) {
            const msg = 'Atenção: O Número de Celular do cliente (com DDD) é obrigatório para finalizar a venda.';
            setFormError(msg);
            toast.error(msg);
            return;
        }
        if (requiresContrato && !contrato) { setFormError(`O campo Contrato é obrigatório para a venda de ${produto}.`); return; }

        let cidadeAuto = '';
        if (requiresContrato && contrato) {
            const prefix = String(contrato).replace(/\D/g, '').substring(0, 3);
            if (prefix === '924') cidadeAuto = 'OSASCO';
            else if (prefix === '003') cidadeAuto = 'SÃO PAULO';
            else if (prefix === '443') cidadeAuto = 'BARUERI';
            else if (prefix === '533') cidadeAuto = 'CARAPICUIBA';
        }

        const receitaFloat = parseCurrencyToFloat(receita);
        const valorComissao = isComissionado ? calcularComissaoDinamica(produto, adicionais, receitaFloat, validSeguroOption) : receitaFloat;
        const valorParaGravar = valorComissao;
        const valorBrutoFinal = (produto === 'SEGURO' && SEGURO_TABELA[formData.subOption])
            ? SEGURO_TABELA[formData.subOption].bruto
            : receitaFloat;

        const cleanedAdicionais = produto === 'APARELHO' ? adicionais.filter(a => a !== 'SEGURO') : adicionais;
        const finalBaixaImediata = isCurrentProdTv && Boolean(formData.baixaImediata);
        const finalDataInstalacao = isResidencial
            ? (finalBaixaImediata ? (formData.dataInstalacao || formData.data || getTodaySP()) : (formData.dataInstalacao || ''))
            : '';

        const finalAgendamento = (isResidencial && !finalBaixaImediata) ? (formData.agendamento || '') : '';

        if (isResidencial && !finalDataInstalacao) {
            setFormError('Atenção: O preenchimento da Data de Instalação é obrigatório para vendas residenciais.');
            return;
        }
        if (isResidencial && !finalBaixaImediata && !finalAgendamento) {
            setFormError('Atenção: Selecione o horário de Agendamento da instalação.');
            return;
        }

        const novaVenda = {
            id: editingId || Date.now(),
            ...formData,
            tipoOperacao: finalTipoOperacao,
            seguroOption: validSeguroOption,
            vendedor: effectiveVendedor,
            ...(effectiveVendedorUsername ? { vendedorUsername: effectiveVendedorUsername } : {}),
            data: convertToBRDate(formData.data),
            adicionais: cleanedAdicionais,
            produtoBase: formData.produto,
            subOption: formData.subOption,
            produto: formData.subOption ? `${formData.produto} (${formData.subOption})` : formData.produto,
            receita: valorParaGravar,
            comissao: valorComissao,
            valorBruto: valorBrutoFinal,
            celular: formData.celular || '',
            cpf: '',
            contrato: requiresContrato ? contrato : '-',
            portabilidade: finalPortabilidade,
            operadoraOrigem: finalOperadoraOrigem,
            mplay: finalMplay,
            dataInstalacao: finalDataInstalacao,
            agendamento: finalAgendamento,
            baixaImediata: finalBaixaImediata,
            sistemaSolar: formData.sistemaSolar || 'NÃO',
            ...(finalBaixaImediata ? { statusUr: 'CONECTADO', obsUr: 'BAIXA IMEDIATA' } : {}),
            ...(cidadeAuto && !editingId ? { cidade: cidadeAuto } : {})
        };

        if (editingId) {
            setSalesData(prev => prev.map(s => s.id === editingId ? { ...s, ...novaVenda } : s));
            toast.success('Alterações salvas com sucesso!');
        } else {
            const novasVendas = [novaVenda];

            if (produto === 'APARELHO' && validSeguroOption) {
                const precoSeguro = calculatePrice('SEGURO', 'SINGLE', validSeguroOption) || 0;
                const brutoSeguro = SEGURO_TABELA[validSeguroOption]?.bruto || precoSeguro;
                const vendaSeguro = {
                    ...formData,
                    seguroOption: validSeguroOption,
                    vendedor: effectiveVendedor,
                    ...(effectiveVendedorUsername ? { vendedorUsername: effectiveVendedorUsername } : {}),
                    id: Date.now() + 1,
                    data: convertToBRDate(formData.data),
                    produtoBase: 'SEGURO',
                    subOption: validSeguroOption,
                    produto: `SEGURO (${validSeguroOption})`,
                    receita: precoSeguro,
                    comissao: precoSeguro,
                    valorBruto: brutoSeguro,
                    contrato: '-',
                    portabilidade: 'NÃO',
                    operadoraOrigem: '',
                    mplay: 'NÃO',
                    adicionais: [],
                    qtda: 1,
                    combo: 'SINGLE',
                    tipoOperacao: '',
                    sistemaSolar: formData.sistemaSolar || 'NÃO'
                };
                novasVendas.unshift(vendaSeguro);
            }

            setSalesData(prev => [...novasVendas, ...prev]);
            const savedIso = parseDateToISO(formData.data);
            if (savedIso && filterDateEnd && savedIso < filterDateEnd && (!filterDate || savedIso < filterDate)) {
                setFilterDate(savedIso);
            }
            toast.success('Venda registrada com sucesso!');
        }
        setIsModalOpen(false);
    };

    // =========================================================
    // LÓGICA DO CARRINHO (MODO COMBO)
    // =========================================================
    const handleAddComboItem = () => {
        const { vendedor, data, qtda, portabilidade, produto, receita, mplay, tipoOperacao, subOption } = formData;
        const effectiveVendedor = isSellerRestricted && loggedName ? loggedName : vendedor;

        const isItemMovel = isMovelProduct(produto);
        const itemShowMplay = (isItemMovel || isResidencialProduct(produto)) && !isMplayAlreadySelectedInCombo;

        const finalTipoOperacao = produto === 'UPGRADE' ? 'UPGRADE' : tipoOperacao;
        const finalPortabilidade = isItemMovel ? ((finalTipoOperacao === 'MIGRAÇÃO' || finalTipoOperacao === 'UPGRADE') ? 'NÃO' : portabilidade) : 'NÃO';
        const finalOperadoraOrigem = (isItemMovel && finalPortabilidade === 'SIM' && finalTipoOperacao === 'ATIVAÇÃO') ? formData.operadoraOrigem : '';
        const finalMplay = itemShowMplay ? mplay : 'NÃO';
        const validSeguroOption = normalizeSeguroOption(formData.seguroOption);

        if (!effectiveVendedor || !data || !qtda || !produto || receita === '' || (isItemMovel && !finalPortabilidade) || (itemShowMplay && !mplay)) {
            setFormError('Preencha os campos obrigatórios do produto para adicioná-lo ao combo.');
            return;
        }
        if (isItemMovel && finalPortabilidade === 'SIM' && finalTipoOperacao === 'ATIVAÇÃO' && !formData.operadoraOrigem) { setFormError('Selecione a operadora de origem da portabilidade.'); return; }
        if (getSubOptions().length > 0 && !subOption) { setFormError('Selecione a especificação do produto.'); return; }
        if (isItemMovel && !finalTipoOperacao) { setFormError('Selecione o Tipo de Operação.'); return; }
        if (produto === 'APARELHO' && !formData.seguroOption) { setFormError('Selecione se o Aparelho possui Seguro ou Sem Seguro.'); return; }

        const itemIsRes = isResidencialProduct(produto);
        const itemIsTv = isTvProduct(produto);
        const itemBaixaImediata = itemIsTv && Boolean(formData.baixaImediata);
        const itemDataInstalacao = itemIsRes
            ? (itemBaixaImediata ? (formData.dataInstalacao || data || getTodaySP()) : (formData.dataInstalacao || ''))
            : '';

        const itemAgendamento = (itemIsRes && !itemBaixaImediata) ? (formData.agendamento || '') : '';

        if (itemIsRes && !itemDataInstalacao) {
            setFormError('Atenção: O preenchimento da Data de Instalação é obrigatório para produtos residenciais.');
            return;
        }
        if (itemIsRes && !itemBaixaImediata && !itemAgendamento) {
            setFormError('Atenção: Selecione o horário de Agendamento da instalação.');
            return;
        }

        // Celular por item é exclusivo para linhas MÓVEIS; itens não-móveis usam o celular único do combo
        const itemCelular = isItemMovel ? (formData.celular || '') : '';
        if (isItemMovel && String(itemCelular).replace(/\D/g, '').length >= 10) {
            setComboGlobal(prev => (prev.celular ? prev : { ...prev, celular: itemCelular }));
        }

        setComboItems(prev => [...prev, {
            vendedor: effectiveVendedor, data, qtda, portabilidade: finalPortabilidade, operadoraOrigem: finalOperadoraOrigem, combo: formData.combo,
            produtoBase: produto, subOption, produto, receita, mplay: finalMplay, tipoOperacao: finalTipoOperacao, seguroOption: validSeguroOption,
            celular: itemCelular,
            dataInstalacao: itemDataInstalacao,
            agendamento: itemAgendamento,
            baixaImediata: itemBaixaImediata
        }]);

        // Limpa apenas os dados do produto para facilitar a inclusão do próximo
        setFormData(prev => ({
            ...prev, produto: '', subOption: '', receita: '', isReceitaReadonly: false,
            portabilidade: '', operadoraOrigem: '', mplay: '', tipoOperacao: '', seguroOption: '', qtda: 1, celular: '',
            dataInstalacao: '', agendamento: '', baixaImediata: false
        }));
        setFormError('');
    };

    const removeComboItem = (idx) => {
        setComboItems(prev => prev.filter((_, i) => i !== idx));
    };

    const handleSubmitCombo = () => {
        if (comboItems.length === 0) { setFormError('Adicione pelo menos um produto ao combo.'); return; }

        const missingCelular = comboItems.some(item => {
            const digits = String(item.celular || comboGlobal.celular || '').replace(/\D/g, '');
            return digits.length < 10;
        });
        if (missingCelular) {
            const msg = 'Atenção: O Número de Celular do cliente (com DDD) é obrigatório para finalizar a venda.';
            setFormError(msg);
            toast.error(msg);
            return;
        }

        const hasResidential = comboItems.some(i => isResidencialProduct(i.produtoBase || i.produto));
        if (hasResidential && !comboGlobal.contrato) { setFormError('O Contrato é obrigatório, pois há produtos residenciais adicionados no combo.'); return; }

        let cidadeAuto = '';
        if (hasResidential && comboGlobal.contrato) {
            const prefix = String(comboGlobal.contrato).replace(/\D/g, '').substring(0, 3);
            if (prefix === '924') cidadeAuto = 'OSASCO';
            else if (prefix === '003') cidadeAuto = 'SÃO PAULO';
            else if (prefix === '443') cidadeAuto = 'BARUERI';
            else if (prefix === '533') cidadeAuto = 'CARAPICUIBA';
        }

        let mainTitularFound = false;
        const novasVendas = [];
        let currentId = Date.now();

        comboItems.forEach(item => {
            const effectiveItemVendedor = isSellerRestricted && loggedName ? loggedName : item.vendedor;
            const effectiveItemUsername = resolveVendedorUsername(effectiveItemVendedor);
            const isItemResidential = isResidencialProduct(item.produtoBase || item.produto);
            const finalBaixaImediata = isTvProduct(item.produtoBase || item.produto) && Boolean(item.baixaImediata);
            const pBase = String(item.produtoBase || item.produto || '').toUpperCase();
            const isTitularCandidate = !mainTitularFound && (pBase.includes('POS') || pBase.includes('PÓS') || pBase.includes('CONTROLE') || pBase.includes('BANDA LARGA') || pBase.includes('UPGRADE')) && !pBase.includes('DEPENDENTE') && !pBase.includes('DEP');

            let itemAdicionais = [];
            if (isTitularCandidate) {
                itemAdicionais = [...comboGlobal.adicionais];
                mainTitularFound = true;
            }

            const validItemSeguro = normalizeSeguroOption(item.seguroOption);
            const isItemComissionado = ['APARELHO', 'ACESSORIO', 'PELICULA'].includes(item.produtoBase || item.produto);
            const receitaFloat = parseCurrencyToFloat(item.receita);
            const valorComissao = isItemComissionado ? calcularComissaoDinamica(item.produtoBase || item.produto, itemAdicionais, receitaFloat, validItemSeguro) : receitaFloat;
            const itemBrutoFinal = ((item.produtoBase || item.produto) === 'SEGURO' && SEGURO_TABELA[item.subOption])
                ? SEGURO_TABELA[item.subOption].bruto
                : receitaFloat;

            const cleanedAdicionais = (item.produtoBase || item.produto) === 'APARELHO' ? itemAdicionais.filter(a => a !== 'SEGURO') : itemAdicionais;
            const itemCelular = item.celular || comboGlobal.celular || '';
            const finalItemDataInstalacao = isItemResidential
                ? (finalBaixaImediata ? (item.dataInstalacao || item.data || getTodaySP()) : (item.dataInstalacao || ''))
                : '';

            novasVendas.push({
                id: currentId++, vendedor: effectiveItemVendedor,
                ...(effectiveItemUsername ? { vendedorUsername: effectiveItemUsername } : {}),
                data: convertToBRDate(item.data), qtda: item.qtda, portabilidade: item.portabilidade, operadoraOrigem: item.operadoraOrigem, combo: item.combo,
                produtoBase: item.produtoBase || item.produto, subOption: item.subOption, produto: item.subOption ? `${item.produtoBase || item.produto} (${item.subOption})` : (item.produtoBase || item.produto),
                receita: valorComissao, comissao: valorComissao, valorBruto: itemBrutoFinal,
                celular: itemCelular,
                cpf: '', contrato: isItemResidential ? comboGlobal.contrato : '-',
                mplay: item.mplay, adicionais: cleanedAdicionais, tipoOperacao: item.tipoOperacao, seguroOption: validItemSeguro,
                dataInstalacao: finalItemDataInstalacao,
                agendamento: (isItemResidential && !finalBaixaImediata) ? (item.agendamento || '') : '',
                baixaImediata: finalBaixaImediata,
                sistemaSolar: formData.sistemaSolar || 'NÃO',
                ...(finalBaixaImediata ? { statusUr: 'CONECTADO', obsUr: 'BAIXA IMEDIATA' } : {}),
                ...(cidadeAuto && isItemResidential ? { cidade: cidadeAuto } : {})
            });

            if ((item.produtoBase || item.produto) === 'APARELHO' && validItemSeguro) {
                const precoSeguro = calculatePrice('SEGURO', 'SINGLE', validItemSeguro) || 0;
                const brutoSeguro = SEGURO_TABELA[validItemSeguro]?.bruto || precoSeguro;
                novasVendas.unshift({
                    id: currentId++, vendedor: effectiveItemVendedor,
                    ...(effectiveItemUsername ? { vendedorUsername: effectiveItemUsername } : {}),
                    data: convertToBRDate(item.data), qtda: 1, portabilidade: 'NÃO', operadoraOrigem: '', combo: 'SINGLE', produtoBase: 'SEGURO',
                    subOption: validItemSeguro, produto: `SEGURO (${validItemSeguro})`, receita: precoSeguro, comissao: precoSeguro, valorBruto: brutoSeguro,
                    celular: itemCelular, cpf: '',
                    contrato: '-', mplay: 'NÃO', adicionais: [], tipoOperacao: '',
                    sistemaSolar: formData.sistemaSolar || 'NÃO'
                });
            }
        });

        setSalesData(prev => [...novasVendas, ...prev]);
        const earliestComboIso = comboItems
            .map(i => parseDateToISO(i.data))
            .filter(Boolean)
            .sort()[0];
        if (earliestComboIso && filterDateEnd && earliestComboIso < filterDateEnd && (!filterDate || earliestComboIso < filterDate)) {
            setFilterDate(earliestComboIso);
        }
        toast.success('Combo múltiplo registrado com sucesso!');
        setIsModalOpen(false);
    };


    const parseDateToISO = (dateStr) => {
        if (typeof dateStr !== 'string') return '';
        const trimmed = dateStr.trim();
        if (trimmed.includes('-')) return trimmed.slice(0, 10);
        const parts = trimmed.split('/');
        if (parts.length === 3) return `${parts[2].slice(0, 4)}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        return '';
    };

    const filteredSales = visibleSalesBase.filter(sale => {
        const saleIsoDate = parseDateToISO(sale.data);
        let matchDate = true;

        if (filterDate && filterDateEnd) {
            matchDate = saleIsoDate >= filterDate && saleIsoDate <= filterDateEnd;
        } else if (filterDate) {
            matchDate = saleIsoDate === filterDate;
        } else if (filterDateEnd) {
            matchDate = saleIsoDate === filterDateEnd;
        }

        let matchSearch = true;
        if (searchTerm) {
            const term = String(searchTerm).toLowerCase();
            const cleanTerm = term.replace(/\D/g, ''); // Apenas números para a busca de CPF/CNPJ e Contrato
            matchSearch = (canViewAllSales && String(sale.vendedor || '').toLowerCase().includes(term)) ||
                String(sale.produto || '').toLowerCase().includes(term) ||
                String(sale.portabilidade || '').toLowerCase().includes(term) ||
                (sale.portabilidade === 'SIM' && 'portabilidade'.includes(term)) ||
                String(sale.operadoraOrigem || '').toLowerCase().includes(term) ||
                String(sale.mplay || '').toLowerCase().includes(term) ||
                (sale.mplay === 'SIM' && ('mplay'.includes(term) || 'm-play'.includes(term))) ||
                String(sale.combo || '').toLowerCase().includes(term) ||
                String(sale.tipoOperacao || '').toLowerCase().includes(term) ||
                String(sale.celular || sale.cpf || '').toLowerCase().includes(term) ||
                (cleanTerm && String(sale.celular || sale.cpf || '').replace(/\D/g, '').includes(cleanTerm)) ||
                String(sale.contrato || '').toLowerCase().includes(term) ||
                (cleanTerm && String(sale.contrato || '').replace(/\D/g, '').includes(cleanTerm)) ||
                (Array.isArray(sale.adicionais) && sale.adicionais.filter(ad => !(String(sale.produto || '').includes('APARELHO') && ad === 'SEGURO')).join(' ').toLowerCase().includes(term));
        }
        return matchDate && matchSearch;
    });

    const summaryCount = { pos: 0, ctrl: 0, upg: 0, apa: 0, ace: 0, fib: 0, tv: 0, seg: 0, mplay: 0, receita: 0 };
    filteredSales.forEach(sale => {
        const pBase = String(sale.produtoBase || sale.produto || '').toUpperCase();
        const q = sale.qtda === 0 || sale.qtda === '0' ? 0 : (Number(sale.qtda) || 1);

        if (pBase.includes('CONTROLE')) summaryCount.ctrl += q;
        else if (pBase.includes('UPGRADE') && !pBase.includes('CLARO UP')) summaryCount.upg += q;
        else if (pBase.includes('POS') || pBase.includes('PÓS') || pBase.includes('DEPENDENTE') || pBase.includes('DEP') || pBase.includes('FLEX') || pBase.includes('BANDA LARGA') || pBase === 'PME' || pBase === 'BL') summaryCount.pos += q;
        else if (pBase.includes('APARELHO')) summaryCount.apa += q;
        else if (pBase.includes('ACESS') || pBase.includes('PELICULA') || pBase.includes('PELÍCULA')) summaryCount.ace += q;
        else if (pBase.includes('FIBRA')) summaryCount.fib += q;
        else if (pBase.includes('TV')) summaryCount.tv += q;
        else if (pBase.includes('SEGURO')) summaryCount.seg += q;

        if (sale.mplay === 'SIM') summaryCount.mplay += 1;

        summaryCount.receita += Number(sale.receita) || 0;
    });

    const handleExportExcel = () => {
        if (filteredSales.length === 0) {
            toast.error('Nenhum dado para exportar no período selecionado.');
            return;
        }

        const dataToExport = filteredSales.map(sale => ({
            'Vendedor': sale.vendedor,
            'Data': sale.data,
            'Produto': sale.produto,
            'Tipo': sale.combo,
            'Quantidade': sale.qtda,
            'Portabilidade': sale.portabilidade,
            'Operadora Origem': sale.operadoraOrigem || '-',
            'Operação': sale.tipoOperacao || '-',
            'Receita (R$)': sale.receita,
            'Celular': sale.celular || '-',
            'Contrato': sale.contrato || '-',
            'M-Play': sale.mplay,
            'Adicionais': Array.isArray(sale.adicionais) ? sale.adicionais.join(', ') : ''
        }));

        const worksheet = XLSX.utils.json_to_sheet(dataToExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Vendas");
        const exportDate = (filterDate && filterDateEnd) ? `${filterDate}_A_${filterDateEnd}` : (filterDate || filterDateEnd || 'Geral');
        XLSX.writeFile(workbook, `Relatorio_Vendas_${exportDate}.xlsx`);
        toast.success('Relatório exportado com sucesso!');
    };

    const handleDownloadTemplate = () => {
        const templateData = [{
            'Data': '20/12/2024',
            'Vendedor': 'NOME (Apenas o 1º Nome)',
            'Produto': 'POS 50GB',
            'Tipo': 'SINGLE (Ou MULTI)',
            'Quantidade': 1,
            'Portabilidade': 'NÃO',
            'Operadora Origem': '-',
            'Receita (R$)': 124.90,
            'Contrato': 'Opcional',
            'M-Play': 'NÃO',
            'Adicionais': 'SEGURO, TROCAFY',
            'Operação': 'ATIVAÇÃO'
        }];
        const worksheet = XLSX.utils.json_to_sheet(templateData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Modelo_Importacao");
        XLSX.writeFile(workbook, "Modelo_Importacao_Vendas.xlsx");
        toast.success('Planilha modelo baixada com sucesso!');
    };

    const handleImportExcelClick = () => {
        fileInputRef.current.click();
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        parseExcelSales(file)
            .then(newSales => {
                setSalesData(prev => [...newSales, ...prev]);
                toast.success(`${newSales.length} vendas importadas com sucesso!`);
            })
            .catch(error => {
                toast.error(error.message);
            })
            .finally(() => {
                e.target.value = null; // Limpa o input para poder importar o mesmo arquivo novamente
            });
    };

    // =========================================================
    // ALGORITMO DE PREENCHIMENTO SEQUENCIAL GUIADO (PASSO A PASSO)
    // =========================================================
    const subOptionsList = getSubOptionsForProduct(formData.produto);
    const hasSubOptions = subOptionsList.length > 0;
    const isEditUnlocked = Boolean(editingId) && Boolean(formData.produto);
    const isIndividualFlow = vendaMode === 'INDIVIDUAL' || Boolean(editingId);

    const stepHasProduto = Boolean(formData.produto);
    const stepEspecificacaoDone = isEditUnlocked || (stepHasProduto && (!hasSubOptions || Boolean(formData.subOption)));
    const showStepReceita = stepEspecificacaoDone;
    const stepReceitaDone = isEditUnlocked || (
        stepEspecificacaoDone &&
        formData.receita !== '' &&
        (formData.isReceitaReadonly || parseCurrencyToFloat(formData.receita) > 0)
    );

    const isDirectUpgradeItem = formData.produto === 'UPGRADE';

    const showStepTipoOperacao = stepReceitaDone && isServico && !isDirectUpgradeItem;
    const stepTipoOperacaoDone = isEditUnlocked || (stepReceitaDone && (!isServico || isDirectUpgradeItem || Boolean(formData.tipoOperacao)));

    const needsPortabilidade = isMovel && !isDirectUpgradeItem && formData.tipoOperacao !== 'MIGRAÇÃO' && formData.tipoOperacao !== 'UPGRADE';
    const showStepPortabilidade = stepTipoOperacaoDone && needsPortabilidade;
    const stepPortabilidadeDone = isEditUnlocked || (stepTipoOperacaoDone && (!needsPortabilidade || Boolean(formData.portabilidade)));

    const needsOperadora = isMovel && !isDirectUpgradeItem && formData.tipoOperacao === 'ATIVAÇÃO' && formData.portabilidade === 'SIM';
    const showStepOperadora = stepPortabilidadeDone && needsOperadora;
    const stepOperadoraDone = isEditUnlocked || (stepPortabilidadeDone && (!needsOperadora || Boolean(formData.operadoraOrigem)));

    const needsAparelhoSeguroChoice = formData.produto === 'APARELHO';
    const showStepSeguroAparelho = stepReceitaDone && needsAparelhoSeguroChoice;
    const stepSeguroAparelhoDone = isEditUnlocked || (stepReceitaDone && (!needsAparelhoSeguroChoice || Boolean(formData.seguroOption)));

    const needsIndividualContrato = isIndividualFlow && requiresContrato;
    const showStepContrato = stepReceitaDone && needsIndividualContrato;
    const stepContratoDone = isEditUnlocked || (
        stepReceitaDone &&
        (!needsIndividualContrato || String(formData.contrato || '').replace(/\D/g, '').length >= 3)
    );

    const showStepInstalacao = stepContratoDone && isResidencial;
    const showStepAgendamento = showStepInstalacao && !formData.baixaImediata && (isEditUnlocked || Boolean(formData.dataInstalacao));
    const stepInstalacaoDone = isEditUnlocked || (
        stepContratoDone &&
        (!isResidencial || (Boolean(formData.dataInstalacao) && (Boolean(formData.baixaImediata) || Boolean(formData.agendamento))))
    );

    const preMplayDone = stepOperadoraDone && stepSeguroAparelhoDone && stepInstalacaoDone;
    const showStepMplay = preMplayDone && showMplay;
    const stepMplayDone = isEditUnlocked || (preMplayDone && (!showMplay || Boolean(formData.mplay)));

    const showStepFinalFields = stepMplayDone;
    const individualCelularDone = isEditUnlocked || (
        showStepFinalFields && String(formData.celular || '').replace(/\D/g, '').length >= 10
    );
    const showStepAdicionaisIndividual = isIndividualFlow && individualCelularDone;

    const formatCategoriaButtonLabel = (cat) => (cat === 'RESIDENCIAL' ? 'RESIDENCIAL (UR)' : cat);

    const getGuidedStepStatus = (mode) => {
        if (!isSellerRestricted && !formData.vendedor) {
            return { ready: false, text: 'Selecione o Vendedor no topo para identificar o lançamento.' };
        }
        if (!stepHasProduto) {
            return { ready: false, text: '1º Passo: Selecione o Produto acima para liberar a Receita e as próximas opções.' };
        }
        if (hasSubOptions && !formData.subOption) {
            return { ready: false, text: 'Selecione a Especificação (Plano / Velocidade) para calcular a Receita.' };
        }
        if (!stepReceitaDone) {
            return {
                ready: false,
                text: isComissionado
                    ? 'Informe o Valor Pré-Pago (R$) para liberar o próximo campo.'
                    : 'Informe a Receita (R$) do produto para liberar o próximo campo.'
            };
        }
        if (isServico && !isDirectUpgradeItem && !formData.tipoOperacao) {
            return { ready: false, text: 'Agora selecione o Tipo de Operação (Ativação, Migração ou Upgrade).' };
        }
        if (needsPortabilidade && !formData.portabilidade) {
            return { ready: false, text: 'Informe se há Portabilidade (SIM ou NÃO).' };
        }
        if (needsOperadora && !formData.operadoraOrigem) {
            return { ready: false, text: 'Selecione a Operadora de origem da portabilidade.' };
        }
        if (needsAparelhoSeguroChoice && !formData.seguroOption) {
            return { ready: false, text: 'Selecione se o Aparelho possui Seguro ou Sem Seguro.' };
        }
        if (mode === 'INDIVIDUAL' && requiresContrato && String(formData.contrato || '').replace(/\D/g, '').length < 3) {
            return { ready: false, text: 'Informe o número do Contrato Residencial.' };
        }
        if (isResidencial && !formData.dataInstalacao) {
            return { ready: false, text: 'Selecione a Data de Instalação (UR) ou marque Baixa Imediata (TV).' };
        }
        if (isResidencial && !formData.baixaImediata && !formData.agendamento) {
            return { ready: false, text: 'Selecione o horário de Agendamento da instalação.' };
        }
        if (showMplay && !formData.mplay) {
            return { ready: false, text: 'Selecione a opção de M-Play (SIM ou NÃO).' };
        }
        if (mode === 'INDIVIDUAL' && String(formData.celular || '').replace(/\D/g, '').length < 10) {
            return { ready: false, text: 'Digite o Número de Celular do cliente (com DDD) para concluir.' };
        }
        return {
            ready: true,
            text: mode === 'COMBO'
                ? 'Produto completo! Clique em "Adicionar Produto ao Combo" abaixo.'
                : 'Campos do produto concluídos! Verifique o programa adicional e clique em "Confirmar Venda".'
        };
    };

    const renderStepBadge = (num, isDone) => (
        <span
            className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-black shrink-0 transition-colors ${
                isDone
                    ? 'bg-emerald-500 text-white'
                    : 'bg-[#E3000F] text-white shadow-sm shadow-red-500/30'
            }`}
        >
            {isDone ? <Check size={11} strokeWidth={3} /> : num}
        </span>
    );

    const getStepCardClass = (isActive, extra = '') =>
        `space-y-1.5 p-3 rounded-xl border transition-all animate-fade-in ${
            isActive
                ? 'border-[#E3000F]/60 bg-red-50/30 dark:bg-[#E3000F]/10 ring-2 ring-[#E3000F]/20 shadow-sm'
                : 'border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900/60'
        } ${extra}`;

    const renderIdentificationAndCategoryHeader = (isComboMode) => (
        <div className="space-y-3 min-w-0">
            {/* Barra Compacta de Identificação (Vendedor + Data) e Formato (Single / Multi) */}
            <div className="bg-neutral-50 dark:bg-neutral-800/50 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex flex-col gap-3 min-w-0 overflow-hidden">
                <div className={`grid grid-cols-1 sm:grid-cols-2 ${isComboMode ? '' : 'lg:grid-cols-12'} gap-3 items-end min-w-0`}>
                    <div className={`${isComboMode ? '' : 'lg:col-span-4'} space-y-1 relative min-w-0`}>
                        <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider flex justify-between items-center">
                            <span>Vendedor <span className="text-[#E3000F]">*</span></span>
                            {isSellerRestricted && <Lock size={11} className="text-[#E3000F]" />}
                        </label>
                        <select
                            name="vendedor"
                            value={formData.vendedor}
                            onChange={handleFormChange}
                            disabled={isSellerRestricted}
                            className={`w-full border px-3 py-2 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-xs font-bold ${
                                isSellerRestricted
                                    ? 'bg-neutral-100 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 cursor-not-allowed text-[#E3000F]'
                                    : (!formData.vendedor
                                        ? 'bg-white dark:bg-neutral-900 border-[#E3000F]/60 text-neutral-800 dark:text-neutral-100 ring-1 ring-[#E3000F]/20'
                                        : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100')
                            }`}
                        >
                            <option className="bg-white dark:bg-neutral-900" value="">Selecione o vendedor</option>
                            {safeVendedores.map(v => (
                                <option className="bg-white dark:bg-neutral-900" key={v} value={v}>{getFirstName(v)}</option>
                            ))}
                        </select>
                    </div>

                    <div className={`${isComboMode ? '' : 'lg:col-span-3'} space-y-1 min-w-0`}>
                        <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider block">
                            Data da Venda <span className="text-[#E3000F]">*</span>
                        </label>
                        <input
                            type="date"
                            name="data"
                            max={getTodaySP()}
                            value={formData.data}
                            onChange={handleFormChange}
                            className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 px-3 py-2 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-xs font-semibold"
                        />
                    </div>

                    <div className={`sm:col-span-2 ${isComboMode ? '' : 'lg:col-span-5'} space-y-1 min-w-0`}>
                        <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider block">
                            Formato / Contexto da Receita
                        </label>
                        <div className="grid grid-cols-3 gap-1 bg-white dark:bg-neutral-900 rounded-lg p-1 border border-neutral-200 dark:border-neutral-700 shadow-sm w-full">
                            {['SINGLE', 'MULTI', 'MULTI 3P'].map(tipo => (
                                <button
                                    key={tipo}
                                    type="button"
                                    onClick={() => handleFormChange({ target: { name: 'combo', value: tipo } })}
                                    className={`min-w-0 px-2 py-1.5 text-[11px] font-bold rounded-md transition-all whitespace-nowrap text-center ${
                                        formData.combo === tipo
                                            ? 'bg-[#E3000F] text-white shadow-sm'
                                            : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                                    }`}
                                >
                                    {tipo}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Seleção de Categoria (MÓVEL, RESIDENCIAL (UR) ou APARELHO & OUTROS) */}
            <div className="bg-neutral-50 dark:bg-neutral-800/50 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex flex-col gap-2.5 min-w-0 overflow-hidden">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wide">
                        {isComboMode ? 'Categoria do Item' : 'Categoria do Serviço'}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        Ao escolher a categoria, preencha 1 campo por vez na ordem exibida.
                    </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 bg-white dark:bg-neutral-900 rounded-lg p-1 border border-neutral-200 dark:border-neutral-700 shadow-sm w-full min-w-0">
                    {CATEGORIAS_VENDA.map(cat => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => handleCategoriaChange(cat)}
                            className={`min-w-0 w-full px-2 py-2 text-[11px] sm:text-xs font-bold rounded-md transition-all whitespace-nowrap text-center truncate ${
                                (formData.categoriaVenda || 'MÓVEL') === cat
                                    ? 'bg-[#E3000F] text-white shadow-md'
                                    : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                            }`}
                        >
                            {formatCategoriaButtonLabel(cat)}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );

    const renderGuidedProductSteps = (mode) => {
        const isCombo = mode === 'COMBO';
        let stepCounter = 0;
        const stepProdutoNum = ++stepCounter;
        const stepEspecNum = (stepHasProduto && hasSubOptions) ? ++stepCounter : 0;
        const stepReceitaNum = showStepReceita ? ++stepCounter : 0;
        const stepOperacaoNum = showStepTipoOperacao ? ++stepCounter : 0;
        const stepPortabNum = showStepPortabilidade ? ++stepCounter : 0;
        const stepOperadoraNum = showStepOperadora ? ++stepCounter : 0;
        const stepSeguroNum = showStepSeguroAparelho ? ++stepCounter : 0;
        const stepContratoNum = (!isCombo && showStepContrato) ? ++stepCounter : 0;
        const stepInstalacaoNum = showStepInstalacao ? ++stepCounter : 0;
        const stepMplayNum = showStepMplay ? ++stepCounter : 0;
        const stepQtdaNum = showStepFinalFields ? ++stepCounter : 0;
        const stepCelularNum = (showStepFinalFields && (!isCombo || isMovel)) ? ++stepCounter : 0;

        const celularDigitsCount = String(formData.celular || '').replace(/\D/g, '').length;
        const statusInfo = getGuidedStepStatus(mode);

        return (
            <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* 1º PASSO SEMPRE: PRODUTO */}
                    <div key="step-produto" className={getStepCardClass(!stepHasProduto)}>
                        <label className="text-xs font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-wider flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 whitespace-nowrap">
                                {renderStepBadge(stepProdutoNum, stepHasProduto)}
                                <span>Produto <span className="text-[#E3000F]">*</span></span>
                            </span>
                            {!stepHasProduto && (
                                <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[9px] font-black px-2 py-0.5 rounded bg-[#E3000F] text-white uppercase tracking-wider leading-none">
                                    Comece aqui
                                </span>
                            )}
                        </label>
                        <select
                            name="produto"
                            value={formData.produto}
                            onChange={handleFormChange}
                            className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-semibold"
                        >
                            <option className="bg-white dark:bg-neutral-900" value="">Selecione o produto...</option>
                            {(PRODUTOS_POR_CATEGORIA[formData.categoriaVenda || 'MÓVEL'] || safeProdutos).map(p => (
                                <option className="bg-white dark:bg-neutral-900" key={p} value={p}>{p}</option>
                            ))}
                        </select>
                    </div>

                    {/* ESPECIFICAÇÃO (quando o produto exige plano/velocidade/faixa para definir a receita) */}
                    {stepHasProduto && hasSubOptions && (
                        <div key="step-especificacao" className={getStepCardClass(!formData.subOption, 'bg-yellow-50/40 dark:bg-yellow-900/15')}>
                            <label className="text-xs font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-wider flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 whitespace-nowrap">
                                    {renderStepBadge(stepEspecNum, Boolean(formData.subOption))}
                                    <span>Especificação <span className="text-[#E3000F]">*</span></span>
                                </span>
                                {!formData.subOption && (
                                    <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[9px] font-black px-2 py-0.5 rounded bg-[#E3000F] text-white uppercase leading-none">
                                        Preencha
                                    </span>
                                )}
                            </label>
                            <select
                                name="subOption"
                                value={formData.subOption}
                                onChange={handleFormChange}
                                className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-bold text-[#E3000F]"
                            >
                                <option className="bg-white dark:bg-neutral-900 text-neutral-500" value="">Selecione a opção...</option>
                                {subOptionsList.map(o => (
                                    <option className="bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100" key={o.label} value={o.label}>
                                        {o.valorComissionavel !== undefined ? `${o.label} (Comiss.: ${applyCurrencyMask(o.valorComissionavel)})` : o.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* 2º PASSO: RECEITA (R$) — logo após Produto (+ Especificação) */}
                    {showStepReceita && (
                        <div key="step-receita" className={getStepCardClass(!stepReceitaDone)}>
                            <label className="text-xs font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-wider flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 whitespace-nowrap">
                                    {renderStepBadge(stepReceitaNum, stepReceitaDone)}
                                    <span>{isComissionado ? 'Valor Pré-Pago (R$)' : 'Receita (R$)'} <span className="text-[#E3000F]">*</span></span>
                                </span>
                                {formData.isReceitaReadonly ? (
                                    <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[9px] bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded font-bold gap-1 leading-none">
                                        <Check size={10} /> Automático
                                    </span>
                                ) : !stepReceitaDone ? (
                                    <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[9px] font-black px-2 py-0.5 rounded bg-[#E3000F] text-white uppercase leading-none">
                                        Digite o valor
                                    </span>
                                ) : null}
                            </label>
                            {formData.isReceitaReadonly ? (
                                <input
                                    type="text"
                                    readOnly
                                    value={formData.receita}
                                    className="w-full bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 px-3 py-2.5 rounded-lg outline-none text-sm font-bold cursor-not-allowed"
                                />
                            ) : (
                                <input
                                    type="text"
                                    name="receita"
                                    value={formData.receita}
                                    onChange={handleFormChange}
                                    placeholder="R$ 0,00"
                                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-600 text-neutral-800 dark:text-neutral-100 px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] focus:border-[#E3000F] outline-none text-sm font-bold"
                                />
                            )}
                        </div>
                    )}

                    {/* PREVIEW AUTOMÁTICO DE VALOR LÍQUIDO (APARELHO 5% / ACESSÓRIO & PELÍCULA 15%) */}
                    {showStepReceita && isComissionado && (
                        <div key="step-liquido" className="space-y-1.5 p-3 rounded-xl border border-green-200 dark:border-green-800/70 bg-green-50/50 dark:bg-green-900/10 animate-fade-in">
                            <label className="text-xs font-bold text-green-700 dark:text-green-400 uppercase tracking-wider block whitespace-nowrap">
                                {formData.produto === 'APARELHO' ? 'VALOR LÍQUIDO 5% (R$)' : 'VALOR LÍQUIDO 15% (R$)'}
                            </label>
                            <input
                                type="text"
                                readOnly
                                value={applyCurrencyMask(calcularComissaoDinamica(formData.produto, formData.adicionais, parseCurrencyToFloat(formData.receita), normalizeSeguroOption(formData.seguroOption)))}
                                className="w-full bg-white/80 dark:bg-neutral-900/70 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400 px-3 py-2.5 rounded-lg outline-none text-sm font-bold cursor-not-allowed"
                            />
                        </div>
                    )}

                    {/* 3º PASSO (MÓVEL): TIPO DE OPERAÇÃO */}
                    {showStepTipoOperacao && (
                        <div key="step-operacao" className={getStepCardClass(!formData.tipoOperacao, 'bg-purple-50/40 dark:bg-purple-900/15')}>
                            <label className="text-xs font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 whitespace-nowrap">
                                    {renderStepBadge(stepOperacaoNum, Boolean(formData.tipoOperacao))}
                                    <span>Tipo de Operação <span className="text-[#E3000F]">*</span></span>
                                </span>
                                {!formData.tipoOperacao && (
                                    <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[9px] font-black px-2 py-0.5 rounded bg-[#E3000F] text-white uppercase leading-none">
                                        Selecione
                                    </span>
                                )}
                            </label>
                            <select
                                name="tipoOperacao"
                                value={formData.tipoOperacao}
                                onChange={handleFormChange}
                                className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-bold text-purple-700 dark:text-purple-400"
                            >
                                <option className="bg-white dark:bg-neutral-900 text-neutral-500" value="">Selecione...</option>
                                <option className="bg-white dark:bg-neutral-900" value="ATIVAÇÃO">ATIVAÇÃO</option>
                                <option className="bg-white dark:bg-neutral-900" value="MIGRAÇÃO">MIGRAÇÃO</option>
                                <option className="bg-white dark:bg-neutral-900" value="UPGRADE">UPGRADE</option>
                            </select>
                        </div>
                    )}

                    {/* 4º PASSO (MÓVEL ATIVAÇÃO): PORTABILIDADE */}
                    {showStepPortabilidade && (
                        <div key="step-portabilidade" className={getStepCardClass(!formData.portabilidade)}>
                            <label className="text-xs font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-wider flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 whitespace-nowrap">
                                    {renderStepBadge(stepPortabNum, Boolean(formData.portabilidade))}
                                    <span>Portabilidade <span className="text-[#E3000F]">*</span></span>
                                </span>
                                {!formData.portabilidade && (
                                    <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[9px] font-black px-2 py-0.5 rounded bg-[#E3000F] text-white uppercase leading-none">
                                        Selecione
                                    </span>
                                )}
                            </label>
                            <select
                                name="portabilidade"
                                value={formData.portabilidade}
                                onChange={handleFormChange}
                                className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-semibold"
                            >
                                <option className="bg-white dark:bg-neutral-900" value="">Selecione...</option>
                                <option className="bg-white dark:bg-neutral-900" value="SIM">SIM</option>
                                <option className="bg-white dark:bg-neutral-900" value="NÃO">NÃO</option>
                            </select>
                        </div>
                    )}

                    {/* 5º PASSO (PORTABILIDADE SIM): OPERADORA DE ORIGEM */}
                    {showStepOperadora && (
                        <div key="step-operadora" className={getStepCardClass(!formData.operadoraOrigem, 'bg-blue-50/40 dark:bg-blue-900/15')}>
                            <label className="text-xs font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 whitespace-nowrap">
                                    {renderStepBadge(stepOperadoraNum, Boolean(formData.operadoraOrigem))}
                                    <span>Operadora <span className="text-[#E3000F]">*</span></span>
                                </span>
                                {!formData.operadoraOrigem && (
                                    <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[9px] font-black px-2 py-0.5 rounded bg-[#E3000F] text-white uppercase leading-none">
                                        Selecione
                                    </span>
                                )}
                            </label>
                            <select
                                name="operadoraOrigem"
                                value={formData.operadoraOrigem}
                                onChange={handleFormChange}
                                className="w-full bg-white dark:bg-neutral-900 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-blue-500 outline-none text-sm font-bold"
                            >
                                <option className="bg-white dark:bg-neutral-900 text-neutral-500" value="">Selecione a operadora...</option>
                                {['TIM', 'VIVO', 'CORREIOS', 'NUCEL', 'INTER', 'SURF'].map(op => (
                                    <option className="bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100" key={op} value={op}>{op}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* 3º PASSO (APARELHO): SEGURO DO APARELHO */}
                    {showStepSeguroAparelho && (
                        <div key="step-seguro-aparelho" className={getStepCardClass(!formData.seguroOption)}>
                            <label className="text-xs font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-wider flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 whitespace-nowrap">
                                    {renderStepBadge(stepSeguroNum, Boolean(formData.seguroOption))}
                                    <span>Seguro do Aparelho <span className="text-[#E3000F]">*</span></span>
                                </span>
                                {!formData.seguroOption && (
                                    <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[9px] font-black px-2 py-0.5 rounded bg-[#E3000F] text-white uppercase leading-none">
                                        Selecione
                                    </span>
                                )}
                            </label>
                            <select
                                name="seguroOption"
                                value={formData.seguroOption}
                                onChange={handleFormChange}
                                className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-semibold text-blue-600 dark:text-blue-400"
                            >
                                <option className="bg-white dark:bg-neutral-900 text-neutral-500" value="">Selecione (Com ou Sem Seguro)...</option>
                                <option className="bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200" value="SEM_SEGURO">Sem Seguro</option>
                                {safeSeguroOptions.map(o => (
                                    <option className="bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100" key={o.label} value={o.label}>
                                        {o.valorComissionavel !== undefined ? `${o.label} (Comiss.: ${applyCurrencyMask(o.valorComissionavel)})` : o.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* CONTRATO RESIDENCIAL (Venda Individual) */}
                    {!isCombo && showStepContrato && (
                        <div key="step-contrato" className={getStepCardClass(!stepContratoDone)}>
                            <label className="text-xs font-bold uppercase tracking-wider flex items-center justify-between gap-2 text-neutral-700 dark:text-neutral-200">
                                <span className="flex items-center gap-1.5 whitespace-nowrap">
                                    {renderStepBadge(stepContratoNum, stepContratoDone)}
                                    <span>Contrato Residencial <span className="text-[#E3000F]">*</span></span>
                                </span>
                                {!stepContratoDone && (
                                    <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[9px] font-black px-2 py-0.5 rounded bg-[#E3000F] text-white uppercase leading-none">
                                        Digite
                                    </span>
                                )}
                            </label>
                            <input
                                type="text"
                                name="contrato"
                                value={formData.contrato}
                                onChange={handleFormChange}
                                placeholder="Ex: 000/000000000"
                                className="w-full px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-mono border bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100"
                            />
                        </div>
                    )}

                    {/* DATA DE INSTALAÇÃO (UR) + AGENDAMENTO PROGRESSIVO */}
                    {showStepInstalacao && (
                        <div key="step-instalacao" className={getStepCardClass(!stepInstalacaoDone, 'bg-blue-50/40 dark:bg-blue-950/20')}>
                            <div className="flex items-center justify-between gap-2">
                                <label className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 flex items-center gap-1.5 whitespace-nowrap">
                                    {renderStepBadge(stepInstalacaoNum, stepInstalacaoDone)}
                                    <Calendar size={12} />
                                    <span>Instalação (UR) <span className="text-[#E3000F]">*</span></span>
                                </label>
                                {isCurrentProdTv && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFormData(prev => {
                                                const nextBaixa = !prev.baixaImediata;
                                                return {
                                                    ...prev,
                                                    baixaImediata: nextBaixa,
                                                    dataInstalacao: nextBaixa ? (prev.data || getTodaySP()) : prev.dataInstalacao,
                                                    agendamento: nextBaixa ? '' : prev.agendamento
                                                };
                                            });
                                        }}
                                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 ${
                                            formData.baixaImediata
                                                ? 'bg-emerald-600 text-white shadow-sm'
                                                : 'bg-white dark:bg-neutral-800 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 hover:bg-emerald-50'
                                        }`}
                                        title="Sobe o contrato de TV como CONECTADO na UR (Baixa Imediata)"
                                    >
                                        {formData.baixaImediata && <Check size={10} />}
                                        <span>BAIXA IMEDIATA</span>
                                    </button>
                                )}
                            </div>
                            <input
                                type="date"
                                name="dataInstalacao"
                                required
                                value={formData.dataInstalacao || ''}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setFormData(prev => ({ ...prev, dataInstalacao: val }));
                                }}
                                className="w-full px-3 py-2 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-semibold border bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 cursor-pointer"
                            />
                            {showStepAgendamento && (
                                <div className="pt-1.5 space-y-1 animate-fade-in">
                                    <label className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 flex items-center gap-1 whitespace-nowrap">
                                        <Clock size={12} /> Horário Agendado <span className="text-[#E3000F]">*</span>
                                    </label>
                                    <select
                                        name="agendamento"
                                        required
                                        value={formData.agendamento || ''}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setFormData(prev => ({ ...prev, agendamento: val }));
                                        }}
                                        className="w-full px-3 py-2 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-semibold border bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 cursor-pointer"
                                    >
                                        <option value="" className="bg-white dark:bg-neutral-900">Selecione o horário...</option>
                                        {AGENDAMENTO_HORARIOS.map(h => (
                                            <option key={h} value={h} className="bg-white dark:bg-neutral-900">{h}</option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>
                    )}

                    {/* M-PLAY (Móvel e Residencial) */}
                    {showStepMplay && (
                        <div key="step-mplay" className={getStepCardClass(!formData.mplay)}>
                            <label className="text-xs font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-wider flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 whitespace-nowrap">
                                    {renderStepBadge(stepMplayNum, Boolean(formData.mplay))}
                                    <span>M-Play <span className="text-[#E3000F]">*</span></span>
                                </span>
                                {!formData.mplay && (
                                    <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[9px] font-black px-2 py-0.5 rounded bg-[#E3000F] text-white uppercase leading-none">
                                        Selecione
                                    </span>
                                )}
                            </label>
                            <select
                                name="mplay"
                                value={formData.mplay}
                                onChange={handleFormChange}
                                className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-semibold"
                            >
                                <option className="bg-white dark:bg-neutral-900" value="">Selecione...</option>
                                <option className="bg-white dark:bg-neutral-900" value="SIM">SIM</option>
                                <option className="bg-white dark:bg-neutral-900" value="NÃO">NÃO</option>
                            </select>
                        </div>
                    )}

                    {/* QUANTIDADE (liberado ao concluir as opções do produto) */}
                    {showStepFinalFields && (
                        <div key="step-qtda" className={getStepCardClass(false)}>
                            <label className="text-xs font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap">
                                {renderStepBadge(stepQtdaNum, Number(formData.qtda) >= 1)}
                                <span>Qtda <span className="text-[#E3000F]">*</span></span>
                            </label>
                            <input
                                type="number"
                                min="1"
                                name="qtda"
                                value={formData.qtda}
                                onChange={handleFormChange}
                                className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-semibold"
                            />
                        </div>
                    )}

                    {/* CELULAR DO CLIENTE (Individual: obrigatório | Combo: opcional por linha Móvel) */}
                    {showStepFinalFields && (!isCombo || isMovel) && (
                        <div key="step-celular" className={getStepCardClass(!isCombo && celularDigitsCount < 10)}>
                            <label className="text-xs font-bold uppercase tracking-wider flex items-center justify-between gap-2 text-neutral-700 dark:text-neutral-200">
                                <span className="flex items-center gap-1.5 whitespace-nowrap">
                                    {renderStepBadge(stepCelularNum, isCombo ? (celularDigitsCount >= 10 || Boolean(comboGlobal.celular)) : celularDigitsCount >= 10)}
                                    <span>
                                        {isCombo ? 'Celular da Linha' : 'Celular (Cliente)'}
                                        {!isCombo && <span className="text-[#E3000F]"> *</span>}
                                    </span>
                                </span>
                                {!isCombo && celularDigitsCount < 10 && (
                                    <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[9px] font-black px-2 py-0.5 rounded bg-[#E3000F] text-white uppercase leading-none">
                                        Obrigatório
                                    </span>
                                )}
                            </label>
                            <input
                                type="tel"
                                name="celular"
                                required={!isCombo}
                                value={formData.celular}
                                onChange={handleFormChange}
                                placeholder="(XX) XXXXX-XXXX"
                                maxLength={15}
                                className="w-full px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-medium border bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100"
                            />
                        </div>
                    )}
                </div>

                {/* Faixa orientadora do passo atual */}
                <div
                    className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors ${
                        statusInfo.ready
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-neutral-50 dark:bg-neutral-800/70 border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                    }`}
                >
                    {statusInfo.ready ? (
                        <Check size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                        <ArrowRight size={15} className="text-[#E3000F] shrink-0" />
                    )}
                    <span>{statusInfo.text}</span>
                </div>
            </div>
        );
    };

    return (
        <>
            <div className="bg-white dark:bg-neutral-900 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-800 overflow-hidden flex flex-col md:h-full animate-fade-in transition-colors print:hidden">
                <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex flex-col md:flex-row gap-3 justify-between items-start md:items-center bg-white dark:bg-neutral-900 shrink-0">
                    <h2
                        onDoubleClick={() => setIsOptionsCollapsed(!isOptionsCollapsed)}
                        className="font-semibold text-neutral-800 dark:text-neutral-100 flex items-center flex-wrap gap-2 cursor-pointer select-none hover:text-[#E3000F] transition-colors"
                        title="Duplo clique para expandir/recolher as opções"
                    >
                        Registro de Vendas Diárias
                        <span className="bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 text-xs px-2 py-0.5 rounded-full font-normal">{filteredSales.length} registros</span>
                        {!canViewAllSales ? (
                            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1" title="Sigilo individual: somente você e a gestão visualizam suas vendas">
                                <Lock size={10} className="text-[#E3000F]" /> Minhas Vendas
                            </span>
                        ) : (
                            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-[#E3000F]/10 text-[#E3000F] border border-[#E3000F]/20">
                                Visão da Gestão
                            </span>
                        )}
                    </h2>
                    {!isOptionsCollapsed && (
                        <div className="flex flex-col sm:flex-row flex-wrap gap-2 items-center w-full md:w-auto animate-fade-in">
                            <div className="relative w-full sm:w-auto">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
                                <input
                                    type="text"
                                    placeholder={canViewAllSales ? "Buscar Vendedor, Produto, Celular, Contrato..." : "Buscar Produto, Celular, Contrato, Operadora..."}
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full sm:w-56 pl-9 pr-4 py-1.5 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 rounded-lg text-sm outline-none focus:border-[#E3000F] focus:ring-1 focus:ring-[#E3000F] transition-all"
                                />
                            </div>
                            <div className="flex items-center gap-2 w-full sm:w-auto bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 px-3 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors cursor-pointer">
                                <Calendar size={16} className="text-neutral-500 shrink-0" />
                                <div className="flex items-center gap-1 sm:gap-2 w-full">
                                    <input
                                        type="date"
                                        value={filterDate}
                                        max={getTodaySP()}
                                        onChange={(e) => setFilterDate(e.target.value)}
                                        className="text-sm text-neutral-700 dark:text-neutral-300 outline-none bg-transparent font-medium cursor-pointer w-full"
                                        title="Data Inicial"
                                    />
                                    <span className="text-neutral-400 text-[10px] font-bold uppercase">Até</span>
                                    <input
                                        type="date"
                                        value={filterDateEnd}
                                        max={getTodaySP()}
                                        onChange={(e) => setFilterDateEnd(e.target.value)}
                                        className="text-sm text-neutral-700 dark:text-neutral-300 outline-none bg-transparent font-medium cursor-pointer w-full"
                                        title="Data Final (Opcional)"
                                    />
                                </div>
                            </div>
                            <div className="flex gap-2 w-full sm:w-auto">
                                {/* Input Oculto e Botões de Importar/Exportar (Apenas Gerente) */}
                                {globalUser?.role === 'GERENTE' && (
                                    <>
                                        <input type="file" accept=".xlsx, .xls" style={{ display: 'none' }} ref={fileInputRef} onChange={handleFileUpload} />
                                        <button onClick={handleDownloadTemplate} className="flex-1 sm:flex-none px-4 py-2 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-sm font-medium rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors shadow-sm justify-center flex items-center whitespace-nowrap gap-1" title="Baixar Planilha Modelo"><FileDown size={16} /> Modelo</button>
                                        <button onClick={handleImportExcelClick} className="flex-1 sm:flex-none px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors shadow-sm shadow-blue-700/30 justify-center flex items-center whitespace-nowrap gap-1"><Upload size={16} /> Importar</button>
                                        <button onClick={handleExportExcel} className="flex-1 sm:flex-none px-4 py-2 bg-[#107c41] text-white text-sm font-medium rounded-lg hover:bg-[#0c5e31] transition-colors shadow-sm shadow-green-700/30 justify-center flex items-center whitespace-nowrap gap-1">Exportar</button>
                                    </>
                                )}
                                {/* <button onClick={() => setContractSale({})} className="flex-1 sm:flex-none px-4 py-2 bg-orange-600 text-white text-sm font-medium rounded-lg hover:bg-orange-700 transition-colors shadow-sm shadow-orange-500/30 flex items-center justify-center gap-1 whitespace-nowrap"><FileText size={16} /> Gerar Contrato</button> */}
                                <button onClick={openNovaVendaModal} className="flex-1 sm:flex-none px-4 py-2 bg-[#E3000F] text-white text-sm font-medium rounded-lg hover:bg-red-700 transition-colors shadow-sm shadow-red-500/30 flex items-center justify-center gap-1 whitespace-nowrap"><Plus size={16} /> Nova Venda</button>
                            </div>
                        </div>
                    )}
                </div>
                <div className="overflow-x-auto md:overflow-auto flex-1 w-full max-w-full min-w-0 touch-auto custom-scrollbar">
                    <table className="w-full text-sm text-left whitespace-nowrap">
                        <thead className="text-xs text-neutral-500 dark:text-neutral-400 uppercase bg-neutral-50/80 dark:bg-neutral-800/80 sticky top-0 border-b border-neutral-200 dark:border-neutral-800 z-10">
                            <tr><th className="px-6 py-4 font-medium tracking-wider">Vendedor</th><th className="px-6 py-4 font-medium tracking-wider">Data</th><th className="px-6 py-4 font-medium tracking-wider">Produto</th><th className="px-6 py-4 font-medium tracking-wider">Tipo</th><th className="px-6 py-4 font-medium tracking-wider text-center">Qtda</th><th className="px-6 py-4 font-medium tracking-wider">Portabilidade</th><th className="px-6 py-4 font-medium tracking-wider text-center">Operação</th><th className="px-6 py-4 font-medium tracking-wider">Receita (R$)</th><th className="px-6 py-4 font-medium tracking-wider">Celular / Contrato</th><th className="px-6 py-4 font-medium tracking-wider">M-Play</th><th className="px-6 py-4 font-medium tracking-wider text-center">Adicional</th><th className="px-6 py-4 font-medium tracking-wider text-center">Ações</th></tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                            {filteredSales.map((sale, index) => (
                                <tr key={sale.id || index} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/50 transition-colors group cursor-pointer">
                                    <td className="px-6 py-3 font-medium text-neutral-800 dark:text-neutral-200">{getFirstName(sale.vendedor)}</td>
                                    <td className="px-6 py-3 text-neutral-500 dark:text-neutral-400">{typeof sale.data === 'string' && sale.data.includes('-') ? new Date(sale.data.slice(0, 10) + 'T12:00:00').toLocaleDateString('pt-BR') : sale.data}</td>
                                    <td className="px-6 py-3 text-neutral-700 dark:text-neutral-300 font-medium">{sale.produto}</td>
                                    <td className="px-6 py-3"><span className="bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">{sale.combo}</span></td>
                                    <td className="px-6 py-3 text-center"><span className="bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 px-2 py-1 rounded-md text-xs">{sale.qtda}</span></td>
                                    <td className="px-6 py-3">
                                        {sale.portabilidade === 'SIM' ? (
                                            <div className="flex flex-col items-center justify-center gap-1">
                                                <span className="px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400">SIM</span>
                                                {sale.operadoraOrigem && <span className="text-[9px] text-neutral-500 dark:text-neutral-400 font-bold leading-none">{sale.operadoraOrigem}</span>}
                                            </div>
                                        ) : (
                                            <span className="px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 flex w-fit mx-auto">NÃO</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-3 text-center"><span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${sale.tipoOperacao === 'ATIVAÇÃO' ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400' : sale.tipoOperacao === 'MIGRAÇÃO' ? 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400' : sale.tipoOperacao === 'UPGRADE' ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400' : 'text-neutral-400'}`}>{sale.tipoOperacao || '-'}</span></td>
                                    <td className="px-6 py-3 font-medium text-neutral-800 dark:text-neutral-200">{applyCurrencyMask(sale.receita)}</td>
                                    <td className="px-6 py-3 font-mono text-xs">
                                        {(sale.celular || (sale.contrato && sale.contrato !== '-')) ? (
                                            <div className="flex flex-col gap-1">
                                                {sale.celular && (
                                                    <span className="text-neutral-800 dark:text-neutral-200 font-semibold flex items-center gap-1.5">
                                                        <span className="text-[#E3000F] font-bold text-[10px] bg-red-50 dark:bg-red-900/20 px-1.5 py-0.5 rounded">CEL</span>
                                                        {sale.celular}
                                                    </span>
                                                )}
                                                {(sale.contrato && sale.contrato !== '-') && (
                                                    <span className="text-neutral-600 dark:text-neutral-300 text-[11px] flex items-center gap-1.5">
                                                        <span className="text-neutral-500 font-bold text-[9.5px] bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">CTR</span>
                                                        {sale.contrato}
                                                    </span>
                                                )}
                                            </div>
                                        ) : (
                                            <span className="text-neutral-300 dark:text-neutral-600">-</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-3"><span className={`flex items-center gap-1.5 text-xs font-medium ${sale.mplay === 'SIM' ? 'text-[#E3000F]' : 'text-neutral-400 dark:text-neutral-500'}`}>{sale.mplay === 'SIM' ? <MonitorPlay size={14} /> : <div className="w-3.5 h-3.5 rounded-full border border-neutral-300 dark:border-neutral-600"></div>}{sale.mplay}</span></td>
                                    <td className="px-6 py-3 text-center">
                                        {(Array.isArray(sale.adicionais) && sale.adicionais.length > 0) || sale.sistemaSolar === 'SIM' ? (
                                            <div className="flex justify-center gap-1.5 flex-wrap">
                                                {sale.sistemaSolar === 'SIM' && (
                                                    <span className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider whitespace-nowrap inline-flex items-center gap-1" title="Venda realizada pelo sistema SOLAR">
                                                        <Sun size={10} /> SOLAR
                                                    </span>
                                                )}
                                                {(Array.isArray(sale.adicionais) ? sale.adicionais : []).map(ad => (
                                                    <span key={ad} className="bg-[#E3000F]/10 text-[#E3000F] px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">{ad}</span>
                                                ))}
                                            </div>
                                        ) : <span className="text-neutral-300 text-xs">-</span>}
                                    </td>
                                    <td className="px-6 py-3 text-center">
                                        {(canViewAllSales || belongsToLoggedSeller(sale)) ? (
                                            <div className="flex items-center justify-center gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                                                <button onClick={(e) => { e.stopPropagation(); handleEditSale(sale); }} className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors" title="Editar Venda"><Edit3 size={16} /></button>
                                                <button onClick={(e) => { e.stopPropagation(); handleDeleteSale(sale.id); }} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors" title="Excluir Venda"><Trash2 size={16} /></button>
                                            </div>
                                        ) : (
                                            <span className="text-neutral-300 dark:text-neutral-600"><Lock size={14} className="mx-auto" /></span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="p-4 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/50 text-xs text-neutral-500 dark:text-neutral-400 flex flex-col sm:flex-row gap-2 justify-between items-center shrink-0">
                    <span>Mostrando 1 a {filteredSales.length} de {filteredSales.length} registros</span>
                    <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 md:gap-4 font-bold uppercase tracking-wider text-[10px] md:text-xs">
                        {summaryCount.pos > 0 && <span>PÓS: <span className="text-neutral-800 dark:text-neutral-200">{summaryCount.pos}</span></span>}
                        {summaryCount.ctrl > 0 && <span>CTRL: <span className="text-neutral-800 dark:text-neutral-200">{summaryCount.ctrl}</span></span>}
                        {summaryCount.upg > 0 && <span>UPG: <span className="text-neutral-800 dark:text-neutral-200">{summaryCount.upg}</span></span>}
                        {summaryCount.apa > 0 && <span>APA: <span className="text-neutral-800 dark:text-neutral-200">{summaryCount.apa}</span></span>}
                        {summaryCount.ace > 0 && <span>ACE: <span className="text-neutral-800 dark:text-neutral-200">{summaryCount.ace}</span></span>}
                        {summaryCount.fib > 0 && <span>FIB: <span className="text-neutral-800 dark:text-neutral-200">{summaryCount.fib}</span></span>}
                        {summaryCount.tv > 0 && <span>TV: <span className="text-neutral-800 dark:text-neutral-200">{summaryCount.tv}</span></span>}
                        {summaryCount.seg > 0 && <span>SG: <span className="text-neutral-800 dark:text-neutral-200">{summaryCount.seg}</span></span>}
                        {summaryCount.mplay > 0 && <span>MPLAY: <span className="text-neutral-800 dark:text-neutral-200">{summaryCount.mplay}</span></span>}
                        {summaryCount.receita > 0 && <span>RECEITA: <span className="text-neutral-800 dark:text-neutral-200">{applyCurrencyMask(summaryCount.receita)}</span></span>}
                    </div>
                </div>
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-4 no-print">
                    <div className="flex min-h-full items-center justify-center">
                        <div className={`bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl w-full ${!editingId && !formData.sistemaSolar ? 'max-w-lg' : (!editingId && vendaMode === 'COMBO' ? 'max-w-6xl' : 'max-w-4xl')} animate-fade-in transition-all duration-300`}>
                            <div className="sticky top-0 bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 z-10 rounded-t-2xl flex flex-col">
                                <div className="p-6 flex justify-between items-center gap-3">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2.5 flex-wrap">
                                            <h2 className="text-xl font-bold text-neutral-800 dark:text-neutral-100">{editingId ? 'Editar Venda' : 'Registrar Nova Venda'}</h2>
                                            {(formData.sistemaSolar || editingId) && (
                                                <button
                                                    type="button"
                                                    onClick={() => setFormData(prev => ({ ...prev, sistemaSolar: prev.sistemaSolar === 'SIM' ? 'NÃO' : 'SIM' }))}
                                                    title="Clique para alternar Sistema SOLAR (SIM / NÃO)"
                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border transition-colors ${
                                                        formData.sistemaSolar === 'SIM'
                                                            ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700 hover:bg-amber-100'
                                                            : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-200'
                                                    }`}
                                                >
                                                    <Sun size={12} />
                                                    SOLAR: {formData.sistemaSolar || 'NÃO'}
                                                </button>
                                            )}
                                        </div>
                                        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">Regras automáticas e cálculos de comissão ativados.</p>
                                    </div>
                                    <button onClick={() => setIsModalOpen(false)} className="w-8 h-8 flex items-center justify-center bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-400 rounded-full transition-colors shrink-0"><X size={18} /></button>
                                </div>
                                {!editingId && formData.sistemaSolar && (
                                    <div className="flex gap-6 px-6 pt-0">
                                        <button type="button" onClick={() => { setVendaMode('INDIVIDUAL'); setFormError(''); }} className={`pb-3 text-sm font-bold uppercase tracking-wider border-b-2 transition-colors ${vendaMode === 'INDIVIDUAL' ? 'border-[#E3000F] text-[#E3000F]' : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'}`}>Venda Individual</button>
                                        <button type="button" onClick={() => { setVendaMode('COMBO'); setFormError(''); }} className={`pb-3 text-sm font-bold uppercase tracking-wider border-b-2 transition-colors ${vendaMode === 'COMBO' ? 'border-[#E3000F] text-[#E3000F]' : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'}`}>Venda Conjunta</button>
                                    </div>
                                )}
                            </div>

                            {!editingId && !formData.sistemaSolar ? (
                                <div className="p-6 sm:p-8 flex flex-col items-center text-center animate-fade-in">
                                    <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-900/25 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center text-amber-500 mb-4 shadow-sm">
                                        <Sun size={32} />
                                    </div>
                                    <span className="text-[11px] font-black uppercase tracking-widest text-[#E3000F] mb-1.5">Antes de começar</span>
                                    <h3 className="text-lg sm:text-xl font-extrabold text-neutral-900 dark:text-neutral-100">
                                        Venda realizada por sistema SOLAR?
                                    </h3>
                                    <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1.5 max-w-sm">
                                        Selecione uma opção para prosseguir para o lançamento da venda.
                                    </p>
                                    <div className="grid grid-cols-2 gap-3 sm:gap-4 w-full mt-6">
                                        <button
                                            type="button"
                                            onClick={() => setFormData(prev => ({ ...prev, sistemaSolar: 'SIM' }))}
                                            className="py-4 px-5 rounded-2xl border-2 border-amber-400/70 bg-amber-50/80 dark:bg-amber-900/20 hover:bg-amber-500 hover:border-amber-500 hover:text-white text-amber-700 dark:text-amber-300 font-black text-base uppercase tracking-wider transition-all shadow-sm hover:shadow-md flex items-center justify-center gap-2 group"
                                        >
                                            <Sun size={18} className="group-hover:scale-110 transition-transform" />
                                            SIM
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFormData(prev => ({ ...prev, sistemaSolar: 'NÃO' }))}
                                            className="py-4 px-5 rounded-2xl border-2 border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/70 hover:bg-neutral-800 hover:border-neutral-800 dark:hover:bg-neutral-700 hover:text-white text-neutral-700 dark:text-neutral-200 font-black text-base uppercase tracking-wider transition-all shadow-sm hover:shadow-md flex items-center justify-center gap-2"
                                        >
                                            NÃO
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="mt-5 text-xs font-bold text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors"
                                    >
                                        Cancelar
                                    </button>
                                </div>
                            ) : vendaMode === 'INDIVIDUAL' || editingId ? (
                                <form onSubmit={handleSubmitSale} className="p-4 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                                    {formError && (
                                        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-[#E3000F] px-4 py-3 rounded-lg flex items-center gap-3 text-sm font-medium animate-fade-in">
                                            <AlertCircle size={18} className="shrink-0" />
                                            {formError}
                                        </div>
                                    )}

                                    {renderIdentificationAndCategoryHeader(false)}
                                    {renderGuidedProductSteps('INDIVIDUAL')}

                                    {showStepAdicionaisIndividual && (
                                        <div className="pt-5 border-t border-neutral-100 dark:border-neutral-800 animate-fade-in">
                                            <label className="text-sm font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-2 mb-3">
                                                <Briefcase size={16} className="text-[#E3000F]" /> A Venda possui algum programa adicional?
                                            </label>
                                            <div className="flex flex-wrap gap-3">
                                                <label className={`flex items-center gap-3 px-5 py-2.5 border rounded-xl cursor-pointer transition-all ${formData.adicionais.length === 0 ? 'border-[#E3000F] bg-red-50 dark:bg-[#E3000F]/10 text-[#E3000F]' : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 text-neutral-600 dark:text-neutral-400'}`}>
                                                    <input type="checkbox" checked={formData.adicionais.length === 0} onChange={() => handleAdicionalToggle('NENHUM')} className="hidden" />
                                                    <div className={`w-4 h-4 rounded flex items-center justify-center ${formData.adicionais.length === 0 ? 'bg-[#E3000F] border-[#E3000F]' : 'border-2 border-neutral-300 dark:border-neutral-600'}`}>
                                                        {formData.adicionais.length === 0 && <Check size={12} className="text-white" />}
                                                    </div>
                                                    <span className="text-sm font-bold tracking-wide">NENHUM</span>
                                                </label>
                                                {['TROCAFY', 'CLARO UP'].map((op) => (
                                                    <label key={op} className={`flex items-center gap-3 px-5 py-2.5 border rounded-xl cursor-pointer transition-all ${formData.adicionais.includes(op) ? 'border-[#E3000F] bg-red-50 dark:bg-[#E3000F]/10 text-[#E3000F]' : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 text-neutral-600 dark:text-neutral-400'}`}>
                                                        <input type="checkbox" checked={formData.adicionais.includes(op)} onChange={() => handleAdicionalToggle(op)} className="hidden" />
                                                        <div className={`w-4 h-4 rounded flex items-center justify-center ${formData.adicionais.includes(op) ? 'bg-[#E3000F] border-[#E3000F]' : 'border-2 border-neutral-300 dark:border-neutral-600'}`}>
                                                            {formData.adicionais.includes(op) && <Check size={12} className="text-white" />}
                                                        </div>
                                                        <span className="text-sm font-bold tracking-wide">{op}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <div className="pt-5 flex flex-col-reverse sm:flex-row justify-end gap-3 border-t border-neutral-100 dark:border-neutral-800">
                                        <button type="button" onClick={() => setIsModalOpen(false)} className="w-full sm:w-auto px-6 py-2.5 border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 font-medium rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
                                            Cancelar
                                        </button>
                                        <button
                                            type="submit"
                                            className={`w-full sm:w-auto px-8 py-2.5 font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${
                                                showStepAdicionaisIndividual
                                                    ? 'bg-[#E3000F] text-white hover:bg-red-700 shadow-lg shadow-red-500/30'
                                                    : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 hover:bg-neutral-300 dark:hover:bg-neutral-700'
                                            }`}
                                        >
                                            {editingId ? 'Salvar Alterações' : 'Confirmar Venda'}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-12 max-h-[75vh] overflow-y-auto overflow-x-hidden scrollbar-thin">
                                    <div className="lg:col-span-7 min-w-0 overflow-x-hidden flex flex-col border-b lg:border-b-0 lg:border-r border-neutral-100 dark:border-neutral-800">
                                        <div className="flex-1 p-4 sm:p-6 space-y-5 min-w-0">
                                            {formError && (
                                                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-[#E3000F] px-4 py-3 rounded-lg flex items-center gap-3 text-sm font-medium animate-fade-in">
                                                    <AlertCircle size={18} className="shrink-0" />
                                                    {formError}
                                                </div>
                                            )}

                                            {renderIdentificationAndCategoryHeader(true)}
                                            {renderGuidedProductSteps('COMBO')}
                                        </div>

                                        <div className="p-4 sm:px-6 sm:pb-6 border-t border-neutral-100 dark:border-neutral-800 shrink-0 bg-white dark:bg-neutral-900">
                                            <div className="flex justify-end">
                                                <button
                                                    type="button"
                                                    onClick={handleAddComboItem}
                                                    className={`w-full sm:w-auto px-6 py-3 font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 text-sm ${
                                                        showStepFinalFields
                                                            ? 'bg-[#E3000F] hover:bg-red-700 text-white shadow-lg shadow-red-500/25'
                                                            : 'bg-neutral-900 dark:bg-neutral-800 text-white hover:bg-black'
                                                    }`}
                                                >
                                                    <Plus size={16} /> Adicionar Produto ao Combo
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="lg:col-span-5 min-w-0 overflow-x-hidden bg-neutral-50 dark:bg-neutral-800/50 p-4 sm:p-6 flex flex-col">
                                        <div className="flex items-center justify-between mb-4 shrink-0">
                                            <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wide">
                                                Resumo do Combo
                                            </h3>
                                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-neutral-200/80 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                                                {comboItems.length} item(ns)
                                            </span>
                                        </div>

                                        <div className="flex-1 space-y-3 mb-4 min-h-[150px] max-h-[260px] overflow-y-auto pr-1 scrollbar-thin">
                                            {comboItems.length === 0 ? (
                                                <div className="text-center text-neutral-400 py-10 px-4 border-2 border-dashed border-neutral-200 dark:border-neutral-700 rounded-xl flex flex-col items-center justify-center gap-2">
                                                    <Briefcase size={24} className="opacity-50" />
                                                    <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400">Nenhum produto adicionado ainda.</span>
                                                    <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                                                        Siga o passo a passo ao lado e adicione o 1º item para liberar a finalização do combo.
                                                    </span>
                                                </div>
                                            ) : (
                                                comboItems.map((item, idx) => (
                                                    <div key={idx} className="bg-white dark:bg-neutral-900 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 flex justify-between items-center shadow-sm relative overflow-hidden group animate-fade-in">
                                                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#E3000F]"></div>
                                                        <div className="flex flex-col pl-2">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                                                                    {item.qtda}x {item.produtoBase || item.produto} {item.subOption && `(${item.subOption})`}
                                                                </span>
                                                                {item.seguroOption && (
                                                                    <span className="px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-700 dark:text-blue-400 text-[9px] font-black uppercase">
                                                                        + {item.seguroOption}
                                                                    </span>
                                                                )}
                                                                {item.baixaImediata && (
                                                                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[9px] font-black uppercase">
                                                                        Baixa Imediata
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <span className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                                                                {item.combo} {item.tipoOperacao ? `• ${item.tipoOperacao}` : ''} {item.celular ? `• Cel: ${item.celular}` : ''}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            <span className="text-xs font-black text-green-600 dark:text-green-500">{item.receita}</span>
                                                            <button type="button" onClick={() => removeComboItem(idx)} className="text-red-500 hover:text-red-700 p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>

                                        {comboItems.length > 0 ? (
                                            <>
                                                <div className="space-y-4 pt-4 border-t border-neutral-200 dark:border-neutral-700 shrink-0 animate-fade-in">
                                                    {(() => {
                                                        const hasResidential = comboItems.some(i => isResidencialProduct(i.produtoBase || i.produto));
                                                        const allItemsHaveOwnCelular = comboItems.length > 0 && comboItems.every(i => String(i.celular || '').replace(/\D/g, '').length >= 10);
                                                        return (
                                                            <div className="space-y-3">
                                                                {!allItemsHaveOwnCelular ? (
                                                                    <div className="space-y-1.5 relative">
                                                                        <label className="text-xs font-bold uppercase tracking-wider flex justify-between text-neutral-600 dark:text-neutral-300">
                                                                            <span>Número de Celular (Cliente) <span className="text-[#E3000F]">*</span></span>
                                                                        </label>
                                                                        <input
                                                                            type="tel"
                                                                            required
                                                                            value={comboGlobal.celular}
                                                                            onChange={e => setComboGlobal({ ...comboGlobal, celular: applyPhoneMask(e.target.value) })}
                                                                            placeholder="(XX) XXXXX-XXXX"
                                                                            maxLength={15}
                                                                            className="w-full px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-medium border bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100"
                                                                        />
                                                                    </div>
                                                                ) : (
                                                                    <div className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                                                                        <Check size={13} /> Celular informado em cada linha móvel do combo.
                                                                    </div>
                                                                )}
                                                                {hasResidential && (
                                                                    <div className="space-y-1.5 relative">
                                                                        <label className="text-xs font-bold uppercase tracking-wider flex justify-between text-neutral-600 dark:text-neutral-300">
                                                                            <span>Contrato Residencial <span className="text-[#E3000F]">*</span></span>
                                                                        </label>
                                                                        <input
                                                                            type="text"
                                                                            value={comboGlobal.contrato}
                                                                            onChange={e => setComboGlobal({ ...comboGlobal, contrato: applyContratoMask(e.target.value) })}
                                                                            placeholder="Ex: 000/000000000"
                                                                            className="w-full px-3 py-2.5 rounded-lg focus:ring-1 focus:ring-[#E3000F] outline-none text-sm font-mono border bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100"
                                                                        />
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })()}

                                                    <div className="pt-2">
                                                        <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider flex items-center gap-2 mb-3">
                                                            <Briefcase size={14} className="text-[#E3000F]" /> Venda Adicional: (Titular do Combo)
                                                        </label>
                                                        <div className="flex flex-wrap gap-2">
                                                            <label className={`flex items-center gap-2 px-3 py-2 border rounded-lg cursor-pointer transition-all ${comboGlobal.adicionais.length === 0 ? 'border-[#E3000F] bg-red-50 dark:bg-red-900/20 text-[#E3000F]' : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400'}`}>
                                                                <input type="checkbox" checked={comboGlobal.adicionais.length === 0} onChange={() => handleGlobalAdicionalToggle('NENHUM')} className="hidden" />
                                                                <div className={`w-3 h-3 rounded flex items-center justify-center ${comboGlobal.adicionais.length === 0 ? 'bg-[#E3000F] border-[#E3000F]' : 'border border-neutral-300 dark:border-neutral-600'}`}>
                                                                    {comboGlobal.adicionais.length === 0 && <Check size={10} className="text-white" />}
                                                                </div>
                                                                <span className="text-[10px] font-bold tracking-wide">NENHUM</span>
                                                            </label>
                                                            {['TROCAFY', 'CLARO UP'].map((op) => (
                                                                <label key={op} className={`flex items-center gap-2 px-3 py-2 border rounded-lg cursor-pointer transition-all ${comboGlobal.adicionais.includes(op) ? 'border-[#E3000F] bg-red-50 dark:bg-red-900/20 text-[#E3000F]' : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400'}`}>
                                                                    <input type="checkbox" checked={comboGlobal.adicionais.includes(op)} onChange={() => handleGlobalAdicionalToggle(op)} className="hidden" />
                                                                    <div className={`w-3 h-3 rounded flex items-center justify-center ${comboGlobal.adicionais.includes(op) ? 'bg-[#E3000F] border-[#E3000F]' : 'border border-neutral-300 dark:border-neutral-600'}`}>
                                                                        {comboGlobal.adicionais.includes(op) && <Check size={10} className="text-white" />}
                                                                    </div>
                                                                    <span className="text-[10px] font-bold tracking-wide">{op}</span>
                                                                </label>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="pt-5 mt-5 border-t border-neutral-200 dark:border-neutral-700 flex flex-col gap-2.5 shrink-0 animate-fade-in">
                                                    <button type="button" onClick={handleSubmitCombo} className="w-full py-3 bg-[#E3000F] text-white font-bold rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-500/30 flex items-center justify-center gap-2 text-sm">
                                                        Confirmar Venda Combo
                                                    </button>
                                                    <button type="button" onClick={() => setIsModalOpen(false)} className="w-full py-2 text-sm text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200 font-bold transition-colors">
                                                        Cancelar
                                                    </button>
                                                </div>
                                            </>
                                        ) : (
                                            <div className="pt-4 mt-auto border-t border-neutral-200 dark:border-neutral-700 shrink-0">
                                                <button type="button" onClick={() => setIsModalOpen(false)} className="w-full py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200 font-bold transition-colors bg-white dark:bg-neutral-900">
                                                    Cancelar
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {contractSale && (
                <ClaroContractForm sale={contractSale} onClose={() => setContractSale(null)} />
            )}
        </>
    );
};