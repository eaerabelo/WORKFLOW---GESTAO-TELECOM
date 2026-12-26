import React, { useState, useEffect, useRef } from 'react';
import { Cookie, BellRing, ShieldCheck, Smartphone, Monitor, X, Check, Share } from 'lucide-react';
import toast from 'react-hot-toast';
import {
    getNativeNotificationPermission,
    requestNativeNotificationPermission,
    subscribeDeviceToWebPush,
    isIosDevice,
    isRunningStandalone,
    detectDeviceType
} from '../utils/pwaNotifications';
import {
    fetchVapidPublicKeyAPI,
    registerCookieConsentAPI,
    subscribeWebPushAPI,
    sendSelfTestPushAPI
} from '../services/api';

const COOKIE_CONSENT_KEY = 'wf_cookie_consent_v1';
const PUSH_DISMISS_KEY = 'wf_push_prompt_dismissed_at';
const DISMISS_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12h

const hasStoredCookieConsent = () => {
    if (typeof window === 'undefined') return true;
    try {
        if (localStorage.getItem(COOKIE_CONSENT_KEY)) return true;
    } catch (_) {}
    if (typeof document !== 'undefined' && document.cookie.includes('wf_cookie_consent=')) {
        return true;
    }
    return false;
};

const isPushDismissedRecently = () => {
    if (typeof window === 'undefined') return false;
    try {
        const ts = Number(localStorage.getItem(PUSH_DISMISS_KEY) || 0);
        return ts > 0 && (Date.now() - ts) < DISMISS_COOLDOWN_MS;
    } catch (_) {
        return false;
    }
};

