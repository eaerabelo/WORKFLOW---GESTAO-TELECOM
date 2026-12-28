// ----------------------------------------------------------------------------
// SERVIÇO DE COMUNICAÇÃO COM O BACKEND (API REST)
// Objetivo: Centralizar todos os 'fetch' da aplicação. O React (telas) nunca
// deve saber qual é a URL do banco ou como as requisições são feitas.
// ----------------------------------------------------------------------------
// Utilizando variável de ambiente para não quebrar em produção!
export const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000' : '');

export const getAuthToken = () => localStorage.getItem('jwt_token');

export const MSG_SERVIDOR_OFFLINE = "SERVIDOR FORA MOMENTANEAMENTE, TENTE NOVAMENTE MAIS TARDE...";

export const getActiveStoreId = () => {
    try {
        const sess = JSON.parse(localStorage.getItem('sessionUser') || '{}');
        if (sess && sess.storeId && sess.storeId !== 'DEFAULT') {
            return sess.storeId;
        }
    } catch (e) {}
    return localStorage.getItem('storeId') || 'uniao_osasco';
};

// Wrapper seguro de fetch com timeout (AbortController) para evitar requisições presas em rede lenta
export const safeFetch = async (url, options = {}) => {
    const { timeoutMs = 25000, ...fetchOpts } = options;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timerId = controller && timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
        const res = await fetch(url, {
            ...fetchOpts,
            ...(controller && !fetchOpts.signal ? { signal: controller.signal } : {})
        });
        return res;
    } catch (err) {
        const msg = String(err?.message || '');
        if (
            err?.name === 'AbortError' ||
            msg.toLowerCase().includes('failed to fetch') ||
            msg.toLowerCase().includes('networkerror') ||
            msg.toLowerCase().includes('load failed') ||
            msg.toLowerCase().includes('fetch failed') ||
            msg.toLowerCase().includes('network error')
        ) {
            const offlineErr = new Error(MSG_SERVIDOR_OFFLINE);
            offlineErr.isNetworkError = true;
            throw offlineErr;
        }
        throw err;
    } finally {
        if (timerId) clearTimeout(timerId);
    }
};

export const authFetch = async (url, options = {}) => {
    const token = getAuthToken();
    const storeId = getActiveStoreId();
    const headers = { ...(options.headers || {}) };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    if (storeId && !headers['X-Store-ID']) {
        headers['X-Store-ID'] = storeId;
    }
    return safeFetch(url, { ...options, headers, credentials: 'include' });
};

// Helper para padronizar erros preservando status HTTP (para distinguir 429/401 de queda real)
export const handleResponse = async (res) => {
    if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        if (res.status >= 502 && res.status <= 504) {
            const err = new Error(MSG_SERVIDOR_OFFLINE);
            err.status = res.status;
            err.isNetworkError = true;
            throw err;
        }
        if (res.status === 429) {
            const err = new Error(errorData.error || 'Muitas solicitações simultâneas. Aguarde alguns segundos.');
            err.status = 429;
            err.data = errorData;
            throw err;
        }
        const rawErr = errorData.error || `Erro HTTP: ${res.status}`;
        if (String(rawErr).toLowerCase().includes('failed to fetch')) {
            const err = new Error(MSG_SERVIDOR_OFFLINE);
            err.status = res.status;
            err.isNetworkError = true;
            err.data = errorData;
            throw err;
        }
        const err = new Error(rawErr);
        err.status = res.status;
        err.data = errorData;
        throw err;
    }
    return res.json();
};

export const getLatestUpdateAPI = async () => {
    const res = await authFetch(`${API_URL}/api/updates/latest`);
    return handleResponse(res);
};

export const getSistemasAPI = async () => {
    const res = await authFetch(`${API_URL}/api/sistemas`);
    return handleResponse(res);
};

// ============================================================================
// AUTENTICAÇÃO E STATUS
// ============================================================================
export const loginAPI = async (username, password) => {
    const res = await safeFetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password })
    });
    return handleResponse(res);
};

export const solicitarRecuperacaoAPI = async (username, email) => {
    const res = await safeFetch(`${API_URL}/api/auth/esqueci-senha/solicitar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, email })
    });
    return handleResponse(res);
};

export const resetarSenhaAPI = async (username, email, codigo, newPass, recoveryToken) => {
    const res = await safeFetch(`${API_URL}/api/auth/esqueci-senha/resetar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, email, codigo, newPass, recoveryToken })
    });
    return handleResponse(res);
};

export const solicitarCadastroAPI = async (username, email, nome, storeCode, inviteCode, pass, birthDate, phone, storeId = null, storeSap = null) => {
    try {
        const res = await safeFetch(`${API_URL}/api/auth/cadastro/solicitar`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ username, email, nome, storeCode, storeId, storeSap, inviteCode, pass, birthDate, phone })
        });
        return await handleResponse(res);
    } catch (error) {
        console.error("Falha ao chamar a API: ", error);
        throw error;
    }
};

