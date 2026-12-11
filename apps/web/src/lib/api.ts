const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const TOKEN_KEY = "bta.sandbox.session";

export const getToken = () => typeof window === "undefined" ? "" : sessionStorage.getItem(TOKEN_KEY) ?? "";
export const setToken = (token: string) => { if (typeof window !== "undefined") sessionStorage.setItem(TOKEN_KEY, token); };
export const clearToken = () => { if (typeof window !== "undefined") sessionStorage.removeItem(TOKEN_KEY); };

export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  const token = getToken();
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Request failed");
  return data as T;
}
