import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Send, X } from 'lucide-react';
import type { WorkforceDataset } from '../types/workforce';
import { buildDashboardViewModel, type DashboardViewModel } from '../utils/aggregation';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface AiChatDrawerProps {
  open: boolean;
  onClose: () => void;
  vm: DashboardViewModel;
  dataset: WorkforceDataset;
  authToken: string | null;
}

const QUICK_PROMPTS = [
  'Tóm tắt nhân sự, turnover & nhà thầu hiện tại',
  'Đánh giá hiệu quả từng nhà thầu (OT/người, ổn định, giữ chân CP)',
  'Khu vực nào vượt KPI 5% & thiếu định biên?',
  'So sánh số liệu FPP1 và FPP2 (gồm nhà thầu & CP)',
];

function renderInlineBold(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((seg, idx) => {
    if (seg.startsWith('**') && seg.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{seg}</span>;
  });
}

function renderFormattedReply(text: string) {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    // Detect Markdown table block
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const parsedRows = tableLines
        .filter((l) => !/^\|[\s:-]+\|$/.test(l.replace(/\|/g, '|').replace(/[^|\s:-]/g, '') ? l : '') && !/^\|(?:\s*:?-+:?\s*\|)+$/.test(l))
        .map((l) =>
          l
            .slice(1, -1)
            .split('|')
            .map((cell) => cell.trim())
        );

      if (parsedRows.length > 0) {
        const header = parsedRows[0];
        const body = parsedRows.slice(1);
        elements.push(
          <div key={`tbl-${i}`} className="overflow-x-auto my-1.5 border border-slate-200 rounded-md">
            <table className="w-full text-[11px] border-collapse">
              <thead className="bg-slate-900 text-white">
                <tr>
                  {header.map((h, hIdx) => (
                    <th key={hIdx} className="px-2 py-1 text-left font-semibold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {body.map((row, rIdx) => (
                  <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-2 py-1 text-slate-800 whitespace-nowrap">
                        {renderInlineBold(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    if (!trimmed) {
      elements.push(<div key={i} className="h-1.5" />);
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      elements.push(
        <div key={i} className="flex gap-2 pl-1 text-[13px] leading-relaxed">
          <span className="text-teal-700 font-bold">&bull;</span>
          <div className="flex-1">{renderInlineBold(trimmed.slice(2))}</div>
        </div>
      );
    } else if (/^\d+\.\s+/.test(trimmed)) {
      const m = trimmed.match(/^(\d+\.)\s+(.*)$/);
      elements.push(
        <div key={i} className="flex gap-2 pl-1 text-[13px] leading-relaxed">
          <span className="text-teal-800 font-semibold font-mono text-xs pt-0.5">{m?.[1]}</span>
          <div className="flex-1">{renderInlineBold(m?.[2] ?? trimmed)}</div>
        </div>
      );
    } else if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
      const headingText = trimmed.replace(/^#{2,3}\s+/, '');
      elements.push(
        <div key={i} className="font-display font-bold text-[13px] text-slate-900 pt-1">
          {renderInlineBold(headingText)}
        </div>
      );
    } else {
      elements.push(
        <p key={i} className="text-[13px] leading-relaxed">
          {renderInlineBold(trimmed)}
        </p>
      );
    }
    i++;
  }

  return elements;
}

export const AiChatDrawer: React.FC<AiChatDrawerProps> = ({
  open,
  onClose,
  vm,
  dataset,
  authToken,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Xin chào! Tôi là **Trợ lý AI Dữ liệu FPP**. Hãy hỏi về nhân sự khu vực, định biên STD 2027, tỷ lệ nghỉ việc FPP1/FPP2, số lượng & OT từng nhà thầu theo ngày hoặc tuyển dụng CP — tôi trả lời chính xác 100% theo dữ liệu đang hiển thị.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const fullContextSnapshot = useMemo(() => {
    const fpp1 = buildDashboardViewModel(dataset, 'FPP1', 'ALL', vm.dateFilter);
    const fpp2 = buildDashboardViewModel(dataset, 'FPP2', 'ALL', vm.dateFilter);
    const allVm = buildDashboardViewModel(dataset, 'ALL', 'ALL', vm.dateFilter);

    return {
      sourceLabel: dataset.sourceLabel,
      lastUpdated: dataset.lastUpdated,
      currentFilter: {
        plant: vm.plantFilter,
        area: vm.areaFilter,
        dateFilter: vm.dateFilter,
        dateFilterLabel: vm.dateFilterLabel,
        totals: vm.totals,
        floorplanZones: vm.zones.map((z) => ({
          zoneName: z.zoneName,
          areaCode: z.areaCode,
          groupCategory: z.groupCategory,
          staff2024: z.staff2024,
          worker2024: z.worker2024,
          total2024: z.staff2024 + z.worker2024,
          staff2025: z.staff2025,
          worker2025: z.worker2025,
          total2025: z.staff2025 + z.worker2025,
          staffJun2026: z.staffJun2026,
          workerJun2026: z.workerJun2026,
          totalJun2026: z.staffJun2026 + z.workerJun2026,
          staffNov2026: z.staffNov2026,
          workerNov2026: z.workerNov2026,
          totalNov2026: z.totalNov2026,
        })),
        areaStandards: vm.areaStandards,
        monthlySeries: vm.monthlySeries,
        exitReasons: vm.exitReasons,
        contractor: {
          summary: {
            dayCount: vm.contractor.days.length,
            latestDate: vm.contractor.latestDate,
            latestTotalPeople: vm.contractor.latestTotalPeople,
            latestTotalOt: vm.contractor.latestTotalOt,
            latestNdpFpp1People: vm.contractor.latestNdpFpp1People,
            latestNdpFpp1Ot: vm.contractor.latestNdpFpp1Ot,
            latestTaFpp1People: vm.contractor.latestTaFpp1People,
            latestTaFpp1Ot: vm.contractor.latestTaFpp1Ot,
            latestTaFpp2People: vm.contractor.latestTaFpp2People,
            latestTaFpp2Ot: vm.contractor.latestTaFpp2Ot,
            avgDailyPeople: vm.contractor.avgDailyPeople,
            avgDailyOt: vm.contractor.avgDailyOt,
            overallOtPerPerson: vm.contractor.overallOtPerPerson,
            totalPeopleShifts: vm.contractor.totalPeopleShifts,
            totalOtHours: vm.contractor.totalOtHours,
            ndpFpp1TotalPeopleShifts: vm.contractor.ndpFpp1TotalPeopleShifts,
            taFpp1TotalPeopleShifts: vm.contractor.taFpp1TotalPeopleShifts,
            taFpp2TotalPeopleShifts: vm.contractor.taFpp2TotalPeopleShifts,
            ndpFpp1TotalOt: vm.contractor.ndpFpp1TotalOt,
            taFpp1TotalOt: vm.contractor.taFpp1TotalOt,
            taFpp2TotalOt: vm.contractor.taFpp2TotalOt,
            columnTotals: vm.contractor.columnTotals,
            peakOtDay: vm.contractor.peakOtDay,
            peakPeopleDay: vm.contractor.peakPeopleDay,
            cpRecruitedFpp1: vm.contractor.cpRecruitedFpp1,
            cpResignFpp1: vm.contractor.cpResignFpp1,
            cpNetFpp1: vm.contractor.cpNetFpp1,
            cpRetentionRateFpp1: vm.contractor.cpRetentionRateFpp1,
            cpRecruitedFpp2: vm.contractor.cpRecruitedFpp2,
            cpResignFpp2: vm.contractor.cpResignFpp2,
            cpNetFpp2: vm.contractor.cpNetFpp2,
            cpRetentionRateFpp2: vm.contractor.cpRetentionRateFpp2,
            cpRecruitedTotal: vm.contractor.cpRecruitedTotal,
            cpResignTotal: vm.contractor.cpResignTotal,
            cpNetTotal: vm.contractor.cpNetTotal,
            cpRetentionRateTotal: vm.contractor.cpRetentionRateTotal,
          },
          vendorPerformance: vm.contractor.vendorPerformance,
          dailyRows: vm.contractor.days.map((d) => ({
            date: d.date,
            ndpFpp1: {
              dayPeople: d.ndpFpp1DayPeople,
              dayOt: d.ndpFpp1DayOt,
              nightPeople: d.ndpFpp1NightPeople,
              nightOt: d.ndpFpp1NightOt,
              totalPeople: d.ndpFpp1People,
              totalOt: d.ndpFpp1Ot,
              otPerPerson: d.ndpFpp1OtPerPerson,
            },
            thienAnFpp1: {
              dayPeople: d.taFpp1DayPeople,
              dayOt: d.taFpp1DayOt,
              nightPeople: d.taFpp1NightPeople,
              nightOt: d.taFpp1NightOt,
              totalPeople: d.taFpp1People,
              totalOt: d.taFpp1Ot,
              otPerPerson: d.taFpp1OtPerPerson,
            },
            thienAnFpp2: {
              dayPeople: d.taFpp2DayPeople,
              dayOt: d.taFpp2DayOt,
              nightPeople: d.taFpp2NightPeople,
              nightOt: d.taFpp2NightOt,
              totalPeople: d.taFpp2People,
              totalOt: d.taFpp2Ot,
              otPerPerson: d.taFpp2OtPerPerson,
            },
            filteredTotalPeople: d.filteredTotalPeople,
            filteredTotalOt: d.filteredTotalOt,
            filteredOtPerPerson: d.filteredOtPerPerson,
          })),
          cpRecruitmentRows: vm.contractor.cpRows.map((r) => ({
            plant: r.plant,
            furtherLabel: r.plant === 'FPP1' ? 'Further 1' : 'Further 2',
            date: r.date,
            recruitedByCp: r.recruitedByCp,
            resignOrNotComing: r.resignOrNotComing,
          })),
        },
      },
      plantComparison: {
        ALL: {
          totals: allVm.totals,
          contractorLatest: {
            date: allVm.contractor.latestDate,
            totalPeople: allVm.contractor.latestTotalPeople,
            totalOt: allVm.contractor.latestTotalOt,
            avgDailyPeople: allVm.contractor.avgDailyPeople,
            totalOtHours: allVm.contractor.totalOtHours,
          },
        },
        FPP1: {
          totals: fpp1.totals,
          areaStandards: fpp1.areaStandards,
          exitReasons: fpp1.exitReasons,
          contractorLatest: {
            date: fpp1.contractor.latestDate,
            ndpPeople: fpp1.contractor.latestNdpFpp1People,
            ndpOt: fpp1.contractor.latestNdpFpp1Ot,
            thienAnPeople: fpp1.contractor.latestTaFpp1People,
            thienAnOt: fpp1.contractor.latestTaFpp1Ot,
            totalPeople: fpp1.contractor.latestTotalPeople,
            totalOt: fpp1.contractor.latestTotalOt,
            avgDailyPeople: fpp1.contractor.avgDailyPeople,
            totalOtHours: fpp1.contractor.totalOtHours,
            cpRecruited: fpp1.contractor.cpRecruitedFpp1,
            cpResign: fpp1.contractor.cpResignFpp1,
          },
        },
        FPP2: {
          totals: fpp2.totals,
          areaStandards: fpp2.areaStandards,
          exitReasons: fpp2.exitReasons,
          contractorLatest: {
            date: fpp2.contractor.latestDate,
            thienAnPeople: fpp2.contractor.latestTaFpp2People,
            thienAnOt: fpp2.contractor.latestTaFpp2Ot,
            totalPeople: fpp2.contractor.latestTotalPeople,
            totalOt: fpp2.contractor.latestTotalOt,
            avgDailyPeople: fpp2.contractor.avgDailyPeople,
            totalOtHours: fpp2.contractor.totalOtHours,
            cpRecruited: fpp2.contractor.cpRecruitedFpp2,
            cpResign: fpp2.contractor.cpResignFpp2,
          },
        },
      },
    };
  }, [dataset, vm]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!open) return null;

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || loading) return;

    const historyForApi: ChatMessage[] = [...messages, { role: 'user', content: clean }];
    const apiPayloadMessages = historyForApi.filter(
      (m, idx) => !(idx === 0 && m.role === 'assistant') && m.content.trim().length > 0
    );

    // Add empty assistant placeholder for live SSE streaming
    setMessages([...historyForApi, { role: 'assistant', content: '' }]);
    setInput('');
    setLoading(true);
    setErrorMsg(null);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: apiPayloadMessages,
          plantFilter: vm.plantFilter,
          areaFilter: vm.areaFilter,
          contextSnapshot: fullContextSnapshot,
        }),
      });

      if (!res.ok) {
        const rawErr = await res.text();
        let errMessage = 'Không thể kết nối AI.';
        try {
          const errJson = JSON.parse(rawErr) as { error?: string };
          if (errJson.error) errMessage = errJson.error;
        } catch {
          if (res.status === 404) {
            errMessage =
              'Chưa tìm thấy endpoint /api/chat (nếu deploy Vercel, hãy kiểm tra thư mục /api và biến GEMINI_API_KEY).';
          }
        }
        throw new Error(errMessage);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('Trình duyệt không hỗ trợ đọc luồng phản hồi.');

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() ?? '';

        for (const evt of events) {
          for (const rawLine of evt.split(/\r?\n/)) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const payloadStr = line.slice(5).trim();
            if (!payloadStr) continue;
            const parsed = JSON.parse(payloadStr) as {
              delta?: string;
              done?: boolean;
              error?: string;
            };
            if (parsed.error) throw new Error(parsed.error);
            if (parsed.delta) {
              accumulated += parsed.delta;
              setMessages((prev) => {
                const updated = [...prev];
                updated[updated.length - 1] = { role: 'assistant', content: accumulated };
                return updated;
              });
            }
          }
        }
      }

      if (!accumulated.trim()) {
        throw new Error('Mô hình AI không trả về nội dung.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi kết nối trợ lý AI.');
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role === 'assistant' && !last.content) {
          return prev.slice(0, -1);
        }
        return prev;
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside
      aria-label="AI HR Data Analyst Chat"
      className="fixed inset-y-0 right-0 z-50 w-full max-w-[430px] bg-white border-l border-slate-200 shadow-2xl flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 bg-slate-900 text-white">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-700 flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="font-display font-bold text-sm">Trợ lý AI Dữ liệu FPP</div>
            <div className="text-[11px] text-slate-300 truncate max-w-[270px]">
              {vm.plantFilter} · {vm.areaFilter === 'ALL' ? 'Tất cả khu vực' : vm.areaFilter} · {vm.dateFilterLabel}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp chat AI"
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-sm ${
                m.role === 'user'
                  ? 'bg-teal-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-800 space-y-1'
              }`}
            >
              {m.role === 'user'
                ? m.content
                : m.content
                  ? renderFormattedReply(m.content)
                  : 'Đang phân tích...'}
            </div>
          </div>
        ))}

        {errorMsg && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {errorMsg}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Quick Prompts (Vertical stack inside panel) */}
      <div className="px-4 py-2.5 border-t border-slate-200 bg-white flex flex-col gap-1.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => sendMessage(q)}
            className="w-full text-left px-2.5 py-1.5 text-[11px] font-medium text-teal-900 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 transition-colors truncate"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Hỏi về nhân lực, turnover FPP1/FPP2..."
          className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Gửi câu hỏi"
          className="p-2.5 bg-teal-900 text-white rounded-lg hover:bg-teal-800 disabled:opacity-40 transition-colors shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
};
