import { API_URL, getAuthToken, getActiveStoreId } from '../services/api.js';

let initialized = false;
let lastSentKey = '';
let lastSentAt = 0;

/**
 * Identifica falhas ambientais locais do navegador/SO do cliente (ex.: disco C: cheio no PC da loja,
 * LevelDB/IndexedDB do Chrome fechando conexão ao hibernar/recarregar aba ou telemetria Firebase Analytics),
 * que não representam erro de código ou regra de negócio do sistema.
 */
export function isIgnorableBrowserEnvironmentError(message = '', stack = '') {
  const combined = `${String(message || '')}\n${String(stack || '')}`.toLowerCase();

  if (combined.includes('resizeobserver loop')) return true;
  if (combined.includes('the database connection is closing')) return true;
  if (combined.includes('encountered full disk')) return true;
  if (combined.includes('file_error_no_space')) return true;
  if (combined.includes('indexeddb.leveldb')) return true;
  if (combined.includes('writablefileappend')) return true;
  if (combined.includes('backing store for indexeddb')) return true;
  if (combined.includes('firebase-installations') || combined.includes('validate-browser-context-for-indexeddb')) return true;
  if (combined.includes("failed to execute 'transaction' on 'idbdatabase'")) return true;
  if (combined.includes('quotaexceedederror') && (combined.includes('indexeddb') || combined.includes('idb'))) return true;

  return false;
}

export function reportClientError({ message, stack = '', route = '' }) {
  try {
    if (typeof window === 'undefined') return;
    const token = getAuthToken();
    if (!token) return; // Só envia quando houver sessão autenticada

    const cleanMsg = String(message || 'Erro de execução no Frontend').slice(0, 500);
    // Ignora ruídos benignos do navegador e falhas de disco/IndexedDB local da máquina cliente
    if (isIgnorableBrowserEnvironmentError(cleanMsg, stack)) return;

    const now = Date.now();
    const dedupKey = `${cleanMsg}|${route}`;
    if (dedupKey === lastSentKey && now - lastSentAt < 8000) return;
    lastSentKey = dedupKey;
    lastSentAt = now;

    const storeId = getActiveStoreId();
    fetch(`${API_URL}/api/dev/report-client-error`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'X-Store-ID': storeId
      },
      credentials: 'include',
      keepalive: true,
      body: JSON.stringify({
        message: cleanMsg,
        stack: String(stack || '').slice(0, 1200),
        route: route || window.location.pathname || 'Frontend',
        storeId
      })
    }).catch(() => {});
  } catch (_) {}
}

export function initGlobalErrorReporter() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('error', (event) => {
    const err = event?.error;
    const msg = err?.message || event?.message || 'Erro de script no Frontend';
    const stack = err?.stack || `${event?.filename || ''}:${event?.lineno || ''}:${event?.colno || ''}`;
    if (isIgnorableBrowserEnvironmentError(msg, stack)) return;
    reportClientError({
      message: msg,
      stack,
      route: `Frontend (${window.location.pathname})`
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const msg = reason?.message || (typeof reason === 'string' ? reason : '');
    const stack = reason?.stack || '';
    if (!msg || msg.toLowerCase().includes('abort')) return;

    // Silencia rejeições órfãs internas do SDK Firebase/IDB quando o disco local do cliente está cheio ou fechando
    if (isIgnorableBrowserEnvironmentError(msg, stack)) {
      if (typeof event?.preventDefault === 'function') {
        event.preventDefault();
      }
      return;
    }

    reportClientError({
      message: msg,
      stack,
      route: `Promise (${window.location.pathname})`
    });
  });
}
