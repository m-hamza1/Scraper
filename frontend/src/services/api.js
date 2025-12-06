// API service
// frontend/src/services/api.js
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json'
    }
});

// Add token to requests
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Auth APIs
export const authAPI = {
    login: (credentials) => api.post('/auth/login', credentials),
    register: (userData) => api.post('/auth/register', userData),
    logout: () => api.post('/auth/logout')
};

// Email APIs
export const emailAPI = {
    getEmails: (params) => api.get('/emails', { params }),
    getEmailById: (id) => api.get(`/emails/${id}`),
    markAsRead: (id) => api.patch(`/emails/${id}/read`),
    deleteEmail: (id) => api.delete(`/emails/${id}`),
    syncEmails: () => api.post('/emails/sync')
};

// Email Account APIs
export const emailAccountAPI = {
    getAccounts: () => api.get('/emails/accounts'),
    addAccount: (accountData) => api.post('/emails/accounts', accountData),
    updateAccount: (id, accountData) => api.put(`/emails/accounts/${id}`, accountData),
    deleteAccount: (id) => api.delete(`/emails/accounts/${id}`),
    testConnection: (accountData) => api.post('/emails/accounts/test', accountData)
};

// Extracted Data APIs
export const dataAPI = {
    getExtractedData: (params) => api.get('/data/extracted', { params }),
    getContacts: (params) => api.get('/data/contacts', { params }),
    getCompanies: (params) => api.get('/data/companies', { params }),
    updateContact: (id, contactData) => api.put(`/data/contacts/${id}`, contactData),
    deleteContact: (id) => api.delete(`/data/contacts/${id}`),
    exportData: (type, format) => api.get(`/data/export/${type}/${format}`, { responseType: 'blob' })
};

// Stats APIs
export const statsAPI = {
    getDashboardStats: () => api.get('/data/stats/dashboard'),
    getEmailStats: (period) => api.get('/data/stats/emails', { params: { period } })
};

export default api;
