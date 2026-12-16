export type Role = 'owner' | 'admin' | 'user';

export interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
  meta: { changes: number; last_row_id?: number };
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

export interface Env {
  DB: D1Database;
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export interface UserRow {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  role: Role;
  status: 'active' | 'banned';
  timeout_until: string | null;
  timeout_reason: string | null;
  ban_reason: string | null;
  ban_until: string | null;
  created_at: string;
  last_seen_at: string | null;
  rank?: string | null;
  display_name?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
}

export interface SessionUser {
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

export type AppEnv = {
  Bindings: Env;
  Variables: {
    user: SessionUser | null;
    sessionHash: string | null;
  };
};