export const ConsentAndPushPrompt = ({ globalUser }) => {
    const [cookieAccepted, setCookieAccepted] = useState(() => hasStoredCookieConsent());
    const [pushPerm, setPushPerm] = useState(() => getNativeNotificationPermission());
    const [pushDismissed, setPushDismissed] = useState(() => isPushDismissedRecently());
    const [isActivating, setIsActivating] = useState(false);
    const syncedUserRef = useRef(null);

    const loggedUserKey = String(globalUser?.username || '').trim().toUpperCase();
    const isIosBrowser = isIosDevice() && !isRunningStandalone();
    const deviceType = detectDeviceType();
    const isMobile = deviceType === 'ANDROID' || deviceType === 'IOS' || deviceType === 'MOBILE';

    // Sincronização silenciosa: se o usuário já concedeu permissão de notificação, garante inscrição VAPID no backend
    useEffect(() => {
        if (!loggedUserKey) return;
        if (syncedUserRef.current === loggedUserKey) return;
        const currentPerm = getNativeNotificationPermission();
        setPushPerm(currentPerm);

        if (currentPerm === 'granted') {
            syncedUserRef.current = loggedUserKey;
            subscribeDeviceToWebPush({
                fetchVapidKey: fetchVapidPublicKeyAPI,
                sendSubscriptionToBackend: subscribeWebPushAPI
            }).catch(() => {});
        }
    }, [loggedUserKey]);

    const handleAcceptCookies = async (acceptedAll = true) => {
        try {
            const val = acceptedAll ? 'accepted' : 'essential_only';
            localStorage.setItem(COOKIE_CONSENT_KEY, val);
            document.cookie = `wf_cookie_consent=${val}; path=/; max-age=31536000; SameSite=Lax`;
        } catch (_) {}
        setCookieAccepted(true);
        try {
            await registerCookieConsentAPI(acceptedAll);
        } catch (_) {}
        if (acceptedAll) {
            toast.success('Cookies essenciais e preferências salvos!');
        }
    };

    const handleEnableBackgroundPush = async () => {
        setIsActivating(true);
        try {
            const result = await requestNativeNotificationPermission();
            setPushPerm(result);

            if (result === 'granted') {
                const subRes = await subscribeDeviceToWebPush({
                    fetchVapidKey: fetchVapidPublicKeyAPI,
                    sendSubscriptionToBackend: subscribeWebPushAPI
                });

                if (subRes?.ok) {
                    syncedUserRef.current = loggedUserKey || 'ACTIVE';
                    toast.success('Notificações em segundo plano ativadas para este dispositivo!');
                    // Envia um alerta real do backend para confirmar visualmente no Desktop/Mobile
                    sendSelfTestPushAPI().catch(() => {});
                } else {
                    toast.success('Permissão concedida! O serviço de alertas foi ativado.');
                }
            } else if (result === 'denied') {
                toast.error('Permissão bloqueada no navegador. Você pode liberar clicando no cadeado da barra de endereço.');
            }
        } catch (err) {
            toast.error('Não foi possível ativar notificações neste dispositivo.');
        } finally {
            setIsActivating(false);
        }
    };

    const handleDismissPush = () => {
        try {
            localStorage.setItem(PUSH_DISMISS_KEY, String(Date.now()));
        } catch (_) {}
        setPushDismissed(true);
    };

    // 1) Banner de Consentimento de Cookies (exibido primeiro em computadores e celulares)
    if (!cookieAccepted) {
        return (
            <div className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 z-[75] sm:max-w-md animate-fade-in no-print">
                <div className="bg-white/95 dark:bg-neutral-900/95 backdrop-blur-xl border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F] flex items-center justify-center shrink-0 border border-red-200/70 dark:border-[#E3000F]/30">
                            <Cookie size={20} />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                                <h4 className="text-xs sm:text-sm font-black text-neutral-900 dark:text-white uppercase tracking-wide">
                                    Cookies & Segurança do WorkFlow
                                </h4>
                                <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
                            </div>
                            <p className="text-[11px] sm:text-xs text-neutral-600 dark:text-neutral-300 mt-1 leading-relaxed">
                                Utilizamos cookies protegidos para manter seu acesso seguro em computadores e celulares e habilitar alertas em segundo plano.
                            </p>
                        </div>
                    </div>
                    <div className="mt-3.5 flex items-center justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => handleAcceptCookies(false)}
                            className="px-3 py-2 rounded-xl text-[11px] font-bold text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200 border border-neutral-200 dark:border-neutral-700 transition-colors"
                        >
                            Apenas Essenciais
                        </button>
                        <button
                            type="button"
                            onClick={() => handleAcceptCookies(true)}
                            className="px-4 py-2 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider bg-[#E3000F] hover:bg-red-700 text-white shadow-md shadow-red-500/25 flex items-center gap-1.5 transition-all"
                        >
                            <Check size={14} />
                            Aceitar Cookies
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // 2) Solicitação de Permissão de Notificações em Segundo Plano (Desktop e Mobile) após login
    if (!loggedUserKey || pushDismissed || pushPerm === 'granted' || pushPerm === 'denied') {
        return null;
    }

    // Caso iOS Safari (ainda não instalado na Tela de Início)
    if (isIosBrowser) {
        return (
            <div className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 z-[75] sm:max-w-md animate-fade-in no-print">
                <div className="bg-white/95 dark:bg-neutral-900/95 backdrop-blur-xl border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl p-4">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <img src="/pwa-192x192.png" alt="WorkFlow" className="w-10 h-10 rounded-xl border border-neutral-200 dark:border-neutral-700 shrink-0" />
                            <div>
                                <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase tracking-wide flex items-center gap-1.5">
                                    <Smartphone size={13} className="text-[#E3000F]" /> Alertas no iPhone / iPad
                                </h4>
                                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                                    Para receber notificações mesmo com o app fechado, toque em <Share size={11} className="inline mx-0.5 text-[#E3000F]" /> <strong>Compartilhar</strong> → <strong>Adicionar à Tela de Início</strong> e abra pelo ícone.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleDismissPush}
                            className="p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
                            aria-label="Fechar"
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (pushPerm === 'unsupported') return null;

    return (
        <div className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 z-[75] sm:max-w-md animate-fade-in no-print">
            <div className="bg-white/95 dark:bg-neutral-900/95 backdrop-blur-xl border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl overflow-hidden">
                <div className="bg-gradient-to-r from-neutral-950 via-[#2a070b] to-[#E3000F] px-4 py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-white">
                        {isMobile ? <Smartphone size={15} /> : <Monitor size={15} />}
                        <span className="text-[11px] font-black uppercase tracking-wider">
                            Notificações em 2º Plano ({isMobile ? 'Celular' : 'Desktop'})
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleDismissPush}
                        className="text-white/70 hover:text-white transition-colors"
                        aria-label="Agora não"
                    >
                        <X size={15} />
                    </button>
                </div>

                <div className="p-4">
                    <div className="flex items-start gap-3">
                        <img
                            src="/pwa-192x192.png"
                            alt="WorkFlow"
                            className="w-11 h-11 rounded-xl border border-neutral-200 dark:border-neutral-700 shadow-sm shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                            <h4 className="text-xs sm:text-sm font-black text-neutral-900 dark:text-white leading-tight">
                                Receba avisos mesmo com o aplicativo fechado
                            </h4>
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                                Ative as notificações protegidas do servidor para receber alertas de metas, fechamento e atualizações com a imagem do WorkFlow no seu {isMobile ? 'celular' : 'computador'}, mesmo sem abrir o app no dia.
                            </p>
                        </div>
                    </div>

                    <div className="mt-3.5 flex items-center justify-end gap-2">
                        <button
                            type="button"
                            onClick={handleDismissPush}
                            className="px-3 py-2 rounded-xl text-[11px] font-bold text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200 transition-colors"
                        >
                            Depois
                        </button>
                        <button
                            type="button"
                            onClick={handleEnableBackgroundPush}
                            disabled={isActivating}
                            className="px-4 py-2 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider bg-[#E3000F] hover:bg-red-700 disabled:opacity-60 text-white shadow-md shadow-red-500/25 flex items-center gap-1.5 transition-all"
                        >
                            <BellRing size={14} />
                            {isActivating ? 'Ativando...' : 'Permitir Notificações'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
