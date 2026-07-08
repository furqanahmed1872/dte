import type { User } from "./auth.types";

const TOKEN_COOKIE = "pap_auth_token";
const USER_KEY = "pap_auth_user";
const TOKEN_EXPIRY_DAYS = 7;

// --- Cookie helpers (read by Next.js middleware) ---

function setCookie(name: string, value: string, days: number) {
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function deleteCookie(name: string) {
  document.cookie = `${name}=; path=/; max-age=0`;
}

// --- Public API ---

export function saveSession(accessToken: string, user: User) {
  setCookie(TOKEN_COOKIE, accessToken, TOKEN_EXPIRY_DAYS);
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // localStorage unavailable (SSR guard)
  }
}

export function clearSession() {
  deleteCookie(TOKEN_COOKIE);
  try {
    localStorage.removeItem(USER_KEY);
  } catch {
    // ignore
  }
}

export function getToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${TOKEN_COOKIE}=`));
  return match ? decodeURIComponent(match.split("=")[1]) : null;
}

export function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}