export const efetivarCadastroAPI = async (email, codigo, registrationToken) => {
    const res = await safeFetch(`${API_URL}/api/auth/cadastro/efetivar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, codigo, registrationToken })
    });
    return handleResponse(res);
};

export const consultarPreCadastroAPI = async (nome, phone) => {
    try {
        const res = await safeFetch(`${API_URL}/api/auth/precadastro/consultar`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nome, phone })
        });
        return await handleResponse(res);
    } catch (e) {
        return { encontrado: false };
    }
};

export const logoutAPI = async () => {
    const res = await safeFetch(`${API_URL}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include'
    });
    return handleResponse(res);
};

// ============================================================================
// SISTEMA (STATUS)
// ============================================================================
export const fetchStatus = async () => {
    const res = await safeFetch(`${API_URL}/api/status`, { timeoutMs: 10000 }); // Status não precisa de token
    return handleResponse(res);
};

// ============================================================================
// VENDAS
// ============================================================================
export const fetchSales = async (start = '', end = '') => {
    let url = `${API_URL}/api/vendas?_t=${Date.now()}`;
    if (start) url += `&start=${start}`;
    if (end) url += `&end=${end}`;
    const res = await authFetch(url);
    return handleResponse(res);
};

export const syncSalesData = async (upserts, deletes) => {
    const res = await authFetch(`${API_URL}/api/vendas/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upserts, deletes })
    });
    return handleResponse(res);
};

// ============================================================================
// SIMCARDS (ESTOQUE):SE CONECTA COM O BANCO DE DADOS ORACLE PARA TRAZER OS DADOS
// ============================================================================
export const fetchSimcards = async () => {
    const res = await authFetch(`${API_URL}/api/simcards`);
    return handleResponse(res);
};

export const syncSimcardsData = async (upserts, deletes) => {
    const res = await authFetch(`${API_URL}/api/simcards/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upserts, deletes })
    });
    return handleResponse(res);
};

// ============================================================================
// REPROVADOS (AUDITORIA): SE CONECTA COM O BANCO DE DADOS ORACLE PARA TRAZER OS DADOS
// ============================================================================
export const fetchReprovados = async (start = '', end = '') => {
    let url = `${API_URL}/api/reprovados?_t=${Date.now()}`;
    if (start) url += `&start=${start}`;
    if (end) url += `&end=${end}`;
    const res = await authFetch(url);
    return handleResponse(res);
};

export const syncReprovadosData = async (upserts, deletes) => {
    const res = await authFetch(`${API_URL}/api/reprovados/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upserts, deletes })
    });
    return handleResponse(res);
};

export const geolocalizarCepsAPI = async (items = []) => {
    const res = await authFetch(`${API_URL}/api/reprovados/geolocalizar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
        timeoutMs: 25000
    });
    return handleResponse(res);
};

// ============================================================================
// GEEK DOCS
// ============================================================================
export const fetchGeekDocs = async () => {
    const res = await authFetch(`${API_URL}/api/geek-docs`);
    return handleResponse(res);
};

export const syncGeekDocsData = async (upserts, deletes) => {
    const res = await authFetch(`${API_URL}/api/geek-docs/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upserts, deletes })
    });
    return handleResponse(res);
};

// ============================================================================
// CAMPANHAS
// ============================================================================
export const fetchCampanhas = async () => {
    const res = await authFetch(`${API_URL}/api/campanhas`);
    return handleResponse(res);
};

export const syncCampanhasData = async (upserts, deletes) => {
    const res = await authFetch(`${API_URL}/api/campanhas/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upserts, deletes })
    });
    return handleResponse(res);
};

// ============================================================================
// CONFIGURAÇÕES GLOBAIS (Metas, Usuários, etc)
// ============================================================================
export const fetchConfig = async () => {
    const storeId = getActiveStoreId();
    const res = await authFetch(`${API_URL}/api/config?storeId=${storeId}`);
    return handleResponse(res);
};

export const syncConfigData = async (configData) => {
    const storeId = getActiveStoreId();
    const res = await authFetch(`${API_URL}/api/config/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId, configData })
    });
    return handleResponse(res);
};

// ============================================================================
// ÁREA LOJAS (RANKING CALCULADO NO BACKEND)
// ============================================================================
export const fetchAreaLojas = async (month) => {
    const res = await authFetch(`${API_URL}/api/area-lojas?month=${month}`);
    return handleResponse(res);
};

// ============================================================================
// COLABORADORES (DASHBOARD CALCULADO NO BACKEND)
// ============================================================================
export const fetchColaboradoresDashboard = async (month) => {
    const storeId = getActiveStoreId();
    // Format needs to be MM-YYYY, but month comes as YYYY-MM
    let formattedMonth = month;
    if (month && month.includes('-')) {
        const parts = month.split('-');
        if (parts[0].length === 4) {
            formattedMonth = `${parts[1]}-${parts[0]}`;
        }
    }
    const res = await authFetch(`${API_URL}/api/colaboradores/dashboard?month=${formattedMonth}&storeId=${storeId}`);
    return handleResponse(res);
};

// Função genérica de sync dinâmico (Para manter compatibilidade com o código legado que usa a variável `endpoint`)
export const syncCollectionDynamic = async (endpoint, upserts, deletes) => {
    const res = await authFetch(`${API_URL}/api/${endpoint}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upserts, deletes })
    });
    return handleResponse(res);
};


