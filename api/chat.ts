import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { verifyBearerToken } from './_authCore.mjs';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status(code: number): VercelResponse;
  json(data: unknown): VercelResponse;
}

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
    return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.' });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error:
          'Chưa cấu hình GEMINI_API_KEY trong Environment Variables trên Vercel (hoặc Settings > Secrets).',
      });
    }

    const body = await readJsonBody(req);
    const { messages, contextSnapshot, plantFilter, areaFilter } = body as {
      messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
      contextSnapshot?: unknown;
      plantFilter?: string;
      areaFilter?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Thiếu nội dung câu hỏi.' });
    }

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
        succeeded = true;
        break;
      } catch (err) {
        attemptErrors.push(`${attempt.model}: ${parseGeminiErrorMessage(err)}`);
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
    console.error('Vercel Gemini chat error:', err);
    const message = parseGeminiErrorMessage(err);
    if (!res.headersSent) {
      return res.status(500).json({ error: `Không thể xử lý yêu cầu AI: ${message}` });
    }
    res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
    return res.end();
  }
}
