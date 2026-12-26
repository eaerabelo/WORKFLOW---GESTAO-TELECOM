// Utilitário de PWA (Instalação Desktop, Android e iOS/iPhone) + Notificações em Segundo Plano

let swRegistration = null;
let bgKeepAliveInterval = null;
let visibilityListenerAttached = false;
let bgPermissionSetupDone = false;
let bgPermissionInFlight = null;

// Detecta se o usuário está em um dispositivo iOS / iPhone / iPad
export const isIosDevice = () => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || navigator.vendor || window.opera || '';
  const isAppleMobile = /iPad|iPhone|iPod/.test(ua);
  const isIpadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isAppleMobile || isIpadOs;
};

// Detecta se o aplicativo já está rodando instalado em modo Standalone (Tela de Início / App)
export const isRunningStandalone = () => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    window.navigator.standalone === true
  );
};

// Inicia o canal de segundo plano entre a janela aberta/minimizada e o Service Worker (singleton)
const startBackgroundKeepAlive = (registration) => {
  if (typeof window === 'undefined') return;
  if (bgKeepAliveInterval) clearInterval(bgKeepAliveInterval);

  const sendKeepAlive = () => {
    const regRef = swRegistration || registration;
    if (regRef && typeof regRef.update === 'function' && document.visibilityState === 'visible') {
      regRef.update().catch(() => {});
    }
    const activeWorker = swRegistration?.active || registration?.active || navigator.serviceWorker?.controller;
    if (activeWorker) {
      activeWorker.postMessage({
        type: 'KEEP_ALIVE_PING',
        visibility: document.visibilityState,
        timestamp: Date.now()
      });
    }
  };

  // Mantém batimento cardíaco a cada 45 segundos sem acumular listeners duplicados
  bgKeepAliveInterval = setInterval(sendKeepAlive, 45000);

  if (!visibilityListenerAttached) {
    visibilityListenerAttached = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        sendKeepAlive();
      }
    });
  }
};

// Solicita permissões de execução e sincronização em segundo plano (executado no máximo 1x por sessão)
export const requestBackgroundExecutionPermission = async (registrationParam) => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (bgPermissionSetupDone) return true;
  if (bgPermissionInFlight) return bgPermissionInFlight;

  bgPermissionInFlight = (async () => {
    const reg = registrationParam || swRegistration || (await navigator.serviceWorker?.ready.catch(() => null));
    if (!reg) return false;

    try {
      if (navigator.storage && typeof navigator.storage.persist === 'function') {
        try {
          await navigator.storage.persist();
        } catch (e) {}
      }

      if ('periodicSync' in reg && reg.periodicSync?.register) {
        try {
          await reg.periodicSync.register('workflow-periodic-check', {
            minInterval: 15 * 60 * 1000 // 15 minutos
          });
        } catch (e) {}
      }

      if ('sync' in reg && reg.sync?.register) {
        try {
          await reg.sync.register('workflow-bg-sync');
        } catch (e) {}
      }

      startBackgroundKeepAlive(reg);
      bgPermissionSetupDone = true;
      localStorage.setItem('wf_bg_permission_granted', 'true');
      return true;
    } catch (err) {
      return false;
    } finally {
      bgPermissionInFlight = null;
    }
  })();

  return bgPermissionInFlight;
};

export const registerWorkflowServiceWorker = async () => {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (swRegistration) return swRegistration;
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
    swRegistration = registration;
    startBackgroundKeepAlive(registration);

    if (getNativeNotificationPermission() === 'granted') {
      requestBackgroundExecutionPermission(registration);
    }
    return registration;
  } catch (err) {
    console.warn('Falha ao registrar Service Worker:', err);
    return null;
  }
};

export const getNativeNotificationPermission = () => {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
};

export const requestNativeNotificationPermission = async () => {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      await requestBackgroundExecutionPermission();
    }
    return result;
  } catch (err) {
    return Notification.permission;
  }
};

/**
 * Dispara uma notificação nativa no Windows / Android / iOS / macOS em 1º ou 2º plano.
 * Garante que cada ID de notificação só dispare alerta nativo 1 vez por dispositivo (a menos que force=true).
 */
