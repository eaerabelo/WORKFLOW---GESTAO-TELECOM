// Importações de Hooks nativos do React utilizados para gerenciar ciclo de vida, estado e referências
import React, { useState, useEffect, useRef } from 'react';

// Importação de Ícones da biblioteca lucide-react para utilizar na interface
import {
  Menu, X, Search, ChevronRight, UserPlus,
  Users, BarChart3, FileText, Database, Home,
  Target, AlertOctagon, Phone, CreditCard, Briefcase, AlertCircle, Check, Lock,
  Key, CalendarDays, UserCircle, LogOut, Crown, Undo, Sun, Moon, ClipboardCheck, Cpu, Bell, Wifi, Copy, Calculator, Megaphone, Trophy, DollarSign, BookOpen, Zap, AlertTriangle, WifiOff, Map as MapIcon, Loader2, Activity, HelpCircle, User, ShieldCheck
} from 'lucide-react';

// Importação de biblioteca de Toasts para feedback visual de ações em tela
import toast, { Toaster } from 'react-hot-toast';

// Acesso direto ao Firebase restaurado provisoriamente (Serverless Multi-Tenant)
// Acesso via API Oracle / Websocket
import { io } from 'socket.io-client';
const socket = io(import.meta.env.VITE_API_URL || 'http://localhost:3000', {
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 2000,
  reconnectionDelayMax: 15000,
  timeout: 20000
});

// Importações de constantes como usuários padrões e base para as metas
import {
  METAS_PADRAO
} from './utils/constants';

// Importação de função utilitária para capturar data ajustada ao fuso horário
import {
  getTodaySP
} from './utils/masks';

// Importações de Módulos (Componentes) que constroem as telas do Sistema
import { Sistemas } from './components/Sistemas.jsx';
import { EscalaTrabalho } from './components/EscalaTrabalho.jsx';
import { Acessos } from './components/Acessos.jsx';
import { Colaboradores } from './components/Colaboradores.jsx';
import { ControleSimcard } from './components/ControleSimcard.jsx';
import { Gestao } from './components/Gestao.jsx';
import { Venda } from './components/Venda.jsx';
import { Proposta } from './components/Proposta.jsx';
import { UrResidencial, getUrOverdueDays } from './components/UrResidencial.jsx';
import { Reprovados } from './components/Reprovados.jsx';
import { Resultado } from './components/Resultado.jsx';
import { Login } from './components/Login.jsx';
import { ParcialFechamento } from './components/ParcialFechamento.jsx';
import { Geek, checkHasNewGeek } from './components/Geek.jsx';
import { Scripts } from './components/Scripts.jsx';
import { FatorRvv } from './components/FatorRvv.jsx';
import { Campanha, checkHasNewCampanha } from './components/Campanha.jsx';
import { Tutorial } from './components/Tutorial.jsx';
import { Atualizacoes, CURRENT_WELCOME_VERSION } from './components/Atualizacoes.jsx';
import { ConsentAndPushPrompt } from './components/ConsentAndPushPrompt.jsx';
import { TermsAcceptanceGate } from './components/TermsAcceptanceGate.jsx';
import { AreaLojas } from './components/AreaLojas.jsx';
import { Retencao } from './components/Retencao.jsx';
import { Profile } from './components/profile.jsx';
import { Help } from './components/help.jsx';
import { Inicio } from './components/Inicio.jsx';
import { WFLogoLoader } from './components/WFLogoLoader.jsx';
import { SimCardIcon } from './components/SimCardIcon.jsx';
import { DevStoreModal } from './components/DevStoreModal.jsx';
import wfLogo from './assets/logo_WF.png';
import qrWifiImg from "./assets/QR_CODEWIFI.png";

// Importação da Camada de Serviços (API)
import { 
  fetchStatus, fetchSales, fetchConfig, fetchSimcards, 
  fetchReprovados, fetchGeekDocs, fetchCampanhas, 
  syncCollectionDynamic, syncConfigData, fetchColaboradoresDashboard,
  logoutAPI, getActiveStoreId
} from './services/api.js';
import { getCurrentStoreName, getCurrentStoreCode } from './utils/stores.js';
import {
  registerWorkflowServiceWorker,
  getNativeNotificationPermission,
  requestNativeNotificationPermission,
  requestBackgroundExecutionPermission,
  dispatchNativeNotification,
  isIosDevice,
  isRunningStandalone
} from './utils/pwaNotifications.js';

// Multi-Tenant: Identificador dinâmico da loja
const STORE_ID = (typeof window !== 'undefined' ? localStorage.getItem('storeId') : null) || 'uniao_osasco';

// Variáveis seguras (Fallback) caso as constantes falhem ou estejam ausentes
const safeMetasPadrao = METAS_PADRAO;

// Tempo limite de sessão ativa / inatividade no sistema (45 minutos)
const SESSION_TIMEOUT_MS = 45 * 60 * 1000;


