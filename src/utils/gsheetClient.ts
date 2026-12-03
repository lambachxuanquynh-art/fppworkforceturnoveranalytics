import * as XLSX from 'xlsx';
import type { WorkforceDataset } from '../types/workforce';
import {
  buildDatasetFromSheetRows,
  normalizeDateValue,
  parseWorkbookBuffer,
  sheetToRowsWithExactDates,
  type NamedSheetRows,
  type ParseResult,
} from './excelSync';

const STANDARD_SHEET_NAMES = [
  '1_Floorplan_Manpower',
  '2_Area_STD_Turnover',
  '3_Monthly_Metrics',
  '4_Exit_Reasons',
  '5_Volume_Summary',
  '6_Contractor_Daily',
  '7_CP_Recruitment',
];

interface ParsedGoogleUrl {
  isPublishCsv: boolean;
  sheetId?: string;
  gid?: string;
  normalizedUrl: string;
}

export function parseGoogleSheetUrl(rawUrl: string): ParsedGoogleUrl | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== 'docs.google.com') {
    return null;
  }

  if (
    (parsed.pathname.includes('/spreadsheets/d/e/') && parsed.searchParams.get('output') === 'csv') ||
    (parsed.pathname.endsWith('/export') && parsed.searchParams.get('format') === 'csv') ||
    (parsed.pathname.endsWith('/gviz/tq') && parsed.searchParams.get('tqx')?.includes('out:csv'))
  ) {
    return {
      isPublishCsv: true,
      normalizedUrl: parsed.toString(),
    };
  }

  const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (!match) return null;

  const gidFromSearch = parsed.searchParams.get('gid');
  const gidFromHash = parsed.hash.match(/gid=(\d+)/)?.[1];

  return {
    isPublishCsv: false,
    sheetId: match[1],
    gid: gidFromSearch || gidFromHash || undefined,
    normalizedUrl: parsed.toString(),
  };
}

interface GvizCell {
  v?: unknown;
  f?: string;
}

interface GvizResponse {
  status?: string;
  errors?: Array<{ reason?: string; message?: string; detailed_message?: string }>;
  table?: {
    cols?: Array<{ id?: string; label?: string; type?: string }>;
    rows?: Array<{ c?: Array<GvizCell | null> }>;
  };
}

function isDateHeaderName(header: string): boolean {
  const h = header.trim().toLowerCase();
  return h === 'ngay' || h === 'ngày' || h === 'date';
}

function gvizTableToRows(payload: GvizResponse): Record<string, unknown>[] {
  if (payload.status === 'error') {
    const errMsg = payload.errors?.[0]?.detailed_message || payload.errors?.[0]?.message || 'Google Sheet lỗi truy cập.';
    throw new Error(errMsg);
  }
  const cols = payload.table?.cols ?? [];
  const rawRows = payload.table?.rows ?? [];
  if (cols.length === 0 || rawRows.length === 0) return [];

  const colLabels = cols.map((c) => (c.label ?? '').trim());
  const nonEmptyLabels = colLabels.filter(Boolean).length;

  let headers = colLabels;
  let dataStartIdx = 0;

  // Fallback: if Google didn't detect row 1 as header labels, use row 0 as header
  if (nonEmptyLabels < Math.max(2, Math.floor(cols.length / 2))) {
    const firstRowCells = rawRows[0]?.c ?? [];
    headers = cols.map((_, idx) =>
      String(firstRowCells[idx]?.f ?? firstRowCells[idx]?.v ?? `Col_${idx}`).trim()
    );
    dataStartIdx = 1;
  }

  const results: Record<string, unknown>[] = [];
  for (let r = dataStartIdx; r < rawRows.length; r++) {
    const cells = rawRows[r]?.c ?? [];
    const obj: Record<string, unknown> = {};
    let hasValue = false;
    for (let c = 0; c < headers.length; c++) {
      const h = headers[c];
      if (!h) continue;
      const cell = cells[c];
      const colType = cols[c]?.type;
      let val: unknown = '';
      if (cell) {
        const isDateCol =
          colType === 'date' ||
          colType === 'datetime' ||
          isDateHeaderName(h) ||
          (typeof cell.v === 'string' && cell.v.trim().startsWith('Date('));

        if (typeof cell.f === 'string' && cell.f.trim().endsWith('%')) {
          val = cell.f.trim();
        } else if (isDateCol) {
          val = normalizeDateValue(cell.v, cell.f);
        } else {
          val = cell.v ?? cell.f ?? '';
        }
      }
      if (val !== '' && val !== null && val !== undefined) hasValue = true;
      obj[h] = val;
    }
    if (hasValue) results.push(obj);
  }
  return results;
}

