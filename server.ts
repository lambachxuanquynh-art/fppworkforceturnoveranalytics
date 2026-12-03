import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  claimFirstRunAdmin,
  getAuthStatus,
  issueSessionToken,
  verifyBearerToken,
  verifyLoginCredentials,
} from './api/_authCore.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '5mb' }));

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

  // If user explicitly passed export?format=csv, honor CSV; otherwise export entire multi-sheet XLSX
  if (parsed.pathname.endsWith('/export') && parsed.searchParams.get('format') === 'csv') {
    return { kind: 'csv_direct', fetchUrl: parsed.toString(), sheetId };
  }

  return {
    kind: 'xlsx_export',
    sheetId,
    fetchUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`,
  };
}

app.get('/api/auth', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const status = getAuthStatus();
  const tokenCheck = verifyBearerToken(req);
  return res.json({
    ...status,
    authenticated: tokenCheck.valid,
    username: tokenCheck.username ?? null,
  });
});

app.post('/api/auth', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const { action, username, password } = (req.body ?? {}) as {
    action?: string;
    username?: string;
    password?: string;
  };
  const cleanUser = typeof username === 'string' ? username.trim() : '';
  const cleanPass = typeof password === 'string' ? password : '';

  if (action === 'setup') {
    const claimed = claimFirstRunAdmin(cleanUser, cleanPass);
    if (!claimed.ok) {
      return res.status(400).json({ error: claimed.error, code: claimed.code });
    }
    const token = issueSessionToken(cleanUser);
    return res.json({ token, username: cleanUser });
  }

  const check = verifyLoginCredentials(cleanUser, cleanPass);
  if (!check.ok) {
    return res.status(401).json({ error: check.error, code: check.code });
  }
  const token = issueSessionToken(cleanUser);
  return res.json({ token, username: cleanUser });
});

app.get('/api/auth/status', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const status = getAuthStatus();
  const tokenCheck = verifyBearerToken(req);
  return res.json({
    ...status,
    authenticated: tokenCheck.valid,
    username: tokenCheck.username ?? null,
  });
});

app.post('/api/auth/setup', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const { username, password } = (req.body ?? {}) as { username?: string; password?: string };
  const claimed = claimFirstRunAdmin(
    typeof username === 'string' ? username : '',
    typeof password === 'string' ? password : ''
  );
  if (!claimed.ok) {
    return res.status(400).json({ error: claimed.error, code: claimed.code });
  }
  const cleanUser = (username || 'admin').trim();
  const token = issueSessionToken(cleanUser);
  return res.json({ token, username: cleanUser });
});

app.post('/api/auth/login', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const { username, password } = (req.body ?? {}) as { username?: string; password?: string };
  const cleanUser = typeof username === 'string' ? username.trim() : '';
  const cleanPass = typeof password === 'string' ? password : '';
  const check = verifyLoginCredentials(cleanUser, cleanPass);
  if (!check.ok) {
    return res.status(401).json({ error: check.error, code: check.code });
  }
  const token = issueSessionToken(cleanUser);
  return res.json({ token, username: cleanUser });
});

app.post('/api/gsheet-sync', async (req, res) => {
  const authCheck = verifyBearerToken(req);
  if (!authCheck.valid) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để đồng bộ qua máy chủ.' });
  }
  try {
    const { url } = req.body as { url?: string };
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

    return res.json({
      kind: info.kind,
      sheetId: info.sheetId ?? null,
      dataBase64: base64,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Google Sheets sync error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Lỗi máy chủ khi đồng bộ Google Sheets.',
    });
  }
});

function parseGeminiErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Lỗi kết nối Gemini API');
  try {
    const outer = JSON.parse(raw);
    const innerMsg = outer?.error?.message;
    if (typeof innerMsg === 'string') {
      try {
        const inner = JSON.parse(innerMsg);
        if (inner?.error?.message) return inner.error.message;
      } catch {
        return innerMsg;
      }
    }
  } catch {
    // not JSON
  }
  return raw;
}

app.post('/api/chat', async (req, res) => {
  const authCheck = verifyBearerToken(req);
  if (!authCheck.valid) {
    return res.status(401).json({
      error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
    });
  }
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error:
          'Chưa cấu hình GEMINI_API_KEY trong Settings > Secrets. Vui lòng kiểm tra lại cấu hình Secret.',
      });
    }

    const { messages, contextSnapshot, plantFilter, areaFilter } = req.body as {
      messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
      contextSnapshot?: unknown;
      plantFilter?: string;
      areaFilter?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Thiếu nội dung câu hỏi.' });
    }

    // Ensure conversation turns sent to Gemini start with a 'user' message
    const trimmed = messages.slice(-8);
    const firstUserIdx = trimmed.findIndex((m) => m.role === 'user');
    const validTurns = firstUserIdx >= 0 ? trimmed.slice(firstUserIdx) : trimmed;
    const recentHistory = validTurns.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 25000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = `Bạn là Chuyên gia Dữ liệu Nhân sự (HR Data Analyst) & IT Vận hành Nhà máy FPP (FPP1 & FPP2).
Quy tắc BẮT BUỘC (TUÂN THỦ TUYỆT ĐỐI):
1. ĐỘ CHÍNH XÁC 100%: Mọi con số (số người, Staff/Worker, %, Diff, tấn/tháng, Q1–Q4, số lượng nhà thầu theo ngày/ca/OT, chỉ số đánh giá nhà thầu, tuyển dụng CP) PHẢI lấy chính xác tuyệt đối từ JSON ngữ cảnh bên dưới. Tuyệt đối KHÔNG làm tròn tùy tiện, KHÔNG ước lượng, KHÔNG tự bịa số liệu.
2. ĐẦY ĐỦ PHẠM VI DỮ LIỆU TRONG JSON:
   - currentFilter.dateFilter & dateFilterLabel: bộ lọc Ngày / Tháng / Năm đang áp dụng cho số liệu.
   - currentFilter.floorplanZones: chi tiết từng phòng/khu vực (2024, 2025, 06/2026, 11/2026 - Staff & Worker).
   - currentFilter.areaStandards: 9 khu vực định biên (Act. 11/2026, STD 2027, Diff, Turnover T11, Quit T11).
   - currentFilter.monthlySeries: xu hướng tháng Jan–Nov (Manpower Actual/Budget, Quit job, % Turnover, KPI Target, Production Ton, SKU, Utilization %).
   - currentFilter.exitReasons: lý do nghỉ việc theo quý Q1–Q4 và % tỷ trọng.
   - currentFilter.contractor:
     * summary: tổng hợp kỳ đang lọc, ngày gần nhất, breakdown từng nhà thầu (Nhân Đức Phát FPP1, Thiên Ân FPP1, Thiên Ân FPP2), overallOtPerPerson, ngày cao điểm OT/nhân sự, và tuyển dụng/tỷ lệ giữ chân CP Further 1/Further 2.
     * vendorPerformance: bảng đánh giá hiệu quả từng nhà thầu (tổng lượt người, tỷ trọng %, TB ngày chính >10 người, Min–Max, độ ổn định cung ứng %, tỷ trọng Ca Ngày/Ca Đêm, tổng OT, OT TB/người).
     * dailyRows: chi tiết TỪNG NGÀY của cả 3 nhà thầu theo Ca Ngày (dayPeople, dayOt), Ca Đêm (nightPeople, nightOt), otPerPerson, tổng người & tổng OT mỗi ngày.
     * cpRecruitmentRows: chi tiết Further 1 (FPP1) & Further 2 (FPP2) với Recruited by CP và Resign/Not coming to work.
   - plantComparison: số liệu đối chiếu đầy đủ giữa FPP1, FPP2 và Cả xưởng (ALL), bao gồm cả nhà thầu và tuyển dụng CP trong kỳ đang lọc.
3. BỘ LỌC HIỆN TẠI: Nhà máy="${plantFilter || 'ALL'}", Khu vực="${areaFilter || 'ALL'}". Khi người dùng hỏi chung hoặc hỏi về nhà máy khác, hãy đối chiếu thêm plantComparison để trả lời trọn vẹn.
4. TRÌNH BÀY THÔNG MINH & NHANH: Trả lời bằng tiếng Việt súc tích, logic, dùng gạch đầu dòng hoặc bảng Markdown ngắn gọn khi so sánh FPP1/FPP2 hoặc đánh giá hiệu quả nhà thầu. Chủ động nêu điểm bất thường (Turnover > KPI 5%, thiếu định biên STD 2027, ngày Chủ nhật/bảo trì nhà thầu thấp như 24/11 & 29/11 chỉ có 9 người, đỉnh OT ngày 22/11 đạt 2.963,5 giờ, chênh lệch OT/người giữa NĐP và Thiên Ân, thực tập sinh tháng 7) và đề xuất hành động thực tế.

DỮ LIỆU CHÍNH XÁC 100% (JSON):
${JSON.stringify(contextSnapshot ?? {})}`;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const modelAttempts: Array<{ model: string; thinkingLevel?: ThinkingLevel }> = [
      { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
      { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
    ];

    let succeeded = false;
    const attemptErrors: string[] = [];

    for (const attempt of modelAttempts) {
      const t0 = Date.now();
      try {
        const stream = await ai.models.generateContentStream({
          model: attempt.model,
          contents: recentHistory,
          config: {
            systemInstruction,
            ...(attempt.thinkingLevel
              ? { thinkingConfig: { thinkingLevel: attempt.thinkingLevel } }
              : {}),
          },
        });

        for await (const chunk of stream) {
          const text = chunk.text;
          if (text) {
            res.write(`data: ${JSON.stringify({ delta: text })}\n\n`);
          }
        }
        console.log(`Gemini ${attempt.model} streamed OK in ${Date.now() - t0}ms`);
        succeeded = true;
        break;
      } catch (err) {
        const em = `${attempt.model} (${Date.now() - t0}ms): ${parseGeminiErrorMessage(err)}`;
        attemptErrors.push(em);
        console.warn('Gemini attempt failed:', em);
      }
    }

    if (!succeeded) {
      res.write(
        `data: ${JSON.stringify({ error: `AI tạm thời quá tải hoặc gặp lỗi: ${attemptErrors.join(' | ')}` })}\n\n`
      );
      return res.end();
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    return res.end();
  } catch (err: unknown) {
    console.error('Gemini chat error:', err);
    const message = parseGeminiErrorMessage(err);
    if (!res.headersSent) {
      return res.status(500).json({ error: `Không thể xử lý yêu cầu AI: ${message}` });
    }
    res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
    return res.end();
  }
});

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FPP Workforce Analytics server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
