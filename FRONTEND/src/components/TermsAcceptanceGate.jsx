import React, { useState, useEffect, useRef } from 'react';
import { ShieldCheck, FileText, CheckCircle2, Lock, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { fetchTermsStatusAPI, acceptTermsAPI } from '../services/api';
import {
    CURRENT_TERMS_VERSION,
    ENTERPRISE_TERMS_CLAUSES,
    ENTERPRISE_DECLARATION_TEXT
} from '../utils/termsEnterprise';

export const TermsAcceptanceGate = ({ globalUser }) => {
    const [mustAccept, setMustAccept] = useState(false);
    const [checked, setChecked] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const checkedUserRef = useRef(null);

    const usernameKey = String(globalUser?.username || '').trim().toUpperCase();

    useEffect(() => {
        if (!usernameKey) return;
        if (checkedUserRef.current === usernameKey) return;
        checkedUserRef.current = usernameKey;

        const cacheKey = `wf_terms_accepted_${usernameKey}_${CURRENT_TERMS_VERSION}`;
        let cachedOk = false;
        try {
            cachedOk = localStorage.getItem(cacheKey) === '1';
        } catch (_) {}

        const verify = async () => {
            try {
                const status = await fetchTermsStatusAPI();
                if (status && status.accepted === true) {
                    try { localStorage.setItem(cacheKey, '1'); } catch (_) {}
                    setMustAccept(false);
                } else {
                    try { localStorage.removeItem(cacheKey); } catch (_) {}
                    setMustAccept(true);
                }
            } catch (err) {
                // Se já tinha confirmação local desta versão, não trava por instabilidade momentânea
                if (!cachedOk) {
                    setMustAccept(false);
                }
            }
        };

        verify();
    }, [usernameKey]);

    const handleConfirmAccept = async () => {
        if (!checked) {
            toast.error('Marque a caixa de declaração de ciência antes de confirmar.');
            return;
        }
        setIsSaving(true);
        try {
            const res = await acceptTermsAPI({
                nome: globalUser?.name || '',
                email: globalUser?.email || ''
            });
            if (res?.success || res?.accepted) {
                const cacheKey = `wf_terms_accepted_${usernameKey}_${CURRENT_TERMS_VERSION}`;
                try { localStorage.setItem(cacheKey, '1'); } catch (_) {}
                setMustAccept(false);
                toast.success('Termo de Ciência registrado com segurança!');
            } else {
                toast.error('Não foi possível registrar seu aceite. Tente novamente.');
            }
        } catch (error) {
            toast.error(error?.message || 'Erro ao salvar ciência dos termos. Tente novamente.');
        } finally {
            setIsSaving(false);
        }
    };

    if (!mustAccept || !usernameKey) return null;

    return (
        <div className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-md p-3 sm:p-5 flex items-center justify-center animate-fade-in no-print">
            <div className="bg-white dark:bg-[#0b0d13] w-full max-w-2xl rounded-3xl shadow-2xl border border-neutral-200 dark:border-white/15 flex flex-col max-h-[92vh] overflow-hidden">
                {/* CABEÇALHO ENTERPRISE */}
                <div className="bg-gradient-to-r from-neutral-950 via-[#2a070b] to-[#E3000F] px-5 py-4 flex items-center justify-between gap-3 shrink-0 text-white">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                            <ShieldCheck size={22} />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h2 className="text-sm sm:text-base font-black uppercase tracking-wide">
                                    Termos de Uso Enterprise & Ciência
                                </h2>
                                <span className="px-2 py-0.5 rounded-full bg-black/35 border border-white/20 text-[10px] font-mono font-bold text-amber-300">
                                    {CURRENT_TERMS_VERSION}
                                </span>
                            </div>
                            <p className="text-[11px] text-red-100/90 font-medium truncate">
                                Leitura obrigatória e registro de ciência para continuidade do acesso
                            </p>
                        </div>
                    </div>
                </div>

                {/* RESUMO DE DESTAQUE */}
                <div className="px-5 pt-4 pb-2 shrink-0">
                    <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                        <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <span>
                            <strong>Aviso Importante:</strong> Esta plataforma é de <strong>uso pessoal e não obrigatório</strong>, <strong>não representa nenhuma companhia</strong> e <strong>não armazena dados sensíveis</strong>. Seu aceite será salvo permanentemente na tabela de ciência com data, hora e identificação.
                        </span>
                    </div>
                </div>

                {/* CLÁUSULAS */}
                <div className="flex-1 overflow-y-auto scrollbar-thin px-5 py-3 space-y-3 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                    {ENTERPRISE_TERMS_CLAUSES.map((clause) => (
                        <div
                            key={clause.num}
                            className="p-3.5 bg-neutral-50 dark:bg-white/[0.03] rounded-2xl border border-neutral-200 dark:border-white/10"
                        >
                            <h4 className="font-black text-neutral-900 dark:text-white uppercase text-[11px] mb-1 flex items-center gap-1.5">
                                <FileText size={13} className="text-[#E3000F] shrink-0" />
                                {clause.num}. {clause.title}
                            </h4>
                            <p>{clause.body}</p>
                        </div>
                    ))}
                </div>

                {/* DECLARAÇÃO & BOTÃO DE ACEITE */}
                <div className="px-5 py-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50/80 dark:bg-neutral-900/90 space-y-3 shrink-0">
                    <label className="flex items-start gap-3 cursor-pointer select-none p-3 rounded-2xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-white/10 hover:border-[#E3000F]/50 transition-colors">
                        <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => setChecked(e.target.checked)}
                            className="mt-0.5 w-4 h-4 accent-[#E3000F] rounded cursor-pointer shrink-0"
                        />
                        <span className="text-[11px] sm:text-xs font-semibold text-neutral-800 dark:text-neutral-200 leading-snug">
                            {ENTERPRISE_DECLARATION_TEXT}
                        </span>
                    </label>

                    <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
                        <span className="text-[10.5px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5 font-medium">
                            <Lock size={12} className="text-[#E3000F]" />
                            Registro auditável em <code className="font-mono font-bold">USUARIOS_TERMO_CIENCIA</code> • Usuário: <strong>{usernameKey}</strong>
                        </span>
                        <button
                            type="button"
                            onClick={handleConfirmAccept}
                            disabled={!checked || isSaving}
                            className={`w-full sm:w-auto px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                                checked && !isSaving
                                    ? 'bg-gradient-to-r from-[#E3000F] to-red-700 hover:from-red-600 hover:to-red-800 text-white shadow-lg shadow-red-600/30 cursor-pointer'
                                    : 'bg-neutral-300 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-500 cursor-not-allowed'
                            }`}
                        >
                            <CheckCircle2 size={16} />
                            {isSaving ? 'Registrando Ciência...' : 'Li, Estou Ciente e Concordo'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
