import axios from 'axios';

const TOKEN_KEY = 'pp_token';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
export const setToken = (token) => {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* storage unavailable */
  }
};
export const clearToken = () => {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const isAuthRoute = /\/auth\/(login|register)/.test(error.config?.url || '');
    if (error.response?.status === 401 && !isAuthRoute && getToken()) {
      clearToken();
      window.dispatchEvent(new Event('pp:unauthorized'));
    }
    return Promise.reject(error);
  }
);

/** Human-friendly message from an Axios error. */
export function getErrorMessage(error) {
  if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (!error.response) return 'Cannot reach the server. Check your connection and try again.';
  return error.response.data?.message || 'Something went wrong. Please try again.';
}

/** Server-side field errors ({ details: [{ field, message }] }) -> { field: message } */
export function getFieldErrors(error) {
  const details = error.response?.data?.details;
  if (!Array.isArray(details)) return {};
  return details.reduce((acc, d) => {
    if (d.field && !acc[d.field]) acc[d.field] = d.message;
    return acc;
  }, {});
}

/** Downloads a report (csv | pdf) using the authenticated client, then triggers a browser save. */
export async function downloadReport(projectId, format) {
  try {
    const res = await api.get(`/projects/${projectId}/report.${format}`, { responseType: 'blob', timeout: 60000 });
    const disposition = res.headers['content-disposition'] || '';
    const match = /filename="?([^";]+)"?/.exec(disposition);
    const filename = match ? match[1] : `project-report.${format}`;

    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    // With responseType "blob", JSON error bodies arrive as a Blob - decode to surface the message.
    if (error.response?.data instanceof Blob) {
      try {
        const parsed = JSON.parse(await error.response.data.text());
        error.response.data = parsed;
      } catch {
        /* keep original */
      }
    }
    throw error;
  }
}

export default api;
