import { API_URL, handleResponse, authFetch } from './api.js';

export const apiSaveUser = async (editingUsername, userData) => {
    const res = await authFetch(`${API_URL}/api/acessos`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ editingUsername, userData })
    });
    return handleResponse(res);
};

export const apiDeleteUser = async (username, role) => {
    const res = await authFetch(`${API_URL}/api/acessos/${username}`, {
        method: 'DELETE',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ role })
    });
    return handleResponse(res);
};

export const apiUnlockCofre = async (masterPass) => {
    const res = await authFetch(`${API_URL}/api/acessos/unlock`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ masterPass })
    });
    return handleResponse(res);
};

export const apiGetSecurityDashboard = async () => {
    const res = await authFetch(`${API_URL}/api/acessos/security?_t=${Date.now()}`);
    return handleResponse(res);
};

export const apiCreateStoreInvite = async ({ hoursValid = 24, maxUses = 1 }) => {
    const res = await authFetch(`${API_URL}/api/acessos/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hoursValid, maxUses })
    });
    return handleResponse(res);
};

export const apiRevokeStoreInvite = async (code) => {
    const res = await authFetch(`${API_URL}/api/acessos/invites/${encodeURIComponent(code)}`, {
        method: 'DELETE'
    });
    return handleResponse(res);
};

export const apiApprovePendingUser = async (username, roleOverride = null) => {
    const res = await authFetch(`${API_URL}/api/acessos/pendentes/${encodeURIComponent(username)}/aprovar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleOverride })
    });
    return handleResponse(res);
};

export const apiRejectPendingUser = async (username) => {
    const res = await authFetch(`${API_URL}/api/acessos/pendentes/${encodeURIComponent(username)}/recusar`, {
        method: 'POST'
    });
    return handleResponse(res);
};
