import React, { useState, useEffect, useRef } from 'react';
import { Cookie, BellRing, ShieldCheck, Smartphone, Monitor, X, Check, Share, Zap, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import {
    getNativeNotificationPermission,
    requestNativeNotificationPermission,
    requestBackgroundExecutionPermission,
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
const BG_USAGE_CONFIRMED_KEY = 'wf_bg_usage_confirmed_v2';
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

const hasConfirmedBgUsage = () => {
    if (typeof window === 'undefined') return true;
    try {
        return localStorage.getItem(BG_USAGE_CONFIRMED_KEY) === '1';
    } catch (_) {
        return false;
    }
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
    const [bgConfirmed, setBgConfirmed] = useState(() => hasConfirmedBgUsage());
    const [pushDismissed, setPushDismissed] = useState(() => isPushDismissedRecently());
    const [isActivating, setIsActivating] = useState(false);
    const [livePopupNotif, setLivePopupNotif] = useState(null);
    const syncedUserRef = useRef(null);

    const loggedUserKey = String(globalUser?.username || '').trim().toUpperCase();
    const isIosBrowser = isIosDevice() && !isRunningStandalone();
    const deviceType = detectDeviceType();
    const isMobile = deviceType === 'ANDROID' || deviceType === 'IOS' || deviceType === 'MOBILE';

    // Escuta mensagens WORKFLOW_PUSH_POPUP enviadas pelo Service Worker para exibir pop-up visual na tela
    useEffect(() => {
        if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
        const onSwMsg = (event) => {
            if (event?.data?.type === 'WORKFLOW_PUSH_POPUP' && event.data.payload) {
                const p = event.data.payload;
                setLivePopupNotif({
                    title: p.title || 'WorkFlow — Gestão Telecom',
                    body: p.body || 'Nova notificação do sistema.',
                    image: (typeof p.image === 'string' && p.image.startsWith('/')) ? p.image : '/workflow-notif-banner.jpg',
                    timestamp: Date.now()
                });
            }
        };
        navigator.serviceWorker.addEventListener('message', onSwMsg);
        return () => navigator.serviceWorker.removeEventListener('message', onSwMsg);
    }, []);

    // Auto-fecha o pop-up visual após 14 segundos se o usuário não fechar antes
    useEffect(() => {
        if (!livePopupNotif) return;
        const timer = setTimeout(() => setLivePopupNotif(null), 14000);
        return () => clearTimeout(timer);
    }, [livePopupNotif]);

    // Sincronização silenciosa: se o usuário já confirmou uso em 2º plano e concedeu permissão, renova inscrição VAPID
    useEffect(() => {
        if (!loggedUserKey) return;
        if (syncedUserRef.current === loggedUserKey) return;
        const currentPerm = getNativeNotificationPermission();
        setPushPerm(currentPerm);

        if (currentPerm === 'granted' && bgConfirmed) {
            syncedUserRef.current = loggedUserKey;
            subscribeDeviceToWebPush({
                fetchVapidKey: fetchVapidPublicKeyAPI,
                sendSubscriptionToBackend: subscribeWebPushAPI
            }).catch(() => {});
        }
    }, [loggedUserKey, bgConfirmed]);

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

    const handleEnableBackgroundUsageAndPush = async () => {
        setIsActivating(true);
        try {
            const result = await requestNativeNotificationPermission();
            setPushPerm(result);

            if (result === 'granted') {
                await requestBackgroundExecutionPermission();
                const subRes = await subscribeDeviceToWebPush({
                    fetchVapidKey: fetchVapidPublicKeyAPI,
                    sendSubscriptionToBackend: subscribeWebPushAPI
                });

                try {
                    localStorage.setItem(BG_USAGE_CONFIRMED_KEY, '1');
                } catch (_) {}
                setBgConfirmed(true);
                syncedUserRef.current = loggedUserKey || 'ACTIVE';

                if (subRes?.ok) {
                    toast.success('Uso em segundo plano e notificações em pop-up ativados!');
                    sendSelfTestPushAPI().catch(() => {});
                } else {
                    toast.success('Permissão concedida! Uso em segundo plano ativado neste dispositivo.');
                }
            } else if (result === 'denied') {
                toast.error('Permissão bloqueada no navegador. Libere clicando no cadeado ao lado do endereço do site.');
                handleDismissPush();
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

    // Pop-up flutuante de notificação recebida em tempo real (com imagem do sistema)
    const renderLivePopup = () => {
        if (!livePopupNotif) return null;
        return (
            <div className="fixed top-4 left-3 right-3 sm:left-auto sm:right-5 sm:top-5 z-[90] sm:max-w-sm animate-fade-in no-print">
                <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                    <div className="relative h-28 w-full bg-neutral-950 overflow-hidden">
                        <img
                            src={livePopupNotif.image}
                            alt="WorkFlow Notificação"
                            className="w-full h-full object-cover"
                        />
                        <button
                            type="button"
                            onClick={() => setLivePopupNotif(null)}
                            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center transition-colors"
                            aria-label="Fechar notificação"
                        >
                            <X size={14} />
                        </button>
                        <span className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded-full bg-[#E3000F] text-white text-[9.5px] font-black uppercase tracking-wider shadow">
                            Alerta WorkFlow
                        </span>
                    </div>
                    <div className="p-3.5">
                        <div className="flex items-start gap-2.5">
                            <img src="/pwa-192x192.png" alt="WorkFlow" className="w-8 h-8 rounded-lg border border-neutral-200 dark:border-neutral-700 shrink-0" />
                            <div className="min-w-0 flex-1">
                                <h4 className="text-xs sm:text-sm font-black text-neutral-900 dark:text-white leading-tight">
                                    {livePopupNotif.title}
                                </h4>
                                <p className="text-[11px] text-neutral-600 dark:text-neutral-300 mt-1 leading-snug">
                                    {livePopupNotif.body}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    // 1) Banner de Consentimento de Cookies (computadores e celulares)
    if (!cookieAccepted) {
        return (
            <>
                {renderLivePopup()}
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
                                    Utilizamos cookies protegidos para manter seu acesso seguro em computadores e celulares e habilitar notificações em segundo plano.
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
            </>
        );
    }

    // 2) Pop-up de Permissão de "Uso em Segundo Plano" & "Notificações em Pop-up" (Desktop e Mobile)
    const shouldPromptBgAndPush = Boolean(loggedUserKey) && !pushDismissed && pushPerm !== 'denied' && (!bgConfirmed || pushPerm === 'default');

    if (!shouldPromptBgAndPush) {
        return renderLivePopup();
    }

    // Caso iOS Safari fora da Tela de Início
    if (isIosBrowser) {
        return (
            <>
                {renderLivePopup()}
                <div className="fixed inset-0 z-[76] bg-black/60 backdrop-blur-sm p-4 flex items-center justify-center animate-fade-in no-print">
                    <div className="bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 max-w-md w-full overflow-hidden">
                        <div className="bg-gradient-to-r from-neutral-950 via-[#2a070b] to-[#E3000F] px-5 py-3.5 flex items-center justify-between text-white">
                            <div className="flex items-center gap-2">
                                <Smartphone size={16} />
                                <span className="text-xs font-black uppercase tracking-wider">Uso em Segundo Plano no iPhone</span>
                            </div>
                            <button type="button" onClick={handleDismissPush} className="text-white/75 hover:text-white"><X size={16} /></button>
                        </div>
                        <div className="p-5 space-y-3">
                            <img src="/workflow-notif-banner.jpg" alt="WorkFlow" className="w-full h-32 object-cover rounded-2xl border border-neutral-200 dark:border-neutral-800" />
                            <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                                No iPhone/iPad, para receber notificações em <strong>pop-up</strong> e manter o <strong>uso em segundo plano</strong> mesmo com o app fechado:
                            </p>
                            <ol className="text-xs text-neutral-700 dark:text-neutral-200 space-y-1.5 list-decimal list-inside font-semibold">
                                <li>Toque no ícone <Share size={12} className="inline mx-0.5 text-[#E3000F]" /> <strong>Compartilhar</strong> na barra do Safari.</li>
                                <li>Selecione <strong>Adicionar à Tela de Início</strong>.</li>
                                <li>Abra o WorkFlow pelo novo ícone e toque em <strong>Permitir Notificações</strong>.</li>
                            </ol>
                            <button
                                type="button"
                                onClick={handleDismissPush}
                                className="w-full py-2.5 rounded-xl bg-[#E3000F] hover:bg-red-700 text-white text-xs font-black uppercase tracking-wider"
                            >
                                Entendi
                            </button>
                        </div>
                    </div>
                </div>
            </>
        );
    }

    if (pushPerm === 'unsupported') {
        return renderLivePopup();
    }

    return (
        <>
            {renderLivePopup()}
            <div className="fixed inset-0 z-[76] bg-black/60 backdrop-blur-sm p-4 flex items-center justify-center animate-fade-in no-print">
                <div className="bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 max-w-md w-full overflow-hidden">
                    <div className="bg-gradient-to-r from-neutral-950 via-[#2a070b] to-[#E3000F] px-5 py-4 flex items-center justify-between gap-2 text-white">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
                                {isMobile ? <Smartphone size={16} /> : <Monitor size={16} />}
                            </div>
                            <div>
                                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider">
                                    Uso em Segundo Plano ({isMobile ? 'Mobile' : 'Desktop'})
                                </h3>
                                <p className="text-[10px] text-red-100/90 font-medium">
                                    Permissão de notificações em pop-up com o app fechado
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleDismissPush}
                            className="text-white/75 hover:text-white transition-colors"
                            aria-label="Agora não"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="p-5 space-y-4">
                        {/* Prévia visual do banner que aparece nos pop-ups */}
                        <div className="relative rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 shadow-sm bg-neutral-950">
                            <img
                                src="/workflow-notif-banner.jpg"
                                alt="WorkFlow — Notificações em Segundo Plano"
                                className="w-full h-32 object-cover"
                            />
                            <div className="absolute bottom-2 left-2.5 px-2.5 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-bold flex items-center gap-1 backdrop-blur-md border border-white/15">
                                <Zap size={11} className="text-amber-400" />
                                Funciona mesmo com a janela fechada
                            </div>
                        </div>

                        <div>
                            <h4 className="text-sm font-black text-neutral-900 dark:text-white">
                                Deseja permitir o uso em segundo plano neste {isMobile ? 'celular' : 'computador'}?
                            </h4>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                                Assim você receberá notificações em <strong>pop-up</strong> com a imagem do WorkFlow diretamente no sistema operacional, mesmo sem abrir o aplicativo ou fazer login no dia.
                            </p>
                        </div>

                        <div className="space-y-2 bg-neutral-50 dark:bg-neutral-800/60 p-3 rounded-2xl border border-neutral-200/80 dark:border-neutral-700/70">
                            <div className="flex items-center gap-2 text-xs font-bold text-neutral-700 dark:text-neutral-200">
                                <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                                <span>Notificações em Pop-up na tela (Desktop e Celular)</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs font-bold text-neutral-700 dark:text-neutral-200">
                                <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                                <span>Execução em 2º plano protegida pelo servidor WorkFlow</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs font-bold text-neutral-700 dark:text-neutral-200">
                                <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                                <span>Armazenamento persistente & criptografia VAPID</span>
                            </div>
                        </div>

                        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={handleDismissPush}
                                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200 border border-neutral-200 dark:border-neutral-700 transition-colors"
                            >
                                Agora não
                            </button>
                            <button
                                type="button"
                                onClick={handleEnableBackgroundUsageAndPush}
                                disabled={isActivating}
                                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-[#E3000F] hover:bg-red-700 disabled:opacity-60 text-white shadow-lg shadow-red-500/30 flex items-center justify-center gap-1.5 transition-all"
                            >
                                <BellRing size={15} />
                                {isActivating ? 'Ativando 2º Plano...' : 'Permitir Uso em 2º Plano'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};
