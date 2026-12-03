import type { IncomingMessage, ServerResponse } from 'node:http';
import { issueSessionToken, verifyLoginCredentials } from '../_authCore.mjs';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status(code: number): VercelResponse;
  json(data: unknown): VercelResponse;
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') return req.body as Record<string, unknown>;
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = await readJsonBody(req);
    const username = typeof body.username === 'string' ? body.username : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const check = verifyLoginCredentials(username, password);
    if (!check.ok) {
      return res.status(401).json({ error: check.error, code: check.code });
    }

    const token = issueSessionToken(username);
    return res.status(200).json({
      token,
      username: username.trim(),
    });
  } catch {
    return res.status(400).json({ error: 'Yêu cầu đăng nhập không hợp lệ.' });
  }
}
