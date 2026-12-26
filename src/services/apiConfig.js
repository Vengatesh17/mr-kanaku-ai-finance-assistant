const rawApiUrl = (import.meta.env?.VITE_API_URL || 'http://localhost:5000/api').trim();
const trimmed = rawApiUrl.replace(/\/+$/, '');
const collapsed = trimmed.replace(/(\/api)+$/i, '/api');

export const API_URL = collapsed.endsWith('/api') ? collapsed : `${collapsed}/api`;
