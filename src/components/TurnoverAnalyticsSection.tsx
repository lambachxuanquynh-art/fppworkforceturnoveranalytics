import React from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
} from 'recharts';
import { AlertCircle, CheckCircle2, Target } from 'lucide-react';
import type { AreaCode } from '../types/workforce';
import type { DashboardViewModel } from '../utils/aggregation';

interface TurnoverAnalyticsSectionProps {
  vm: DashboardViewModel;
  onSelectArea: (area: AreaCode) => void;
  kpiStripRef?: React.RefObject<HTMLDivElement | null>;
  turnoverChartsRef?: React.RefObject<HTMLDivElement | null>;
  productionChartRef?: React.RefObject<HTMLDivElement | null>;
}

export const TurnoverAnalyticsSection: React.FC<TurnoverAnalyticsSectionProps> = ({
  vm,
  onSelectArea,
  kpiStripRef,
  turnoverChartsRef,
  productionChartRef,
}) => {
  const { totals, monthlySeries, areaStandards } = vm;
  const isAvgHealthy = totals.avgTurnoverPct <= totals.kpiTargetPct;

  const sortedAreaTurnover = [...areaStandards].sort(
    (a, b) => a.turnoverRateNov - b.turnoverRateNov
  );

  const internCallout = monthlySeries.find((m) => m.note && m.note.trim().length > 0);

  const latestMonthLabel =
    monthlySeries.length > 0 ? `T${monthlySeries[monthlySeries.length - 1].monthIndex}` : 'T11';
  const periodLabel =
    monthlySeries.length === 1
      ? `Tháng ${monthlySeries[0].monthIndex}`
      : monthlySeries.length > 1
        ? `${monthlySeries[0].monthLabel}–${monthlySeries[monthlySeries.length - 1].monthLabel}`
        : 'Jan–Nov';

  return (
    <div className="space-y-6">
      {vm.monthlyFilterNote && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          {vm.monthlyFilterNote}
        </div>
      )}
      {/* KPI Header Strip (matches Page 3 Top Cards + Page 4 Bottom KPI Strip) */}
      <div ref={kpiStripRef} className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Avg. Turnover ({periodLabel})</div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span
              className={`font-mono tabular-nums text-2xl font-bold ${
                isAvgHealthy ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {totals.avgTurnoverPct.toFixed(1)}%
            </span>
            {isAvgHealthy ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {isAvgHealthy ? 'Đạt chuẩn KPI xưởng' : 'Vượt ngưỡng cho phép'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">KPI Target</div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="font-mono tabular-nums text-2xl font-bold text-slate-900">
              {totals.kpiTargetPct.toFixed(1)}%
            </span>
            <Target className="w-5 h-5 text-teal-700 shrink-0" />
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Mục tiêu tháng / năm</div>
        </div>

        <div className="bg-slate-900 text-white rounded-xl p-4">
          <div className="text-xs text-slate-400 font-medium">Budget Manpower</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold">
            {totals.latestBudget.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Người (Định mức)</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Actual Manpower</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {totals.latestActual.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Người (Hiện diện {latestMonthLabel})</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Chênh lệch (Act - Budget)</div>
          <div
            className={`mt-1.5 font-mono tabular-nums text-2xl font-bold ${
              totals.latestDiff < 0 ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {totals.latestDiff > 0 ? `+${totals.latestDiff}` : totals.latestDiff}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {totals.latestDiff < 0 ? 'Thiếu so với Budget' : 'Đủ / Vượt Budget'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Sản lượng {latestMonthLabel}</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-emerald-700">
            {totals.latestProduction.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Tấn / tháng</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Utilization</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-teal-800">
            {totals.latestUtilization}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Hiệu suất sử dụng nhân lực</div>
        </div>
      </div>

      {/* Main Charts Row (PDF Page 3) */}
      <div ref={turnoverChartsRef} className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Monthly Turnover Trend vs KPI */}
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Xu hướng nhân lực &amp; Tỷ lệ nghỉ việc theo tháng (Jan – Nov)
              </h3>
              <p className="text-xs text-slate-500">
                So sánh số lượng nhân sự (Manpower), số người nghỉ (Quit job) và % Turnover so với KPI {totals.kpiTargetPct}%
              </p>
            </div>
            {internCallout && (
              <div className="text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-1.5">
                Lưu ý T{internCallout.monthIndex}: {internCallout.note}
              </div>
            )}
          </div>

          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlySeries} margin={{ top: 20, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  label={{ value: 'Man', angle: -90, position: 'insideLeft', style: { fontSize: 11, fill: '#64748B' } }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 12]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  label={{ value: '% Turnover', angle: 90, position: 'insideRight', style: { fontSize: 11, fill: '#64748B' } }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #CBD5E1',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  yAxisId="left"
                  dataKey="manpowerActual"
                  name="Manpower"
                  fill="#0F4C5C"
                  radius={[4, 4, 0, 0]}
                  barSize={24}
                  isAnimationActive={false}
                >
                  <LabelList dataKey="manpowerActual" position="top" style={{ fontSize: 10, fill: '#0F172A', fontWeight: 600 }} />
                </Bar>
                <Bar
                  yAxisId="left"
                  dataKey="quitJob"
                  name="Quit job"
                  fill="#94D2BD"
                  radius={[4, 4, 0, 0]}
                  barSize={16}
                  isAnimationActive={false}
                >
                  <LabelList dataKey="quitJob" position="top" style={{ fontSize: 10, fill: '#0F766E' }} />
                </Bar>
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="turnoverPct"
                  name="% Turn Over"
                  stroke="#0284C7"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#FFFFFF', stroke: '#0284C7', strokeWidth: 2 }}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="turnoverPct"
                    position="top"
                    formatter={(v: unknown) => `${v}%`}
                    style={{ fontSize: 10, fill: '#DC2626', fontWeight: 700 }}
                  />
                </Line>
                <ReferenceLine
                  yAxisId="right"
                  y={totals.kpiTargetPct}
                  stroke="#DC2626"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                  label={{
                    value: `KPI ${totals.kpiTargetPct}%`,
                    position: 'insideTopRight',
                    fill: '#DC2626',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Turnover Rate by Production Area (%) */}
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-slate-900">
              Tỷ lệ nghỉ theo khu vực (T11, %)
            </h3>
            <p className="text-xs text-slate-500">
              Nhấn vào cột khu vực để lọc · Màu đỏ vượt KPI {totals.kpiTargetPct}%
            </p>
          </div>

          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sortedAreaTurnover}
                layout="vertical"
                margin={{ top: 4, right: 36, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  domain={[0, (max: number) => Math.max(10, Math.ceil(max + 1))]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  type="category"
                  dataKey="areaLabel"
                  width={122}
                  tick={{ fontSize: 11, fill: '#0F172A', fontWeight: 600 }}
                />
                <Tooltip
                  formatter={(value: unknown) => [`${value}%`, 'Turnover T11']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 12 }}
                />
                <ReferenceLine x={totals.kpiTargetPct} stroke="#DC2626" strokeDasharray="4 4" />
                <Bar
                  dataKey="turnoverRateNov"
                  name="% Turnover"
                  radius={[0, 4, 4, 0]}
                  barSize={20}
                  isAnimationActive={false}
                  onClick={(data) => {
                    const code = (data as unknown as { areaCode?: AreaCode }).areaCode;
                    if (code) onSelectArea(vm.areaFilter === code ? 'ALL' : code);
                  }}
                  className="cursor-pointer"
                >
                  {sortedAreaTurnover.map((entry) => {
                    const over = entry.turnoverRateNov > totals.kpiTargetPct;
                    const selected = vm.areaFilter === entry.areaCode;
                    return (
                      <Cell
                        key={entry.areaCode}
                        fill={over ? '#DC2626' : selected ? '#0D9488' : '#0F172A'}
                      />
                    );
                  })}
                  <LabelList
                    dataKey="turnoverRateNov"
                    position="right"
                    formatter={(v: unknown) => `${v}%`}
                    style={{ fontSize: 11, fontWeight: 700, fill: '#0F172A' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Production Volume & SKU vs Budget Manpower (PDF Page 4 Left) */}
      <section ref={productionChartRef} className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h3 className="font-display text-base font-bold text-slate-900">
            Tương quan Sản lượng (Tấn/tháng), SKU &amp; Nhân lực Thực tế vs Budget
          </h3>
          <p className="text-xs text-slate-500">
            Theo dõi năng suất sản xuất và khoảng cách nhân sự thực tế so với định mức ngân sách
          </p>
        </div>

        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={monthlySeries} margin={{ top: 16, right: 20, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="monthLabel" tick={{ fontSize: 12, fill: '#475569' }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#059669' }} />
              <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                yAxisId="left"
                dataKey="manpowerActual"
                name="Actual Manpower (người)"
                fill="#1E293B"
                radius={[4, 4, 0, 0]}
                barSize={26}
                isAnimationActive={false}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="manpowerBudget"
                name="Budget Manpower (người)"
                stroke="#EAB308"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="productionTon"
                name="Production (Tấn/tháng)"
                stroke="#16A34A"
                strokeWidth={2.5}
                strokeDasharray="5 3"
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="skuCount"
                name="SKU / tháng"
                stroke="#2563EB"
                strokeWidth={2}
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
};