function parseGvizJsonText(raw: string): GvizResponse | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as GvizResponse;
  } catch {
    return null;
  }
}

function fetchGvizJsonp(url: string, timeoutMs = 12000): Promise<GvizResponse> {
  return new Promise((resolve, reject) => {
    const cbName = `__fppGviz_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      if (script.parentNode) script.parentNode.removeChild(script);
      delete (window as unknown as Record<string, unknown>)[cbName];
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Quá thời gian kết nối Google Sheets (kiểm tra quyền chia sẻ công khai).'));
    }, timeoutMs);

    (window as unknown as Record<string, unknown>)[cbName] = (data: GvizResponse) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      reject(
        new Error(
          'Không thể đọc Google Sheet trực tiếp từ trình duyệt. Hãy bật "Anyone with the link can view" hoặc Publish to web.'
        )
      );
    };

    const sep = url.includes('?') ? '&' : '?';
    script.src = `${url}${sep}tqx=${encodeURIComponent(`out:json;responseHandler:${cbName}`)}`;
    document.head.appendChild(script);
  });
}

async function fetchDirectInBrowser(
  parsed: ParsedGoogleUrl,
  fallbackDataset: WorkforceDataset
): Promise<ParseResult> {
  // 1. Direct CSV (Publish to web or explicit export?format=csv)
  if (parsed.isPublishCsv) {
    const res = await fetch(parsed.normalizedUrl);
    if (!res.ok) {
      throw new Error('Không thể tải file CSV từ Google Sheets. Hãy kiểm tra lại link Publish to web.');
    }
    const text = await res.text();
    if (text.trimStart().startsWith('<!DOCTYPE') || text.trimStart().startsWith('<html')) {
      throw new Error('Google Sheets trả về trang đăng nhập HTML. Vui lòng bật Publish to web dạng CSV.');
    }
    const buf = new TextEncoder().encode(text).buffer;
    return parseWorkbookBuffer(buf, fallbackDataset, 'Google Sheet (CSV trực tiếp)', true);
  }

  const sheetId = parsed.sheetId!;
  const label = `Google Sheet (${sheetId.slice(0, 8)}...)`;

  // 2. Probe all 7 standard sheet names via Google Visualization API (out:json preserves exact Date + numbers!)
  const queries: Array<{ sheetName: string; queryParam: string }> = STANDARD_SHEET_NAMES.map((name) => ({
    sheetName: name,
    queryParam: `sheet=${encodeURIComponent(name)}&headers=1`,
  }));

  if (parsed.gid) {
    queries.push({ sheetName: `gid_${parsed.gid}`, queryParam: `gid=${encodeURIComponent(parsed.gid)}&headers=1` });
  } else {
    queries.push({ sheetName: 'Sheet1', queryParam: 'headers=1' });
  }

  const collectedTables: NamedSheetRows[] = [];

  const settled = await Promise.allSettled(
    queries.map(async (q) => {
      const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?${q.queryParam}`;

      // Tier 2A: Try CORS fetch with out:json first (exact numbers + Date(y,m,d) + cell.f)
      try {
        const jsonRes = await fetch(`${gvizUrl}&tqx=out:json`);
        const ct = jsonRes.headers.get('content-type') || '';
        if (jsonRes.ok && !ct.includes('text/html')) {
          const text = await jsonRes.text();
          const parsedPayload = parseGvizJsonText(text);
          if (parsedPayload) {
            return { sheetName: q.sheetName, rows: gvizTableToRows(parsedPayload) };
          }
        }
      } catch {
        // CORS blocked -> try JSONP below
      }

      // Tier 2B: JSONP via script tag (works 100% cross-origin on Vercel & static hosting)
      try {
        const payload = await fetchGvizJsonp(gvizUrl);
        return { sheetName: q.sheetName, rows: gvizTableToRows(payload) };
      } catch (jsonpErr) {
        // Tier 2C: Final fallback to out:csv with raw:true so dates are never turned into serial numbers
        try {
          const csvRes = await fetch(`${gvizUrl}&tqx=out:csv`);
          const ct = csvRes.headers.get('content-type') || '';
          if (csvRes.ok && !ct.includes('text/html')) {
            const csvText = await csvRes.text();
            const wb = XLSX.read(csvText, { type: 'string', raw: true });
            const rows = sheetToRowsWithExactDates(wb.Sheets[wb.SheetNames[0]]);
            return { sheetName: q.sheetName, rows };
          }
        } catch {
          // ignore and surface original JSONP error
        }
        throw jsonpErr;
      }
    })
  );

  let firstRejectMsg: string | null = null;
  for (const item of settled) {
    if (item.status === 'fulfilled' && item.value.rows.length > 0) {
      collectedTables.push(item.value);
    } else if (item.status === 'rejected' && !firstRejectMsg) {
      firstRejectMsg = item.reason instanceof Error ? item.reason.message : String(item.reason);
    }
  }

  if (collectedTables.length === 0) {
    throw new Error(
      firstRejectMsg ||
        'Không thể đọc dữ liệu từ Google Sheet. Hãy đảm bảo file đã chia sẻ "Bất kỳ ai có đường liên kết đều có thể xem" (Anyone with the link - Viewer).'
    );
  }

  const result = buildDatasetFromSheetRows(collectedTables, fallbackDataset, label);
  if (result.importedSheets.length === 0) {
    throw new Error(
      result.warnings[0] ||
        'Không nhận diện được cột dữ liệu chuẩn trong Google Sheet. Vui lòng dùng đúng tên cột ở bảng mẫu bên dưới.'
    );
  }
  return result;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryStr = atob(base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function syncGoogleSheetSmart(
  rawUrl: string,
  fallbackDataset: WorkforceDataset,
  authToken?: string | null
): Promise<ParseResult & { mode: 'server' | 'browser' }> {
  const parsed = parseGoogleSheetUrl(rawUrl);
  if (!parsed) {
    throw new Error(
      'URL không hợp lệ. Hãy dùng link Google Sheets dạng https://docs.google.com/spreadsheets/d/... (đã bật quyền Xem).'
    );
  }

  // Tier 1: Try backend proxy (/api/gsheet-sync on Express or Vercel Serverless Function)
  // Safely read as text FIRST so 404 HTML/text ("The page could not be found") never throws JSON SyntaxError!
  let shouldFallbackToBrowser = false;
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    const res = await fetch('/api/gsheet-sync', {
      method: 'POST',
      headers,
      body: JSON.stringify({ url: parsed.normalizedUrl }),
    });

    const rawText = await res.text();
    let json: {
      kind?: string;
      sheetId?: string | null;
      dataBase64?: string;
      error?: string;
    } | null = null;

    try {
      json = JSON.parse(rawText);
    } catch {
      // Non-JSON response (e.g. Vercel 404 "The page could not be found" or HTML)
      shouldFallbackToBrowser = true;
    }

    if (!shouldFallbackToBrowser && json) {
      if (res.ok && json.dataBase64) {
        const buffer = base64ToArrayBuffer(json.dataBase64);
        const isCsv = json.kind === 'csv_direct';
        const result = parseWorkbookBuffer(
          buffer,
          fallbackDataset,
          `Google Sheet (${json.sheetId ? json.sheetId.slice(0, 8) + '...' : 'CSV'})`,
          isCsv
        );
        return { ...result, mode: 'server' };
      }

      // If endpoint is missing/unavailable (404/405/502+), try browser direct fallback;
      // Only stop immediately on explicit user input errors (400).
      if (res.status === 400 && json.error) {
        throw new Error(json.error);
      }
      shouldFallbackToBrowser = true;
    }
  } catch (err) {
    // Re-throw explicit validation errors from server
    if (
      err instanceof Error &&
      (err.message.includes('URL không hợp lệ') || err.message.includes('Vui lòng nhập đường dẫn'))
    ) {
      throw err;
    }
    shouldFallbackToBrowser = true;
  }

  // Tier 2: Direct browser Google Sheets sync (works on Vercel static hosting & everywhere)
  const directResult = await fetchDirectInBrowser(parsed, fallbackDataset);
  return { ...directResult, mode: 'browser' };
}
