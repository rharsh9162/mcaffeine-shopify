const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function buildQuery(params) {
  const sp = new URLSearchParams();
  for (const [key, val] of Object.entries(params || {})) {
    if (val !== undefined && val !== null && val !== '' && val !== 'all' && val !== false) {
      sp.set(key, String(val));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  fetchStores() {
    return request('/api/stores');
  },
  connectStore(payload) {
    return request('/api/stores/connect', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  disconnectStore(id) {
    return request(`/api/stores/${id}/disconnect`, { method: 'PATCH' });
  },
  fetchActivities(filters) {
    return request(`/api/activities${buildQuery(filters)}`);
  },
  fetchSummary(filters) {
    return request(`/api/activities/summary${buildQuery(filters)}`);
  },
  fetchActivityById(id) {
    return request(`/api/activities/${id}`);
  },
  fetchDeliveries() {
    return request('/api/deliveries?limit=40');
  },
  retryDelivery(id) {
    return request(`/api/deliveries/${id}/retry`, { method: 'POST' });
  },
  getExportUrl(filters) {
    return `${API_BASE}/api/activities/export${buildQuery(filters)}`;
  },
  createActivityStream(storeId) {
    return new EventSource(`${API_BASE}/api/activities/stream${buildQuery({ storeId })}`);
  },
};
