import type { Folder, Note } from './types';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'https://functions.yandexcloud.net/d4ejnv9uu5s25ep92k8h';

export interface ApiUser {
  id: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: ApiUser;
}

/** Сырые данные из бэкенда Yandex Cloud Functions (snake_case). */
interface RawFolder {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

interface RawNote {
  id: string;
  folder_id: string | null;
  title: string;
  content: string;
  is_pinned: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

interface RawPullResponse {
  folders?: RawFolder[];
  notes?: RawNote[];
}

export interface PullResponse {
  folders: Folder[];
  notes: Note[];
}

export interface PushResponse {
  ok: boolean;
}

function fromBackendFolder(r: RawFolder): Folder {
  return {
    id: r.id,
    name: r.name,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toBackendFolder(f: Folder): RawFolder {
  return {
    id: f.id,
    name: f.name,
    created_at: f.createdAt,
    updated_at: f.updatedAt,
  };
}

function fromBackendNote(r: RawNote): Note {
  return {
    id: r.id,
    folderId: r.folder_id ?? null,
    title: r.title ?? '',
    content: r.content ?? '',
    isPinned: Boolean(r.is_pinned),
    isDeleted: Boolean(r.is_deleted),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toBackendNote(n: Note): RawNote {
  return {
    id: n.id,
    folder_id: n.folderId,
    title: n.title,
    content: n.content,
    is_pinned: n.isPinned,
    is_deleted: n.isDeleted,
    created_at: n.createdAt,
    updated_at: n.updatedAt,
  };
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
  const raw = (res ?? {}) as RawPullResponse;
  return {
    folders: (raw.folders ?? []).map(fromBackendFolder),
    notes: (raw.notes ?? []).map(fromBackendNote),
  };
}

/** Отправка в облако: POST { action: 'push', folders: RawFolder[], notes: RawNote[] } -> { ok: true } */
export async function push(
  token: string,
  folders: Folder[],
  notes: Note[],
): Promise<PushResponse> {
  const res = await apiRequest(
    '',
    { body: { action: 'push', folders: folders.map(toBackendFolder), notes: notes.map(toBackendNote) }, token },
  );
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