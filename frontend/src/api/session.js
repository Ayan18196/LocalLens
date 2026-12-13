// Stores the signed-in user's access token and profile in localStorage.
const TOKEN_KEY = "locallens.accessToken";
const USER_KEY = "locallens.user";

function safeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function getToken() {
  return safeGet(TOKEN_KEY);
}

export function getStoredUser() {
  try { return JSON.parse(safeGet(USER_KEY)) || null; } catch { return null; }
}

export function saveSession(token, user) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch { /* storage unavailable: session lasts until reload */ }
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch { /* ignore */ }
}