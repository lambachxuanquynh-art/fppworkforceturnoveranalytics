import type { IncomingMessage } from 'node:http';

export function getAuthStatus(): {
  configured: boolean;
  mode: 'env' | 'claimed' | 'setup_required';
  expectedUsername: string;
};

export function claimFirstRunAdmin(
  username: string,
  password: string
): { ok: boolean; code?: string; error?: string };

export function verifyLoginCredentials(
  username: string,
  password: string
): { ok: boolean; code?: string; error?: string };

export function issueSessionToken(username: string): string;

export function verifyBearerToken(req: IncomingMessage): {
  valid: boolean;
  username?: string;
};
