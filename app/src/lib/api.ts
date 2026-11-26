import { API_URL } from "./config";

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code = "") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let authToken = "";
let onUnauthorized: ((e: ApiError) => void) | null = null;

export function setAuthToken(token: string) {
  authToken = token;
}

export function setUnauthorizedHandler(handler: ((e: ApiError) => void) | null) {
  onUnauthorized = handler;
}

type Options = { method?: string; body?: unknown; noAuthRedirect?: boolean };

let probing = 0;
// When the server refuses a request, find out whether the session itself has ended (account removed or suspended).
async function probeSession() {
  if (!authToken || Date.now() - probing < 8000) return;
  probing = Date.now();
  try {
    const res = await fetch(API_URL + "/api/auth/me", { headers: { Authorization: `Bearer ${authToken}`, "x-client": "mobile" } });
    if (res.status === 401) {
      const data = await res.json().catch(() => null);
      onUnauthorized?.(new ApiError(data?.error || "Please sign in.", 401, data?.code || ""));
    }
  } catch {}
}

export async function api<T = any>(path: string, opts: Options = {}): Promise<T> {
  if (!API_URL) throw new ApiError("The app is missing its server address.", 0);
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method: opts.method || "GET",
      headers: {
        "Content-Type": "application/json",
        "x-client": "mobile",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError("Can’t reach the server. Check your internet connection.", 0);
  }

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = new ApiError(data?.error || `Request failed (${res.status}).`, res.status, data?.code || "");
    if (res.status === 401 && !opts.noAuthRedirect) onUnauthorized?.(err);
    else if (res.status === 403 && !opts.noAuthRedirect) probeSession();
    throw err;
  }
  return data as T;
}
