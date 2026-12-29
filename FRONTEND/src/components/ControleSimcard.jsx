import React, { useState, useEffect, useRef } from 'react';
import { getFirstName } from '../utils/nameFormatter.js';
import { Lock, Unlock, FileSpreadsheet, Trash2, X, Copy, Check, CreditCard, Smartphone, Tv, ShieldCheck, Search, KeyRound, UserPlus, Users, Plus, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { applyDateShortMask, applyCpfCnpjMask, applyCurrencyMask, getTodaySP } from '../utils/masks';
import { API_URL } from '../services/api.js';
import { SimCardIcon } from './SimCardIcon.jsx';

const getTodayShortSP = () => {
    const today = getTodaySP(); // YYYY-MM-DD
    if (!today) return '';
    const [yyyy, mm, dd] = today.split('-');
    if (yyyy && mm && dd) return `${dd}/${mm}/${yyyy.slice(2)}`;
    return today;
};

export const applyPhoneMask = (val) => {
    let v = String(val || '').replace(/\D/g, '').slice(0, 11);
    if (!v) return '';
    if (v.length > 10) return `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
    if (v.length > 6) return `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}`;
    if (v.length > 2) return `(${v.slice(0, 2)}) ${v.slice(2)}`;
    return `(${v}`;
};

// Lista de Siglas de Planos Padronizadas Claro Telecom
export const SIGLAS_PLANOS = [
    { sigla: '00', desc: '00 - Avulso' },
    { sigla: '11', desc: '11 - Pré-pago' },
    { sigla: '07', desc: '07 - Dependente' },
    { sigla: 'ST', desc: 'ST - Ctrl ON 15 GB' },
    { sigla: 'SU', desc: 'SU - Ctrl ON 20 GB App' },
    { sigla: 'SV', desc: 'SV - Ctrl ON 25 GB' },
    { sigla: 'TD', desc: 'TD - Controle 40 GB' },
    { sigla: 'TE', desc: 'TE - Controle 45 GB' },
    { sigla: 'TH', desc: 'TH - Pós 50 GB' },
    { sigla: 'TL', desc: 'TL - Pós 50 GB GeForce Now' },
    { sigla: 'TI', desc: 'TI - Pós 100 GB' },
    { sigla: 'TJ', desc: 'TJ - Pós 150 GB' },
    { sigla: 'TK', desc: 'TK - Pós 200 GB' },
    { sigla: 'TM', desc: 'TM - Pós 500 GB' },
    { sigla: 'TO', desc: 'TO - Pós 150 GB + Claro up' },
    { sigla: 'TP', desc: 'TP - Pós 200 GB + Claro up' },
    { sigla: 'VC', desc: 'VC - Pós 500 GB + Claro up' },
];

const CardFieldInput = ({ value, onCommit, placeholder, className = '', maskType, disabled = false, onCopy }) => {
    const [localValue, setLocalValue] = useState(value || '');
    const latestValue = useRef(value || '');
    const [isFocused, setIsFocused] = useState(false);

    useEffect(() => {
        if (!isFocused) {
            setLocalValue(value || '');
            latestValue.current = value || '';
        }
    }, [value, isFocused]);

    const handleChange = (e) => {
        if (disabled) return;
        let val = e.target.value;
        if (maskType === 'iccid') val = val.replace(/\D/g, '').slice(0, 20);
        else if (maskType === 'celular' || maskType === 'phone' || maskType === 'cpf') val = applyPhoneMask(val);
        else if (maskType === 'valor') val = applyCurrencyMask(val);
        else if (maskType === 'data') val = applyDateShortMask(val);
        else if (maskType === 'upper') val = val.toUpperCase();
        setLocalValue(val);
        latestValue.current = val;
    };

    const handleBlur = () => {
        setIsFocused(false);
        if (disabled) return;
        if (maskType === 'iccid' && latestValue.current && latestValue.current.length > 0 && latestValue.current.length !== 20) {
            toast.error('O ICCID deve conter exatamente 20 dígitos numéricos!');
            setLocalValue(value || '');
            latestValue.current = value || '';
            return;
        }
        if (latestValue.current !== (value || '')) {
            const accepted = onCommit(latestValue.current);
            if (accepted === false) {
                setLocalValue(value || '');
                latestValue.current = value || '';
            }
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.target.blur();
        } else if (e.key === 'Escape') {
            setLocalValue(value || '');
            latestValue.current = value || '';
            e.target.blur();
        }
    };

    return (
        <input
            type="text"
            value={isFocused ? localValue : (value || '')}
            onChange={handleChange}
            onFocus={() => !disabled && setIsFocused(true)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            onCopy={onCopy}
            disabled={disabled}
            readOnly={disabled}
            placeholder={placeholder}
            className={className}
        />
    );
};

export const ControleSimcard = ({ simcardsData, setSimcardsData, canModifySimcard, globalUser, setAuthModal, usersDB = {}, simcardSellerTabs = [], setSimcardSellerTabs }) => {
    // Lista completa de vendedores cadastrados (apenas para consulta no modal da gestão — NÃO cria mais abas automáticas!)
    const allRegisteredSellers = Object.values(usersDB || {})
        .filter(u => !u?.role || String(u?.role || '').trim().toUpperCase() === 'VENDEDOR')
        .map(u => String(u?.name || '').trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));

    // Permissão estrita exigida para criar/remover Tabelas Individuais: somente {GEEK, SENIOR, GERENTE e ADM}
    const ALLOWED_INDIVIDUAL_TABLE_ROLES = ['GEEK', 'SENIOR', 'SÊNIOR', 'GERENTE', 'ADMINISTRAÇÃO', 'ADMINISTRACAO', 'ADM', 'ADMIN'];
    const canManageSellerTables = ALLOWED_INDIVIDUAL_TABLE_ROLES.includes(String(globalUser?.role || '').trim().toUpperCase());

    // Somente tabelas individuais explicitamente criadas pela gestão aparecem nas abas (padrão: somente GESTÃO)
    const enabledSellerTabs = (Array.isArray(simcardSellerTabs) ? simcardSellerTabs : [])
        .map(savedName => {
            const clean = String(savedName || '').trim();
            if (!clean) return null;
            const matched = allRegisteredSellers.find(s => s.toUpperCase() === clean.toUpperCase());
            return matched || clean;
        })
        .filter(Boolean)
        .filter((name, idx, arr) => arr.findIndex(n => n.toUpperCase() === name.toUpperCase()) === idx);

    const [simcardActiveTab, setSimcardActiveTab] = useState(() => {
        if (globalUser?.role === 'VENDEDOR' && globalUser?.name) {
            const sellerFullName = String(globalUser.name || '').trim();
            const matchedIndividual = enabledSellerTabs.find(t => t.toUpperCase() === sellerFullName.toUpperCase());
            if (matchedIndividual) return matchedIndividual;
        }
        return 'GESTAO';
    });
    const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
    const [isSellerTablesModalOpen, setIsSellerTablesModalOpen] = useState(false);
    const [sellerTableSearch, setSellerTableSearch] = useState('');
    const [batchData, setBatchData] = useState({ fisicos: '', esims: '', caids: '', data: getTodaySP() });
    const [isOptionsCollapsed, setIsOptionsCollapsed] = useState(false);
    const [selectedCardId, setSelectedCardId] = useState(null);
    const [selectedDeleteIds, setSelectedDeleteIds] = useState([]);
    const [lastToggledDeleteId, setLastToggledDeleteId] = useState(null);
    const [copiedId, setCopiedId] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');

    // Estado do Modal de Remoção de Selo Digital (uso único por remoção, restrito a cargos != VENDEDOR)
    const [sealRemovalModal, setSealRemovalModal] = useState({ isOpen: false, targetId: null, serial: '', sealOwner: '' });
    const [sealAuthUser, setSealAuthUser] = useState('');
    const [sealAuthPass, setSealAuthPass] = useState('');
    const [sealAuthError, setSealAuthError] = useState('');
    const [sealAuthLoading, setSealAuthLoading] = useState(false);

    // Visão exclusiva da Gestão para o botão lateral "Atribuir" e "Modo Auditoria (Copiar s/ Selo)" (nunca visível para Vendedor)
    const loggedRoleUpper = String(globalUser?.role || 'VENDEDOR').trim().toUpperCase();
    const canAssignSimcard = Boolean(canModifySimcard) && loggedRoleUpper !== 'VENDEDOR' && !loggedRoleUpper.includes('VENDEDOR');
    const MANAGER_AUDIT_ROLES = ['DESENVOLVEDOR', 'GERENTE', 'COORDENADOR', 'ESPECIALISTA', 'SENIOR', 'SÊNIOR', 'GEEK', 'ADMINISTRAÇÃO', 'ADMINISTRACAO', 'ADM', 'ADMIN'];
    const isManagerAuditor = MANAGER_AUDIT_ROLES.includes(loggedRoleUpper) && !loggedRoleUpper.includes('VENDEDOR');
    const [isAuditMode, setIsAuditMode] = useState(false);

    useEffect(() => {
        if (!isManagerAuditor && isAuditMode) {
            setIsAuditMode(false);
        }
    }, [isManagerAuditor, isAuditMode]);

    // Estado do Modal de Atribuição Manual de SimCard pela Gestão
    const [assignModal, setAssignModal] = useState({ isOpen: false, targetId: null, serial: '', tipoLabel: '' });
    const [assignSearch, setAssignSearch] = useState('');

    // Lista completa de colaboradores elegíveis para atribuição (Vendedores primeiro, depois demais cargos)
    const assignableUsers = Object.entries(usersDB || {})
        .map(([key, u]) => ({
            username: String(u?.username || key || '').trim().toUpperCase(),
            name: String(u?.name || '').trim(),
            role: String(u?.role || 'VENDEDOR').trim().toUpperCase()
        }))
        .filter(u => u.name && u.role !== 'SUSPENDER')
        .sort((a, b) => {
            const aIsSeller = a.role === 'VENDEDOR' || a.role.includes('VENDEDOR') ? 0 : 1;
            const bIsSeller = b.role === 'VENDEDOR' || b.role.includes('VENDEDOR') ? 0 : 1;
            if (aIsSeller !== bIsSeller) return aIsSeller - bIsSeller;
            return a.name.localeCompare(b.name, 'pt-BR');
        });

    const dynamicTabs = ['GESTAO', ...enabledSellerTabs, 'SOBREPOSIÇÃO', 'ACOMPANHAR', 'ESTOQUE TVBOX'];
    const currentTab = dynamicTabs.includes(simcardActiveTab) ? simcardActiveTab : (dynamicTabs[0] || 'GESTAO');

    const handleCreateIndividualTable = (sellerName) => {
        if (!canManageSellerTables || typeof setSimcardSellerTabs !== 'function') return;
        const clean = String(sellerName || '').trim();
        if (!clean) return;
        const alreadyExists = enabledSellerTabs.some(t => t.toUpperCase() === clean.toUpperCase());
        if (alreadyExists) {
            setSimcardActiveTab(clean);
            toast.success(`A tabela individual de ${getFirstName(clean)} já está ativa!`);
            return;
        }
        setSimcardSellerTabs(prev => [...(Array.isArray(prev) ? prev : []), clean]);
        setSimcardActiveTab(clean);
        toast.success(`Tabela individual criada para ${clean}!`);
    };

    const handleRemoveIndividualTable = (sellerName) => {
        if (!canManageSellerTables || typeof setSimcardSellerTabs !== 'function') return;
        const clean = String(sellerName || '').trim();
        const linkedCards = (simcardsData || []).filter(sc => String(sc?.owner || '').trim().toUpperCase() === clean.toUpperCase());

        if (linkedCards.length > 0) {
            const confirmed = window.confirm(
                `A tabela individual de "${clean}" possui ${linkedCards.length} caixinha(s) cadastrada(s).\n\nDeseja encerrar esta tabela individual e transferir automaticamente as ${linkedCards.length} caixinha(s) para a aba GESTAO?`
            );
            if (!confirmed) return;
            setSimcardsData(prev => (prev || []).map(sc =>
                String(sc?.owner || '').trim().toUpperCase() === clean.toUpperCase()
                    ? { ...sc, owner: 'GESTAO' }
                    : sc
            ));
        }

        setSimcardSellerTabs(prev =>
            (Array.isArray(prev) ? prev : []).filter(t => String(t || '').trim().toUpperCase() !== clean.toUpperCase())
        );
        if (String(currentTab || '').toUpperCase() === clean.toUpperCase()) {
            setSimcardActiveTab('GESTAO');
        }
        toast.success(
            linkedCards.length > 0
                ? `Tabela individual removida e ${linkedCards.length} caixinha(s) movida(s) para GESTÃO!`
                : `Tabela individual de ${getFirstName(clean)} removida!`
        );
    };

    useEffect(() => {
        if (isBatchModalOpen) {
            setBatchData({ fisicos: '', esims: '', caids: '', data: getTodaySP() });
        }
    }, [isBatchModalOpen]);

    const getCurrentUserSeal = () => {
        const matchedKey = Object.keys(usersDB || {}).find(
            k => String(usersDB[k]?.name || '').toUpperCase() === String(globalUser?.name || '').toUpperCase()
        );
        const loginId = globalUser?.username || matchedKey || 'SISTEMA';
        const userName = globalUser?.name || 'COLABORADOR';
        return `LOGIN ${String(loginId).toUpperCase()} - ${String(userName).toUpperCase()}`;
    };

    const handleOpenAssignModal = (item, serialVal, tipoLabel) => {
        if (!canAssignSimcard || !item) return;
        if (item.emUsoPor && String(item.emUsoPor).trim()) {
            toast(`Este chip já está selado (${item.emUsoPor}). Para trocar, remova o selo primeiro.`, {
                id: `assign-locked-${item.id}`,
                icon: '🔒',
                duration: 4500
            });
            return;
        }
        setAssignSearch('');
        setAssignModal({
            isOpen: true,
            targetId: item.id,
            serial: serialVal || item.simcardFisico || item.simcardEsim || item.caid || '',
            tipoLabel: tipoLabel || 'SIMCARD'
        });
    };

    const handleCloseAssignModal = () => {
        setAssignModal({ isOpen: false, targetId: null, serial: '', tipoLabel: '' });
        setAssignSearch('');
    };

    const handleConfirmAssignSeller = (selectedUser) => {
        if (!canAssignSimcard || !assignModal.targetId || !selectedUser) return;
        const sealText = `LOGIN ${String(selectedUser.username || 'SISTEMA').toUpperCase()} - ${String(selectedUser.name || 'COLABORADOR').toUpperCase()}`;
        const localShortDate = getTodayShortSP();

        let alreadySealedBy = null;
        setSimcardsData(prev => (prev || []).map(sc => {
            if (sc.id === assignModal.targetId) {
                if (sc.emUsoPor && String(sc.emUsoPor).trim()) {
                    alreadySealedBy = sc.emUsoPor;
                    return sc;
                }
                return {
                    ...sc,
                    data: sc.data || localShortDate,
                    emUsoPor: sealText,
                    emUsoAt: new Date().toISOString(),
                    atribuidoPor: String(globalUser?.name || globalUser?.username || 'GESTÃO')
                };
            }
            return sc;
        }));

        if (alreadySealedBy) {
            toast(`Chip já possuía selo ativo (${alreadySealedBy}). Selo original mantido.`, { icon: '🔒' });
        } else {
            toast.success(`Chip atribuído com sucesso para ${getFirstName(selectedUser.name)}!`);
        }
        handleCloseAssignModal();
    };

    const sealAndCopySimcard = (item, copyToClipboard = true) => {
        if (!item) return;
        const isTvBox = currentTab === 'ESTOQUE TVBOX';
        const isFisico = item.simcardFisico || (!item.simcardFisico && !item.simcardEsim);
        const serialValue = isTvBox ? (item.caid || '') : (isFisico ? (item.simcardFisico || '') : (item.simcardEsim || ''));

        if (!serialValue) {
            toast.error('Esta caixinha ainda não possui ICCID/Serial cadastrado.');
            return;
        }

        if (copyToClipboard && navigator.clipboard) {
            navigator.clipboard.writeText(serialValue).catch(() => {});
        }

        setCopiedId(item.id);
        setTimeout(() => setCopiedId(prev => (prev === item.id ? null : prev)), 2000);

        // MODO AUDITORIA EXCLUSIVO DE GESTORES: quando selecionado, copia qualquer ICCID sem aplicar Selo Digital
        if (isManagerAuditor && isAuditMode) {
            toast.success('ICCID copiado em Modo Auditoria (nenhum selo aplicado).', {
                id: `audit-copy-${item.id}`,
                icon: '🔎',
                duration: 2800
            });
            return;
        }

        // TRAVA DE SELO IMUTÁVEL: se outro vendedor copiar um chip que já possui selo, mantém o selo original do primeiro usuário
        if (item.emUsoPor && String(item.emUsoPor).trim()) {
            toast(`ICCID copiado! Selo principal mantido: EM USO (${item.emUsoPor})`, {
                id: `seal-locked-${item.id}`,
                icon: '🔒',
                duration: 4500
            });
            return;
        }

        const sealText = getCurrentUserSeal();
        const localShortDate = getTodayShortSP();

        setSimcardsData(prev => (prev || []).map(sc => {
            if (sc.id === item.id) {
                // Dupla trava no estado mais recente para impedir sobrescrita em cliques simultâneos
                if (sc.emUsoPor && String(sc.emUsoPor).trim()) {
                    return sc;
                }
                return {
                    ...sc,
                    data: sc.data || localShortDate,
                    emUsoPor: sealText,
                    emUsoAt: new Date().toISOString()
                };
            }
            return sc;
        }));

        toast.success(`ICCID copiado! Selo aplicado: EM USO (${sealText})`, { id: `seal-${item.id}` });
    };

    const handleOpenSealRemovalModal = (item, serialVal) => {
        setSealAuthUser('');
        setSealAuthPass('');
        setSealAuthError('');
        setSealAuthLoading(false);
        setSealRemovalModal({
            isOpen: true,
            targetId: item.id,
            serial: serialVal || item.simcardFisico || item.simcardEsim || item.caid || '',
            sealOwner: item.emUsoPor || ''
        });
    };

    const handleCloseSealRemovalModal = () => {
        setSealRemovalModal({ isOpen: false, targetId: null, serial: '', sealOwner: '' });
        setSealAuthUser('');
        setSealAuthPass('');
        setSealAuthError('');
        setSealAuthLoading(false);
    };

    const handleConfirmSealRemoval = async (e) => {
        e.preventDefault();
        setSealAuthError('');

        const cleanUser = sealAuthUser.trim().toUpperCase();
        const cleanPass = sealAuthPass.trim();

        if (!cleanUser || !cleanPass) {
            setSealAuthError('Informe o login e a senha para autorizar a remoção.');
            return;
        }

        setSealAuthLoading(true);
        try {
            const response = await fetch(`${API_URL}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: cleanUser, password: cleanPass }),
                credentials: 'omit'
            });

            const result = await response.json().catch(() => ({}));

            if (!response.ok || !result?.user) {
                setSealAuthError(result?.error || 'Credenciais inválidas! Verifique o usuário e a senha.');
                setSealAuthLoading(false);
                return;
            }

            const authRole = String(result.user.role || '').toUpperCase();
            if (!authRole || authRole === 'VENDEDOR' || authRole === 'SUSPENDER') {
                setSealAuthError('Acesso bloqueado! Vendedores não possuem permissão para remover o Selo Digital.');
                setSealAuthLoading(false);
                return;
            }

            // Autorização válida SOMENTE para esta remoção de selo (não altera a sessão atual nem libera edição geral)
            const targetId = sealRemovalModal.targetId;
            setSimcardsData(prev => (prev || []).map(sc => {
                if (sc.id === targetId) {
                    const updated = { ...sc };
                    delete updated.emUsoPor;
                    delete updated.emUsoAt;
                    return updated;
                }
                return sc;
            }));

            toast.success(`Selo Digital removido por ${result.user.name || cleanUser} (${authRole}).`);
            handleCloseSealRemovalModal();
        } catch (err) {
            setSealAuthError('Erro ao validar credenciais no servidor. Tente novamente.');
            setSealAuthLoading(false);
        }
    };

    // Suporte global a CTRL + C quando uma caixinha está selecionada
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (sealRemovalModal.isOpen) {
                    handleCloseSealRemovalModal();
                    return;
                }
                if (isBatchModalOpen) {
                    setIsBatchModalOpen(false);
                    return;
                }
                if (isSellerTablesModalOpen) {
                    setIsSellerTablesModalOpen(false);
                    return;
                }
            }
            // SEGURANÇA: Ctrl+Z ou Desfazer NUNCA retira o Selo Digital dos ICCIDs
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                const targetCard = selectedCardId ? (simcardsData || []).find(i => i.id === selectedCardId) : null;
                if (targetCard && targetCard.emUsoPor) {
                    e.preventDefault();
                    toast.error('O Selo Digital não pode ser retirado por atalho de desfazer (Ctrl+Z). Apenas liderança autorizada pode remover o selo.', {
                        id: 'block-seal-undo-toast'
                    });
                    return;
                }
            }

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
                const selectionText = window.getSelection ? window.getSelection().toString().trim() : '';
                const activeEl = document.activeElement;
                const isInputSelection = activeEl && ['INPUT', 'TEXTAREA'].includes(activeEl.tagName) && activeEl.selectionStart !== activeEl.selectionEnd;

                // Se o usuário selecionou uma caixinha (e não está copiando outro texto específico), copia o ICCID e sela a caixinha
                if (selectedCardId && !selectionText && !isInputSelection && !sealRemovalModal.isOpen && !isBatchModalOpen && !isSellerTablesModalOpen) {
                    const cardItem = (simcardsData || []).find(i => i.id === selectedCardId);
                    if (cardItem && cardItem.owner === currentTab) {
                        e.preventDefault();
                        sealAndCopySimcard(cardItem, true);
                    }
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isBatchModalOpen, isSellerTablesModalOpen, sealRemovalModal.isOpen, selectedCardId, simcardsData, currentTab, globalUser]);

    // Trava cada linha do lote de ICCID em no máximo 20 dígitos numéricos (sem espaços ou caracteres extras por linha)
    const sanitizeBatchIccidText = (rawText) => {
        if (!rawText) return '';
        return String(rawText)
            .split(/\r?\n/)
            .map(line => line.replace(/\D/g, '').slice(0, 20))
            .join('\n');
    };

    const handleBatchSubmit = (e) => {
        e.preventDefault();
        const linhasCaid = (batchData.caids || '').split(/\r?\n/).map(l => l.trim().toUpperCase()).filter(Boolean);

        if (currentTab === 'ESTOQUE TVBOX') {
            if (linhasCaid.length === 0) {
                toast.error('Insira ao menos um código CAID para TV BOX.');
                return;
            }
        } else {
            const rawFisicos = (batchData.fisicos || '').split(/\r?\n/).map(l => l.replace(/\D/g, '').slice(0, 20)).filter(Boolean);
            const rawEsims = (batchData.esims || '').split(/\r?\n/).map(l => l.replace(/\D/g, '').slice(0, 20)).filter(Boolean);

            if (rawFisicos.length === 0 && rawEsims.length === 0) {
                toast.error('Insira ao menos um código ICCID (Físico ou E-SIM).');
                return;
            }

            // Validação estrita: cada linha preenchida deve ter 20 dígitos (já travada no máximo de 20 por linha)
            const invalidFisicos = rawFisicos.filter(l => l.length !== 20);
            const invalidEsims = rawEsims.filter(l => l.length !== 20);

            if (invalidFisicos.length > 0 || invalidEsims.length > 0) {
                const totalInvalido = invalidFisicos.length + invalidEsims.length;
                toast.error(`Erro no lote: ${totalInvalido} linha(s) estão incompletas (menos de 20 dígitos). Cada linha deve ter 20 dígitos.`);
                return;
            }
        }

        const linhasFisico = (batchData.fisicos || '').split(/\r?\n/).map(l => l.replace(/\D/g, '').slice(0, 20)).filter(l => l.length === 20);
        const linhasEsim = (batchData.esims || '').split(/\r?\n/).map(l => l.replace(/\D/g, '').slice(0, 20)).filter(l => l.length === 20);

        if (currentTab === 'ESTOQUE TVBOX') {
            if (linhasCaid.length === 0) return;
        } else {
            if (linhasFisico.length === 0 && linhasEsim.length === 0) return;
        }

        // Trava de data local (não editável)
        const shortDate = getTodayShortSP();

        // Trava de Duplicidade para ICCID e CAID (normalizada por dígitos puros em todas as abas)
        const existingIccids = new Set();
        const existingCaids = new Set();

        (simcardsData || []).forEach(sc => {
            const fisDigits = String(sc.simcardFisico || '').replace(/\D/g, '');
            const esimDigits = String(sc.simcardEsim || '').replace(/\D/g, '');
            if (fisDigits) existingIccids.add(fisDigits);
            if (esimDigits) existingIccids.add(esimDigits);
            if (sc.caid) existingCaids.add(String(sc.caid).trim().toUpperCase());
        });

        let duplicatesRemoved = 0;
        const novosRegistros = [];
        const baseId = -Date.now() * 1000;

        if (currentTab === 'ESTOQUE TVBOX') {
            linhasCaid.forEach((linha, i) => {
                if (existingCaids.has(linha)) {
                    duplicatesRemoved++;
                    return;
                }
                existingCaids.add(linha);
                novosRegistros.push({
                    id: baseId - i,
                    owner: currentTab,
                    caid: linha,
                    data: shortDate,
                    vendedor: '', cliente: '', celular: '', plano: '', especificacao: '', motivo: '', valor: '', observacao: ''
                });
            });
        } else {
            let invalidLengthCount = 0;
            linhasFisico.forEach((linha, i) => {
                const cleanIccid = linha.replace(/\D/g, '');
                if (cleanIccid.length !== 20) {
                    invalidLengthCount++;
                    return;
                }
                if (existingIccids.has(cleanIccid)) {
                    duplicatesRemoved++;
                    return;
                }
                existingIccids.add(cleanIccid);
                novosRegistros.push({
                    id: baseId - i,
                    owner: currentTab,
                    simcardFisico: cleanIccid,
                    simcardEsim: '',
                    data: shortDate, ov: '', codAutorizacao: '', celular: '', plano: '', especificacao: '', motivo: '', cliente: '', pagamento: '', valor: 'R$ 15,00', observacao: '',
                    dataPortin: '', numPortado: '', numProvisorio: ''
                });
            });

            linhasEsim.forEach((linha, i) => {
                const cleanIccid = linha.replace(/\D/g, '');
                if (cleanIccid.length !== 20) {
                    invalidLengthCount++;
                    return;
                }
                if (existingIccids.has(cleanIccid)) {
                    duplicatesRemoved++;
                    return;
                }
                existingIccids.add(cleanIccid);
                novosRegistros.push({
                    id: baseId - linhasFisico.length - i,
                    owner: currentTab,
                    simcardFisico: '',
                    simcardEsim: cleanIccid,
                    data: shortDate, ov: '', codAutorizacao: '', celular: '', plano: '', especificacao: '', motivo: '', cliente: '', pagamento: '', valor: 'R$ 15,00', observacao: '',
                    dataPortin: '', numPortado: '', numProvisorio: ''
                });
            });

            if (invalidLengthCount > 0) {
                toast.error(`${invalidLengthCount} ICCID(s) ignorado(s): cada ICCID deve conter exatamente 20 dígitos numéricos!`);
            }
        }

        if (novosRegistros.length === 0) {
            if (duplicatesRemoved > 0) {
                toast(`${duplicatesRemoved} código(s) já estavam na planilha e foram removidos automaticamente (nenhum duplicado salvo).`, { icon: '🧹', duration: 4500 });
                setBatchData({ fisicos: '', esims: '', caids: '', data: getTodaySP() });
                setIsBatchModalOpen(false);
            }
            return;
        }

        // Checagem final contra o estado mais recente (evita duplicidade mesmo em envios simultâneos)
        setSimcardsData(prev => {
            const currentIccids = new Set();
            const currentCaids = new Set();
            (prev || []).forEach(sc => {
                const f = String(sc.simcardFisico || '').replace(/\D/g, '');
                const e = String(sc.simcardEsim || '').replace(/\D/g, '');
                if (f) currentIccids.add(f);
                if (e) currentIccids.add(e);
                if (sc.caid) currentCaids.add(String(sc.caid).trim().toUpperCase());
            });
            const safeToAdd = novosRegistros.filter(item => {
                if (item.caid) {
                    const c = String(item.caid).trim().toUpperCase();
                    if (currentCaids.has(c)) return false;
                    currentCaids.add(c);
                    return true;
                }
                const code = String(item.simcardFisico || item.simcardEsim || '').replace(/\D/g, '');
                if (!code || currentIccids.has(code)) return false;
                currentIccids.add(code);
                return true;
            });
            return safeToAdd.length > 0 ? [...(prev || []), ...safeToAdd] : prev;
        });

        if (duplicatesRemoved > 0) {
            toast.success(`${novosRegistros.length} novo(s) salvo(s)! ${duplicatesRemoved} repetido(s) já existente(s) na planilha foram removidos automaticamente.`, { duration: 5000 });
        } else {
            toast.success(`${novosRegistros.length} caixinha(s) adicionada(s) com sucesso!`);
        }
        setIsBatchModalOpen(false);
        setBatchData({ fisicos: '', esims: '', caids: '', data: getTodaySP() });
    };

    const handleInlineChange = (id, field, value) => {
        // Trava de Data Local: DATA não é editável
        if (field === 'data') {
            toast.error('A data possui trava automática de acordo com a data local e não pode ser editada.');
            return false;
        }

        if ((field === 'simcardFisico' || field === 'simcardEsim' || field === 'caid') && !canModifySimcard) {
            return false;
        }

        let normalizedVal = value;
        if (field === 'celular' || field === 'cpf') normalizedVal = applyPhoneMask(value);
        if (field === 'valor') normalizedVal = applyCurrencyMask(value);
        if (field === 'simcardFisico' || field === 'simcardEsim') normalizedVal = String(value || '').replace(/\D/g, '').slice(0, 20);
        if (field === 'caid' || field === 'ov' || field === 'plano' || field === 'cliente' || field === 'especificacao' || field === 'motivo') normalizedVal = String(value || '').toUpperCase();

        if (field === 'observacao') {
            if (!(isManagerAuditor && isAuditMode)) {
                toast.error('OBS liberada somente para Gestores com o modo "Auditar Chips" ativo.');
                return false;
            }
            const obsUpper = String(value || '').trim().toUpperCase();
            let newColor = null;
            if (obsUpper === 'ECLI') newColor = 'green';
            else if (obsUpper === 'NÃO PAGO' || obsUpper === 'NAO PAGO') newColor = 'red';
            else if (obsUpper) newColor = 'yellow';

            setSimcardsData(prev => prev.map(item => {
                if (item.id === id) {
                    const shouldMove = obsUpper && item.owner !== 'ACOMPANHAR' && item.owner !== 'SOBREPOSIÇÃO' && item.owner !== 'ESTOQUE TVBOX';
                    if (shouldMove) {
                        toast.success('Linha movida automaticamente para a aba ACOMPANHAR!', { icon: '📋' });
                    }
                    return {
                        ...item,
                        observacao: normalizedVal,
                        statusColor: newColor || item.statusColor,
                        owner: shouldMove ? 'ACOMPANHAR' : item.owner
                    };
                }
                return item;
            }));
            return true;
        }

        // Trava contra ICCID e CAID repetidos e validação de 20 dígitos na edição inline
        if ((field === 'simcardFisico' || field === 'simcardEsim') && normalizedVal.trim() !== '') {
            const cleanTarget = normalizedVal.trim();
            if (cleanTarget.length !== 20) {
                toast.error(`O ICCID deve conter exatamente 20 dígitos numéricos! (Digitados: ${cleanTarget.length})`);
                return false;
            }
            const isDuplicateIccid = (simcardsData || []).some(
                sc => sc.id !== id && (String(sc.simcardFisico || '').trim() === cleanTarget || String(sc.simcardEsim || '').trim() === cleanTarget)
            );
            if (isDuplicateIccid) {
                toast.error(`Trava de Duplicidade: O ICCID ${cleanTarget} já está cadastrado no sistema!`);
                return false;
            }
        }

        if (field === 'caid' && normalizedVal.trim() !== '') {
            const cleanTarget = normalizedVal.trim().toUpperCase();
            const isDuplicateCaid = (simcardsData || []).some(
                sc => sc.id !== id && String(sc.caid || '').trim().toUpperCase() === cleanTarget
            );
            if (isDuplicateCaid) {
                toast.error(`Trava de Duplicidade: O CAID ${cleanTarget} já está cadastrado no sistema!`);
                return false;
            }
        }

        setSimcardsData(prev => prev.map(item => {
            if (item.id === id) {
                if (field === 'motivo') {
                    const mUpper = String(normalizedVal || '').trim().toUpperCase();
                    const motivoColor =
                        mUpper === 'DOAR' || mUpper === 'DOA'
                            ? 'yellow'
                            : mUpper === 'DEFEITO'
                            ? 'red'
                            : mUpper === 'SOBREPOSIÇÃO' || mUpper === 'SOBREPOSICAO'
                            ? 'purple'
                            : null;
                    const hasObs = Boolean(String(item.observacao || '').trim());
                    return {
                        ...item,
                        motivo: normalizedVal,
                        ...(hasObs ? {} : { statusColor: motivoColor })
                    };
                }
                return { ...item, [field]: normalizedVal };
            }
            return item;
        }));
        return true;
    };

    useEffect(() => {
        setSelectedDeleteIds([]);
        setLastToggledDeleteId(null);
    }, [currentTab]);

    const handleDeleteRequest = (id) => {
        if (canModifySimcard) {
            setSimcardsData(prev => prev.filter(item => item.id !== id));
            setSelectedDeleteIds(prev => prev.filter(selId => selId !== id));
        } else {
            setAuthModal({ isOpen: true, pendingAction: 'DELETE', pendingId: id, requiredRole: 'SENIOR' });
        }
    };

    const toggleSelectForDelete = (id, event, sectionItems = []) => {
        if (event) event.stopPropagation();
        if (!canModifySimcard) {
            handleProtectedClick();
            return;
        }
        setSelectedDeleteIds(prev => {
            const prevSet = new Set(prev);
            const willSelect = !prevSet.has(id);

            // Suporte a Shift + Clique para selecionar intervalo rápido de Chips
            if (event?.shiftKey && lastToggledDeleteId !== null && Array.isArray(sectionItems) && sectionItems.length > 0) {
                const idxA = sectionItems.findIndex(item => item.id === lastToggledDeleteId);
                const idxB = sectionItems.findIndex(item => item.id === id);
                if (idxA !== -1 && idxB !== -1) {
                    const [start, end] = idxA < idxB ? [idxA, idxB] : [idxB, idxA];
                    for (let i = start; i <= end; i++) {
                        if (willSelect) prevSet.add(sectionItems[i].id);
                        else prevSet.delete(sectionItems[i].id);
                    }
                    return Array.from(prevSet);
                }
            }

            if (willSelect) prevSet.add(id);
            else prevSet.delete(id);
            return Array.from(prevSet);
        });
        setLastToggledDeleteId(id);
    };

    const toggleSelectGroupForDelete = (groupItems = []) => {
        if (!canModifySimcard) {
            handleProtectedClick();
            return;
        }
        const groupIds = (groupItems || []).map(i => i?.id).filter(Boolean);
        if (groupIds.length === 0) return;

        setSelectedDeleteIds(prev => {
            const prevSet = new Set(prev);
            const allSelected = groupIds.every(gId => prevSet.has(gId));
            if (allSelected) {
                groupIds.forEach(gId => prevSet.delete(gId));
            } else {
                groupIds.forEach(gId => prevSet.add(gId));
            }
            return Array.from(prevSet);
        });
    };

    const handleBatchDeleteSelected = () => {
        if (!canModifySimcard) {
            handleProtectedClick();
            return;
        }
        const currentTabIds = new Set(
            (simcardsData || [])
                .filter(item => item && item.owner === currentTab)
                .map(item => item.id)
        );
        const idsToDelete = selectedDeleteIds.filter(id => currentTabIds.has(id));
        if (idsToDelete.length === 0) {
            toast.error('Selecione ao menos um Chip para excluir.');
            return;
        }
        if (!window.confirm(`Tem certeza que deseja excluir ${idsToDelete.length} chip(s) selecionado(s) da aba ${currentTab}?`)) {
            return;
        }
        const deleteSet = new Set(idsToDelete);
        setSimcardsData(prev => (prev || []).filter(item => !deleteSet.has(item.id)));
        setSelectedDeleteIds([]);
        setLastToggledDeleteId(null);
        toast.success(`${idsToDelete.length} chip(s) excluído(s) com sucesso!`);
    };

    const handleProtectedClick = () => {
        if (!canModifySimcard) setAuthModal({ isOpen: true, pendingAction: 'UNLOCK', pendingId: null, requiredRole: 'SENIOR' });
    };

    const handleChangeColor = (id, newColor) => {
        if (!canModifySimcard) return;
        setSimcardsData(prev => prev.map(item => {
            if (item.id === id) {
                if ((newColor === 'red' || newColor === 'yellow') && item.owner !== 'ACOMPANHAR' && item.owner !== 'SOBREPOSIÇÃO' && item.owner !== 'ESTOQUE TVBOX') {
                    toast.success('Movido automaticamente para a aba ACOMPANHAR!');
                    const obsSuffix = item.vendedor ? `(De: ${getFirstName(item.vendedor)})` : `(De: ${item.owner})`;
                    const sep = item.observacao ? ' ' : '';
                    return { ...item, statusColor: newColor, owner: 'ACOMPANHAR', observacao: (item.observacao || '') + sep + obsSuffix };
                }
                return { ...item, statusColor: newColor };
            }
            return item;
        }));
    };

    const handleExportExcel = () => {
        const filteredData = (simcardsData || []).filter(item => item.owner === currentTab);

        if (filteredData.length === 0) {
            toast.error('Nenhum dado para exportar na aba atual.');
            return;
        }

        const dataToExport = filteredData.map(item => {
            const isFisico = item.simcardFisico || (!item.simcardFisico && !item.simcardEsim);
            if (currentTab === 'ESTOQUE TVBOX') {
                return {
                    'CAID': item.caid,
                    'Data': item.data || getTodayShortSP(),
                    'Celular': item.celular || item.cpf || '-',
                    'Plano': item.plano || '-',
                    'Especificação': item.especificacao || '-',
                    'Motivo': item.motivo || '-',
                    'Cliente': item.cliente || '-',
                    'Valor': item.valor || '-',
                    'Observação': item.observacao || '-',
                    'Status Uso': item.emUsoPor || '-'
                };
            }
            return {
                'SIMCARD/E-SIM': isFisico ? item.simcardFisico : item.simcardEsim,
                'Data': item.data || getTodayShortSP(),
                'Celular': item.celular || item.cpf || '-',
                'Plano': item.plano || '-',
                'Especificação': item.especificacao || '-',
                'Motivo': item.motivo || '-',
                'Cliente': item.cliente || '-',
                'Valor': item.valor || '-',
                'Observação': item.observacao || '-',
                'Status Uso': item.emUsoPor || '-'
            };
        });

        const worksheet = XLSX.utils.json_to_sheet(dataToExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, currentTab);
        XLSX.writeFile(workbook, `Relatorio_Simcards_${currentTab}.xlsx`);
        toast.success('Relatório exportado com sucesso!');
    };

    const filterBySearch = (item) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
            String(item.simcardFisico || '').toLowerCase().includes(q) ||
            String(item.simcardEsim || '').toLowerCase().includes(q) ||
            String(item.caid || '').toLowerCase().includes(q) ||
            String(item.celular || item.cpf || '').toLowerCase().includes(q) ||
            String(item.cliente || '').toLowerCase().includes(q) ||
            String(item.plano || '').toLowerCase().includes(q) ||
            String(item.especificacao || '').toLowerCase().includes(q) ||
            String(item.motivo || '').toLowerCase().includes(q) ||
            String(item.observacao || '').toLowerCase().includes(q) ||
            String(item.emUsoPor || '').toLowerCase().includes(q)
        );
    };

    const renderSimcardCard = (item, idx, tipoLabel, serialField, sectionItems = []) => {
        const serialVal = item[serialField] || '';
        const isSelected = selectedCardId === item.id;
        const isMarkedForDelete = canModifySimcard && selectedDeleteIds.includes(item.id);
        const isCopied = copiedId === item.id;
        const displayDate = item.data || getTodayShortSP();

        const obsUpper = String(item.observacao || '').trim().toUpperCase();
        const motivoUpper = String(item.motivo || '').trim().toUpperCase();

        const isMotivoDoa = motivoUpper === 'DOAR' || motivoUpper === 'DOA';
        const isMotivoDefeito = motivoUpper === 'DEFEITO';
        const isMotivoSobreposicao = motivoUpper === 'SOBREPOSIÇÃO' || motivoUpper === 'SOBREPOSICAO' || (!obsUpper && item.statusColor === 'purple');

        const isEcli = obsUpper === 'ECLI' || (obsUpper && item.statusColor === 'green');
        const isNaoPago = obsUpper === 'NÃO PAGO' || obsUpper === 'NAO PAGO' || isMotivoDefeito || (!obsUpper && !motivoUpper && item.statusColor === 'red');
        const isRestantes = isMotivoDoa || (obsUpper && !isEcli && obsUpper !== 'NÃO PAGO' && obsUpper !== 'NAO PAGO') || (!obsUpper && !motivoUpper && item.statusColor === 'yellow');

        const statusBorder =
            isMarkedForDelete
                ? 'border-[#E3000F] bg-red-50/55 dark:bg-[#E3000F]/15 ring-2 ring-[#E3000F]/50'
                : isEcli
                ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/45 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500/45 shadow-emerald-500/15'
                : isMotivoSobreposicao
                ? 'border-purple-500 dark:border-purple-500/85 bg-purple-100/85 dark:bg-purple-950/50 text-purple-950 dark:text-purple-100 ring-2 ring-purple-500/50 shadow-purple-500/15'
                : isNaoPago
                ? 'border-red-500 dark:border-red-500/85 bg-red-100/85 dark:bg-red-950/50 text-red-950 dark:text-red-100 ring-2 ring-red-500/50 shadow-red-500/15'
                : isRestantes
                ? 'border-yellow-400 dark:border-yellow-500/85 bg-yellow-100/85 dark:bg-yellow-950/45 text-yellow-950 dark:text-yellow-100 ring-2 ring-yellow-400/60 dark:ring-yellow-500/45 shadow-yellow-500/15'
                : item.emUsoPor
                ? 'border-[#E3000F]/50 bg-white dark:bg-neutral-900'
                : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900';

        const selectedRingClass =
            !isSelected || isMarkedForDelete
                ? ''
                : isEcli
                ? 'ring-2 ring-emerald-600 shadow-emerald-500/20'
                : isMotivoSobreposicao
                ? 'ring-2 ring-purple-600 shadow-purple-500/25'
                : isNaoPago
                ? 'ring-2 ring-red-600 shadow-red-500/25'
                : isRestantes
                ? 'ring-2 ring-yellow-500 shadow-yellow-500/25'
                : 'ring-2 ring-[#E3000F] shadow-red-500/15';

        const innerFieldBoxClass = isEcli
            ? 'bg-white/90 dark:bg-emerald-950/40 border-emerald-300/80 dark:border-emerald-700/50'
            : isMotivoSobreposicao
            ? 'bg-white/90 dark:bg-purple-950/40 border-purple-300/80 dark:border-purple-700/55'
            : isNaoPago
            ? 'bg-white/90 dark:bg-red-950/40 border-red-300/80 dark:border-red-700/55'
            : isRestantes
            ? 'bg-white/90 dark:bg-yellow-950/40 border-yellow-300/90 dark:border-yellow-600/50'
            : 'bg-white/85 dark:bg-neutral-800/60 border-neutral-200/80 dark:border-neutral-800';

        // Tratamento inteligente do plano selecionado para garantir interação imediata
        const currentPlano = item.plano || '';
        const matchedPlano = SIGLAS_PLANOS.find(
            p => p.desc.toUpperCase() === currentPlano.toUpperCase() || p.sigla.toUpperCase() === currentPlano.toUpperCase() || p.sigla.toUpperCase() === currentPlano.split(' - ')[0].trim().toUpperCase()
        );
        const selectedPlanoValue = matchedPlano ? matchedPlano.desc : currentPlano;

        return (
            <div
                key={item.id}
                onClick={() => setSelectedCardId(item.id)}
                className={`rounded-xl px-2.5 py-1.5 border transition-all duration-200 shadow-sm hover:shadow flex flex-col gap-1 relative group ${statusBorder} ${selectedRingClass}`}
            >
                {/* Linha Superior Compacta: Seletor de Exclusão + Índice + Serial/ICCID + Botão Copiar + Selo Digital + Atribuir/Excluir */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 w-full pb-1 border-b border-neutral-200/60 dark:border-neutral-800/60">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                        {/* Seletor de Exclusão em Lote */}
                        {canModifySimcard && (
                            <button
                                type="button"
                                role="checkbox"
                                aria-checked={isMarkedForDelete}
                                onClick={(e) => toggleSelectForDelete(item.id, e, sectionItems)}
                                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all cursor-pointer select-none ${
                                    isMarkedForDelete
                                        ? 'bg-[#E3000F] border-[#E3000F] text-white shadow-sm shadow-red-500/30'
                                        : 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-600 hover:border-[#E3000F] text-transparent'
                                }`}
                                title="Selecionar este Chip para exclusão (Shift + Clique seleciona intervalo)"
                            >
                                <Check size={12} strokeWidth={3} />
                            </button>
                        )}

                        {/* Índice */}
                        <span className="h-5 min-w-[22px] px-1 rounded-md bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F] flex items-center justify-center font-black text-[10px] shrink-0">
                            #{idx + 1}
                        </span>

                        {/* Badge Tipo */}
                        <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 shrink-0 leading-none">
                            {tipoLabel}
                        </span>

                        {/* Badge Visual do Motivo Colorido (DOAR = Amarelo | DEFEITO = Vermelho | SOBREPOSIÇÃO = Roxo) */}
                        {isMotivoDoa && (
                            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-yellow-400 text-yellow-950 border border-yellow-500/60 shadow-sm shrink-0 leading-none">
                                🟡 {motivoUpper}
                            </span>
                        )}
                        {isMotivoDefeito && (
                            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-600 text-white border border-red-500 shadow-sm shrink-0 leading-none">
                                🔴 DEFEITO
                            </span>
                        )}
                        {isMotivoSobreposicao && (
                            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-600 text-white border border-purple-500 shadow-sm shrink-0 leading-none">
                                🟣 SOBREPOSIÇÃO
                            </span>
                        )}

                        {/* Campo Serial / ICCID (compacto e nítido) */}
                        <div className="flex items-center gap-1.5 bg-white/90 dark:bg-neutral-950/90 border border-neutral-200 dark:border-neutral-800 rounded-md px-2 py-0.5 min-w-[190px] sm:min-w-[220px] max-w-[260px]">
                            <CardFieldInput
                                value={serialVal}
                                onCommit={(val) => handleInlineChange(item.id, serialField, val)}
                                onCopy={() => sealAndCopySimcard(item, false)}
                                maskType={serialField === 'caid' ? 'upper' : 'iccid'}
                                disabled={!canModifySimcard}
                                placeholder="00000000000000000000"
                                className="w-full bg-transparent font-mono text-[11.5px] leading-tight font-black tracking-wider text-neutral-900 dark:text-neutral-100 outline-none select-all"
                            />
                            {!canModifySimcard && (
                                <Lock
                                    size={10}
                                    onClick={(e) => { e.stopPropagation(); handleProtectedClick(); }}
                                    className="text-neutral-400 hover:text-[#E3000F] cursor-pointer shrink-0"
                                    title="Desbloquear Edição de ICCID"
                                />
                            )}
                        </div>

                        {/* Botão Copiar (muda automaticamente para Copiar s/ Selo quando Gestor ativa Modo Auditoria) */}
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                sealAndCopySimcard(item, true);
                            }}
                            className={`px-2.5 py-0.5 h-6 rounded-md text-[10.5px] font-bold uppercase tracking-wider flex items-center gap-1 shrink-0 transition-all shadow-sm ${
                                isCopied
                                    ? 'bg-emerald-600 text-white shadow-emerald-500/20'
                                    : isManagerAuditor && isAuditMode
                                    ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-500/20 ring-1 ring-amber-400/50'
                                    : 'bg-[#E3000F] hover:bg-red-700 text-white shadow-red-500/20'
                            }`}
                            title={
                                isManagerAuditor && isAuditMode
                                    ? 'Modo Auditoria Ativo: Copiar Chip sem aplicar Selo Digital'
                                    : 'Copiar Chip e selar caixinha como EM USO'
                            }
                        >
                            {isCopied ? <Check size={11} /> : isManagerAuditor && isAuditMode ? <Eye size={11} /> : <Copy size={11} />}
                            <span>{isCopied ? 'Copiado' : isManagerAuditor && isAuditMode ? 'Copiar s/ Selo' : 'Copiar'}</span>
                        </button>

                        {/* Selo Digital EM USO Compacto no Topo */}
                        {item.emUsoPor && (
                            <div className="flex items-center gap-1 px-2 py-0.5 h-6 rounded-md bg-red-100/90 dark:bg-red-950/60 border border-[#E3000F]/30 text-[10.5px] shrink-0 max-w-full">
                                <span className="relative flex h-1.5 w-1.5 shrink-0">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E3000F] opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#E3000F]"></span>
                                </span>
                                <span className="font-black text-[9.5px] text-[#E3000F] uppercase tracking-wider shrink-0">
                                    EM USO:
                                </span>
                                <span className="font-bold text-[10.5px] text-neutral-800 dark:text-neutral-200 truncate max-w-[210px]" title={item.emUsoPor}>
                                    {item.emUsoPor}
                                </span>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenSealRemovalModal(item, serialVal);
                                    }}
                                    className="ml-0.5 text-[8.5px] font-bold uppercase text-neutral-500 hover:text-[#E3000F] px-1.5 py-0.2 rounded bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 shrink-0 leading-tight"
                                    title="Remover Selo Digital (Apenas Gestão)"
                                >
                                    Remover
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Ações Laterais do SimCard: Botão Atribuir (Somente Gestão) + Excluir */}
                    <div className="flex items-center justify-end gap-1 shrink-0">
                        {canAssignSimcard && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenAssignModal(item, serialVal, tipoLabel);
                                }}
                                className={`px-2 py-0.5 h-6 rounded-md text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer shrink-0 border ${
                                    item.emUsoPor
                                        ? 'bg-neutral-100 dark:bg-neutral-800/80 text-neutral-400 dark:text-neutral-500 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
                                        : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600 shadow-sm shadow-indigo-500/20'
                                }`}
                                title={
                                    item.emUsoPor
                                        ? `Chip já selado em uso por ${item.emUsoPor}. Remova o selo antes se precisar reatribuir.`
                                        : 'Atribuir este chip manualmente a um vendedor (Visão Exclusiva Gestão)'
                                }
                            >
                                {item.emUsoPor ? <Lock size={10} /> : <UserPlus size={11} />}
                                <span>Atribuir</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleDeleteRequest(item.id); }}
                            className={`p-1 rounded-md transition-colors ${
                                canModifySimcard
                                    ? 'text-neutral-400 hover:text-[#E3000F] hover:bg-red-50 dark:hover:bg-red-900/20'
                                    : 'text-neutral-300 dark:text-neutral-600 hover:text-neutral-500'
                            }`}
                            title={canModifySimcard ? 'Excluir Caixinha' : 'Autenticação Necessária'}
                        >
                            {canModifySimcard ? <Trash2 size={13} /> : <Lock size={12} />}
                        </button>
                    </div>
                </div>

                {/* Linha Fina dos 8 Campos Preenchíveis (Grid Responsivo Compacto, 100% Editável) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-[max-content_minmax(0,1.1fr)_minmax(0,1.9fr)_minmax(0,1.55fr)_minmax(0,0.95fr)_minmax(0,1.25fr)_minmax(0,0.8fr)_minmax(0,1fr)] gap-1.5 w-full">
                    {/* 1. DATA */}
                    <div
                        className="bg-neutral-100/80 dark:bg-neutral-800/80 border border-neutral-200/80 dark:border-neutral-800 rounded-md px-2 py-0.5 cursor-not-allowed select-none min-w-0"
                        title="Data travada de acordo com a data local (não editável)"
                    >
                        <label className="flex items-center justify-between text-[7.5px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 leading-none">
                            <span>DATA</span>
                            <Lock size={7} className="text-neutral-400" />
                        </label>
                        <input
                            type="text"
                            value={displayDate}
                            readOnly
                            disabled
                            size={Math.max(String(displayDate).length, 5)}
                            className="w-full lg:w-auto bg-transparent text-[11px] leading-tight h-4 font-bold text-neutral-600 dark:text-neutral-300 outline-none cursor-not-allowed"
                        />
                    </div>

                    {/* 2. CELULAR */}
                    <div className={`${innerFieldBoxClass} border rounded-md px-2 py-0.5 focus-within:border-[#E3000F] focus-within:ring-1 focus-within:ring-[#E3000F]/25 transition-all min-w-0`}>
                        <label className="block text-[7.5px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 leading-none">
                            CELULAR
                        </label>
                        <CardFieldInput
                            value={item.celular || item.cpf}
                            onCommit={(val) => handleInlineChange(item.id, 'celular', val)}
                            maskType="celular"
                            placeholder="(00) 00000-0000"
                            className="w-full bg-transparent font-mono text-[11px] leading-tight h-4 font-bold text-neutral-800 dark:text-neutral-100 outline-none"
                        />
                    </div>

                    {/* 3. PLANO */}
                    <div className={`${innerFieldBoxClass} border rounded-md px-2 py-0.5 focus-within:border-[#E3000F] focus-within:ring-1 focus-within:ring-[#E3000F]/25 transition-all min-w-0`}>
                        <label className="block text-[7.5px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 leading-none">
                            PLANO
                        </label>
                        <select
                            value={selectedPlanoValue}
                            onChange={(e) => handleInlineChange(item.id, 'plano', e.target.value)}
                            className="w-full bg-transparent text-[11px] leading-tight h-4 font-bold uppercase text-neutral-800 dark:text-neutral-100 outline-none truncate cursor-pointer"
                        >
                            <option value="" className="text-neutral-500 bg-white dark:bg-neutral-900">Selecione...</option>
                            {SIGLAS_PLANOS.map((p, pIdx) => (
                                <option key={pIdx} value={p.desc} className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900">
                                    {p.desc}
                                </option>
                            ))}
                            {currentPlano && !matchedPlano && (
                                <option value={currentPlano} className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900">
                                    {currentPlano}
                                </option>
                            )}
                        </select>
                    </div>

                    {/* 4. ESPECIFICAÇÃO */}
                    <div className={`${innerFieldBoxClass} border rounded-md px-2 py-0.5 focus-within:border-[#E3000F] focus-within:ring-1 focus-within:ring-[#E3000F]/25 transition-all min-w-0`}>
                        <label className="block text-[7.5px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 leading-none">
                            ESPECIFICAÇÃO
                        </label>
                        <select
                            value={item.especificacao || ''}
                            onChange={(e) => handleInlineChange(item.id, 'especificacao', e.target.value)}
                            className="w-full bg-transparent text-[11px] leading-tight h-4 font-bold uppercase text-neutral-800 dark:text-neutral-100 outline-none cursor-pointer"
                        >
                            <option value="" className="text-neutral-500 bg-white dark:bg-neutral-900">Selecione...</option>
                            <option value="MIGRAÇÃO" className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900">MIGRAÇÃO</option>
                            <option value="PORTIN" className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900">PORTIN</option>
                            <option value="ATIVAÇÃO" className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900">ATIVAÇÃO</option>
                            <option value="TROCA DE CHIP" className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900">TROCA DE CHIP</option>
                        </select>
                    </div>

                    {/* 5. MOTIVO */}
                    <div
                        className={`border rounded-md px-2 py-0.5 transition-all min-w-0 ${
                            isMotivoDoa
                                ? 'bg-yellow-200/80 dark:bg-yellow-500/25 border-yellow-500/70 focus-within:border-yellow-500 focus-within:ring-1 focus-within:ring-yellow-500/40'
                                : isMotivoDefeito
                                ? 'bg-red-200/80 dark:bg-red-500/25 border-red-500/70 focus-within:border-red-500 focus-within:ring-1 focus-within:ring-red-500/40'
                                : isMotivoSobreposicao
                                ? 'bg-purple-200/80 dark:bg-purple-500/25 border-purple-500/70 focus-within:border-purple-500 focus-within:ring-1 focus-within:ring-purple-500/40'
                                : `${innerFieldBoxClass} focus-within:border-[#E3000F] focus-within:ring-1 focus-within:ring-[#E3000F]/25`
                        }`}
                    >
                        <label className="block text-[7.5px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 leading-none">
                            MOTIVO
                        </label>
                        <select
                            value={item.motivo || ''}
                            onChange={(e) => handleInlineChange(item.id, 'motivo', e.target.value)}
                            className={`w-full bg-transparent text-[11px] leading-tight h-4 font-extrabold uppercase outline-none cursor-pointer truncate ${
                                isMotivoDoa
                                    ? 'text-yellow-900 dark:text-yellow-200'
                                    : isMotivoDefeito
                                    ? 'text-red-800 dark:text-red-200'
                                    : isMotivoSobreposicao
                                    ? 'text-purple-800 dark:text-purple-200'
                                    : 'text-neutral-800 dark:text-neutral-100'
                            }`}
                        >
                            <option value="" className="text-neutral-500 bg-white dark:bg-neutral-900">Selecione...</option>
                            <option value="TR" className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900">TR</option>
                            <option value="DOAR" className="text-amber-600 dark:text-yellow-300 font-bold bg-white dark:bg-neutral-900">DOAR</option>
                            <option value="PAGO" className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900">PAGO</option>
                            <option value="DEFEITO" className="text-red-600 dark:text-red-400 font-bold bg-white dark:bg-neutral-900">DEFEITO</option>
                            <option value="SOBREPOSIÇÃO" className="text-purple-600 dark:text-purple-400 font-bold bg-white dark:bg-neutral-900">SOBREPOSIÇÃO</option>
                            <option value="TROCA P/M CÓDIGO" className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900">TROCA P/M CÓDIGO</option>
                            <option value="TROCA P/O CÓDIGO" className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900">TROCA P/O CÓDIGO</option>
                        </select>
                    </div>

                    {/* 6. CLIENTE */}
                    <div className={`${innerFieldBoxClass} border rounded-md px-2 py-0.5 focus-within:border-[#E3000F] focus-within:ring-1 focus-within:ring-[#E3000F]/25 transition-all min-w-0`}>
                        <label className="block text-[7.5px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 leading-none">
                            CLIENTE
                        </label>
                        <CardFieldInput
                            value={item.cliente}
                            onCommit={(val) => handleInlineChange(item.id, 'cliente', val)}
                            maskType="upper"
                            placeholder="NOME DO CLIENTE"
                            className="w-full bg-transparent text-[11px] leading-tight h-4 font-bold uppercase text-neutral-800 dark:text-neutral-100 outline-none truncate"
                        />
                    </div>

                    {/* 7. VALOR */}
                    <div className={`${innerFieldBoxClass} border rounded-md px-2 py-0.5 focus-within:border-[#E3000F] focus-within:ring-1 focus-within:ring-[#E3000F]/25 transition-all min-w-0`}>
                        <label className="block text-[7.5px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 leading-none">
                            VALOR
                        </label>
                        <CardFieldInput
                            value={item.valor}
                            onCommit={(val) => handleInlineChange(item.id, 'valor', val)}
                            maskType="valor"
                            placeholder="R$ 0,00"
                            className="w-full bg-transparent text-[11px] leading-tight h-4 font-black text-[#E3000F] dark:text-red-400 outline-none"
                        />
                    </div>

                    {/* 8. OBS */}
                    <div className={`${innerFieldBoxClass} border rounded-md px-2 py-0.5 focus-within:border-[#E3000F] focus-within:ring-1 focus-within:ring-[#E3000F]/25 transition-all min-w-0`}>
                        <label className="block text-[7.5px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 leading-none">
                            <span className="inline-flex items-center gap-1">OBS {!(isManagerAuditor && isAuditMode) && <Lock size={7} />}</span>
                        </label>
                        <select
                            disabled={!(isManagerAuditor && isAuditMode)}
                            title={isManagerAuditor && isAuditMode ? 'Observação' : 'Liberado somente para Gestores com o modo "Auditar Chips" ativo'}
                            value={item.observacao || ''}
                            onChange={(e) => handleInlineChange(item.id, 'observacao', e.target.value)}
                            className={`w-full bg-transparent text-[11px] leading-tight h-4 font-bold uppercase outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 truncate ${
                                obsUpper === 'ECLI'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : obsUpper === 'NÃO PAGO' || obsUpper === 'NAO PAGO'
                                    ? 'text-red-700 dark:text-red-400'
                                    : obsUpper
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-neutral-800 dark:text-neutral-100'
                            }`}
                        >
                            <option value="" className="text-neutral-500 bg-white dark:bg-neutral-900">Selecione...</option>
                            <option value="ECLI" className="text-emerald-600 font-bold bg-white dark:bg-neutral-900">ECLI</option>
                            <option value="DPS" className="text-amber-600 font-bold bg-white dark:bg-neutral-900">DPS</option>
                            <option value="EFETUAR DOAÇÃO" className="text-amber-600 font-bold bg-white dark:bg-neutral-900">EFETUAR DOAÇÃO</option>
                            <option value="ABRIR CHAMADO" className="text-amber-600 font-bold bg-white dark:bg-neutral-900">ABRIR CHAMADO</option>
                            <option value="NÃO PAGO" className="text-red-600 font-bold bg-white dark:bg-neutral-900">NÃO PAGO</option>
                        </select>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <>
            <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-sm border border-neutral-200 dark:border-neutral-800 overflow-hidden flex flex-col h-full animate-fade-in transition-colors">
                {/* Cabeçalho */}
                <div className="p-3 border-b border-neutral-100 dark:border-neutral-800 flex flex-wrap gap-2.5 justify-between items-center bg-white dark:bg-neutral-900 shrink-0">
                    <h2
                        onDoubleClick={() => setIsOptionsCollapsed(!isOptionsCollapsed)}
                        className="font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-2 cursor-pointer select-none hover:text-[#E3000F] transition-colors"
                        title="Duplo clique para expandir/recolher as opções"
                    >
                        <SimCardIcon size={20} className="text-[#E3000F]" />
                        <span>SIMCARD'S</span>
                        {canModifySimcard ? (
                            <span className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-[10px] px-2 py-0.5 rounded flex items-center gap-1 font-bold uppercase ml-2">
                                <Unlock size={12} /> Edição Liberada
                            </span>
                        ) : (
                            <span
                                onClick={handleProtectedClick}
                                className="bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 text-[10px] px-2 py-0.5 rounded flex items-center gap-1 font-bold uppercase ml-2 cursor-pointer hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                                title="Desbloquear Edição"
                            >
                                <Lock size={12} /> Acesso Restrito
                            </span>
                        )}
                    </h2>
                    {!isOptionsCollapsed && (
                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                            <div className="relative flex-1 sm:w-64">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Buscar ICCID, celular, cliente..."
                                    className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-800 dark:text-neutral-100 outline-none focus:border-[#E3000F]"
                                />
                            </div>
                            {!globalUser && (
                                <button
                                    onClick={() => setAuthModal({ isOpen: true, pendingAction: null, pendingId: null })}
                                    className="px-3 py-1.5 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 text-xs sm:text-sm font-medium rounded-xl hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors flex items-center gap-1"
                                >
                                    <Lock size={14} /> Autenticar
                                </button>
                            )}
                            {canManageSellerTables && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSellerTableSearch('');
                                        setIsSellerTablesModalOpen(true);
                                    }}
                                    className="px-3 py-1.5 bg-neutral-900 dark:bg-neutral-800 hover:bg-neutral-800 dark:hover:bg-neutral-700 border border-neutral-800 dark:border-neutral-600 text-white text-xs font-bold rounded-xl transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
                                    title="Criar ou gerenciar tabelas individuais de vendedores (Exclusivo GEEK, SENIOR, GERENTE e ADM)"
                                >
                                    <UserPlus size={15} className="text-[#E3000F]" />
                                    <span>+ Tabela Individual</span>
                                    {enabledSellerTabs.length > 0 && (
                                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-[#E3000F] text-white">
                                            {enabledSellerTabs.length}
                                        </span>
                                    )}
                                </button>
                            )}
                            {canModifySimcard && (
                                <>
                                    <button
                                        type="button"
                                        onClick={handleExportExcel}
                                        className="px-3.5 py-1.5 bg-[#107c41] text-white text-xs font-bold rounded-xl hover:bg-[#0c5e31] transition-colors shadow-sm shadow-green-700/30 flex items-center gap-1.5"
                                    >
                                        Exportar Excel
                                    </button>
                                    <button
                                        onClick={() => setIsBatchModalOpen(true)}
                                        className="px-3.5 py-1.5 bg-[#E3000F] text-white text-xs font-bold rounded-xl hover:bg-red-700 transition-colors shadow-sm shadow-red-500/30 flex items-center gap-1.5"
                                    >
                                        <FileSpreadsheet size={15} /> + Lote
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                </div>

                {/* Abas de Categorias + Tabelas Individuais Criadas pela Gestão */}
                <div
                    className="flex items-center overflow-x-auto bg-neutral-50 dark:bg-neutral-900/50 border-b border-neutral-200 dark:border-neutral-800 scrollbar-hide shrink-0"
                    onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}
                >
                    {dynamicTabs.map(tab => (
                        <button
                            key={tab}
                            onClick={() => setSimcardActiveTab(tab)}
                            className={`px-4 py-2 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors border-b-[3px] ${
                                currentTab === tab
                                    ? 'border-[#E3000F] text-[#E3000F] bg-white dark:bg-neutral-900'
                                    : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                            }`}
                        >
                            {['GESTAO', 'SOBREPOSIÇÃO', 'ACOMPANHAR', 'ESTOQUE TVBOX'].includes(tab) ? tab : getFirstName(tab)}
                        </button>
                    ))}
                    {canManageSellerTables && (
                        <button
                            type="button"
                            onClick={() => {
                                setSellerTableSearch('');
                                setIsSellerTablesModalOpen(true);
                            }}
                            className="ml-2 mr-3 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider whitespace-nowrap bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F] hover:bg-[#E3000F] hover:text-white border border-red-200 dark:border-[#E3000F]/30 transition-all flex items-center gap-1 shrink-0 cursor-pointer"
                            title="Criar tabela individual para vendedor"
                        >
                            <Plus size={12} /> Criar Individual
                        </button>
                    )}
                </div>

                {/* Legenda do Selo Digital + Botão de Auditoria Exclusivo de Gestores */}
                <div className="bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 px-3.5 py-1.5 shrink-0 overflow-x-auto scrollbar-hide no-print">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className={`flex items-center gap-2 text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-colors ${
                            isManagerAuditor && isAuditMode
                                ? 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700'
                                : 'text-[#E3000F] bg-red-50 dark:bg-[#E3000F]/10 border-red-100 dark:border-[#E3000F]/20'
                        }`}>
                            {isManagerAuditor && isAuditMode ? <Eye size={13} className="shrink-0" /> : <ShieldCheck size={13} className="shrink-0" />}
                            <span>
                                {isManagerAuditor && isAuditMode
                                    ? 'MODO AUDITORIA ATIVO: Todos os Chips podem ser verificados e copiados sem deixar Selo Digital.'
                                    : 'Selo Digital "EM USO" automático ao copiar • Remoção exclusiva mediante Login e Senha (exceto Vendedor)'}
                            </span>
                        </div>

                        {isManagerAuditor && (
                            <button
                                type="button"
                                onClick={() => {
                                    const next = !isAuditMode;
                                    setIsAuditMode(next);
                                    toast(
                                        next
                                            ? 'Modo Auditoria ATIVADO: você pode copiar qualquer Chip sem deixar selo.'
                                            : 'Modo Auditoria DESATIVADO: o Selo Digital voltou ao padrão.',
                                        { icon: next ? '🔎' : '🛡️', duration: 3200 }
                                    );
                                }}
                                aria-pressed={isAuditMode}
                                className={`px-3 py-1 rounded-xl text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer border shrink-0 select-none ${
                                    isAuditMode
                                        ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 shadow-md shadow-amber-500/25 ring-2 ring-amber-400/40'
                                        : 'bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 border-neutral-300 dark:border-neutral-700'
                                }`}
                                title="Exclusivo Gestores: selecione para auditar e copiar qualquer Chip da tabela sem aplicar Selo Digital"
                            >
                                <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border transition-colors ${
                                    isAuditMode
                                        ? 'bg-white border-white text-amber-600'
                                        : 'border-neutral-400 dark:border-neutral-500 bg-transparent'
                                }`}>
                                    {isAuditMode && <Check size={11} strokeWidth={3} />}
                                </span>
                                <Eye size={13} />
                                <span>{isAuditMode ? 'Auditoria Ativa (Copiar s/ Selo)' : 'Auditar Chips (Copiar s/ Selo)'}</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Barra de Ação em Lote: Exclusão Múltipla de Chips Selecionados */}
                {canModifySimcard && selectedDeleteIds.length > 0 && (
                    <div className="bg-red-50/90 dark:bg-[#E3000F]/15 border-b border-[#E3000F]/30 px-3.5 py-2 shrink-0 flex flex-wrap items-center justify-between gap-2 animate-fade-in no-print">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-[#E3000F] dark:text-red-300">
                            <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-md bg-[#E3000F] text-white text-[11px] font-black">
                                {selectedDeleteIds.length}
                            </span>
                            <span>Chip(s) selecionado(s) para exclusão</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedDeleteIds([]);
                                    setLastToggledDeleteId(null);
                                }}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                            >
                                Limpar seleção
                            </button>
                            <button
                                type="button"
                                onClick={handleBatchDeleteSelected}
                                className="px-3 py-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider bg-[#E3000F] hover:bg-red-700 text-white shadow-sm shadow-red-500/30 flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                                <Trash2 size={13} /> Excluir Selecionados ({selectedDeleteIds.length})
                            </button>
                        </div>
                    </div>
                )}

                {/* Grid de Caixinhas (Cards Finos) */}
                <div className="overflow-auto flex-1 bg-neutral-50/50 dark:bg-neutral-950/60 p-3 space-y-5">
                    {currentTab === 'ESTOQUE TVBOX' ? (() => {
                        const tvBoxItems = (simcardsData || []).filter(item => item.owner === currentTab && filterBySearch(item));
                        const allTvSelected = tvBoxItems.length > 0 && tvBoxItems.every(i => selectedDeleteIds.includes(i.id));
                        return (
                            <div>
                                <div className="flex items-center justify-between mb-2.5 px-1 flex-wrap gap-2">
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 rounded-xl bg-red-50 dark:bg-[#E3000F]/10 text-[#E3000F]">
                                            <Tv size={16} />
                                        </div>
                                        <h3 className="font-black uppercase text-xs sm:text-sm tracking-wider text-neutral-800 dark:text-neutral-100">
                                            CAID: TV BOX
                                        </h3>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {canModifySimcard && tvBoxItems.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => toggleSelectGroupForDelete(tvBoxItems)}
                                                className={`px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider border flex items-center gap-1.5 transition-all cursor-pointer ${
                                                    allTvSelected
                                                        ? 'bg-[#E3000F] border-[#E3000F] text-white'
                                                        : 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:border-[#E3000F]'
                                                }`}
                                            >
                                                <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${allTvSelected ? 'bg-white border-white text-[#E3000F]' : 'border-neutral-400'}`}>
                                                    {allTvSelected && <Check size={10} strokeWidth={3} />}
                                                </span>
                                                <span>{allTvSelected ? 'Desmarcar todos' : 'Selecionar todos'}</span>
                                            </button>
                                        )}
                                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-neutral-200/80 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                                            {tvBoxItems.length} caixinha(s)
                                        </span>
                                    </div>
                                </div>
                                {tvBoxItems.length === 0 ? (
                                    <div className="text-center py-8 bg-white dark:bg-neutral-900 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 text-neutral-400 dark:text-neutral-500 font-medium text-sm">
                                        Nenhum TV BOX encontrado nesta seção.
                                    </div>
                                ) : (
                                    <div className="flex flex-col space-y-1.5">
                                        {tvBoxItems.map((item, idx) => renderSimcardCard(item, idx, 'TV BOX', 'caid', tvBoxItems))}
                                    </div>
                                )}
                            </div>
                        );
                    })() : (<>
                        {currentTab === 'ACOMPANHAR' && canModifySimcard && (() => {
                            const acompItems = (simcardsData || []).filter(i => i.owner === 'ACOMPANHAR');
                            return (
                                <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-sm">
                                    <span className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
                                        {acompItems.length} simcard(s) em acompanhamento
                                    </span>
                                    <button
                                        type="button"
                                        disabled={acompItems.length === 0}
                                        onClick={() => {
                                            if (!window.confirm('Você confirma que já efetuou os acompanhamentos sobre os Chips?')) return;
                                            const total = acompItems.length;
                                            setSimcardsData(prev => prev.filter(i => i.owner !== 'ACOMPANHAR'));
                                            toast.success(`${total} simcard(s) removido(s) da aba ACOMPANHAR.`);
                                        }}
                                        className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 bg-[#E3000F] hover:bg-red-700 text-white shadow-md disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        <Trash2 size={13} /> Limpar Todos
                                    </button>
                                </div>
                            );
                        })()}
                        {['FÍSICO', 'VIRTUAL (E-SIM)'].map((tipoLote) => {
                            const isFisico = tipoLote === 'FÍSICO';
                            const filteredData = (simcardsData || []).filter(item => {
                                if (item.owner !== currentTab) return false;
                                const matchType = isFisico
                                    ? (item.simcardFisico || (!item.simcardFisico && !item.simcardEsim))
                                    : (item.simcardEsim && !item.simcardFisico);
                                return matchType && filterBySearch(item);
                            });

                            const serialField = isFisico ? 'simcardFisico' : 'simcardEsim';
                            const badgeLabel = isFisico ? 'SIMCARD FÍSICO' : 'E-SIM VIRTUAL';
                            const theme = { label: isFisico ? 'CHIP FÍSICO' : 'E-SIM VIRTUAL' };
                            const allGroupSelected = filteredData.length > 0 && filteredData.every(i => selectedDeleteIds.includes(i.id));

                            return (
                                <div key={tipoLote}>
                                    {!isFisico && (
                                        <div className="flex items-center gap-4 my-5" aria-hidden="true">
                                            <div className="flex-1 h-px bg-gradient-to-r from-transparent via-[#E3000F]/40 to-[#E3000F]/70" />
                                            <div className="flex items-center gap-2 px-3.5 py-1 rounded-full bg-white dark:bg-neutral-900 border border-[#E3000F]/30 shadow-sm">
                                                <CreditCard size={12} className="text-neutral-400" />
                                                <span className="w-1.5 h-1.5 rounded-full bg-[#E3000F]" />
                                                <Smartphone size={12} className="text-[#E3000F]" />
                                            </div>
                                            <div className="flex-1 h-px bg-gradient-to-l from-transparent via-[#E3000F]/40 to-[#E3000F]/70" />
                                        </div>
                                    )}
                                    <div className="sticky top-0 z-10 -mx-3 px-3 py-1.5 mb-2 bg-neutral-50/90 dark:bg-neutral-950/90 backdrop-blur-sm">
                                        <div className="flex items-center justify-between pl-2.5 border-l-4 border-[#E3000F] flex-wrap gap-2">
                                            <div className="flex items-center gap-2">
                                                <div className="p-1 rounded-lg bg-red-50 dark:bg-[#E3000F]/10 text-[#E3000F]">
                                                    {isFisico ? <CreditCard size={14} /> : <Smartphone size={14} />}
                                                </div>
                                                <h3 className="font-black uppercase text-xs sm:text-sm tracking-[0.15em] text-neutral-800 dark:text-neutral-100">
                                                    {theme.label}
                                                </h3>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {canModifySimcard && filteredData.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleSelectGroupForDelete(filteredData)}
                                                        className={`px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider border flex items-center gap-1.5 transition-all cursor-pointer ${
                                                            allGroupSelected
                                                                ? 'bg-[#E3000F] border-[#E3000F] text-white'
                                                                : 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:border-[#E3000F]'
                                                        }`}
                                                    >
                                                        <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${allGroupSelected ? 'bg-white border-white text-[#E3000F]' : 'border-neutral-400'}`}>
                                                            {allGroupSelected && <Check size={10} strokeWidth={3} />}
                                                        </span>
                                                        <span>{allGroupSelected ? 'Desmarcar todos' : 'Selecionar todos'}</span>
                                                    </button>
                                                )}
                                                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-neutral-200/80 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                                                    {filteredData.length} caixinha(s)
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                    {filteredData.length === 0 ? (
                                        <div className="text-center py-6 bg-white dark:bg-neutral-900 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 text-neutral-400 dark:text-neutral-500 font-medium text-sm">
                                            Nenhum registro encontrado em {theme.label}.
                                        </div>
                                    ) : (
                                        <div className="flex flex-col space-y-1.5">
                                            {filteredData.map((item, idx) => renderSimcardCard(item, idx, badgeLabel, serialField, filteredData))}
                                        </div>
                                    )}
                                    </div>
                                </div>
                            );
                        })}
                    </>)}
                </div>
            </div>

            {/* Modal de Remoção de Selo Digital (Permissão exclusiva e pontual para a remoção) */}
            {sealRemovalModal.isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 no-print">
                    <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-md overflow-hidden animate-fade-in">
                        <div className="p-5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-neutral-800/70">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F] flex items-center justify-center">
                                    <KeyRound size={18} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black uppercase tracking-wider text-neutral-800 dark:text-neutral-100">
                                        Remover Selo Digital
                                    </h3>
                                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                        Autorização pontual (somente cargos superiores a Vendedor)
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={handleCloseSealRemovalModal}
                                className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-700 transition-colors"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleConfirmSealRemoval} className="p-5 space-y-4">
                            <div className="p-3 rounded-xl bg-red-50/70 dark:bg-[#E3000F]/10 border border-red-200/70 dark:border-[#E3000F]/30 text-xs space-y-1">
                                <div className="flex items-center justify-between">
                                    <span className="font-bold text-neutral-500 dark:text-neutral-400 uppercase text-[10px]">ICCID / CAID:</span>
                                    <span className="font-mono font-black text-neutral-800 dark:text-neutral-100">{sealRemovalModal.serial || '-'}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="font-bold text-neutral-500 dark:text-neutral-400 uppercase text-[10px]">Selo Atual:</span>
                                    <span className="font-black text-[#E3000F] dark:text-red-400 truncate max-w-[230px]">{sealRemovalModal.sealOwner}</span>
                                </div>
                            </div>

                            {sealAuthError && (
                                <div className="p-3 rounded-xl bg-red-100 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-bold">
                                    {sealAuthError}
                                </div>
                            )}

                            <div>
                                <label className="block text-[11px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                                    Login / Matrícula Autorizador
                                </label>
                                <input
                                    type="text"
                                    value={sealAuthUser}
                                    onChange={(e) => setSealAuthUser(e.target.value.toUpperCase())}
                                    placeholder="Ex: LB24, GERENTE, ADM..."
                                    autoFocus
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-sm font-bold uppercase text-neutral-800 dark:text-neutral-100 outline-none focus:border-[#E3000F]"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-black uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                                    Senha de Acesso
                                </label>
                                <input
                                    type="password"
                                    value={sealAuthPass}
                                    onChange={(e) => setSealAuthPass(e.target.value)}
                                    placeholder="Digite sua senha..."
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-sm font-bold text-neutral-800 dark:text-neutral-100 outline-none focus:border-[#E3000F]"
                                />
                                <p className="text-[10px] text-neutral-400 dark:text-neutral-500 mt-1.5">
                                    * A permissão desta senha serve exclusivamente para remover este selo e não mantém o painel desbloqueado.
                                </p>
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={handleCloseSealRemovalModal}
                                    className="px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={sealAuthLoading}
                                    className="px-5 py-2.5 rounded-xl bg-[#E3000F] hover:bg-red-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-red-500/20 flex items-center gap-1.5"
                                >
                                    <Unlock size={14} />
                                    <span>{sealAuthLoading ? 'Validando...' : 'Autorizar e Remover'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {isBatchModalOpen && (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-4 no-print">
                    <div className="flex min-h-full items-center justify-center">
                        <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl w-full max-w-3xl animate-fade-in transition-colors">
                            <div className="p-6 border-b border-neutral-100 dark:border-neutral-800 flex justify-between items-center bg-neutral-50 dark:bg-neutral-800 rounded-t-2xl">
                                <div>
                                    <h2 className="text-xl font-bold text-neutral-800 dark:text-neutral-100">Cadastro em Lote</h2>
                                    <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                                        Insira os códigos para criar as caixinhas na seção <strong className="text-[#E3000F]">{currentTab}</strong>. Cada ICCID deve conter <strong>obrigatoriamente 20 caracteres numéricos</strong> (mínimo e máximo).
                                    </p>
                                </div>
                                <button
                                    onClick={() => setIsBatchModalOpen(false)}
                                    className="w-8 h-8 flex items-center justify-center bg-white dark:bg-neutral-700 border border-neutral-200 dark:border-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-600 text-neutral-600 dark:text-neutral-300 rounded-full transition-colors"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                            <div className="p-6 space-y-6">
                                <div>
                                    <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider flex items-center gap-1.5">
                                        <span>Data do Lote (Data Local Travada)</span>
                                        <Lock size={12} className="text-[#E3000F]" />
                                    </label>
                                    <input
                                        type="date"
                                        value={getTodaySP()}
                                        readOnly
                                        disabled
                                        className="w-full md:w-1/2 bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 text-neutral-500 dark:text-neutral-400 px-3 py-2.5 rounded-lg mt-1 outline-none cursor-not-allowed font-bold"
                                    />
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative">
                                    {currentTab !== 'ESTOQUE TVBOX' && (
                                        <div className="hidden md:block absolute left-1/2 top-0 bottom-0 w-px bg-neutral-200 dark:bg-neutral-700 -translate-x-1/2"></div>
                                    )}

                                    {currentTab !== 'ESTOQUE TVBOX' && (
                                        <div className="md:pr-3">
                                            <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider flex justify-between items-end mb-1">
                                                <span>Lote Físico (ICCID)</span>
                                                <span className="text-[10px] bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded text-neutral-500 dark:text-neutral-400">
                                                    Máx. 20 dígitos/linha ({(batchData.fisicos || '').split(/\r?\n/).filter(l => l.replace(/\D/g, '').length === 20).length} válido(s))
                                                </span>
                                            </label>
                                            <textarea
                                                value={batchData.fisicos}
                                                onChange={e => setBatchData({ ...batchData, fisicos: sanitizeBatchIccidText(e.target.value) })}
                                                rows={8}
                                                wrap="off"
                                                spellCheck={false}
                                                className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 px-3 py-3 rounded-lg outline-none focus:ring-1 focus:ring-[#E3000F] font-mono text-sm resize-none whitespace-pre overflow-x-auto"
                                                placeholder="Ex:&#10;89550532010074916929&#10;89550532010074916930"
                                            />
                                        </div>
                                    )}

                                    {currentTab === 'ESTOQUE TVBOX' ? (
                                        <div className="col-span-1 md:col-span-2">
                                            <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider flex justify-between items-end mb-1">
                                                <span>Lote TV BOX (CAID)</span>
                                                <span className="text-[10px] bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded text-neutral-400 dark:text-neutral-500">Um por linha</span>
                                            </label>
                                            <textarea
                                                value={batchData.caids || ''}
                                                onChange={e => setBatchData({ ...batchData, caids: e.target.value })}
                                                rows={8}
                                                wrap="off"
                                                spellCheck={false}
                                                className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 px-3 py-3 rounded-lg outline-none focus:ring-1 focus:ring-[#E3000F] font-mono text-sm resize-none whitespace-pre overflow-x-auto"
                                                placeholder="Ex:&#10;001234567890&#10;001234567891"
                                            />
                                        </div>
                                    ) : (
                                        <div className="md:pl-3 pt-6 md:pt-0 border-t border-neutral-200 dark:border-neutral-700 md:border-0">
                                            <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider flex justify-between items-end mb-1">
                                                <span>Lote Virtual (E-SIM)</span>
                                                <span className="text-[10px] bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded text-neutral-500 dark:text-neutral-400">
                                                    Máx. 20 dígitos/linha ({(batchData.esims || '').split(/\r?\n/).filter(l => l.replace(/\D/g, '').length === 20).length} válido(s))
                                                </span>
                                            </label>
                                            <textarea
                                                value={batchData.esims}
                                                onChange={e => setBatchData({ ...batchData, esims: sanitizeBatchIccidText(e.target.value) })}
                                                rows={8}
                                                wrap="off"
                                                spellCheck={false}
                                                className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 px-3 py-3 rounded-lg outline-none focus:ring-1 focus:ring-[#E3000F] font-mono text-sm resize-none whitespace-pre overflow-x-auto"
                                                placeholder="Ex:&#10;89550532010074916929&#10;89550532010074916930"
                                            />
                                        </div>
                                    )}
                                </div>
                                {currentTab !== 'ESTOQUE TVBOX' && (() => {
                                    const existingSet = new Set();
                                    (simcardsData || []).forEach(sc => {
                                        const f = String(sc.simcardFisico || '').replace(/\D/g, '');
                                        const e = String(sc.simcardEsim || '').replace(/\D/g, '');
                                        if (f) existingSet.add(f);
                                        if (e) existingSet.add(e);
                                    });
                                    const seenInBatch = new Set();
                                    let dupCount = 0;
                                    let newCount = 0;
                                    [
                                        ...(batchData.fisicos || '').split(/\r?\n/),
                                        ...(batchData.esims || '').split(/\r?\n/)
                                    ].forEach(line => {
                                        const d = line.replace(/\D/g, '');
                                        if (d.length !== 20) return;
                                        if (existingSet.has(d) || seenInBatch.has(d)) {
                                            dupCount++;
                                        } else {
                                            seenInBatch.add(d);
                                            newCount++;
                                        }
                                    });
                                    if (dupCount === 0) return null;
                                    return (
                                        <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center justify-between gap-2">
                                            <span>
                                                ⚠️ {dupCount} ICCID(s) repetido(s) já constam na planilha e serão removidos automaticamente ao salvar ({newCount} novo(s) entrarão).
                                            </span>
                                        </div>
                                    );
                                })()}
                                <div className="pt-2 flex justify-end gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setIsBatchModalOpen(false)}
                                        className="px-6 py-3 border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 font-medium rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        onClick={handleBatchSubmit}
                                        className="px-8 py-3 bg-[#E3000F] text-white font-medium rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-500/30 flex items-center gap-2"
                                    >
                                        Adicionar Caixinhas
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Criação / Gestão de Tabelas Individuais de Vendedores (Exclusivo GEEK, SENIOR, GERENTE e ADM) */}
            {isSellerTablesModalOpen && canManageSellerTables && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 no-print" onClick={() => setIsSellerTablesModalOpen(false)}>
                    <div
                        className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-lg overflow-hidden animate-fade-in flex flex-col max-h-[88vh]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="p-5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-neutral-800/70 shrink-0">
                            <div className="flex items-center gap-2.5">
                                <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F] flex items-center justify-center shrink-0">
                                    <Users size={20} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black uppercase tracking-wider text-neutral-800 dark:text-neutral-100">
                                        Tabelas Individuais de Vendedores
                                    </h3>
                                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                        Exclusivo GEEK, SÊNIOR, GERENTE e ADM • Padrão: Somente GESTÃO
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsSellerTablesModalOpen(false)}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-700 transition-colors"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 overflow-y-auto flex-1">
                            <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                                As tabelas individuais <strong>não são mais criadas automaticamente</strong> no login do vendedor. Caso a gestão prefira operar centralizada, basta manter somente a aba <strong className="text-[#E3000F]">GESTÃO</strong> ou criar abaixo apenas as tabelas individuais necessárias.
                            </div>

                            <div className="relative">
                                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                                <input
                                    type="text"
                                    value={sellerTableSearch}
                                    onChange={(e) => setSellerTableSearch(e.target.value)}
                                    placeholder="Buscar vendedor cadastrado..."
                                    className="w-full pl-9 pr-3 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold text-neutral-800 dark:text-neutral-100 outline-none focus:border-[#E3000F]"
                                />
                            </div>

                            {(() => {
                                const combinedNames = Array.from(
                                    new Set([
                                        ...allRegisteredSellers,
                                        ...enabledSellerTabs
                                    ])
                                ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

                                const filteredNames = combinedNames.filter(name =>
                                    !sellerTableSearch.trim() || name.toLowerCase().includes(sellerTableSearch.trim().toLowerCase())
                                );

                                if (filteredNames.length === 0) {
                                    return (
                                        <div className="py-8 text-center text-xs text-neutral-500 dark:text-neutral-400 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-xl">
                                            Nenhum vendedor encontrado na loja.
                                        </div>
                                    );
                                }

                                return (
                                    <div className="space-y-2">
                                        {filteredNames.map((sellerName) => {
                                            const isCreated = enabledSellerTabs.some(t => t.toUpperCase() === sellerName.toUpperCase());
                                            const sellerCardsCount = (simcardsData || []).filter(
                                                sc => String(sc?.owner || '').trim().toUpperCase() === sellerName.toUpperCase()
                                            ).length;

                                            return (
                                                <div
                                                    key={sellerName}
                                                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-all ${
                                                        isCreated
                                                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25'
                                                            : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900'
                                                    }`}
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100 truncate">
                                                                {sellerName}
                                                            </span>
                                                            {isCreated ? (
                                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-600 text-white">
                                                                    Tabela Ativa
                                                                </span>
                                                            ) : (
                                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400">
                                                                    Somente Gestão
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                                                            {sellerCardsCount > 0
                                                                ? `${sellerCardsCount} caixinha(s) vinculada(s) a este nome`
                                                                : 'Nenhuma caixinha individual'}
                                                        </span>
                                                    </div>

                                                    {isCreated ? (
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSimcardActiveTab(sellerName);
                                                                    setIsSellerTablesModalOpen(false);
                                                                }}
                                                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-neutral-200/80 dark:bg-neutral-800 hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                                                            >
                                                                Abrir
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveIndividualTable(sellerName)}
                                                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-100 dark:bg-red-950/60 hover:bg-[#E3000F] text-[#E3000F] hover:text-white transition-colors cursor-pointer"
                                                            >
                                                                Remover
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCreateIndividualTable(sellerName)}
                                                            className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#E3000F] hover:bg-red-700 text-white shadow-sm shadow-red-500/20 flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                                                        >
                                                            <Plus size={13} /> Criar Tabela
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                );
                            })()}
                        </div>

                        <div className="p-4 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/50 flex items-center justify-between gap-3 shrink-0">
                            <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                                {enabledSellerTabs.length === 0
                                    ? 'Modo atual: Somente tabela GESTÃO ativa'
                                    : `${enabledSellerTabs.length} tabela(s) individual(is) ativa(s)`}
                            </span>
                            <button
                                type="button"
                                onClick={() => setIsSellerTablesModalOpen(false)}
                                className="px-5 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
                            >
                                Concluir
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL EXCLUSIVO DA GESTÃO: ATRIBUIR SIMCARD MANUALMENTE AO VENDEDOR */}
            {assignModal.isOpen && canAssignSimcard && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in"
                    onClick={handleCloseAssignModal}
                >
                    <div
                        className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-md max-h-[82vh] flex flex-col overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="p-4 sm:p-5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-600/10 via-white to-white dark:from-indigo-950/50 dark:via-neutral-900 dark:to-neutral-900 shrink-0">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-500/25">
                                    <UserPlus size={20} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-sm sm:text-base font-black text-neutral-900 dark:text-white tracking-tight">
                                        Atribuir {assignModal.tipoLabel} ao Vendedor
                                    </h3>
                                    <p className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 truncate">
                                        {assignModal.serial || 'Sem ICCID'}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={handleCloseAssignModal}
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 shrink-0 space-y-2">
                            <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                Selecione o vendedor que utilizou este chip. O selo digital <strong className="text-[#E3000F]">EM USO</strong> será travado no colaborador escolhido.
                            </p>
                            <div className="relative">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                                <input
                                    type="text"
                                    value={assignSearch}
                                    onChange={(e) => setAssignSearch(e.target.value)}
                                    placeholder="Buscar vendedor por nome ou login..."
                                    autoFocus
                                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-800 dark:text-neutral-100 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                                />
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-1.5">
                            {(() => {
                                const q = assignSearch.trim().toLowerCase();
                                const filtered = assignableUsers.filter(u =>
                                    !q ||
                                    u.name.toLowerCase().includes(q) ||
                                    u.username.toLowerCase().includes(q) ||
                                    u.role.toLowerCase().includes(q)
                                );
                                if (filtered.length === 0) {
                                    return (
                                        <div className="py-8 text-center text-xs text-neutral-400">
                                            Nenhum colaborador encontrado com este filtro.
                                        </div>
                                    );
                                }
                                return filtered.map((u) => (
                                    <button
                                        key={`${u.username}-${u.name}`}
                                        type="button"
                                        onClick={() => handleConfirmAssignSeller(u)}
                                        className="w-full p-3 rounded-xl border border-neutral-200/80 dark:border-neutral-800 hover:border-indigo-500/60 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/30 flex items-center justify-between gap-3 text-left transition-all cursor-pointer group"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 truncate">
                                                    {u.name}
                                                </span>
                                                <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400">
                                                    {u.role}
                                                </span>
                                            </div>
                                            <span className="text-[10.5px] font-mono text-neutral-500 dark:text-neutral-400 block mt-0.5">
                                                LOGIN: {u.username}
                                            </span>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-black uppercase tracking-wider shrink-0 opacity-90 group-hover:opacity-100">
                                            Selecionar
                                        </span>
                                    </button>
                                ));
                            })()}
                        </div>

                        <div className="p-3.5 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/50 flex justify-end shrink-0">
                            <button
                                type="button"
                                onClick={handleCloseAssignModal}
                                className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Datalist das Siglas dos Planos */}
            <datalist id="datalist-siglas-planos">
                {SIGLAS_PLANOS.map((p, idx) => (
                    <option key={idx} value={p.desc} label={p.sigla} />
                ))}
            </datalist>
        </>
    );
};
