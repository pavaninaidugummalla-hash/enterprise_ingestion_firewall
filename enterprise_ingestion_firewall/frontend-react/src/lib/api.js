const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  if (response.status === 204) return null;

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = payload?.detail;
    const message = Array.isArray(detail)
      ? detail.map((item) => item.msg).join("; ")
      : detail || `Request failed (${response.status})`;
    throw new Error(message);
  }

  return payload;
}

export const api = {
  health: () => request("/health"),
  conversations: () => request("/api/conversations"),
  archivedConversations: () => request("/api/conversations/archived"),
  messages: (sessionId) =>
    request(`/api/conversations/${encodeURIComponent(sessionId)}/messages`),
  analyze: (message, sessionId) =>
    request("/api/analyze", {
      method: "POST",
      body: JSON.stringify({
        message,
        incognito: false,
        history: [],
        ...(sessionId ? { session_id: sessionId } : {}),
      }),
    }),
  rename: (sessionId, title) =>
    request(`/api/conversations/${encodeURIComponent(sessionId)}`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),
  archive: (sessionId) =>
    request(`/api/conversations/${encodeURIComponent(sessionId)}/archive`, {
      method: "POST",
    }),
  restore: (sessionId) =>
    request(`/api/conversations/${encodeURIComponent(sessionId)}/restore`, {
      method: "POST",
    }),
  remove: (sessionId) =>
    request(`/api/conversations/${encodeURIComponent(sessionId)}`, {
      method: "DELETE",
    }),
};
