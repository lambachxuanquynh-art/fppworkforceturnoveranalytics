import type { IncomingMessage, ServerResponse } from 'node:http';
import { verifyBearerToken } from './_authCore.mjs';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status(code: number): VercelResponse;
  json(data: unknown): VercelResponse;
}

// SSRF-safe Google Sheets URL parser & multi-format fetcher
function extractGoogleSheetInfo(rawUrl: string): {
  kind: 'xlsx_export' | 'csv_direct';
  fetchUrl: string;
  sheetId?: string;
} | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  if (parsed.hostname !== 'docs.google.com') return null;

  // Handle "Publish to web" CSV URL: .../spreadsheets/d/e/2PACX-.../pub?output=csv
  if (parsed.pathname.includes('/spreadsheets/d/e/') && parsed.searchParams.get('output') === 'csv') {
    return { kind: 'csv_direct', fetchUrl: parsed.toString() };
  }

  // Handle standard Google Sheets URL: https://docs.google.com/spreadsheets/d/{ID}/edit...
  const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (!match) return null;
  const sheetId = match[1];

  // If user explicitly passed export?format=csv or gviz/tq?tqx=out:csv, honor CSV
  if (
    (parsed.pathname.endsWith('/export') && parsed.searchParams.get('format') === 'csv') ||
    (parsed.pathname.endsWith('/gviz/tq') && parsed.searchParams.get('tqx')?.includes('out:csv'))
  ) {
    return { kind: 'csv_direct', fetchUrl: parsed.toString(), sheetId };
  }

  return {
    kind: 'xlsx_export',
    sheetId,
    fetchUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`,
  };
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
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
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Vui lòng dùng POST.' });
  }

  const authCheck = verifyBearerToken(req);
  if (!authCheck.valid) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để sử dụng đồng bộ máy chủ.' });
  }

  try {
    const body = await readJsonBody(req);
    const url = body.url;

    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'Vui lòng nhập đường dẫn Google Sheets hợp lệ.' });
    }

    const info = extractGoogleSheetInfo(url);
    if (!info) {
      return res.status(400).json({
        error:
          'URL không hợp lệ. Hãy dùng link Google Sheets dạng https://docs.google.com/spreadsheets/d/... (đã bật quyền Xem cho người có liên kết).',
      });
    }

    const upstream = await fetch(info.fetchUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'FPP-Workforce-Dashboard/1.0',
      },
    });

    if (!upstream.ok) {
      return res.status(upstream.status === 401 || upstream.status === 403 ? 403 : 502).json({
        error:
          'Không thể truy cập Google Sheet. Hãy đảm bảo file đã bật chế độ "Bất kỳ ai có đường liên kết đều có thể xem" (Anyone with the link - Viewer).',
      });
    }

    const contentType = upstream.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      return res.status(403).json({
        error:
          'Google Sheet đang yêu cầu đăng nhập. Vui lòng chia sẻ chế độ công khai "Anyone with the link can view" hoặc Publish to web.',
      });
    }

    const arrayBuffer = await upstream.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');

    return res.status(200).json({
      kind: info.kind,
      sheetId: info.sheetId ?? null,
      dataBase64: base64,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Vercel Google Sheets sync error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Lỗi máy chủ khi đồng bộ Google Sheets.',
    });
  }
}
