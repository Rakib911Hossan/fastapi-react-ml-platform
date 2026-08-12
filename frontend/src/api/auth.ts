import { apiJson, setAccessToken } from "./client";

export interface User {
  id: string;
  email: string;
}

interface TokenPair {
  access_token: string;
  refresh_token: string;
}

export async function register(email: string, password: string): Promise<User> {
  return apiJson<User>("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export async function login(email: string, password: string): Promise<void> {
  const tokens = await apiJson<TokenPair>("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  setAccessToken(tokens.access_token);
}

export function logout(): void {
  setAccessToken(null);
}

export async function getMe(): Promise<User> {
  return apiJson<User>("/api/auth/me");
}

/** Called on app load: exchanges the httpOnly refresh cookie for a fresh access
 * token and the current user, so a page reload doesn't force a re-login. */
export async function restoreSession(): Promise<User | null> {
  const res = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
  if (!res.ok) return null;

  const { access_token: accessToken } = await res.json();
  setAccessToken(accessToken);

  try {
    return await getMe();
  } catch {
    setAccessToken(null);
    return null;
  }
}
