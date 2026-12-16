// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDFZvBcVkrHrxSLKrdbaNB_ZIUFFw8BYLs",
  authDomain: "painel-vendas.firebaseapp.com",
  databaseURL: "https://painel-vendas-default-rtdb.firebaseio.com",
  projectId: "painel-vendas",
  storageBucket: "painel-vendas.firebasestorage.app",
  messagingSenderId: "767795934244",
  appId: "1:767795934244:web:bd50663666a474101854b1",
  measurementId: "G-3D0GQ79KK5"
};

// Initialize Firebase App container (não acessa IndexedDB por conta própria)
const app = initializeApp(firebaseConfig);
let analytics = null;
let isPageUnloading = false;

const MIN_FREE_STORAGE_BYTES = 10 * 1024 * 1024; // 10 MB mínimos livres p/ evitar FILE_ERROR_NO_SPACE no IndexedDB

async function hasHealthyBrowserStorage() {
  if (typeof window === 'undefined' || isPageUnloading) return false;
  if (!('indexedDB' in window) || !window.indexedDB) return false;

  // 1. Verifica cota de disco antes de tocar no LevelDB/IndexedDB do navegador
  if (navigator?.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const { quota, usage } = await navigator.storage.estimate();
      if (typeof quota === 'number') {
        const freeBytes = quota - (typeof usage === 'number' ? usage : 0);
        if (quota <= 0 || freeBytes < MIN_FREE_STORAGE_BYTES) {
          return false;
        }
      }
    } catch (_) {
      return false;
    }
  }

  return true;
}

export async function initFirebaseAnalyticsSafely() {
  if (typeof window === 'undefined' || analytics || isPageUnloading) return null;

  try {
    const storageOk = await hasHealthyBrowserStorage();
    if (!storageOk || isPageUnloading) return null;

    const supported = await isSupported().catch(() => false);
    if (!supported || isPageUnloading || document.visibilityState === 'hidden') return null;

    analytics = getAnalytics(app);
    return analytics;
  } catch (_) {
    // Falhas de telemetria/IndexedDB local nunca devem impactar a operação da loja
    analytics = null;
    return null;
  }
}

if (typeof window !== 'undefined') {
  const markUnloading = () => {
    isPageUnloading = true;
  };
  window.addEventListener('pagehide', markUnloading, { once: true });
  window.addEventListener('beforeunload', markUnloading, { once: true });

  // Inicializa em segundo plano após o carregamento inicial para evitar corrida com reloads
  const scheduleInit = typeof window.requestIdleCallback === 'function'
    ? (cb) => window.requestIdleCallback(cb, { timeout: 3000 })
    : (cb) => window.setTimeout(cb, 1500);

  scheduleInit(() => {
    initFirebaseAnalyticsSafely();
  });
}

export { app, analytics };
