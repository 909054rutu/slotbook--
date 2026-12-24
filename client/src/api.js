let token = localStorage.getItem('token') || '';
export const setToken = (t) => {
  token = t;
  t ? localStorage.setItem('token', t) : localStorage.removeItem('token');
};

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function request(url, method = 'GET', body) {
  const res = await fetch(`${API_BASE_URL}/api${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.details?.length ? data.details.join('. ') : data.error || 'Request failed');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const register = (b) => request('/auth/register', 'POST', b);
export const login = (b) => request('/auth/login', 'POST', b);
export const me = () => request('/auth/me');
export const getProviders = () => request('/providers');
export const getSlots = (id, date) => request(`/providers/${id}/slots?date=${date}`);
export const saveAvailability = (b) => request('/providers/me/availability', 'PUT', b);
export const book = (b) => request('/appointments', 'POST', b);
export const mine = (date = '') => request(`/appointments/mine${date ? `?date=${date}` : ''}`);
export const cancel = (id) => request(`/appointments/${id}/cancel`, 'PATCH');
export const reschedule = (id, start) => request(`/appointments/${id}/reschedule`, 'PATCH', { start });
export const setStatus = (id, status) => request(`/appointments/${id}/status`, 'PATCH', { status });
export const stats = () => request('/appointments/stats');
