import { getToken, clearSession } from "@/lib/auth/token";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "";

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
}

class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuth = false, headers = {}, ...rest } = options;

  const authHeaders: HeadersInit = {};
  if (!skipAuth) {
    const token = getToken();
    if (token) {
      authHeaders["Authorization"] = `Bearer ${token}`;
    }
  }

  const url = `${BASE_URL}${path}`;

  const response = await fetch(url, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
      ...headers,
    },
  });

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuth && typeof window !== "undefined") {
      clearSession();
      window.location.href = "/login";
    }
    const message = extractErrorMessage(body, response.status);
    throw new ApiError(response.status, message, body);
  }

  return body as T;
}

function extractErrorMessage(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    if (typeof b["message"] === "string" && b["message"]) {
      const msg = b["message"];
      if (msg !== "Validation failed") return msg;
    }
    if (typeof b["error"] === "string") return b["error"];
    const details = b["details"];
    if (details && typeof details === "object") {
      const d = details as Record<string, unknown>;
      for (const key of Object.keys(d)) {
        const val = d[key];
        if (Array.isArray(val) && typeof val[0] === "string") return val[0];
        if (typeof val === "string") return val;
      }
    }
    if (b["data"] && typeof b["data"] === "object") {
      const d = b["data"] as Record<string, unknown>;
      if (typeof d["blockedReason"] === "string") return d["blockedReason"];
      if (typeof d["message"] === "string") return d["message"];
    }
    if (typeof b["message"] === "string" && b["message"]) return b["message"];
  }

  const defaults: Record<number, string> = {
    400: "Invalid request. Please check your input.",
    401: "Invalid credentials.",
    403: "You do not have permission to perform this action.",
    404: "Resource not found.",
    409: "This action could not be completed due to a conflict.",
    422: "Validation failed. Please check your input.",
    500: "Something went wrong. Please try again later.",
  };

  return defaults[status] ?? "An unexpected error occurred.";
}

export const apiClient = {
  post: <T>(path: string, body: unknown, options?: RequestOptions) =>
    request<T>(path, { method: "POST", body: JSON.stringify(body), ...options }),

  get: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { method: "GET", ...options }),

  patch: <T>(path: string, body: unknown, options?: RequestOptions) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body), ...options }),

  delete: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, {
      method: "DELETE",
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...options
    }),
};

export { ApiError };
