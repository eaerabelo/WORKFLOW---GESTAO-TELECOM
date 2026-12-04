import { API_URL, getAuthToken, getActiveStoreId } from '../services/api.js';

let initialized = false;
let lastSentKey = '';
let lastSentAt = 0;

export function reportClientError({ message, stack = '', route = '' }) {
  try {
    if (typeof window === 'undefined') return;
    const token = getAuthToken();
    if (!token) return; // Só envia quando houver sessão autenticada

    const cleanMsg = String(message || 'Erro de execução no Frontend').slice(0, 500);
    // Ignora ruídos benignos do navegador
    if (cleanMsg.includes('ResizeObserver loop')) return;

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
    reportClientError({
      message: err?.message || event?.message || 'Erro de script no Frontend',
      stack: err?.stack || `${event?.filename || ''}:${event?.lineno || ''}:${event?.colno || ''}`,
      route: `Frontend (${window.location.pathname})`
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const msg = reason?.message || (typeof reason === 'string' ? reason : '');
    if (!msg || msg.toLowerCase().includes('abort')) return;
    reportClientError({
      message: msg,
      stack: reason?.stack || '',
      route: `Promise (${window.location.pathname})`
    });
  });
}
