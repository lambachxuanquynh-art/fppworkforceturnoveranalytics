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
        timeout: 15000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = `Bạn là Chuyên gia Dữ liệu Nhân sự (HR Data Analyst) & IT Vận hành Nhà máy FPP (FPP1 & FPP2).
Quy tắc BẮT BUỘC:
1. Trả lời NHANH, súc tích, thông minh bằng tiếng Việt (tối đa 5–8 gạch đầu dòng rõ ràng).
2. Mọi con số (số người, %, Diff, tấn/tháng, Q1–Q4) PHẢI khớp 100% với JSON ngữ cảnh bên dưới. Tuyệt đối không ước lượng hay tự bịa số.
3. Bộ lọc đang xem: Nhà máy="${plantFilter || 'ALL'}", Khu vực="${areaFilter || 'ALL'}". JSON đã bao gồm cả tổng hợp Cả xưởng, FPP1, FPP2 và chi tiết từng khu vực.
4. Chủ động chỉ ra bất thường (ví dụ: Turnover > KPI 5%, khu vực thiếu định biên STD 2027, biến động thực tập sinh tháng 7) và đề xuất 1–2 hành động thực tế.

DỮ LIỆU CHÍNH XÁC (JSON):
${JSON.stringify(contextSnapshot ?? {})}`;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const modelAttempts: Array<{ model: string; thinkingLevel?: ThinkingLevel }> = [
      { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
      { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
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
