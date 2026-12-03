import type { IncomingMessage, ServerResponse } from 'node:http';
import { getAuthStatus, verifyBearerToken } from '../_authCore.mjs';

interface VercelResponse extends ServerResponse {
  status(code: number): VercelResponse;
  json(data: unknown): VercelResponse;
}

export default async function handler(req: IncomingMessage, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }
  const status = getAuthStatus();
  const tokenCheck = verifyBearerToken(req);
  return res.status(200).json({
    ...status,
    authenticated: tokenCheck.valid,
    username: tokenCheck.username ?? null,
  });
}