// Função / Componente Principal do Aplicativo (Ponto de Entrada)
export default function App() {
  // Define se o menu lateral estará aberto (Por padrão abre para PC e fecha para mobile)
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => typeof window !== 'undefined' ? window.innerWidth >= 768 : true);
  // Aba ativa selecionada no painel principal (Início como abertura principal do sistema)
  const [activeTab, setActiveTab] = useState('INÍCIO');

  // --- ESTADOS DE MONITORAMENTO DO SERVIDOR ---
  const [isOffline, setIsOffline] = useState(false);
  const [dbSizeMB, setDbSizeMB] = useState(null);

  // --- TEMA (LIGHT/DARK) ---
  // Recupera o tema do localStorage e define o tema atual da interface
  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('theme-preference');
      if (savedTheme) return savedTheme;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  });

  // Aplica as classes do Tailwind no root do HTML toda vez que o tema mudar e sincroniza a barra superior do App (PWA)
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('theme-preference', theme);

    const themeMetas = document.querySelectorAll('meta[name="theme-color"]');
    themeMetas.forEach((m) => {
      m.setAttribute('content', theme === 'dark' ? '#171717' : '#E3000F');
    });
  }, [theme]);

  // Função simples para alternar entre Dark / Light
  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  // --- LÓGICA DE MONITORAMENTO (ALERTA VERMELHO) E TAMANHO DO BANCO ---
  useEffect(() => {
    let consecutiveFailures = 0;
    let isMounted = true;

    const handleSocketConnect = () => {
      consecutiveFailures = 0;
      if (isMounted) setIsOffline(false);
    };
    socket.on('connect', handleSocketConnect);

    // Polling leve a cada 60 segundos; exige 3 falhas reais consecutivas para exibir tela offline
    const checkStatus = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const data = await fetchStatus();
        consecutiveFailures = 0;
        if (!isMounted) return;
        setIsOffline(false);
        if (data.oracleDBSizeMB !== undefined) {
          setDbSizeMB(data.oracleDBSizeMB);
        }
      } catch (e) {
        if (!isMounted) return;
        // HTTP 429 (pico momentâneo) NÃO significa servidor offline
        if (e?.status === 429) return;
        consecutiveFailures += 1;
        if (consecutiveFailures >= 3) {
          setIsOffline(true);
        }
      }
    };

    const handleBrowserOnline = () => {
      consecutiveFailures = 0;
      checkStatus();
    };
    window.addEventListener('online', handleBrowserOnline);

    checkStatus();
    const interval = setInterval(checkStatus, 60000);

    return () => {
      isMounted = false;
      socket.off('connect', handleSocketConnect);
      window.removeEventListener('online', handleBrowserOnline);
      clearInterval(interval);
    };
  }, []);

  // --- ESTADOS DO SISTEMA DE LOGIN GLOBAL ---
  // Carrega o usuário da sessão a partir do LocalStorage com validade de 45 minutos
  const [globalUser, setGlobalUser] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sessionUser');
      const token = localStorage.getItem('jwt_token');
      if (saved && token) {
        try {
          const parsed = JSON.parse(saved);
          // Só mantém o login se não passou de 45 minutos sem atividade
          if (Date.now() - parsed.loginTime < SESSION_TIMEOUT_MS) return parsed;
          localStorage.removeItem('sessionUser');
          localStorage.removeItem('jwt_token');
        } catch (e) { }
      } else if (saved && !token) {
        localStorage.removeItem('sessionUser');
      }
    }
    return null;
  });

  // Estado do Modal de Autenticação (quando ação crítica é exigida)
  const [authModal, setAuthModal] = useState({ isOpen: false, pendingAction: null, pendingId: null, requiredRole: null });
  const [authCredentials, setAuthCredentials] = useState({ user: '', password: '' });
  const [authError, setAuthError] = useState('');

  // --- NOTIFICAÇÕES GLOBAIS (SININHO) ---
  // Estado responsável por carregar/salvar alertas do sininho no cabeçalho
  const [notifications, setNotifications] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('user_notifications');
      if (saved) {
        try { 
          const parsed = JSON.parse(saved); 
          if (Array.isArray(parsed)) return parsed;
        } catch (e) { }
      }
    }
    return [];
  });
  // Controle de visibilidade do popover das notificações
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  // Conta notificações não lidas
  const unreadCount = Array.isArray(notifications) ? notifications.filter(n => !n.read).length : 0;

  // Estados de PWA (Instalação App Chrome/Mobile/iOS) e Permissão de Notificação Nativa + Segundo Plano (PC & Celular)
  const [nativeNotifPermission, setNativeNotifPermission] = useState(() => getNativeNotificationPermission());
  const [bgPermissionGranted, setBgPermissionGranted] = useState(() => typeof window !== 'undefined' && localStorage.getItem('wf_bg_permission_granted') === 'true');
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [isIosInstallModalOpen, setIsIosInstallModalOpen] = useState(false);
  const [showIosInstallButton, setShowIosInstallButton] = useState(() => isIosDevice() && !isRunningStandalone());

  useEffect(() => {
    registerWorkflowServiceWorker();
    setShowIosInstallButton(isIosDevice() && !isRunningStandalone());

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };

    let reloadScheduled = false;
    const schedulePoliteReload = (targetBuildId) => {
      if (reloadScheduled) return;
      if (targetBuildId && typeof sessionStorage !== 'undefined') {
        if (sessionStorage.getItem('wf_reloaded_build_id') === targetBuildId) return;
        sessionStorage.setItem('wf_reloaded_build_id', targetBuildId);
      }
      reloadScheduled = true;

      const startAt = Date.now();
      const attemptReload = () => {
        const activeTag = document.activeElement?.tagName;
        const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
        if (isTyping && Date.now() - startAt < 12000) {
          setTimeout(attemptReload, 2000);
          return;
        }
        toast.loading('Nova atualização publicada! Atualizando sua tela...', {
          id: 'wf-live-reload',
          duration: 2500
        });
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {});
        }
        setTimeout(() => {
          window.location.reload();
        }, 1200);
      };
      attemptReload();
    };

    const currentBuildId = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : null;
    const checkRemoteBuildVersion = async () => {
      if (!currentBuildId || reloadScheduled || import.meta.env?.DEV) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.buildId && data.buildId !== currentBuildId) {
          schedulePoliteReload(data.buildId);
        }
      } catch {
        // Ignora falha pontual de rede
      }
    };

    const initialVersionTimer = setTimeout(checkRemoteBuildVersion, 4000);
    const versionPollInterval = setInterval(checkRemoteBuildVersion, 30000);
    const handleVisibilityOrFocus = () => {
      if (!document.hidden) checkRemoteBuildVersion();
    };
    const handlePreloadError = () => schedulePoliteReload(`preload-${Date.now()}`);

    const handleSwMessage = (event) => {
      if (event.data && event.data.type === 'NAVIGATE_TO_TAB' && event.data.tab) {
        setActiveTab(event.data.tab);
      }
      if (event.data && event.data.type === 'WORKFLOW_NEW_BUILD') {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({ handled: true });
        }
        checkRemoteBuildVersion();
        setTimeout(() => {
          if (!reloadScheduled) schedulePoliteReload(`sw-${event.data.timestamp || Date.now()}`);
        }, 1500);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('vite:preloadError', handlePreloadError);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }
    return () => {
      clearTimeout(initialVersionTimer);
      clearInterval(versionPollInterval);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('vite:preloadError', handlePreloadError);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, []);

  // Solicita permissão de notificação e uso em segundo plano no máximo 1 vez por sessão/usuário
  const notifPromptedUserRef = useRef(null);
  useEffect(() => {
    const usernameKey = String(globalUser?.username || '').trim().toUpperCase();
    if (!usernameKey) return;
    if (notifPromptedUserRef.current === usernameKey) return;
    notifPromptedUserRef.current = usernameKey;

    const currentPerm = getNativeNotificationPermission();
    setNativeNotifPermission(currentPerm);

    if (currentPerm === 'granted') {
      requestBackgroundExecutionPermission().then((ok) => {
        if (ok) setBgPermissionGranted(true);
      });
    } else if (currentPerm === 'default') {
      const promptFlagKey = `wf_notif_prompted_${usernameKey}`;
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(promptFlagKey) === '1') {
        return;
      }
      const requestOnFirstClick = async () => {
        window.removeEventListener('click', requestOnFirstClick);
        if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(promptFlagKey, '1');
        const res = await requestNativeNotificationPermission();
        setNativeNotifPermission(res);
        if (res === 'granted') {
          const bgOk = await requestBackgroundExecutionPermission();
          if (bgOk) setBgPermissionGranted(true);
          dispatchNativeNotification({
            id: `welcome-notif-${Date.now()}`,
            title: 'Notificações e 2º Plano Ativados!',
            desc: 'Você receberá os alertas de campanhas, instalações UR e parciais mesmo com a janela em segundo plano.'
          }, true);
        }
      };
      window.addEventListener('click', requestOnFirstClick, { once: true });
      return () => window.removeEventListener('click', requestOnFirstClick);
    }
  }, [globalUser?.username]);

  const handleEnableNativeNotifications = async () => {
    const res = await requestNativeNotificationPermission();
    setNativeNotifPermission(res);
    if (res === 'granted') {
      const bgOk = await requestBackgroundExecutionPermission();
      if (bgOk) setBgPermissionGranted(true);
      toast.success('Notificações e execução em segundo plano ativadas no seu dispositivo!');
      await dispatchNativeNotification({
        id: `test-notif-${Date.now()}`,
        title: 'Segundo Plano Sincronizado!',
        desc: 'As notificações da plataforma agora funcionam em segundo plano no seu PC e Celular.'
      }, true);
    } else if (res === 'denied') {
      toast.error('Permissão bloqueada no navegador. Clique no cadeado ao lado da URL para permitir notificações e segundo plano.');
    }
  };

  const handleInstallPwaApp = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredInstallPrompt(null);
        toast.success('Instalando aplicativo WorkFlow...');
      }
      return;
    }
    if (isIosDevice() && !isRunningStandalone()) {
      setIsIosInstallModalOpen(true);
    }
  };

  // Estado do Modal de Wi-Fi e reabertura manual de Atualizações
  const [isWifiModalOpen, setIsWifiModalOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [isUrReminderModalOpen, setIsUrReminderModalOpen] = useState(false);
  const [manualUpdatesCounter, setManualUpdatesCounter] = useState(0);

  // Notificação automática de nova versão do sistema (Sininho + Push Nativo)
  useEffect(() => {
    const userKey = String(globalUser?.username || '').trim().toUpperCase();
    if (!userKey) return;
    const notifStorageKey = `wf_notified_version_${userKey}`;
    const lastNotifiedVer = localStorage.getItem(notifStorageKey);
    if (lastNotifiedVer !== CURRENT_WELCOME_VERSION) {
      const updateNotif = {
        id: `sys-update-${CURRENT_WELCOME_VERSION}`,
        title: `Sistema Atualizado • ${CURRENT_WELCOME_VERSION}`,
        desc: 'Nova seção principal INÍCIO (Acesso Rápido, Meta Diária e Aniversariantes) e novas velocidades Fibra PME na Venda. Toque para ver detalhes!',
        time: Date.now(),
        read: false,
        type: 'system_update',
        targetTab: 'INÍCIO'
      };
      setNotifications(prev => [updateNotif, ...(Array.isArray(prev) ? prev : []).filter(n => n.id !== updateNotif.id)].slice(0, 25));
      localStorage.setItem(notifStorageKey, CURRENT_WELCOME_VERSION);
    }
  }, [globalUser?.username]);

  // Persiste as notificações localmente e espelha automaticamente para a Notificação Nativa do PC / Celular
  useEffect(() => {
    localStorage.setItem('user_notifications', JSON.stringify(notifications));
    if (Array.isArray(notifications) && notifications.length > 0 && getNativeNotificationPermission() === 'granted') {
      const unreadList = notifications.filter(n => n && !n.read);
      unreadList.slice(0, 3).forEach(notif => {
        dispatchNativeNotification(notif);
      });
    }
  }, [notifications]);

  // Marca tudo como lido quando o usuário abre o popover de notificações
  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  // --- ALERTA DE PARCIAL DE VENDAS (GESTOR) ---
  useEffect(() => {
    if (!['GERENTE', 'SENIOR', 'GEEK', 'ASSISTENTE RELACIONAMENTO', 'ADMINISTRAÇÃO'].includes(globalUser?.role)) return;

    const checkParcialTime = () => {
      const now = new Date();
      const h = now.getHours();
      
      // Horários designados para parciais
      const targetHours = [14, 16, 18];
      if (targetHours.includes(h)) {
        const lastHour = localStorage.getItem('lastParcialHour');
        const lastDate = localStorage.getItem('lastParcialDate');
        const todayDate = now.toLocaleDateString('pt-BR');

        if (lastHour !== String(h) || lastDate !== todayDate) {
          
          // Usa o Toast nativo para garantir que a notificação apareça sempre no topo, livre de problemas visuais
          toast.custom((t) => (
            <div className={`${t.visible ? 'animate-fade-in' : 'opacity-0'} max-w-[calc(100vw-32px)] sm:max-w-md w-full mx-auto bg-white dark:bg-neutral-900 shadow-2xl rounded-xl border-l-4 border-[#E3000F] pointer-events-auto flex ring-1 ring-black/5 dark:ring-white/5 transition-all duration-300`}>
              <div className="flex-1 w-0 p-4">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center text-[#E3000F] shrink-0">
                    <AlertCircle size={22} />
                  </div>
                  <div className="flex-1 pt-0.5">
                    <p className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider">Atenção Gestor!</p>
                    <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                      Já é hora de enviar a <strong className="text-[#E3000F]">Parcial de Vendas</strong> no grupo do WhatsApp da equipe.
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex border-l border-neutral-100 dark:border-neutral-800">
                <button
                  onClick={() => toast.dismiss(t.id)}
                  className="w-full border border-transparent rounded-none rounded-r-xl p-4 flex items-center justify-center text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          ), { duration: 60000, position: 'top-center', id: `parcial-toast-${h}` });

          // Adiciona as parciais dentro do log de Notificações
          setNotifications(prev => {
            const newNotif = {
              id: `parcial-${todayDate}-${h}`,
              title: `Lembrete: Enviar Parcial`,
              desc: `Já é hora de enviar a parcial de vendas das ${h}h.`,
              time: Date.now(),
              read: false,
              type: 'parcial'
            };
            return [newNotif, ...(Array.isArray(prev) ? prev : []).filter(n => n.id !== newNotif.id)].slice(0, 20);
          });

          localStorage.setItem('lastParcialHour', String(h));
          localStorage.setItem('lastParcialDate', todayDate);
        }
      }
    };

    const interval = setInterval(checkParcialTime, 60000);
    checkParcialTime();

    return () => clearInterval(interval);
  }, [globalUser?.role]);

  // --- ALERTA DE ACOMPANHAMENTO UR (VENDEDOR) ---
  useEffect(() => {
    if (globalUser?.role !== 'VENDEDOR') return;

    const checkUrDate = () => {
      const now = new Date();
      const dayOfMonth = now.getDate();
      const currentMonthYear = `${now.getFullYear()}-${now.getMonth() + 1}`;

      // Dispara a notificação apenas no dia 20 de cada mês
      if (dayOfMonth === 20) {
        const lastUrNotification = localStorage.getItem('lastUrNotification');

        if (lastUrNotification !== currentMonthYear) {
          const newNotif = {
            id: `ur-reminder-${currentMonthYear}`,
            title: `Acompanhe suas Instalações!`,
            desc: `Lembre-se de verificar a aba "UR RESIDENCIAL" para acompanhar o status de suas vendas de fibra e TV.`,
            time: Date.now(),
            read: false,
            type: 'ur-reminder' // Novo tipo para ícone
          };

          setNotifications(prev => [newNotif, ...(Array.isArray(prev) ? prev : []).filter(n => n.id !== newNotif.id)].slice(0, 20));
          setIsUrReminderModalOpen(true);

          localStorage.setItem('lastUrNotification', currentMonthYear);
        }
      }
    };

    const interval = setInterval(checkUrDate, 60 * 60 * 1000); // Verifica a cada hora
    checkUrDate(); // Verifica imediatamente ao carregar
    return () => clearInterval(interval);
  }, [globalUser?.role]);

  // --- ESTADOS DE BANCO DE DADOS (NUVEM - FIREBASE) ---
  // Armazena todos os registros do Banco de Dados sincronizados em Real-Time
  const [simcardsData, setSimcardsData] = useState([]);
  const [salesData, setSalesData] = useState([]);
  const [reprovadosData, setReprovadosData] = useState([]);
  const [geekDocs, setGeekDocs] = useState([]);
  const [campanhasData, setCampanhasData] = useState([]);
  const [usersDB, setUsersDB] = useState({});
  const [scheduleData, setScheduleData] = useState({});
  const [monthlyOverrides, setMonthlyOverrides] = useState({});
  const [pricingData, setPricingData] = useState({});
  const [retencaoData, setRetencaoData] = useState([]);
  const [simcardSellerTabs, setSimcardSellerTabs] = useState([]);
  // Define se o primeiro carregamento da Nuvem já foi finalizado
  const [isBackendReady, setisBackendReady] = useState(false);

  // --- ESTADOS DE CONEXÃO (INTERNET E BANCO DE DADOS) ---
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isSocketConnected, setIsSocketConnected] = useState(true);

  // Monitora a conexão de internet do navegador do usuário
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // --- NOVIDADES GEEK ---
  const [hasNewGeek, setHasNewGeek] = useState(false);
  useEffect(() => {
    if (globalUser) {
      setHasNewGeek(checkHasNewGeek(geekDocs, globalUser));
    }
  }, [geekDocs, globalUser]);

  // --- NOVIDADES CAMPANHA ---
  const [hasNewCampanha, setHasNewCampanha] = useState(false);
  useEffect(() => {
    if (globalUser) {
      setHasNewCampanha(checkHasNewCampanha(campanhasData, globalUser));
    }
  }, [campanhasData, globalUser]);

  // --- ESTADOS DE GESTÃO DE METAS (MONTH-BY-MONTH) ---
  // Filtro de Mês e Metas
  const currentYYYYMM = getTodaySP().slice(0, 7);
  const [globalMonth, setGlobalMonth] = useState(currentYYYYMM);
  const [goalsDB, setGoalsDB] = useState({});
  const activeMetas = (goalsDB || {})[currentYYYYMM] || safeMetasPadrao;

  // Adiciona notificação global se o Administrador atualizar as Metas de Vendas do mês vigente
  useEffect(() => {
    const metasLastUpdated = (goalsDB || {})[currentYYYYMM]?.lastUpdated;
    if (metasLastUpdated && isBackendReady) {
      const savedLastUpdated = localStorage.getItem('last_seen_metas_update');
      if (!savedLastUpdated || metasLastUpdated > parseInt(savedLastUpdated, 10)) {
        if (savedLastUpdated) { 
          setNotifications(prev => {
            const newNotif = {
              id: `metas-${metasLastUpdated}`,
              title: `Novas Metas Definidas!`,
              desc: `O espelho de metas para o mês foi atualizado pela Gestão.`,
              time: metasLastUpdated,
              read: false,
              type: 'meta'
            };
            return [newNotif, ...(Array.isArray(prev) ? prev : []).filter(n => n.id !== newNotif.id)].slice(0, 20);
          });
        }
        localStorage.setItem('last_seen_metas_update', String(metasLastUpdated));
      }
    }
  }, [goalsDB, currentYYYYMM, isBackendReady]);

  // --- ALERTA DE PRECIFICAÇÃO ---
  useEffect(() => {
    const pricingLastUpdated = pricingData?.lastUpdated;
    if (pricingLastUpdated && isBackendReady) {
      const savedLastUpdated = localStorage.getItem('last_seen_pricing_update');
      const currentDataStr = JSON.stringify({ movel: pricingData?.movel || [], residencial: pricingData?.residencial || [] });
      const savedDataStr = localStorage.getItem('last_seen_pricing_data');

      if (!savedLastUpdated || pricingLastUpdated > parseInt(savedLastUpdated, 10)) {
        if (savedLastUpdated && savedDataStr !== currentDataStr) { 
          setNotifications(prev => {
            const newNotif = {
              id: `pricing-${pricingLastUpdated}`,
              title: `Tabela de Preços Atualizada!`,
              desc: `Os planos e valores foram atualizados pela Gestão.`,
              time: pricingLastUpdated,
              read: false,
              type: 'pricing'
            };
            return [newNotif, ...(Array.isArray(prev) ? prev : []).filter(n => n.id !== newNotif.id)].slice(0, 20);
          });
          toast.success('A Tabela de Preços foi atualizada!', { icon: '💲' });
        }
        localStorage.setItem('last_seen_pricing_update', String(pricingLastUpdated));
        localStorage.setItem('last_seen_pricing_data', currentDataStr);
      }
    }
  }, [pricingData, isBackendReady]);

  // --- ALERTA DE CAMPANHAS (LANÇAMENTOS E VENCEDORES) ---
  useEffect(() => {
    if (!isBackendReady || !campanhasData) return;

    const savedLastSeenStr = localStorage.getItem('last_seen_campanhas');
    const savedLastSeen = savedLastSeenStr ? JSON.parse(savedLastSeenStr) : null;
    const currentSeen = savedLastSeen || {};
    let hasUpdates = false;

    campanhasData.forEach(camp => {
      const seen = currentSeen[camp.id];

      // 1. Detectar Lançamento de Nova Campanha
      if (!seen) {
        // Se o cache local já existia OU se a campanha foi criada agora mesmo (nos últimos 10s), notifica!
        const isRecent = camp.id > Date.now() - 10000;
        
        if (savedLastSeen !== null || isRecent) {
          setNotifications(prev => {
            const newNotif = { id: `camp-${camp.id}`, title: `Nova Campanha!`, desc: `A campanha "${camp.titulo}" foi lançada pela liderança. Confira as regras e participe!`, time: Date.now(), read: false, type: 'campanha' };
            return [newNotif, ...(Array.isArray(prev) ? prev : []).filter(n => n.id !== newNotif.id)].slice(0, 20);
          });
          toast(`Nova Campanha Lançada: ${camp.titulo}`, { icon: '📣', duration: 5000 });
        }
        
        currentSeen[camp.id] = { ganhadores: camp.ganhadores || '' };
        hasUpdates = true;
      } 
      // 2. Detectar Adição/Alteração de Ganhadores
      else if (camp.ganhadores && camp.ganhadores !== seen.ganhadores) {
        setNotifications(prev => {
          const newNotif = { id: `camp-win-${camp.id}-${Date.now()}`, title: `Temos Ganhadores! 🏆`, desc: `O resultado da campanha "${camp.titulo}" foi divulgado! Confira os vencedores.`, time: Date.now(), read: false, type: 'campanha_win' };
          return [newNotif, ...(Array.isArray(prev) ? prev : []).filter(n => n.id !== newNotif.id)].slice(0, 20);
        });
        toast(`Ganhadores anunciados na campanha: ${camp.titulo}`, { icon: '🏆', duration: 6000 });
        
        currentSeen[camp.id].ganhadores = camp.ganhadores;
        hasUpdates = true;
      }
    });

    if (hasUpdates || savedLastSeen === null) {
      localStorage.setItem('last_seen_campanhas', JSON.stringify(currentSeen));
    }
  }, [campanhasData, isBackendReady]);

  // --- ALERTA AUTOMÁTICO DE 5 DIAS PARA CONTRATOS NÃO CONECTADOS NA [UR RESIDENCIAL] ---
  useEffect(() => {
    if (!isBackendReady || !globalUser || !Array.isArray(salesData) || salesData.length === 0) return;

    const isResidentialProd = (produto) => {
      const p = String(produto || '').toUpperCase();
      return p.includes('FIBRA') || p.includes('TV') || p.includes('SOUNDBOX') || p.includes('FIXO') || p.includes('RESIDENCIAL') || p.includes('MESH') || p.includes('PONTO ADICIONAL');
    };

    const checkOverdueUrContracts = () => {
      const loggedUserName = String(globalUser?.name || '').trim().toUpperCase();
      const loggedFirst = loggedUserName.split(' ')[0] || '';
      const roleUpper = String(globalUser?.role || 'VENDEDOR').trim().toUpperCase();
      const isLeader = ['GERENTE', 'SENIOR', 'ADMINISTRAÇÃO', 'ADM', 'ASSISTENTE RELACIONAMENTO', 'GEEK', 'COORDENADOR', 'ESPECIALISTA'].includes(roleUpper);
      const todayKey = getTodaySP();

      const notifiedStorageKey = `wf_ur_overdue_5d_${todayKey}_${loggedUserName}`;
      let alreadyNotifiedIds = [];
      try {
        alreadyNotifiedIds = JSON.parse(localStorage.getItem(notifiedStorageKey) || '[]');
        if (!Array.isArray(alreadyNotifiedIds)) alreadyNotifiedIds = [];
      } catch (e) {
        alreadyNotifiedIds = [];
      }

      const overdueForCurrentUser = [];

      salesData.forEach((sale) => {
        if (!sale || !isResidentialProd(sale.produto)) return;
        // Considera vendas que entraram com data de agendamento/instalação (ou data base) e não estão conectadas
        if (!sale.dataInstalacao && !sale.data) return;
        const diffDays = getUrOverdueDays(sale);
        if (diffDays < 5) return;

        const saleSellerUpper = String(sale.vendedor || '').trim().toUpperCase();
        const saleSellerFirst = saleSellerUpper.split(' ')[0] || '';
        const isResponsibleSeller =
          loggedUserName &&
          (saleSellerUpper === loggedUserName || (loggedFirst && saleSellerFirst === loggedFirst));

        // Notifica o usuário responsável pela venda gerada (e também a gestão/acompanhamento)
        if (isResponsibleSeller || isLeader) {
          const saleKey = String(sale.id || `${sale.contrato}-${sale.dataInstalacao}`);
          if (!alreadyNotifiedIds.includes(saleKey)) {
            overdueForCurrentUser.push({ sale, diffDays, isResponsibleSeller, saleKey });
          }
        }
      });

      if (overdueForCurrentUser.length > 0) {
        const newNotifItems = overdueForCurrentUser.map(({ sale, diffDays, isResponsibleSeller, saleKey }) => {
          alreadyNotifiedIds.push(saleKey);
          const contratoTxt = sale.contrato && sale.contrato !== '-' ? `Contrato ${sale.contrato}` : sale.produto;
          const clienteTxt = sale.nomeCliente ? ` (${sale.nomeCliente})` : '';
          const sellerTxt = String(sale.vendedor || 'Vendedor').split(' ')[0];
          const dataAgendadaBr = sale.dataInstalacao
            ? new Date(sale.dataInstalacao + 'T12:00:00').toLocaleDateString('pt-BR')
            : sale.data;

          return {
            id: `ur-5d-${todayKey}-${saleKey}`,
            title: isResponsibleSeller
              ? `⚠️ Instalação Pendente há ${diffDays} dias!`
              : `⚠️ UR Pendente (${sellerTxt}) — ${diffDays} dias`,
            desc: `${contratoTxt}${clienteTxt} agendado para ${dataAgendadaBr} ainda NÃO está CONECTADO na UR Residencial. Verifique o pendente de instalação!`,
            time: Date.now(),
            read: false,
            type: 'ur-overdue-5d',
            targetTab: 'UR-RESIDENCIAL',
            requireInteraction: true
          };
        });

        localStorage.setItem(notifiedStorageKey, JSON.stringify(alreadyNotifiedIds));

        setNotifications((prev) => {
          const existingIds = new Set((Array.isArray(prev) ? prev : []).map((n) => n.id));
          const filteredNew = newNotifItems.filter((n) => !existingIds.has(n.id));
          return [...filteredNew, ...(Array.isArray(prev) ? prev : [])].slice(0, 30);
        });

        // Dispara notificação nativa em segundo plano e alerta visual para o usuário responsável
        newNotifItems.slice(0, 3).forEach((notif) => {
          dispatchNativeNotification(notif, true);
        });

        const firstAlert = newNotifItems[0];
        toast(
          `${firstAlert.title} ${
            newNotifItems.length > 1
              ? `(+${newNotifItems.length - 1} contratos pendentes há 5+ dias na UR Residencial)`
              : firstAlert.desc
          }`,
          { icon: '⚠️', duration: 8000 }
        );
      }
    };

    checkOverdueUrContracts();
    const interval = setInterval(checkOverdueUrContracts, 15 * 60 * 1000);
    return () => clearInterval(interval);
  }, [salesData, globalUser, isBackendReady]);

  // --- ESTADOS DO DASHBOARD DE VENDAS ---
  // Seleção e visualização global de determinado colaborador
  const [selectedSeller, setSelectedSeller] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sessionUser');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Date.now() - parsed.loginTime < SESSION_TIMEOUT_MS && parsed.role === 'VENDEDOR') return parsed.name;
        } catch (e) { }
      }
    }
    return null;
  });

  // Referência do último estado salvo na nuvem para não sobrescrever dados sem necessidade
  const cloudRefs = useRef({
    sales: [],
    simcards: [],
    reprovados: [],
    geekDocs: [],
    campanhas: [],
    config: ''
  });

  // Função para atualizar o perfil do usuário logado e refletir no banco de dados (ex: lidos de novidades)
  const updateUserProfile = (updates) => {
    if (!globalUser?.username) return;

    setUsersDB(prev => {
      const safePrev = prev || {};
      const upperUsername = String(globalUser.username).toUpperCase();
      const matchedKey =
        (safePrev[upperUsername] && upperUsername) ||
        (safePrev[globalUser.username] && globalUser.username) ||
        Object.keys(safePrev).find(k => String(k).toUpperCase() === upperUsername) ||
        upperUsername;
      const rawUser = safePrev[matchedKey] || {};
      const newDbUser = { ...rawUser, username: rawUser.username || globalUser.username, ...updates };

      return {
        ...safePrev,
        [matchedKey]: newDbUser
      };
    });

    setGlobalUser(prev => {
      if (!prev) return prev;
      const newUser = { ...prev, ...updates };
      localStorage.setItem('sessionUser', JSON.stringify(newUser));
      return newUser;
    });
  };

  // --- SISTEMA DE DESFAZER (UNDO / CTRL+Z) ---
  // Stack local do estado que armazena os últimos "Delete" efetuados
  const [undoStack, setUndoStack] = useState([]);

  const addToUndoStack = (type, state) => {
    setUndoStack(s => {
      const nextStack = [...s, { type, state }];
      if (nextStack.length > 50) return nextStack.slice(nextStack.length - 50);
      return nextStack;
    });
  };

  // Função para retornar a última versão dos dados (CTRL+Z/Desfazer)
  const handleUndo = () => {
    if (undoStack.length === 0) return;
    
    const lastAction = undoStack[undoStack.length - 1];
    
    if (lastAction) {
      if (lastAction.type === 'salesData') setSalesData(lastAction.state);
      if (lastAction.type === 'simcardsData') {
        setSimcardsData(currentSimcards => {
          // REGRA DE SEGURANÇA: Ctrl+Z ou Desfazer NUNCA retira o Selo Digital dos ICCIDs
          const currentSealsMap = new Map();
          (currentSimcards || []).forEach(sc => {
            if (sc?.emUsoPor) {
              currentSealsMap.set(sc.id, {
                emUsoPor: sc.emUsoPor,
                emUsoAt: sc.emUsoAt
              });
            }
          });

          return (lastAction.state || []).map(item => {
            if (currentSealsMap.has(item.id)) {
              const seal = currentSealsMap.get(item.id);
              return {
                ...item,
                emUsoPor: seal.emUsoPor,
                emUsoAt: seal.emUsoAt
              };
            }
            return item;
          });
        });
      }
      if (lastAction.type === 'reprovadosData') setReprovadosData(lastAction.state);
      if (lastAction.type === 'geekDocs') setGeekDocs(lastAction.state);
      if (lastAction.type === 'campanhasData') setCampanhasData(lastAction.state);
      if (lastAction.type === 'retencaoData') setRetencaoData(lastAction.state);
      toast.success('Ação desfeita com sucesso! (Ctrl+Z)');
    }
    
    setUndoStack(prevStack => prevStack.slice(0, -1));
  };

  // Listener para capturar o atalho de teclado Control+Z
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'z') {
        const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
        const isInputFocused = ['input', 'textarea', 'select'].includes(activeTag);

        if (!isInputFocused && undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      }
      if (e.key === 'Escape' && authModal.isOpen) {
        setAuthModal({ isOpen: false, pendingAction: null, pendingId: null, requiredRole: null });
      }
      if (e.key === 'Escape' && isWifiModalOpen) {
        setIsWifiModalOpen(false);
      }
    };

    const handleConfigUpdate = (newConfig) => {
      if (newConfig.systemMeta) setSystemMeta(newConfig.systemMeta);
      if (newConfig.userMetas) setUserMetas(newConfig.userMetas);
      if (newConfig.campanhas) setCampanhasData(newConfig.campanhas);
      if (newConfig.geekDocs) setGeekDocs(newConfig.geekDocs);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undoStack, authModal.isOpen, isWifiModalOpen]);

  // Listener para fechar o popover das notificações ao clicar fora dele
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (isNotificationsOpen && !e.target.closest('.notification-container')) {
        setIsNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isNotificationsOpen]);

  // Interceptor global para substituir "Failed to fetch" por mensagem amigável em português
  useEffect(() => {
    const handleRejection = (event) => {
      const msg = String(event?.reason?.message || event?.reason || '');
      if (
        msg.toLowerCase().includes('failed to fetch') ||
        msg.toLowerCase().includes('networkerror') ||
        msg.toLowerCase().includes('load failed')
      ) {
        toast.error('SERVIDOR FORA MOMENTANEAMENTE, TENTE NOVAMENTE MAIS TARDE...', {
          id: 'server-offline-global-toast',
          duration: 6000
        });
      }
    };
    window.addEventListener('unhandledrejection', handleRejection);
    return () => window.removeEventListener('unhandledrejection', handleRejection);
  }, []);

  // Interceptadores (Wrappers) para detectar alterações na nuvem e criar o backup automático na Stack (para o Undo)
  const handleSetSalesData = (action) => {
    setSalesData(prev => {
      const next = typeof action === 'function' ? action(prev) : action;
      if (Array.isArray(prev) && Array.isArray(next) && JSON.stringify(prev) !== JSON.stringify(next)) {
        addToUndoStack('salesData', prev);
      }
      return next;
    });
  };

  const handleSetSimcardsData = (action) => {
    setSimcardsData(prev => {
      const next = typeof action === 'function' ? action(prev) : action;
      if (Array.isArray(prev) && Array.isArray(next) && JSON.stringify(prev) !== JSON.stringify(next)) {
        addToUndoStack('simcardsData', prev);
      }
      return next;
    });
  };

  const handleSetReprovadosData = (action) => {
    setReprovadosData(prev => {
      const next = typeof action === 'function' ? action(prev) : action;
      if (Array.isArray(prev) && Array.isArray(next) && JSON.stringify(prev) !== JSON.stringify(next)) {
        addToUndoStack('reprovadosData', prev);
      }
      return next;
    });
  };

  const handleSetGeekDocs = (action) => {
    setGeekDocs(prev => {
      const next = typeof action === 'function' ? action(prev) : action;
      if (Array.isArray(prev) && Array.isArray(next) && JSON.stringify(prev) !== JSON.stringify(next)) {
        addToUndoStack('geekDocs', prev);
      }
      return next;
    });
  };

  const handleSetCampanhasData = (action) => {
    setCampanhasData(prev => {
      const next = typeof action === 'function' ? action(prev) : action;
      if (Array.isArray(prev) && Array.isArray(next) && JSON.stringify(prev) !== JSON.stringify(next)) {
        addToUndoStack('campanhasData', prev);
      }
      return next;
    });
  };

  const handleSetRetencaoData = (action) => {
    setRetencaoData(prev => {
      const next = typeof action === 'function' ? action(prev) : action;
      if (Array.isArray(prev) && Array.isArray(next) && JSON.stringify(prev) !== JSON.stringify(next)) {
        addToUndoStack('retencaoData', prev);
      }
      return next;
    });
  };

  // Refs de controle de concorrência para sincronização multi-usuário sem tempestade de requisições
  const isSyncingRef = useRef(false);
  const lastLocalSyncRef = useRef({});
  const inFlightFetchRef = useRef({});
  const socketTimersRef = useRef({});

  // 1. CARREGAMENTO REAL-TIME VIA ORACLE E SOCKET.IO (GRANULAR POR COLEÇÃO + ANTI-STORM)
  const loggedUsernameForSync = String(globalUser?.username || '').trim().toUpperCase();
  useEffect(() => {
    const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('jwt_token'));
    if (!loggedUsernameForSync || !hasToken) {
      setisBackendReady(true);
      return;
    }

    let isDisposed = false;

    const sortChronologically = (a, b) => {
      const getTime = (d) => {
        if (typeof d !== 'string' || !d) return 0;
        const iso = d.includes('/') ? d.split('/').reverse().join('-') : d.substring(0, 10);
        const ms = new Date(`${iso}T12:00:00`).getTime();
        return Number.isFinite(ms) ? ms : 0;
      };
      const timeA = getTime(a?.data);
      const timeB = getTime(b?.data);
      if (timeA !== timeB) return timeB - timeA;
      return (Number(b?.id) || 0) - (Number(a?.id) || 0);
    };

    const applyConfigData = (config) => {
      if (!config || isDisposed) return;
      const recoveredUsers = (config.usersDB && Object.keys(config.usersDB).length > 0) ? config.usersDB : {};
      const recoveredGoals = (config.goalsDB && Object.keys(config.goalsDB).length > 0) ? config.goalsDB : { [currentYYYYMM]: { ...safeMetasPadrao } };
      const recoveredPricing = (config.pricingData && Object.keys(config.pricingData).length > 0) ? config.pricingData : {};

      setUsersDB(recoveredUsers);
      setGlobalUser(prev => {
        if (!prev || !prev.username) return prev;
        if (prev.storeId && prev.storeId !== 'DEFAULT') {
          localStorage.setItem('storeId', prev.storeId);
        }
        const uKey = String(prev.username).toUpperCase();
        const dbU = recoveredUsers[uKey] || recoveredUsers[prev.username] || Object.values(recoveredUsers).find(u => String(u?.username || '').toUpperCase() === uKey);
        if (!dbU) return prev;

        const nextName = dbU.name || prev.name;
        const nextRole = dbU.role || prev.role;
        const nextPhoto = dbU.photoUrl ?? prev.photoUrl ?? '';
        const nextLastSeen = dbU.lastSeenUpdateVersion || prev.lastSeenUpdateVersion;
        const nextViewedGeek = { ...(dbU.viewedGeekDocs || {}), ...(prev.viewedGeekDocs || {}) };
        const nextViewedCamp = { ...(dbU.viewedCampanhas || {}), ...(prev.viewedCampanhas || {}) };

        // Só gera novo objeto se houver alteração real (evita re-renders e re-disparos em cascata)
        if (
          nextName === prev.name &&
          nextRole === prev.role &&
          nextPhoto === (prev.photoUrl ?? '') &&
          nextLastSeen === prev.lastSeenUpdateVersion &&
          JSON.stringify(nextViewedGeek) === JSON.stringify(prev.viewedGeekDocs || {}) &&
          JSON.stringify(nextViewedCamp) === JSON.stringify(prev.viewedCampanhas || {})
        ) {
          return prev;
        }

        const next = {
          ...prev,
          name: nextName,
          role: nextRole,
          photoUrl: nextPhoto,
          ...(nextLastSeen ? { lastSeenUpdateVersion: nextLastSeen } : {}),
          viewedGeekDocs: nextViewedGeek,
          viewedCampanhas: nextViewedCamp
        };
        localStorage.setItem('sessionUser', JSON.stringify(next));
        return next;
      });

      setGoalsDB(recoveredGoals);
      setPricingData(recoveredPricing);
      if (Array.isArray(config.retencaoData)) setRetencaoData(config.retencaoData);
      if (Array.isArray(config.simcardSellerTabs)) setSimcardSellerTabs(config.simcardSellerTabs);
      if (config.scheduleData) setScheduleData(config.scheduleData);
      if (config.monthlyOverrides) setMonthlyOverrides(config.monthlyOverrides);

      cloudRefs.current.config = JSON.stringify({
        usersDB: recoveredUsers,
        goalsDB: recoveredGoals,
        scheduleData: config.scheduleData || {},
        monthlyOverrides: config.monthlyOverrides || {},
        pricingData: recoveredPricing,
        retencaoData: Array.isArray(config.retencaoData) ? config.retencaoData : [],
        simcardSellerTabs: Array.isArray(config.simcardSellerTabs) ? config.simcardSellerTabs : []
      });
    };

    const runDeduplicatedFetch = (key, fn) => {
      if (inFlightFetchRef.current[key]) return inFlightFetchRef.current[key];
      const p = Promise.resolve()
        .then(fn)
        .catch((err) => {
          console.error(`Erro ao atualizar ${key} da Oracle:`, err?.message || err);
        })
        .finally(() => {
          delete inFlightFetchRef.current[key];
        });
      inFlightFetchRef.current[key] = p;
      return p;
    };

    const refreshSales = () => runDeduplicatedFetch('vendas', async () => {
      const vendas = await fetchSales();
      if (isDisposed || !Array.isArray(vendas)) return;
      vendas.sort(sortChronologically);
      cloudRefs.current.sales = vendas;
      setSalesData(vendas);
    });

    const refreshSimcards = () => runDeduplicatedFetch('simcards', async () => {
      const estoque = await fetchSimcards();
      if (isDisposed || !Array.isArray(estoque)) return;
      estoque.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
      cloudRefs.current.simcards = estoque;
      setSimcardsData(estoque);
    });

    const refreshReprovados = () => runDeduplicatedFetch('reprovados', async () => {
      const reprovados = await fetchReprovados();
      if (isDisposed || !Array.isArray(reprovados)) return;
      reprovados.sort(sortChronologically);
      cloudRefs.current.reprovados = reprovados;
      setReprovadosData(reprovados);
    });

    const refreshGeekDocs = () => runDeduplicatedFetch('geek-docs', async () => {
      const geek = await fetchGeekDocs();
      if (isDisposed || !Array.isArray(geek)) return;
      geek.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
      cloudRefs.current.geekDocs = geek;
      setGeekDocs(geek);
    });

    const refreshCampanhas = () => runDeduplicatedFetch('campanhas', async () => {
      const campanhas = await fetchCampanhas();
      if (isDisposed || !Array.isArray(campanhas)) return;
      campanhas.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
      cloudRefs.current.campanhas = campanhas;
      setCampanhasData(campanhas);
    });

    const refreshConfig = () => runDeduplicatedFetch('config', async () => {
      const config = await fetchConfig();
      applyConfigData(config);
    });

    // Carga inicial: Promise.allSettled garante que falha pontual em 1 coleção não trave as demais
    const fetchInitialData = async () => {
      try {
        await Promise.allSettled([
          refreshSales(),
          refreshConfig(),
          refreshSimcards(),
          refreshReprovados(),
          refreshGeekDocs(),
          refreshCampanhas()
        ]);
      } finally {
        if (!isDisposed) setisBackendReady(true);
      }
    };

    fetchInitialData();

    // Agenda refresh isolado da coleção alterada com debounce + jitter aleatório (350-850ms)
    // Evita que todos os usuários da loja consultem a Oracle no mesmo milissegundo
    const scheduleTargetedRefresh = (key, refreshFn) => {
      const lastLocal = lastLocalSyncRef.current[key] || 0;
      if (Date.now() - lastLocal < 1500) {
        return; // Ignora eco imediato da própria gravação deste terminal
      }
      if (socketTimersRef.current[key]) {
        clearTimeout(socketTimersRef.current[key]);
      }
      const jitterMs = 350 + Math.floor(Math.random() * 500);
      socketTimersRef.current[key] = setTimeout(() => {
        delete socketTimersRef.current[key];
        if (isDisposed) return;
        if (isSyncingRef.current) {
          // Adia levemente se este terminal estiver gravando agora para evitar conflito de estado
          scheduleTargetedRefresh(key, refreshFn);
          return;
        }
        refreshFn();
      }, jitterMs);
    };

    // SOCKET.IO LISTENERS GRANULARES
    const onConnect = () => setIsSocketConnected(true);
    const onDisconnect = () => setIsSocketConnected(false);
    const onConnectError = () => setIsSocketConnected(false);

    const isCurrentStoreEvent = (sId) => {
      const currentSId = localStorage.getItem('storeId') || STORE_ID;
      return sId === currentSId;
    };

    const onVendas = (sId) => { if (isCurrentStoreEvent(sId)) scheduleTargetedRefresh('vendas', refreshSales); };
    const onSimcards = (sId) => { if (isCurrentStoreEvent(sId)) scheduleTargetedRefresh('simcards', refreshSimcards); };
    const onReprovados = (sId) => { if (isCurrentStoreEvent(sId)) scheduleTargetedRefresh('reprovados', refreshReprovados); };
    const onGeek = (sId) => { if (isCurrentStoreEvent(sId)) scheduleTargetedRefresh('geek-docs', refreshGeekDocs); };
    const onCampanhas = (sId) => { if (isCurrentStoreEvent(sId)) scheduleTargetedRefresh('campanhas', refreshCampanhas); };
    const onConfig = (sId) => { if (isCurrentStoreEvent(sId)) scheduleTargetedRefresh('config', refreshConfig); };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('vendas-atualizadas', onVendas);
    socket.on('simcards-atualizados', onSimcards);
    socket.on('reprovados-atualizados', onReprovados);
    socket.on('geek-docs-atualizados', onGeek);
    socket.on('campanhas-atualizadas', onCampanhas);
    socket.on('config-atualizada', onConfig);

    return () => {
      isDisposed = true;
      Object.values(socketTimersRef.current).forEach(t => clearTimeout(t));
      socketTimersRef.current = {};
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('vendas-atualizadas', onVendas);
      socket.off('simcards-atualizados', onSimcards);
      socket.off('reprovados-atualizados', onReprovados);
      socket.off('geek-docs-atualizados', onGeek);
      socket.off('campanhas-atualizadas', onCampanhas);
      socket.off('config-atualizada', onConfig);
    };
  }, [loggedUsernameForSync]);

  // 2. AUTO-SAVE NA API ORACLE (Smart Diff com Mutex Anti-Concorrência)
  useEffect(() => {
    if (!isBackendReady || !loggedUsernameForSync) return;
    const timeoutId = setTimeout(async () => {
      if (isSyncingRef.current) return;
      isSyncingRef.current = true;
      try {
        const safeStr = (obj) => JSON.stringify(obj || {});

        const syncCollectionOracle = async (localArray, cloudRefKey, endpoint) => {
          const cloudArray = cloudRefs.current[cloudRefKey] || [];
          const localMap = new Map((localArray || []).map(item => [String(item.id), item]));
          const cloudMap = new Map((cloudArray || []).map(item => [String(item.id), item]));

          const upserts = [];
          const deletes = [];

          localMap.forEach((item, id) => {
            const cloudItem = cloudMap.get(id);
            if (!cloudItem || safeStr(item) !== safeStr(cloudItem)) {
              upserts.push(item);
            }
          });

          cloudMap.forEach((item, id) => {
            if (!localMap.has(id)) {
              deletes.push(id);
            }
          });

          if (upserts.length > 0 || deletes.length > 0) {
            lastLocalSyncRef.current[endpoint] = Date.now();
            await syncCollectionDynamic(endpoint, upserts, deletes);
            cloudRefs.current[cloudRefKey] = [...localArray];
            lastLocalSyncRef.current[endpoint] = Date.now();
          }
        };

        await syncCollectionOracle(salesData, 'sales', 'vendas');
        await syncCollectionOracle(simcardsData, 'simcards', 'simcards');
        await syncCollectionOracle(reprovadosData, 'reprovados', 'reprovados');
        await syncCollectionOracle(geekDocs, 'geekDocs', 'geek-docs');
        await syncCollectionOracle(campanhasData, 'campanhas', 'campanhas');

        // Config Global
        const currentConfigStr = safeStr({ usersDB, goalsDB, scheduleData, monthlyOverrides, pricingData, retencaoData, simcardSellerTabs });
        if (cloudRefs.current.config !== '' && currentConfigStr !== cloudRefs.current.config) {
          lastLocalSyncRef.current['config'] = Date.now();
          await syncConfigData(JSON.parse(currentConfigStr));
          cloudRefs.current.config = currentConfigStr;
          lastLocalSyncRef.current['config'] = Date.now();
        }
      } catch (error) {
        console.error("Erro no Auto-Save Oracle:", error);
        if (error?.status === 429) {
          toast.error('Muitas alterações simultâneas no servidor. Aguarde alguns segundos e tente novamente.', { id: 'autosave-rate-limit', duration: 4000 });
        }
      } finally {
        isSyncingRef.current = false;
      }
    }, 800);
    return () => clearTimeout(timeoutId);
  }, [salesData, simcardsData, reprovadosData, geekDocs, campanhasData, goalsDB, scheduleData, monthlyOverrides, usersDB, pricingData, retencaoData, simcardSellerTabs, isBackendReady, loggedUsernameForSync]);

  // 3. TIMER DE SESSÃO EXPIRADA POR INATIVIDADE (45 MINUTOS)
  // Monitoramento de inatividade global do usuário, fazendo Logout automático caso ocioso
  useEffect(() => {
    if (!loggedUsernameForSync) return;

    let timeoutId;

    const logout = () => {
      logoutAPI().catch(e => console.error(e));
      setGlobalUser(null);
      setSelectedSeller(null);
      localStorage.removeItem('sessionUser');
      localStorage.removeItem('jwt_token');
      setAuthModal({ isOpen: false, pendingAction: null, pendingId: null, requiredRole: null });
      toast.error('Sessão expirada por inatividade (45 min). Faça login novamente para continuar.', { duration: 5000 });
    };

    const resetTimer = () => {
      const saved = localStorage.getItem('sessionUser');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          parsed.loginTime = Date.now();
          localStorage.setItem('sessionUser', JSON.stringify(parsed));
        } catch (e) { }
      }

      clearTimeout(timeoutId);
      timeoutId = setTimeout(logout, SESSION_TIMEOUT_MS);
    };

    const initialLoginTime = (() => {
      try {
        const parsed = JSON.parse(localStorage.getItem('sessionUser') || '{}');
        return parsed?.loginTime || globalUser?.loginTime || Date.now();
      } catch (e) {
        return globalUser?.loginTime || Date.now();
      }
    })();

    const timeLeft = SESSION_TIMEOUT_MS - (Date.now() - initialLoginTime);
    if (timeLeft <= 0) {
      logout();
      return;
    }

    resetTimer();

    let isThrottled = false;
    const handleActivity = () => {
      if (!isThrottled) {
        resetTimer();
        isThrottled = true;
        setTimeout(() => { isThrottled = false; }, 60000); // Atualiza no máximo a cada 1 minuto
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach(event => document.addEventListener(event, handleActivity));

    return () => {
      clearTimeout(timeoutId);
      events.forEach(event => document.removeEventListener(event, handleActivity));
    };
  }, [loggedUsernameForSync]);

  // 4. SINCRONIZAÇÃO EM TEMPO REAL DAS PERMISSÕES DO USUÁRIO ATUAL
  // Observa caso os cargos do usuário logado mudem no Banco e os desloga/altera na hora
  useEffect(() => {
    if (globalUser && globalUser.username && isBackendReady) {
      const safeUsers = usersDB || {};
      const upperUsername = String(globalUser.username).toUpperCase();
      const rawUser =
        safeUsers[upperUsername] ||
        safeUsers[globalUser.username] ||
        safeUsers[String(globalUser.username).toLowerCase()] ||
        Object.values(safeUsers).find(u => String(u?.username || '').toUpperCase() === upperUsername);
      const currentDbUser = (rawUser && rawUser.role) ? rawUser : null;
      if (currentDbUser && (currentDbUser.role !== globalUser.role || currentDbUser.onVacation)) {
        if (currentDbUser.role === 'SUSPENDER' || currentDbUser.onVacation) {
          logoutAPI().catch(e => console.error(e));
          setGlobalUser(null);
          setSelectedSeller(null);
          localStorage.removeItem('sessionUser');
          localStorage.removeItem('jwt_token');
          setActiveTab('INÍCIO');
          toast.error(currentDbUser.onVacation ? 'Sua sessão foi encerrada por motivo de Férias.' : 'Sua conta foi suspensa temporariamente.', { duration: 6000 });
          return;
        }
        const updatedUser = { ...globalUser, role: currentDbUser.role, name: currentDbUser.name };
        setGlobalUser(updatedUser);
        localStorage.setItem('sessionUser', JSON.stringify(updatedUser));
        toast.success(`Atenção: Suas permissões foram atualizadas para ${currentDbUser.role}!`, { icon: '🔄' });
      }
    }
  }, [usersDB, globalUser?.role, globalUser?.username, isBackendReady]);

  // Abas Dinâmicas de acordo com o Menu Lateral
  const sidebarSections = [
    { name: 'ACESSOS', icon: <Key size={18} /> },
    { name: 'CAMPANHAS', icon: <Megaphone size={18} /> },
    { name: 'VISÃO 360°', icon: <Users size={18} /> },
    { name: "SIMCARD'S", icon: <SimCardIcon size={18} /> },
    { name: 'ESCALA DE TRABALHO', icon: <CalendarDays size={18} /> },
    { name: 'FATOR RV', icon: <Calculator size={18} /> },
    { name: 'GESTÃO', icon: <Target size={18} /> },
    // { name: 'PROPOSTA', icon: <FileText size={18} /> }, // Oculto temporariamente a pedido
    { name: 'REPROVADOS', icon: <AlertOctagon size={18} /> },
    { name: 'RETENÇÃO', icon: <ShieldCheck size={18} /> },
    { name: 'SCRIPTS', icon: <Copy size={18} /> },
    // { name: 'SISTEMAS', icon: <Database size={18} /> }, // Oculto temporariamente a pedido
    { name: 'UR-RESIDENCIAL', icon: <Briefcase size={18} /> },
    { name: 'VENDA', icon: <CreditCard size={18} /> },
    { name: 'PARCIAL & FECHAMENTO', icon: <ClipboardCheck size={18} /> },
    // { name: 'ÁREA - LOJAS', icon: <MapIcon size={18} /> }, // Oculto temporariamente a pedido
    { name: 'GEEK', icon: <Cpu size={18} /> }
  ].sort((a, b) => a.name.localeCompare(b.name));

  // --- REGRAS DE HIERARQUIA DERIVADAS DO LOGIN ---
  // Determina através de variáveis booleanas as permissões de acordo com os cargos
  const userRoleUpper = String(globalUser?.role || 'VENDEDOR').trim().toUpperCase();
  const isDesenvolvedor = userRoleUpper === 'DESENVOLVEDOR';
  const isGerente = isDesenvolvedor || ['GERENTE', 'COORDENADOR', 'ESPECIALISTA'].includes(userRoleUpper);
  const isSeniorEquivalent = isDesenvolvedor || ['SENIOR', 'SÊNIOR', 'ASSISTENTE RELACIONAMENTO', 'ADMINISTRAÇÃO', 'ADM', 'JOVEM APRENDIZ', 'GEEK', 'COORDENADOR', 'ESPECIALISTA'].includes(userRoleUpper);
  
  const canModifySimcard = isDesenvolvedor || ['GERENTE', 'SENIOR', 'SÊNIOR', 'ADMINISTRAÇÃO', 'ADM', 'JOVEM APRENDIZ', 'GEEK', 'COORDENADOR', 'ESPECIALISTA'].includes(userRoleUpper);
  const canEditSchedule = isGerente;
  const hasScheduleAccess = isDesenvolvedor || ['GERENTE', 'GEEK', 'COORDENADOR', 'ESPECIALISTA'].includes(userRoleUpper);
  const hasMetaAccess = isDesenvolvedor || ['GERENTE', 'SENIOR', 'SÊNIOR', 'ADMINISTRAÇÃO', 'ADM', 'GEEK', 'JOVEM APRENDIZ', 'ASSISTENTE RELACIONAMENTO', 'COORDENADOR', 'ESPECIALISTA'].includes(userRoleUpper);
  const canEditMeta = isDesenvolvedor || ['GERENTE', 'SENIOR', 'SÊNIOR', 'ADMINISTRAÇÃO', 'ADMINISTRACAO', 'ADM', 'GEEK', 'COORDENADOR', 'ESPECIALISTA'].includes(userRoleUpper);
  const hasParcialAccess = isDesenvolvedor || ['GERENTE', 'SENIOR', 'GEEK', 'ASSISTENTE RELACIONAMENTO', 'ADMINISTRAÇÃO', 'ADM', 'COORDENADOR', 'ESPECIALISTA'].includes(userRoleUpper);
  const hasAreaLojasAccess = isDesenvolvedor || ['GERENTE', 'SENIOR', 'GEEK', 'COORDENADOR', 'ESPECIALISTA'].includes(userRoleUpper);
  const isVendedor = !isDesenvolvedor && (!userRoleUpper || userRoleUpper === 'VENDEDOR' || userRoleUpper.includes('VENDEDOR'));
  const hasResultadoAccess = !isVendedor;
  const [standaloneView, setStandaloneView] = useState(null); // null | 'PROFILE' | 'HELP'
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isDevStoreModalOpen, setIsDevStoreModalOpen] = useState(false);

  // Redireciona caso tente acessar abas desativadas ou restritas
  useEffect(() => {
    if (activeTab === 'SISTEMAS') {
      setActiveTab('INÍCIO');
    }
    if (isVendedor && activeTab === 'RESULTADO') {
      setActiveTab('INÍCIO');
    }
  }, [isVendedor, activeTab]);

  const handleProfileUpdated = (updatedProfile) => {
    if (!updatedProfile) return;
    setGlobalUser(prev => {
      if (!prev) return prev;
      const oldName = prev.name;
      const newName = updatedProfile.name || prev.name;
      const newPhoto = updatedProfile.photoUrl !== undefined ? updatedProfile.photoUrl : prev.photoUrl;
      const next = { ...prev, name: newName, photoUrl: newPhoto };
      localStorage.setItem('sessionUser', JSON.stringify(next));
      if (prev.username) {
        const uKey = String(prev.username).toUpperCase();
        setUsersDB(uPrev => ({
          ...uPrev,
          [uKey]: { ...(uPrev[uKey] || {}), name: newName, photoUrl: newPhoto }
        }));
      }
      if (oldName && newName && oldName.trim().toUpperCase() !== newName.trim().toUpperCase()) {
        setSalesData(sPrev => (sPrev || []).map(s => String(s?.vendedor || '').trim().toUpperCase() === oldName.trim().toUpperCase() ? { ...s, vendedor: newName } : s));
        setSelectedSeller(selPrev => (selPrev && String(selPrev).trim().toUpperCase() === oldName.trim().toUpperCase()) ? newName : selPrev);
      }
      return next;
    });
  };

  // --- LÓGICA DE LOGIN ---
  // Envio do formulário de autenticação global e/ou de senhas específicas
  const handleAuthSubmit = (e) => {
    e.preventDefault();
    const upperUser = authCredentials.user ? authCredentials.user.toUpperCase() : '';
    const userMatched = (usersDB || {})[upperUser] || {}[authCredentials.user] || {}[authCredentials.user?.toLowerCase()];
    if (userMatched && userMatched.pass === authCredentials.password) {
      if (userMatched.role === 'SUSPENDER') {
        setAuthError('Conta suspensa temporariamente. Procure o Gerente.');
        return;
      }
      if (userMatched.onVacation) {
        setAuthError('Sua conta está bloqueada por motivo de Férias.');
        return;
      }
      if (authModal.requiredRole && authModal.requiredRole !== userMatched.role) {
        if (authModal.requiredRole === 'SENIOR' && !['GERENTE', 'SENIOR', 'ADMINISTRAÇÃO', 'GEEK'].includes(userMatched.role)) {
          setAuthError('Acesso negado. Requer permissão de Sênior ou superior.');
          return;
        }
        if (authModal.requiredRole === 'GERENTE' && userMatched.role !== 'GERENTE') {
          setAuthError('Acesso negado. Requer permissão de Gerente.');
          return;
        }
      }
      const userWithTime = { ...userMatched, username: authCredentials.user, loginTime: Date.now() };
      setGlobalUser(userWithTime);
      localStorage.setItem('sessionUser', JSON.stringify(userWithTime));
      setAuthError('');
      if (userMatched.role === 'VENDEDOR') setSelectedSeller(userMatched.name);
      if (authModal.pendingAction === 'DELETE' && authModal.pendingId !== null && ['GERENTE', 'SENIOR', 'ADMINISTRAÇÃO', 'JOVEM APRENDIZ', 'GEEK'].includes(userMatched.role)) {
        handleSetSimcardsData(prev => prev.filter(item => item.id !== authModal.pendingId));
      }
      setAuthModal({ isOpen: false, pendingAction: null, pendingId: null, requiredRole: null });
      setAuthCredentials({ user: '', password: '' });
      if (activeTab === 'GESTÃO' && !['GERENTE', 'SENIOR', 'ADMINISTRAÇÃO', 'GEEK', 'JOVEM APRENDIZ', 'ASSISTENTE RELACIONAMENTO'].includes(userMatched.role)) setActiveTab('INÍCIO');
      if (activeTab === 'ESCALA DE TRABALHO' && !['GERENTE', 'GEEK', 'COORDENADOR', 'ESPECIALISTA'].includes(userMatched.role)) setActiveTab('INÍCIO');
      if (activeTab === 'PARCIAL & FECHAMENTO' && !['GERENTE', 'SENIOR', 'GEEK', 'ASSISTENTE RELACIONAMENTO', 'ADMINISTRAÇÃO'].includes(userMatched.role)) setActiveTab('INÍCIO');
      if (activeTab === 'ÁREA - LOJAS' && !['GERENTE', 'SENIOR', 'GEEK'].includes(userMatched.role)) setActiveTab('INÍCIO');
      if (activeTab === 'RESULTADO' && (!userMatched.role || String(userMatched.role).trim().toUpperCase().includes('VENDEDOR'))) setActiveTab('INÍCIO');
    } else {
      setAuthError('Usuário ou senha incorretos. Acesso negado.');
    }
  };

  // Logout manual e remoção de credenciais
  const handleLogout = () => {
    logoutAPI().catch(e => console.error(e));
    setGlobalUser(null);
    setSelectedSeller(null);
    localStorage.removeItem('sessionUser');
    localStorage.removeItem('jwt_token');
    setActiveTab('INÍCIO');
  };


  // =========================================================
  // 🛡️ TELA DE BLOQUEIO INICIAL (LOGIN OBRIGATÓRIO)
  // =========================================================
  // Renderiza tela de Loading enquanto as Collections não estão preparadas
  if (!isBackendReady) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#F8F9FA] dark:bg-neutral-950 font-sans p-6 transition-colors duration-300">
        <WFLogoLoader
          size="lg"
          text="WORKFLOW GESTÃO"
          subtext="Sincronizando ambiente e conectando ao banco de dados..."
        />
      </div>
    );
  }

  // Telas Individuais (Perfil e Ajuda) - saem da tela principal mantendo a mesma URL
  if (globalUser && standaloneView === 'PROFILE') {
    return (
      <>
        <Toaster position="top-center" containerStyle={{ top: 80 }} />
        <Profile
          globalUser={globalUser}
          onBack={() => setStandaloneView(null)}
          onProfileUpdated={handleProfileUpdated}
        />
      </>
    );
  }

  if (globalUser && standaloneView === 'HELP') {
    return (
      <>
        <Toaster position="top-center" containerStyle={{ top: 80 }} />
        <Help
          globalUser={globalUser}
          onBack={() => setStandaloneView(null)}
        />
      </>
    );
  }

  // Se o usuário não está logado globalmente, exibe a tela de Login
  if (!globalUser) {
    return (
      <>
        <Toaster position="top-center" containerStyle={{ top: 80 }} />
        <Login 
          usersDB={{ ...{}, ...(usersDB || {}) }} 
          setUsersDB={setUsersDB} 
          theme={theme}
          toggleTheme={toggleTheme}
          onLogin={(userData, username) => {
            const userWithTime = { ...userData, username, loginTime: Date.now() };

            localStorage.setItem('sessionUser', JSON.stringify(userWithTime));
                
            toast.loading('Iniciando e buscando atualizações...', { duration: 1500 });
            setTimeout(() => {
              window.location.reload();
            }, 1200);
          }} 
        />
        <ConsentAndPushPrompt globalUser={null} />
      </>
    );
  }

  return (
    <div className="flex app-shell-height safe-area-shell w-full max-w-full bg-[#F5F5F5] dark:bg-neutral-950 font-sans overflow-hidden print:overflow-visible print:h-auto print:block text-neutral-800 dark:text-neutral-100 print:bg-white transition-colors duration-500">
      <Toaster position="top-center" containerStyle={{ top: 80 }} />

      {/* Overlay da Barra Lateral em dispositivos Mobile */}
      {isSidebarOpen && (
        <div className="fixed inset-0 bg-black/20 z-20 md:hidden animate-fade-in backdrop-blur-sm no-print" onClick={() => setIsSidebarOpen(false)} />
      )}

      {/* Sidebar - Menu de Navegação Esquerdo */}
      <aside className={`${isSidebarOpen ? 'translate-x-0 w-72 sm:w-64' : '-translate-x-full w-72 sm:w-64 md:w-0 md:translate-x-0'} no-print overflow-hidden shrink-0 transition-all duration-500 ease-in-out bg-white dark:bg-neutral-900 border-r border-neutral-200 dark:border-neutral-800 flex flex-col z-30 fixed md:relative top-0 left-0 h-full shadow-[4px_0_24px_rgba(0,0,0,0.08)] dark:shadow-none`}>
        <div className="h-14 sm:h-16 flex items-center justify-between px-4 sm:px-6 border-b border-neutral-100 dark:border-neutral-800 min-w-[17.5rem] sm:min-w-[16rem] shrink-0">
          <div
            onClick={() => {
              setActiveTab('INÍCIO');
              if (window.innerWidth < 768) setIsSidebarOpen(false);
            }}
            className="flex items-center text-[#E3000F] font-bold text-lg sm:text-xl tracking-tight whitespace-nowrap cursor-pointer select-none"
            title="Ir para Início"
          >
            <img src={wfLogo} alt="WorkFlow Logo" className="w-12 sm:w-16 h-auto m-0 object-contain -mr-1" />
            <span>WORKFLOW</span>
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            title="Fechar menu"
          >
            <X size={20} />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto py-3 sm:py-4 min-w-[17.5rem] sm:min-w-[16rem] scrollbar-hide">
          {/* Seção Principal de Abertura fixada no topo da aba lateral */}
          <div className="px-3 mb-3 pb-3 border-b border-neutral-100 dark:border-neutral-800/80">
            <button
              onClick={() => {
                if (activeTab === 'INÍCIO') {
                  setIsSidebarOpen(false);
                } else {
                  setActiveTab('INÍCIO');
                }
                if (window.innerWidth < 768) setIsSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[14px] sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 ${activeTab === 'INÍCIO' ? 'bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F] shadow-sm' : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/80 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
              title={activeTab === 'INÍCIO' ? 'Clique para recolher o menu lateral' : 'Ir para Início'}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={`shrink-0 ${activeTab === 'INÍCIO' ? 'text-[#E3000F]' : 'text-neutral-400 dark:text-neutral-500'}`}>
                  <Home size={18} />
                </span>
                <span className="whitespace-nowrap truncate leading-snug">INÍCIO</span>
              </div>
              {activeTab === 'INÍCIO' && <ChevronRight size={16} className="shrink-0" />}
            </button>
          </div>

          <div className="px-4 mb-2.5 text-xs font-bold text-neutral-400 dark:text-neutral-500 tracking-wider whitespace-nowrap">MÓDULOS (A-Z)</div>
          <ul className="space-y-1 px-3">
            {sidebarSections.map((section) => {
              if (section.name === 'ACESSOS' && !isGerente) return null;
              if (section.name === 'GESTÃO' && !hasMetaAccess) return null;
              if (section.name === 'ESCALA DE TRABALHO' && !hasScheduleAccess) return null;
              if (section.name === 'PARCIAL & FECHAMENTO' && !hasParcialAccess) return null;
              if (section.name === 'RESULTADO' && !hasResultadoAccess) return null;
              // if (section.name === 'ÁREA - LOJAS' && !hasAreaLojasAccess) return null; // Já oculto no array


              return (
                <li key={section.name}>
                  <button 
                    onClick={() => { 
                      if (activeTab === section.name) {
                        setIsSidebarOpen(false);
                      } else {
                        setActiveTab(section.name); 
                      }
                      if (window.innerWidth < 768) setIsSidebarOpen(false); 
                    }} 
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[14px] sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 ${activeTab === section.name ? 'bg-red-50 dark:bg-[#E3000F]/15 text-[#E3000F] shadow-sm' : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/80 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
                    title={activeTab === section.name ? "Clique para recolher o menu lateral" : ""}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`shrink-0 ${activeTab === section.name ? 'text-[#E3000F]' : 'text-neutral-400 dark:text-neutral-500'}`}>{section.icon}</span>
                      <div className="flex items-center gap-2 whitespace-nowrap truncate">
                        <span className="whitespace-nowrap truncate leading-snug">{section.name}</span>
                        {section.name === 'GEEK' && hasNewGeek && (
                          <span className="flex h-2 w-2 relative">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E3000F]"></span>
                          </span>
                        )}
                        {section.name === 'CAMPANHAS' && hasNewCampanha && (
                          <span className="flex items-center gap-1.5 ml-auto">
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-[#E3000F] text-white animate-pulse shadow-sm shadow-red-500/50">
                              NOVO
                            </span>
                            <span className="flex h-2 w-2 relative">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E3000F]"></span>
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                    {activeTab === section.name && <ChevronRight size={16} className="shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* MONITORAMENTO DO BANCO DE DADOS (ORACLE) */}
        {dbSizeMB !== null && (
          <div className="px-5 py-2.5 border-t border-neutral-100/80 dark:border-neutral-800/60 bg-transparent shrink-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400 dark:text-neutral-500 tracking-wide select-none" title="Armazenamento utilizado e teto máximo do banco de dados">
              <Database size={12} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
              <span>ARMAZENAMENTO: {Number(dbSizeMB).toFixed(2)} MB / 20 GB</span>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 max-w-full flex flex-col h-full overflow-hidden print:overflow-visible print:h-auto print:block bg-white dark:bg-neutral-950">

        {/* Cabeçalho de Ações e Informações */}
        <header className="h-14 sm:h-16 bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between px-3 sm:px-4 lg:px-8 shrink-0 no-print transition-colors duration-500 gap-2">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg text-neutral-600 dark:text-neutral-300 transition-colors shrink-0"><Menu size={22} /></button>
            <h1 
              onDoubleClick={() => setIsSidebarOpen(!isSidebarOpen)} 
              className="text-sm sm:text-lg font-bold text-neutral-800 dark:text-neutral-100 whitespace-nowrap truncate cursor-pointer select-none hover:text-[#E3000F] transition-colors"
              title="Duplo clique para expandir/recolher o menu lateral"
            >
              {activeTab}
            </h1>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-5 shrink-0">

            {/* Botão de Desfazer Exclusão */}
            {undoStack.length > 0 && (
              <button 
                onClick={handleUndo} 
                className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 rounded-lg text-sm font-medium transition-colors animate-fade-in"
                title="Desfazer exclusão (Ctrl+Z)"
              >
                <Undo size={16} /> Desfazer
              </button>
            )}
            
            {/* Botão Exclusivo do Desenvolvedor: Seletor de Lojas & Raio-X Oracle (invisível para todos os outros cargos) */}
            {isDesenvolvedor && (
              <button
                type="button"
                onClick={() => setIsDevStoreModalOpen(true)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-[#E3000F] dark:hover:bg-[#E3000F] dark:hover:text-white rounded-lg text-[11px] sm:text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer shrink-0"
                title="Modo Desenvolvedor: Trocar de Loja e verificar saúde do banco Oracle (49 lojas)"
              >
                <Database size={14} />
                <span className="hidden sm:inline">DEV • Lojas</span>
              </button>
            )}

            {/* Botão Global de Tutorial */}
            <button 
              onClick={() => setIsTutorialOpen(true)} 
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 text-[#E3000F] dark:text-red-400 rounded-lg text-xs sm:text-sm font-medium transition-colors animate-fade-in"
              title="Ver Tutorial e Regras do Sistema"
            >
              <BookOpen size={16} /> <span className="hidden lg:inline">Tutorial</span>
            </button>

            {(deferredInstallPrompt || showIosInstallButton) && (
              <button
                type="button"
                onClick={handleInstallPwaApp}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#E3000F] hover:bg-red-700 text-white rounded-lg text-xs font-extrabold uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                title="Instalar WorkFlow como Aplicativo no Desktop, Android ou iPhone (iOS)"
              >
                <Zap size={14} />
                <span className="hidden md:inline">Instalar App</span>
              </button>
            )}

            {/* Ícone de Wi-Fi para Clientes desativado a pedido */}

            {/* Seletor do Theme Light/Dark */}
            <button onClick={toggleTheme} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-full text-neutral-500 dark:text-neutral-400 transition-colors" title={theme === 'dark' ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}>
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            </button>

            {/* SINO DE NOTIFICAÇÕES */}
            {/* Dropdown/Popover das Notificações Recebidas */}
            <div className="relative notification-container">
              <button 
                onClick={() => {
                  setIsNotificationsOpen(!isNotificationsOpen);
                  if (unreadCount > 0 && !isNotificationsOpen) markAllAsRead();
                }} 
                className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-full text-neutral-500 dark:text-neutral-400 transition-colors relative"
                title="Notificações"
              >
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#E3000F] rounded-full ring-2 ring-white dark:ring-neutral-900 animate-pulse"></span>
                )}
              </button>

              {isNotificationsOpen && (
                <div className="fixed top-16 left-2 right-2 sm:absolute sm:top-12 sm:left-auto sm:right-0 md:-right-4 sm:w-80 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-2xl rounded-2xl overflow-hidden z-50 animate-fade-in origin-top-right">
                  <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-neutral-800/50">
                    <h3 className="font-bold text-neutral-800 dark:text-neutral-100">Notificações</h3>
                    {notifications.length > 0 && (
                      <button onClick={() => setNotifications([])} className="text-[10px] font-bold text-neutral-500 hover:text-[#E3000F] uppercase tracking-wider">Limpar tudo</button>
                    )}
                  </div>

                  {/* CONTROLE DE PERMISSÃO DE NOTIFICAÇÃO NATIVA E SEGUNDO PLANO (PC, ANDROID & iOS) */}
                  {(nativeNotifPermission !== 'granted' || !bgPermissionGranted) && (
                    <div className="px-4 py-2.5 bg-neutral-100/70 dark:bg-neutral-800/80 border-b border-neutral-200/70 dark:border-neutral-700/70 flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={handleEnableNativeNotifications}
                        className="w-full py-2 px-3 rounded-xl bg-[#E3000F] hover:bg-red-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
                      >
                        <Bell size={13} />
                        <span>Permitir Notificações em 2º Plano</span>
                      </button>
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 text-center leading-tight">
                        Receba alertas da UR Residencial, campanhas e parciais mesmo com a janela em segundo plano.
                      </span>
                    </div>
                  )}
                  <div className="max-h-[60vh] sm:max-h-[350px] overflow-y-auto scrollbar-thin">
                    {(!Array.isArray(notifications) || notifications.length === 0) ? (
                      <div className="p-6 text-center text-neutral-500 dark:text-neutral-400">
                        <Bell size={32} className="mx-auto mb-2 opacity-20" />
                        <p className="text-sm">Nenhuma notificação nova.</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                        {notifications.map(notif => (
                          <div
                            key={notif.id}
                            onClick={() => {
                              if (notif.type === 'system_update') {
                                setManualUpdatesCounter(c => c + 1);
                                setIsNotificationsOpen(false);
                              }
                              if (notif.targetTab) {
                                setActiveTab(notif.targetTab);
                                setIsNotificationsOpen(false);
                              }
                            }}
                            className={`p-4 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors ${(notif.targetTab || notif.type === 'system_update') ? 'cursor-pointer' : ''} ${!notif.read ? 'bg-red-50/30 dark:bg-[#E3000F]/5' : ''}`}
                          >
                            <div className="flex gap-3">
                              <div className={`mt-0.5 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${notif.type === 'parcial' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 
                                notif.type === 'campanha' ? 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400' : 
                                  notif.type === 'campanha_win' ? 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-500' : 
                                    notif.type === 'pricing' ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-500' :
                                      (notif.type === 'ur-reminder' || notif.type === 'ur-overdue-5d') ? 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400' :
                                        'bg-red-100 text-[#E3000F] dark:bg-red-900/30'
                                }`}>
                                {notif.type === 'parcial' ? <ClipboardCheck size={16} /> : 
                                  notif.type === 'campanha' ? <Megaphone size={16} /> : 
                                    notif.type === 'campanha_win' ? <Trophy size={16} /> : 
                                      notif.type === 'pricing' ? <DollarSign size={16} /> :
                                        notif.type === 'ur-overdue-5d' ? <AlertTriangle size={16} /> :
                                          notif.type === 'ur-reminder' ? <Home size={16} /> :
                                            <Target size={16} />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <h4 className={`text-sm mb-0.5 leading-tight ${!notif.read ? 'font-bold text-neutral-900 dark:text-white' : 'font-medium text-neutral-700 dark:text-neutral-300'}`}>{notif.title}</h4>
                                <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed break-words">{notif.desc}</p>
                                <span className="text-[9px] font-bold text-neutral-400 uppercase tracking-widest mt-2 block">
                                  {new Date(notif.time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Identificação de Empresa */}
            <div className="hidden md:flex items-center justify-center mx-1 sm:mx-2 min-w-0">
              <div className="text-[#E3000F] font-black text-xs sm:text-xl tracking-tight sm:tracking-tighter uppercase whitespace-nowrap truncate">{getCurrentStoreName()} <span className="hidden lg:inline">- {getCurrentStoreCode()}</span></div>
            </div>

            {/* Dropdown/Perfil do Usuário Global Logado */}
            <div className="pl-1.5 sm:pl-4 border-l border-neutral-200 dark:border-neutral-800 shrink-0">
              {globalUser && (
                <div className="flex items-center gap-1.5 sm:gap-3 group relative cursor-pointer select-none" onClick={() => setIsUserMenuOpen(prev => !prev)} onMouseLeave={() => setIsUserMenuOpen(false)}>
                  <div className="text-right hidden sm:flex flex-col justify-center">
                    <div className="text-sm font-bold text-neutral-800 dark:text-neutral-100 leading-tight">{String(globalUser?.name || '').split(' ').slice(0, 2).join(' ') || 'Usuário'}</div>
                    <div className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase tracking-wide font-medium">{globalUser?.role || ''}</div>
                  </div>
                  <div className="relative cursor-pointer">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 bg-red-50 dark:bg-[#E3000F]/10 text-[#E3000F] rounded-full flex items-center justify-center border border-red-100 dark:border-[#E3000F]/20 group-hover:bg-[#E3000F] group-hover:text-white transition-colors overflow-hidden">
                      {(globalUser?.photoUrl || usersDB?.[String(globalUser?.username || '').toUpperCase()]?.photoUrl) ? <img src={globalUser?.photoUrl || usersDB?.[String(globalUser?.username || '').toUpperCase()]?.photoUrl} alt="Avatar" className="w-full h-full rounded-full object-cover" /> : (isGerente ? <Crown size={18} /> : <UserCircle size={22} />)}
                    </div>
                    <div onClick={(e) => e.stopPropagation()} className={`absolute top-10 sm:top-12 right-0 pt-2 w-64 transition-all duration-200 z-50 ${isUserMenuOpen ? 'opacity-100 visible translate-y-0' : 'opacity-0 invisible -translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0'}`}>
                      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl rounded-2xl overflow-hidden">
                        {/* Pré-visualização do Login + Nome */}
                        <div className="px-4 py-3 bg-gradient-to-r from-neutral-50 to-red-50/40 dark:from-neutral-800/80 dark:to-[#E3000F]/10 border-b border-neutral-100 dark:border-neutral-800">
                          <div className="text-[9px] font-black uppercase tracking-widest text-[#E3000F] mb-0.5">Sessão Ativa</div>
                          <div className="text-xs font-black text-neutral-900 dark:text-white tracking-tight break-words leading-snug">
                            {String(globalUser?.username || 'LOGIN').toUpperCase()} - {String(globalUser?.name || 'USUÁRIO').toUpperCase()}
                          </div>
                          <div className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase mt-0.5">{globalUser?.role || 'COLABORADOR'}</div>
                        </div>
                        {/* Opções: Perfil, Ajuda e Sair */}
                        <div className="p-1.5 space-y-0.5">
                          <button
                            type="button"
                            onClick={() => { setIsUserMenuOpen(false); setStandaloneView('PROFILE'); }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-[#E3000F] dark:hover:text-[#E3000F] transition-colors text-left"
                          >
                            <User size={15} className="text-[#E3000F]" />
                            <span>Perfil</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => { setIsUserMenuOpen(false); setStandaloneView('HELP'); }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-[#E3000F] dark:hover:text-[#E3000F] transition-colors text-left"
                          >
                            <HelpCircle size={15} className="text-[#E3000F]" />
                            <span>Ajuda</span>
                          </button>
                          <div className="my-1 border-t border-neutral-100 dark:border-neutral-800"></div>
                          <button
                            type="button"
                            onClick={() => { setIsUserMenuOpen(false); handleLogout(); }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors text-left"
                          >
                            <LogOut size={15} />
                            <span>Sair</span>
                          </button>
                        </div>
                      </div>
                      {/* Menu Completo Renderizado Acima */}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="flex-1 min-w-0 max-w-full overflow-y-auto overflow-x-hidden print:overflow-visible print:h-auto print:block print:p-0 print:bg-white p-1.5 sm:p-4 lg:p-8 bg-neutral-50 dark:bg-neutral-950 print-area-wrapper transition-colors duration-500">

          {/* Roteador/Renderizador do Conteúdo Principal conforme as Abas ativas */}
          {activeTab === 'INÍCIO' ? (
            <Inicio
              globalUser={globalUser}
              usersDB={usersDB}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenProfile={() => setStandaloneView('PROFILE')}
              onOpenTutorial={() => setIsTutorialOpen(true)}
              hasNewCampanha={hasNewCampanha}
              hasNewGeek={hasNewGeek}
            />
          ) : activeTab === 'GESTÃO' ? (
            <Gestao hasAccess={hasMetaAccess} canEdit={canEditMeta} setAuthModal={setAuthModal} goalsDB={goalsDB} setGoalsDB={setGoalsDB} currentYYYYMM={currentYYYYMM} usersDB={usersDB} salesData={salesData} globalMonth={globalMonth} setGlobalMonth={setGlobalMonth} />
          ) : activeTab === 'VENDA' ? (
            <Venda salesData={salesData} setSalesData={handleSetSalesData} isVendedor={isVendedor} globalUser={globalUser} usersDB={usersDB} globalMonth={globalMonth} />
          ) : (activeTab === "SIMCARD'S" || activeTab === 'CONTROLE-SIMCARD') ? (
            <ControleSimcard simcardsData={simcardsData} setSimcardsData={handleSetSimcardsData} canModifySimcard={canModifySimcard} globalUser={globalUser} setAuthModal={setAuthModal} usersDB={usersDB} simcardSellerTabs={simcardSellerTabs} setSimcardSellerTabs={setSimcardSellerTabs} />
          ) : (activeTab === 'VISÃO 360°' || activeTab === 'VISÃO 360' || activeTab === 'COLABORADORES') ? (
            <Colaboradores selectedSeller={selectedSeller} setSelectedSeller={setSelectedSeller} isVendedor={isVendedor} globalUser={globalUser} salesData={salesData} setSalesData={handleSetSalesData} goalsDB={goalsDB} usersDB={usersDB} setAuthModal={setAuthModal} globalMonth={globalMonth} setGlobalMonth={setGlobalMonth} />
          ) : activeTab === 'ESCALA DE TRABALHO' ? (
            <EscalaTrabalho canEditSchedule={canEditSchedule} scheduleData={scheduleData} setScheduleData={setScheduleData} monthlyOverrides={monthlyOverrides} setMonthlyOverrides={setMonthlyOverrides} hasAccess={hasScheduleAccess} setAuthModal={setAuthModal} usersDB={usersDB} />
          ) : activeTab === 'SISTEMAS' ? (
            <Sistemas />
          ) : activeTab === 'ACESSOS' ? (
            isGerente ? (
              <Acessos setScheduleData={setScheduleData} setMonthlyOverrides={setMonthlyOverrides} setReprovadosData={handleSetReprovadosData} globalUser={globalUser} usersDB={usersDB} isGerente={isGerente} />
            ) : (
              <Inicio
                globalUser={globalUser}
                usersDB={usersDB}
                onNavigateTab={(tab) => setActiveTab(tab)}
                onOpenProfile={() => setStandaloneView('PROFILE')}
                onOpenTutorial={() => setIsTutorialOpen(true)}
                hasNewCampanha={hasNewCampanha}
                hasNewGeek={hasNewGeek}
              />
            )
          ) : activeTab === 'UR-RESIDENCIAL' ? (
            <UrResidencial salesData={salesData} setSalesData={handleSetSalesData} globalUser={globalUser} isGerente={isGerente} usersDB={usersDB} globalMonth={globalMonth} setGlobalMonth={setGlobalMonth} />
          ) : activeTab === 'PROPOSTA' ? (
            <Proposta globalUser={globalUser} />
          ) : activeTab === 'REPROVADOS' ? (
            <Reprovados reprovadosData={reprovadosData} setReprovadosData={handleSetReprovadosData} globalUser={globalUser} isGerente={isGerente} isVendedor={isVendedor} usersDB={usersDB} globalMonth={globalMonth} />
          ) : activeTab === 'RETENÇÃO' ? (
            <Retencao retencaoData={retencaoData} setRetencaoData={handleSetRetencaoData} globalUser={globalUser} isGerente={isGerente} isVendedor={isVendedor} usersDB={usersDB} />
          ) : activeTab === 'RESULTADO' ? (
            isVendedor ? (
              <div className="h-full flex flex-col items-center justify-center p-6 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm animate-fade-in text-center">
                <div className="w-16 h-16 bg-neutral-100 dark:bg-neutral-800 rounded-2xl flex items-center justify-center text-neutral-400 mb-4 border border-neutral-200 dark:border-neutral-700">
                  <Lock size={28} className="text-[#E3000F]" />
                </div>
                <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mb-1">Acesso Restrito</h2>
                <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md">
                  A seção de Resultado Executivo da Loja é restrita a cargos de gestão e liderança.
                </p>
              </div>
            ) : (
              <Resultado salesData={salesData} goalsDB={goalsDB} usersDB={usersDB} globalMonth={globalMonth} setGlobalMonth={setGlobalMonth} />
            )
          ) : activeTab === 'ÁREA - LOJAS' ? (
            <AreaLojas globalMonth={globalMonth} />
          ) : activeTab === 'PARCIAL & FECHAMENTO' ? (
            <ParcialFechamento hasAccess={hasParcialAccess} salesData={salesData} goalsDB={goalsDB} globalMonth={globalMonth} />
          ) : activeTab === 'GEEK' ? (
            <Geek geekDocs={geekDocs} setGeekDocs={handleSetGeekDocs} isGerente={isGerente} globalUser={globalUser} updateUserProfile={updateUserProfile} />
          ) : activeTab === 'SCRIPTS' ? (
            <Scripts globalUser={globalUser} usersDB={usersDB} />
          ) : activeTab === 'CAMPANHAS' ? (
            <Campanha globalUser={globalUser} campanhasData={campanhasData} setCampanhasData={handleSetCampanhasData} updateUserProfile={updateUserProfile} salesData={salesData} usersDB={usersDB} />
          ) : activeTab === 'FATOR RV' ? (
            <FatorRvv globalUser={globalUser} salesData={salesData} goalsDB={goalsDB} usersDB={usersDB} globalMonth={globalMonth} />
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-neutral-400 dark:text-neutral-500 animate-fade-in border-2 border-dashed border-neutral-200 dark:border-neutral-800 rounded-xl bg-white/50 dark:bg-neutral-900/50">
              <Database size={48} className="mb-4 text-neutral-300" />
              <h2 className="text-xl font-medium text-neutral-600 dark:text-neutral-400 mb-2">Módulo {activeTab}</h2>
            </div>
          )}
        </div>

        <footer className="w-full bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-800 py-3 shrink-0 no-print flex items-center justify-center transition-colors duration-500">
          <p className="text-[10px] sm:text-xs text-neutral-400 font-semibold tracking-widest uppercase text-center px-4 whitespace-nowrap">
            <span className="hidden sm:inline">&copy; 2026 Todos os direitos reservados <span className="text-[#E3000F] mx-1">-</span> <button type="button" onClick={() => setManualUpdatesCounter(c => c + 1)} className="hover:text-[#E3000F] transition-colors font-bold cursor-pointer" title="Ver novidades desta versão">{CURRENT_WELCOME_VERSION}</button> <span className="text-[#E3000F] mx-1">-</span> Plataforma Integrada de Gestão Telecom</span>
            <span className="sm:hidden">&copy; 2026 - <button type="button" onClick={() => setManualUpdatesCounter(c => c + 1)} className="hover:text-[#E3000F] transition-colors font-bold cursor-pointer">{CURRENT_WELCOME_VERSION}</button> - Gestão Telecom</span>
          </p>
        </footer>
      </main>

      {/* ========================================================= */}
      {/* 🛡️ MÓDULO 7: MODAIS GLOBAIS DE SISTEMA */}
      {/* ========================================================= */}

      {/* MODAL DE AUTENTICAÇÃO DO SISTEMA (LOGIN GLOBAL) */}
      {authModal.isOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-4 no-print">
          <div className="flex min-h-full items-center justify-center">
            <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl w-full max-w-sm animate-fade-in">
              <div className="p-6 border-b border-neutral-100 dark:border-neutral-800 flex justify-between items-center bg-neutral-50 dark:bg-neutral-800 rounded-t-2xl">
                <div>
                  <h2 className="text-lg font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-2"><Lock size={18} className="text-[#E3000F]" /> Login do Sistema</h2>
                </div>
                <button onClick={() => setAuthModal({ isOpen: false, pendingAction: null, pendingId: null, requiredRole: null })} className="w-8 h-8 flex items-center justify-center bg-white dark:bg-neutral-700 border border-neutral-200 dark:border-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-600 text-neutral-600 dark:text-neutral-300 rounded-full transition-colors"><X size={18} /></button>
              </div>

              <form onSubmit={handleAuthSubmit} className="p-6 space-y-4 bg-white dark:bg-neutral-900 rounded-b-2xl">
                <div className="text-sm text-neutral-500 dark:text-neutral-400 mb-4 leading-relaxed">
                  Acesse o painel para liberar permissões e customizar seu perfil de visualização de acordo com sua função.
                </div>

                {authError && (
                  <div className="bg-red-50 text-[#E3000F] text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-2">
                    <AlertCircle size={14} /> {authError}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">Matrícula / Usuário</label>
                  <input
                    type="text"
                    value={authCredentials.user}
                    onChange={e => setAuthCredentials({ ...authCredentials, user: e.target.value })}
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 px-3 py-2.5 rounded-lg outline-none focus:ring-1 focus:ring-[#E3000F] font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">Senha</label>
                  <input
                    type="password"
                    value={authCredentials.password}
                    onChange={e => setAuthCredentials({ ...authCredentials, password: e.target.value })}
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 px-3 py-2.5 rounded-lg outline-none focus:ring-1 focus:ring-[#E3000F] tracking-widest"
                  />
                </div>

                <div className="pt-4 flex justify-end gap-3">
                  <button type="submit" className="w-full py-3 bg-[#E3000F] text-white font-medium rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-500/30 flex items-center justify-center gap-2">
                    <Check size={16} /> Confirmar Acesso
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE WI-FI PARA CLIENTES */}
      {isWifiModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-4 no-print flex items-center justify-center" onClick={() => setIsWifiModalOpen(false)}>
          <div className="bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl w-full max-w-sm animate-fade-in flex flex-col items-center p-8 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="w-16 h-16 bg-red-50 dark:bg-[#E3000F]/10 rounded-full flex items-center justify-center text-[#E3000F] mb-4">
              <Wifi size={32} />
            </div>
            
            <h2 className="text-2xl font-black text-neutral-800 dark:text-neutral-100 mb-2 tracking-tight">Wi-Fi LOJA_CLIENTE</h2>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-6 leading-relaxed">
              Escaneie o QR Code abaixo para se conectar à internet automaticamente.
            </p>
            
            <div className="bg-white p-2 rounded-2xl shadow-sm border border-neutral-100 dark:border-neutral-800 mb-6 w-full max-w-[280px] aspect-square">
              <img 
                src={qrWifiImg} 
                alt="QR Code Wi-Fi" 
                className="w-full h-full object-contain rounded-xl" 
              />
            </div>

            <button onClick={() => setIsWifiModalOpen(false)} className="w-full py-3 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 font-bold rounded-xl transition-colors">
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* MODAL EXCLUSIVO DO DESENVOLVEDOR (SELETOR DE LOJAS + RAIO-X ORACLE) */}
      {isDesenvolvedor && isDevStoreModalOpen && (
        <DevStoreModal
          isOpen={isDevStoreModalOpen}
          onClose={() => setIsDevStoreModalOpen(false)}
          currentStoreId={getActiveStoreId()}
        />
      )}

      {/* MODAL GLOBAL DE TUTORIAIS */}
      {isTutorialOpen && (
        <Tutorial onClose={() => setIsTutorialOpen(false)} defaultTab={activeTab} globalUser={globalUser} />
      )}

      {/* TERMO DE CIÊNCIA ENTERPRISE OBRIGATÓRIO PARA USUÁRIOS JÁ CADASTRADOS */}
      <TermsAcceptanceGate globalUser={globalUser} />

      {/* MODAL DE ATUALIZAÇÕES (NOVIDADES) EXTRAÍDO */}
      <Atualizacoes globalUser={globalUser} updateUserProfile={updateUserProfile} usersDB={usersDB} isBackendReady={isBackendReady} manualOpenCounter={manualUpdatesCounter} />

      {/* SOLICITAÇÃO DE COOKIES E PERMISSÃO DE NOTIFICAÇÕES EM 2º PLANO (DESKTOP & MOBILE) */}
      <ConsentAndPushPrompt globalUser={globalUser} />

      {/* MODAL DE INSTALAÇÃO DO APP NO iOS / iPHONE / SAFARI */}
      {isIosInstallModalOpen && (
        <div className="fixed inset-0 z-[70] overflow-y-auto bg-black/65 backdrop-blur-sm p-4 no-print flex items-center justify-center" onClick={() => setIsIosInstallModalOpen(false)}>
          <div className="bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl w-full max-w-md animate-fade-in flex flex-col items-center p-6 sm:p-8 text-center border border-neutral-200 dark:border-neutral-800" onClick={(e) => e.stopPropagation()}>
            <img src={wfLogo} alt="WorkFlow Logo" className="w-16 h-16 rounded-2xl bg-neutral-900 p-2 shadow-lg mb-4 object-contain border border-neutral-700" />
            <h2 className="text-xl font-black text-neutral-800 dark:text-neutral-100 mb-2 tracking-tight">
              Instalar WorkFlow no iPhone / iOS
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mb-5 leading-relaxed">
              Para instalar o aplicativo oficial com a logo na tela de início do seu iPhone e receber notificações em segundo plano:
            </p>
            <div className="w-full space-y-3 text-left bg-neutral-50 dark:bg-neutral-800/70 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-700 mb-6 text-xs sm:text-sm">
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#E3000F] text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">1</span>
                <p className="text-neutral-700 dark:text-neutral-200 font-medium">
                  Toque no botão <strong>Compartilhar</strong> (ícone de quadrado com seta para cima) na barra do Safari/Navegador.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#E3000F] text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">2</span>
                <p className="text-neutral-700 dark:text-neutral-200 font-medium">
                  Role as opções e selecione <strong>"Adicionar à Tela de Início"</strong> e depois toque em <strong>Adicionar</strong>.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#E3000F] text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">3</span>
                <p className="text-neutral-700 dark:text-neutral-200 font-medium">
                  Abra o app pela Tela de Início e toque no sininho para <strong>Permitir Notificações em 2º Plano</strong>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsIosInstallModalOpen(false)}
              className="w-full py-3 bg-[#E3000F] hover:bg-red-700 text-white font-bold rounded-xl transition-colors shadow-lg shadow-red-500/25 cursor-pointer"
            >
              Entendi, vou adicionar!
            </button>
          </div>
        </div>
      )}

      {/* MODAL DE LEMBRETE UR RESIDENCIAL */}
      {isUrReminderModalOpen && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/60 backdrop-blur-sm p-4 no-print flex items-center justify-center" onClick={() => setIsUrReminderModalOpen(false)}>
          <div className="bg-white dark:bg-neutral-900 rounded-3xl shadow-2xl w-full max-w-md animate-fade-in flex flex-col items-center p-8 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="w-16 h-16 bg-cyan-50 dark:bg-cyan-900/20 rounded-full flex items-center justify-center text-cyan-600 dark:text-cyan-400 mb-4 border-4 border-white dark:border-neutral-900 shadow-lg">
              <Home size={32} />
            </div>
            
            <h2 className="text-2xl font-black text-neutral-800 dark:text-neutral-100 mb-2 tracking-tight">Acompanhe suas Instalações!</h2>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-6 leading-relaxed">
              Lembre-se de verificar a aba <strong className="text-neutral-700 dark:text-neutral-300">"UR RESIDENCIAL"</strong> para acompanhar o status de suas vendas de fibra e TV. Não deixe nenhuma venda cair por falta de acompanhamento!
            </p>

            <button 
              onClick={() => {
                setIsUrReminderModalOpen(false);
                setActiveTab('UR-RESIDENCIAL');
              }} 
              className="w-full py-3 bg-[#E3000F] text-white font-bold rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-500/30 flex items-center justify-center gap-2"
            >
              <Check size={18} /> CIENTE, IR PARA A ABA
            </button>
          </div>
        </div>
      )}

      {/* ALERTA GLOBAL DE FALHA DE CONEXÃO COM O SERVIDOR ORACLE */}
      {isOffline && (
        <div className="fixed inset-0 z-[9999] bg-neutral-950/95 flex flex-col items-center justify-center text-white animate-fade-in p-6 text-center backdrop-blur-xl">
          <WFLogoLoader
            size="xl"
            status="offline"
            text="WORKFLOW OFFLINE"
            subtext="SISTEMA TENTANDO CONEXÃO COM REDE..."
          />
        </div>
      )}
    </div>
  );
} 
