import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { AreaCode } from '../types/workforce';
import type { DashboardViewModel } from '../utils/aggregation';

interface HeadcountStdTableProps {
  vm: DashboardViewModel;
  onSelectArea: (area: AreaCode) => void;
}

export const HeadcountStdTable: React.FC<HeadcountStdTableProps> = ({ vm, onSelectArea }) => {
  const rows = vm.areaStandards;

  const totalAct = rows.reduce((s, r) => s + r.actManpower, 0);
  const totalStd = rows.reduce((s, r) => s + r.stdManpower2027, 0);
  const totalDiff = totalAct - totalStd;
  const totalQuitNov = rows.reduce((s, r) => s + r.quitCountNov, 0);
  const weightedTurnover =
    totalAct > 0
      ? (rows.reduce((s, r) => s + r.turnoverRateNov * r.actManpower, 0) / totalAct).toFixed(1)
      : '0.0';

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Bảng định biên nhân sự theo khu vực (Actual vs STD 2027)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Đối chiếu nhân sự thực tế 11/2026, định biên chuẩn 2027 và tỷ lệ nghỉ việc tháng 11
          </p>
        </div>
        {vm.areaFilter !== 'ALL' && (
          <button
            type="button"
            onClick={() => onSelectArea('ALL')}
            className="px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0"
          >
            Xem tất cả 9 khu vực
          </button>
        )}
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-slate-900 text-white text-xs font-semibold">
              <th className="py-2.5 px-3 text-center w-12">STT</th>
              <th className="py-2.5 px-4 text-left">Khu vực / Phòng (Area in FPP)</th>
              <th className="py-2.5 px-4 text-right">Act. Manpower (11/2026)</th>
              <th className="py-2.5 px-4 text-right">STD Manpower 2027</th>
              <th className="py-2.5 px-4 text-right">Chênh lệch (Diff)</th>
              <th className="py-2.5 px-4 text-right">Nghỉ việc T11</th>
              <th className="py-2.5 px-4 text-right">Turnover T11 (%)</th>
              <th className="py-2.5 px-4 text-left">Đánh giá KPI</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((row, idx) => {
              const isSelected = vm.areaFilter === row.areaCode;
              const isOverKpi = row.turnoverRateNov > vm.totals.kpiTargetPct;
              return (
                <tr
                  key={row.areaCode}
                  onClick={() => onSelectArea(isSelected ? 'ALL' : row.areaCode)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-teal-50/80'
                      : idx % 2 === 0
                        ? 'bg-white hover:bg-slate-50'
                        : 'bg-slate-50/50 hover:bg-slate-100/70'
                  }`}
                >
                  <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-500">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900">
                    {row.areaLabel}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {row.actManpower.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                    {row.stdManpower2027.toLocaleString()}
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                      row.diff < 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {row.diff > 0 ? `+${row.diff}` : row.diff}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                    {row.quitCountNov}
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono tabular-nums font-bold ${
                      isOverKpi ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    {row.turnoverRateNov.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-4 text-xs">
                    {isOverKpi ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Vượt KPI ({vm.totals.kpiTargetPct}%)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Đạt KPI
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-amber-300/80 font-bold text-slate-900 border-t-2 border-slate-900">
              <td className="py-2.5 px-3 text-center" colSpan={2}>
                Tổng cộng (Total)
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                {totalAct.toLocaleString()}
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                {totalStd.toLocaleString()}
              </td>
              <td
                className={`py-2.5 px-4 text-right font-mono tabular-nums ${
                  totalDiff < 0 ? 'text-rose-900' : 'text-emerald-900'
                }`}
              >
                {totalDiff > 0 ? `+${totalDiff}` : totalDiff}
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                {totalQuitNov}
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                {weightedTurnover}%
              </td>
              <td className="py-2.5 px-4 text-xs">
                {Number(weightedTurnover) <= vm.totals.kpiTargetPct ? 'Đạt chuẩn xưởng' : 'Cảnh báo vượt KPI'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
};
