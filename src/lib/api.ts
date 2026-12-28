const BASE_URL = import.meta.env.VITE_API_URL ?? 'https://functions.yandexcloud.net/d4ejnv9uu5s25ep92k8h';

export interface ApiUser {
  id: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: ApiUser;
}

export interface PullResponse {
  folders: Array<{
    id: string;
    name: string;
    createdAt: string;
    updatedAt: string;
  }>;
  notes: Array<{
    id: string;
    folderId: string | null;
    title: string;
    content: string;
    pinned: boolean;
    deletedAt: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
}

export interface PushResponse {
  ok: boolean;
}

interface Options {
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
}

/** Извлекает понятный текст ошибки из JSON-ответа бэкенда */
function extractErrorMessage(text: string): string | null {
  try {
    const data = JSON.parse(text);
    if (data && (data.error || data.errorMessage)) {
      return String(data.error || data.errorMessage);
    }
  } catch {
    /* not JSON — ignore */
  }
  return null;
}

async function apiRequest(path: string, opts: Options = {}): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 12_000);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.token) headers['X-Auth-Token'] = opts.token;

  let bodyPayload: unknown = opts.body;
  if (opts.token && bodyPayload && typeof bodyPayload === 'object' && !Array.isArray(bodyPayload)) {
    bodyPayload = { ...bodyPayload, token: opts.token };
  }

  try {
    const res = await fetch(`${BASE_URL}/${path}`, {
      method: 'POST',
      headers,
      body: bodyPayload ? JSON.stringify(bodyPayload) : undefined,
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const message = (extractErrorMessage(text) ?? text) || `Ошибка сервера (${res.status})`;
      throw new Error(message);
    }
    if (res.status === 204) return null;
    return await res.json();
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error('Превышено время ожидания запроса к серверу (12 секунд)');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** Регистрация: POST { action: 'register', email, password } -> { token, user: { id, email } } */
export async function register(email: string, password: string): Promise<AuthResponse> {
  const res = await apiRequest('', { body: { action: 'register', email, password } });
  return res as AuthResponse;
}

/** Вход: POST { action: 'login', email, password } -> { token, user: { id, email } } */
export async function login(email: string, password: string): Promise<AuthResponse> {
  const res = await apiRequest('', { body: { action: 'login', email, password } });
  return res as AuthResponse;
}

/** Смена пароля: POST { action: 'changePassword', newPassword } -> { ok: true } */
export async function changePassword(newPassword: string, token: string): Promise<{ ok: boolean }> {
  const res = await apiRequest('', { body: { action: 'changePassword', newPassword }, token });
  return res as { ok: boolean };
}

/** Загрузка из облака: POST { action: 'pull' } -> { folders, notes } */
export async function pull(token: string): Promise<PullResponse> {
  const res = await apiRequest('', { body: { action: 'pull' }, token });
  return res as PullResponse;
}

/** Отправка в облако: POST { action: 'push', folders, notes } -> { ok: true } */
export async function push(
  token: string,
  folders: Array<{ id: string; name: string; createdAt: string; updatedAt: string }>,
  notes: Array<{
    id: string;
    folderId: string | null;
    title: string;
    content: string;
    pinned: boolean;
    deletedAt: string | null;
    createdAt: string;
    updatedAt: string;
  }>,
): Promise<PushResponse> {
  const res = await apiRequest('', { body: { action: 'push', folders, notes }, token });
  return res as PushResponse;
}

export function getTokenFromStorage(): string | null {
  try {
    const raw = localStorage.getItem('justnotes:token');
    return raw ? raw : null;
  } catch {
    return null;
  }
}

export function saveTokenAndUser(token: string, user: ApiUser): void {
  try {
    localStorage.setItem('justnotes:token', token);
    localStorage.setItem('justnotes:user', JSON.stringify(user));
  } catch {
    /* ignore */
  }
}

export function clearAuthStorage(): void {
  try {
    localStorage.removeItem('justnotes:token');
    localStorage.removeItem('justnotes:user');
  } catch {
    /* ignore */
  }
}

export function getUserFromStorage(): ApiUser | null {
  try {
    const raw = localStorage.getItem('justnotes:user');
    return raw ? (JSON.parse(raw) as ApiUser) : null;
  } catch {
    return null;
  }
}