// ============================================================================
// PERFIL (profile.js) E AJUDA / ARGUMENTAÇÕES (help.js)
// ============================================================================
export const fetchProfileAPI = async (username) => {
    const storeId = getActiveStoreId();
    const res = await authFetch(`${API_URL}/api/profile?username=${encodeURIComponent(username || '')}&storeId=${encodeURIComponent(storeId)}`);
    return handleResponse(res);
};

export const enviarIdeiaScriptAPI = async (titulo, ideia, autor, loja, storeIdOverride) => {
    const storeId = storeIdOverride || getActiveStoreId();
    const res = await authFetch(`${API_URL}/api/sistemas/scripts/ideia`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titulo, ideia, autor, loja, storeId })
    });
    return handleResponse(res);
};

export const saveProfileAPI = async (username, profile) => {
    const storeId = getActiveStoreId();
    const res = await authFetch(`${API_URL}/api/profile/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, storeId, profile })
    });
    return handleResponse(res);
};

export const fetchHelpAPI = async () => {
    const storeId = getActiveStoreId();
    const res = await authFetch(`${API_URL}/api/help?storeId=${encodeURIComponent(storeId)}`);
    return handleResponse(res);
};

export const createArgumentacaoAPI = async (payload) => {
    const storeId = getActiveStoreId();
    const res = await authFetch(`${API_URL}/api/help/argumentacao`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, storeId })
    });
    return handleResponse(res);
};

export const deleteArgumentacaoAPI = async (id) => {
    const storeId = getActiveStoreId();
    const res = await authFetch(`${API_URL}/api/help/argumentacao/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`, {
        method: 'DELETE'
    });
    return handleResponse(res);
};

export const fetchDevStoresHealthAPI = async () => {
    const res = await authFetch(`${API_URL}/api/dev/stores-health`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
    });
    return handleResponse(res);
};

export const fetchDevInfraErrorsAPI = async () => {
    const res = await authFetch(`${API_URL}/api/dev/infra-errors`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
    });
    return handleResponse(res);
};

export const clearDevInfraErrorsAPI = async () => {
    const res = await authFetch(`${API_URL}/api/dev/infra-errors`, {
        method: 'DELETE',
        headers: { 'Accept': 'application/json' }
    });
    return handleResponse(res);
};

// ============================================================================
// INÍCIO (PAINEL DE ABERTURA VIA JWT)
// ============================================================================
export const fetchInicioOverviewAPI = async () => {
    const storeId = getActiveStoreId();
    const res = await authFetch(`${API_URL}/api/inicio?storeId=${encodeURIComponent(storeId)}&_t=${Date.now()}`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
    });
    return handleResponse(res);
};

export const toggleInicioFavoritoAPI = async (tab) => {
    const storeId = getActiveStoreId();
    const res = await authFetch(`${API_URL}/api/inicio/favoritos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ tab, storeId })
    });
    return handleResponse(res);
};

// ============================================================================
// WEB PUSH EM SEGUNDO PLANO & CONSENTIMENTO DE COOKIES
// ============================================================================
export const fetchVapidPublicKeyAPI = async () => {
    const res = await fetch(`${API_URL}/api/push/vapid-public-key`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Accept': 'application/json' }
    });
    return handleResponse(res);
};

export const registerCookieConsentAPI = async (accepted = true) => {
    const res = await fetch(`${API_URL}/api/push/consent`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ accepted: Boolean(accepted) })
    });
    return handleResponse(res);
};

export const subscribeWebPushAPI = async (subscription, deviceType = 'DESKTOP') => {
    const res = await authFetch(`${API_URL}/api/push/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ subscription, deviceType })
    });
    return handleResponse(res);
};

export const unsubscribeWebPushAPI = async (endpoint) => {
    const res = await authFetch(`${API_URL}/api/push/unsubscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ endpoint })
    });
    return handleResponse(res);
};

export const sendSelfTestPushAPI = async () => {
    const res = await authFetch(`${API_URL}/api/push/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }
    });
    return handleResponse(res);
};

// ============================================================================
// TERMOS DE USO ENTERPRISE & TABELA USUARIOS_TERMO_CIENCIA
// ============================================================================
export const fetchTermsStatusAPI = async () => {
    const res = await authFetch(`${API_URL}/api/auth/terms/status?_t=${Date.now()}`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
    });
    return handleResponse(res);
};

export const acceptTermsAPI = async ({ nome = '', email = '' } = {}) => {
    const res = await authFetch(`${API_URL}/api/auth/terms/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ nome, email })
    });
    return handleResponse(res);
};



