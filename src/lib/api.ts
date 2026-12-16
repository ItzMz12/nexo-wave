export type Role = 'owner' | 'admin' | 'user';

export interface User {
  id: string;
  username: string;
  email: string;
  role: Role;
  status: 'active' | 'banned';
  timeout_until: string | null;
  timeout_reason: string | null;
  ban_reason: string | null;
  ban_until: string | null;
  created_at: string;
  last_seen_at: string | null;
  rank: string;
  display_name: string;
  bio: string;
  avatar_url: string;
}

export interface Room {
  id: string;
  name: string;
  description: string;
  post_role: 'all' | 'staff' | string;
  position: number;
}

export interface ChatMessage {
  id: number;
  roomId: string;
  body: string;
  createdAt: string;
  deleted: boolean;
  user: {
    id: string;
    username: string;
    role: Role;
    rank?: string;
    displayName?: string;
    avatarUrl?: string;
  };
}

export interface Ticket {
  id: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  user: { id: string; username: string };
}

export interface TicketMessage {
  id: number;
  ticketId: string;
  body: string;
  createdAt: string;
  author: { id: string; username: string; role: Role };
}

export interface TicketDetail {
  ticket: Ticket;
  messages: TicketMessage[];
}

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: Role;
  status: 'active' | 'banned';
  timeoutUntil: string | null;
  timeoutReason: string | null;
  banReason: string | null;
  banUntil: string | null;
  createdAt: string;
  lastSeenAt: string | null;
  rank: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  messageCount: number;
  ticketCount: number;
}

export interface Stats {
  users: number;
  admins: number;
  banned: number;
  timedOut: number;
  messages: number;
  openTickets: number;
  totalTickets: number;
  logs: number;
}

export interface LogEntry {
  id: number;
  actorId: string | null;
  actorUsername: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: string | null;
  ip: string | null;
  createdAt: string;
}

export interface LogsResponse {
  logs: LogEntry[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  now: string;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  timeoutUntil?: string | null;

  constructor(message: string, status: number, code?: string, timeoutUntil?: string | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.timeoutUntil = timeoutUntil;
  }
}

interface ApiOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  const text = await response.text();
  let data: Record<string, unknown> | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const apiError = new ApiError(
      typeof data?.error === 'string' ? data.error : `Request failed (${response.status}).`,
      response.status,
      typeof data?.code === 'string' ? data.code : undefined,
      typeof data?.timeoutUntil === 'string' || data?.timeoutUntil === null
        ? (data.timeoutUntil as string | null)
        : undefined,
    );
    if (response.status === 401 && !path.startsWith('/auth/')) {
      window.dispatchEvent(new Event('nexo:unauthorized'));
    }
    throw apiError;
  }

  return data as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}
