// Service Worker Oficial — WorkFlow Gestão Telecom
// Suporte para instalação PWA (Desktop, Android e iOS/iPhone) e Notificações Nativas em Segundo Plano

const CACHE_NAME = 'workflow-pwa-v5';
const PENDING_NOTIFS_QUEUE = [];

let isUpgradeInstall = false;
let lastUpdateCheckAt = 0;

self.addEventListener('install', (event) => {
  isUpgradeInstall = Boolean(self.registration && self.registration.active);
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      if (!isUpgradeInstall) return;
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      await Promise.all(
        clientList.map(
          (client) =>
            new Promise((resolve) => {
              let acked = false;
              const channel = new MessageChannel();
              channel.port1.onmessage = (e) => {
                if (e.data && e.data.handled) acked = true;
                resolve();
              };
              try {
                client.postMessage({ type: 'WORKFLOW_NEW_BUILD', timestamp: Date.now() }, [channel.port2]);
              } catch (err) {}
              setTimeout(() => {
                if (!acked && 'navigate' in client && client.url) {
                  client.navigate(client.url).catch(() => {});
                }
                resolve();
              }, 1200);
            })
        )
      );
    })()
  );
});

// Função central para exibir notificação pop-up nativa do sistema operacional em 1º ou 2º plano (com imagem do sistema)
const showNativeOsNotification = (data = {}) => {
  const title = data.title || 'WorkFlow — Gestão Telecom';
  const rawImage = typeof data.image === 'string' && data.image.startsWith('/') ? data.image : '/workflow-notif-banner.jpg';
  const options = {
    body: data.body || 'Você tem uma nova atualização no sistema.',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    image: rawImage,
    tag: data.tag || `wf-notif-${Date.now()}`,
    renotify: true,
    requireInteraction: data.requireInteraction !== false,
    vibrate: [220, 100, 220],
    silent: false,
    actions: [{ action: 'open', title: 'Abrir WorkFlow' }],
    data: {
      url: (typeof data.url === 'string' && data.url.startsWith('/') && !data.url.startsWith('//')) ? data.url : '/',
      targetTab: data.targetTab || null
    }
  };
  return self.registration.showNotification(title, options);
};

// Recebe solicitações da aplicação para disparar notificações nativas e manter segundo plano ativo
self.addEventListener('message', (event) => {
  if (!event.data) return;

  if (event.data.type === 'SHOW_NOTIFICATION') {
    const { title, body, tag, url, targetTab, requireInteraction, image } = event.data.payload || {};
    event.waitUntil(
      showNativeOsNotification({ title, body, tag, url, targetTab, requireInteraction, image })
    );
  }

  if (event.data.type === 'QUEUE_BACKGROUND_NOTIFICATION') {
    const payload = event.data.payload || {};
    PENDING_NOTIFS_QUEUE.push(payload);
    event.waitUntil(showNativeOsNotification(payload));
  }

  if (event.data.type === 'KEEP_ALIVE_PING') {
    // Mantém o Service Worker acordado enquanto o sistema estiver com janela aberta ou em segundo plano
    if (event.source && event.source.postMessage) {
      event.source.postMessage({ type: 'KEEP_ALIVE_PONG', timestamp: Date.now() });
    }
    const now = Date.now();
    if (now - lastUpdateCheckAt > 40000 && self.registration && self.registration.update) {
      lastUpdateCheckAt = now;
      self.registration.update().catch(() => {});
    }
  }
});

// Suporte a Web Push API (dispara pop-up nativo mesmo com a janela fechada e sem login no dia)
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = {
      title: 'WorkFlow — Gestão Telecom',
      body: event.data ? event.data.text() : 'Novo alerta importante no sistema WorkFlow.'
    };
  }
  event.waitUntil(
    (async () => {
      await showNativeOsNotification(payload);
      // Também envia para janelas abertas exibirem pop-up visual na tela do sistema
      try {
        const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        clientList.forEach((client) => {
          client.postMessage({ type: 'WORKFLOW_PUSH_POPUP', payload });
        });
      } catch (_) {}
    })()
  );
});

// Suporte a Background Sync e Periodic Background Sync
self.addEventListener('sync', (event) => {
  if (event.tag === 'workflow-bg-sync') {
    event.waitUntil(
      (async () => {
        while (PENDING_NOTIFS_QUEUE.length > 0) {
          const next = PENDING_NOTIFS_QUEUE.shift();
          await showNativeOsNotification(next);
        }
      })()
    );
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'workflow-periodic-check') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        clientList.forEach((client) => {
          client.postMessage({ type: 'BACKGROUND_CHECK_UR_AND_ALERTS', timestamp: Date.now() });
        });
      })
    );
  }
});

// Ao clicar na notificação do Windows / macOS / Android / iOS, foca a aba ou abre o sistema
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  const targetTab = event.notification.data && event.notification.data.targetTab;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          if (targetTab) {
            client.postMessage({ type: 'NAVIGATE_TO_TAB', tab: targetTab });
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