export const dispatchNativeNotification = async (notif, force = false) => {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  if (!notif || !notif.id) return false;

  const sentKey = 'wf_native_notifs_sent';
  let sentIds = [];
  if (!force) {
    try {
      sentIds = JSON.parse(localStorage.getItem(sentKey) || '[]');
      if (!Array.isArray(sentIds)) sentIds = [];
    } catch (e) {
      sentIds = [];
    }

    if (sentIds.includes(notif.id)) return false;
    sentIds = [notif.id, ...sentIds].slice(0, 80);
    localStorage.setItem(sentKey, JSON.stringify(sentIds));
  }

  const payload = {
    title: notif.title || 'WorkFlow — Gestão Telecom',
    body: notif.desc || '',
    tag: String(notif.id),
    url: '/',
    targetTab: notif.targetTab || null,
    requireInteraction: Boolean(notif.requireInteraction || notif.type === 'ur-overdue-5d')
  };

  try {
    const reg =
      swRegistration ||
      (await ('serviceWorker' in navigator ? navigator.serviceWorker.ready : Promise.resolve(null)));

    if (reg && reg.showNotification) {
      await reg.showNotification(payload.title, {
        body: payload.body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        image: notif.image || '/workflow-notif-banner.jpg',
        tag: payload.tag,
        renotify: true,
        requireInteraction: payload.requireInteraction,
        vibrate: [200, 100, 200],
        data: { url: payload.url, targetTab: payload.targetTab }
      });
      return true;
    }

    if (reg && reg.active) {
      reg.active.postMessage({ type: 'SHOW_NOTIFICATION', payload: { ...payload, image: notif.image || '/workflow-notif-banner.jpg' } });
      return true;
    }

    // Fallback direto via API Notification
    new Notification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      image: notif.image || '/workflow-notif-banner.jpg',
      tag: payload.tag
    });
    return true;
  } catch (err) {
    try {
      new Notification(payload.title, {
        body: payload.body,
        icon: '/pwa-192x192.png',
        tag: payload.tag
      });
      return true;
    } catch (e) {
      return false;
    }
  }
};

export const detectDeviceType = () => {
  if (typeof navigator === 'undefined') return 'DESKTOP';
  if (isIosDevice()) return 'IOS';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'ANDROID';
  if (/Mobi|Tablet|Mobile/i.test(ua)) return 'MOBILE';
  return 'DESKTOP';
};

export const urlBase64ToUint8Array = (base64String) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

/**
 * Inscreve o dispositivo (Desktop ou Mobile) no Web Push VAPID do backend para receber
 * notificações mesmo com a janela fechada e sem ter aberto/logado no sistema no dia.
 */
export const subscribeDeviceToWebPush = async ({ fetchVapidKey, sendSubscriptionToBackend }) => {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: false, reason: 'unsupported' };
  }
  if (Notification.permission !== 'granted') {
    return { ok: false, reason: 'permission_not_granted' };
  }

  try {
    await registerWorkflowServiceWorker();
    const reg = await navigator.serviceWorker.ready;
    if (!reg || !reg.pushManager) return { ok: false, reason: 'no_push_manager' };

    const keyRes = await fetchVapidKey();
    const publicKey = keyRes?.publicKey;
    if (!publicKey) return { ok: false, reason: 'missing_vapid_key' };

    const appServerKey = urlBase64ToUint8Array(publicKey);
    let sub = await reg.pushManager.getSubscription();

    // Se já existir inscrição mas a chave VAPID do servidor mudou, renova automaticamente
    if (sub) {
      try {
        const savedKey = localStorage.getItem('wf_vapid_pub_key');
        if (savedKey && savedKey !== publicKey) {
          await sub.unsubscribe().catch(() => {});
          sub = null;
        }
      } catch (_) {}
    }

    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey
      });
    }

    const subJson = sub.toJSON ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
    const deviceType = detectDeviceType();
    await sendSubscriptionToBackend(subJson, deviceType);

    try {
      localStorage.setItem('wf_vapid_pub_key', publicKey);
      localStorage.setItem('wf_push_active', '1');
    } catch (_) {}

    await requestBackgroundExecutionPermission(reg);
    return { ok: true, deviceType };
  } catch (err) {
    console.warn('⚠️ Falha ao inscrever dispositivo no Web Push:', err?.message || err);
    return { ok: false, reason: err?.message || 'subscribe_failed' };
  }
};

