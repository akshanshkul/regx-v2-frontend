import axios from 'axios';
import { createQueue } from './pageFirst.js';

export const MAINTENANCE_EVENT = 'regx:maintenance-mode';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8081/api',
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    }
});

/**
 * Which account the dashboard is working in.
 *
 * Empty for the usual case — a person in their own account. Someone invited
 * into another organiser's team sets it, and every request then says so, which
 * is what the server checks their membership against.
 */
export const getAccountId = () => {
    try {
        const stored = localStorage.getItem('regx_account');

        return stored ? Number(stored) : null;
    } catch {
        return null;
    }
};

export const setAccountId = (id) => {
    try {
        if (id) localStorage.setItem('regx_account', String(id));
        else localStorage.removeItem('regx_account');
    } catch {
        // A browser that refuses storage simply stays in its own account.
    }
};

const queue = createQueue();

// Request interceptor. A request sent with { background: true } is one the page
// can open without, and goes once the page has its own data.
api.interceptors.request.use(
    async (config) => {
        const token = localStorage.getItem('regx_token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        const account = getAccountId();
        // Personal identity and invitations stay usable after a team revokes access.
        if (account && config.url !== '/auth/me' && !config.url?.startsWith('/invites/')) {
            config.headers['X-Account-Id'] = account;
        }
        if (config.data instanceof FormData) {
            delete config.headers['Content-Type'];
        }
        if (config.background) await queue.turn();
        else queue.started();
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor
api.interceptors.response.use(
    (response) => {
        if (!response.config?.background) queue.finished();
        return response.data; // Return only data to make things simpler
    },
    (error) => {
        if (!error.config?.background) queue.finished();
        const responseData = error.response?.data;
        const maintenanceResponse = error.response?.status === 503
            && (
                responseData?.code === 'MAINTENANCE_MODE'
                || (typeof responseData === 'string'
                    && responseData.includes('<title>Temporarily unavailable</title>'))
            );

        if (maintenanceResponse) {
            window.dispatchEvent(new Event(MAINTENANCE_EVENT));
        }

        if (error.response && error.response.status === 401) {
            // Handle unauthorized globally
            localStorage.removeItem('regx_token');
            localStorage.removeItem('regx_user');
            
            // Only redirect if not already on login page to avoid loops
            if (!['/login', '/signup', '/sso/callback'].includes(window.location.pathname)) {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default api;
