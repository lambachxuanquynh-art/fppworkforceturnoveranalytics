import React from 'react';
import type { DashboardViewModel } from '../utils/aggregation';

interface ExitReasonsTableProps {
  vm: DashboardViewModel;
}

export const ExitReasonsTable: React.FC<ExitReasonsTableProps> = ({ vm }) => {
  const { exitReasons, totals } = vm;

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Phân tích lý do nghỉ việc theo quý (Q1 – Q4)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tổng hợp số lượng và tỷ trọng từng nguyên nhân nghỉ việc · Hỗ trợ lọc theo nhà máy FPP1 / FPP2
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600">
          Tổng lượt nghỉ: <strong className="text-slate-900">{totals.exitGrandTotal} người</strong>
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-teal-900 text-white text-xs font-semibold">
              <th className="py-2.5 px-4 text-left">Lý do nghỉ việc (Exit Reason)</th>
              <th className="py-2.5 px-3 text-right">Tổng (Total)</th>
              <th className="py-2.5 px-4 text-left w-48">% Tỷ trọng (Rate)</th>
              <th className="py-2.5 px-3 text-right">Q1</th>
              <th className="py-2.5 px-3 text-right">Q2</th>
              <th className="py-2.5 px-3 text-right">Q3</th>
              <th className="py-2.5 px-3 text-right">Q4 (11/2026)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {exitReasons.map((row, idx) => {
              const isPrimaryDriver = row.pctRate >= 15;
              return (
                <tr
                  key={row.reasonEn}
                  className={`${
                    isPrimaryDriver
                      ? 'bg-rose-50/50 hover:bg-rose-50'
                      : idx % 2 === 0
                        ? 'bg-white hover:bg-slate-50'
                        : 'bg-teal-50/30 hover:bg-slate-50'
                  }`}
                >
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-slate-900">{row.reasonEn}</div>
                    <div className="text-xs text-slate-500">{row.reasonVi}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                    {row.total.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isPrimaryDriver ? 'bg-rose-600' : 'bg-teal-700'
                          }`}
                          style={{ width: `${Math.min(100, row.pctRate)}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-xs font-semibold text-slate-700 w-9 text-right">
                        {row.pctRate}%
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {row.q1}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {row.q2}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {row.q3}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {row.q4}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-teal-900 text-white font-bold">
              <td className="py-2.5 px-4">Grand Total</td>
              <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                {totals.exitGrandTotal.toLocaleString()}
              </td>
              <td className="py-2.5 px-4 font-mono tabular-nums text-xs">100%</td>
              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{totals.exitQ1}</td>
              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{totals.exitQ2}</td>
              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{totals.exitQ3}</td>
              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{totals.exitQ4}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
};
