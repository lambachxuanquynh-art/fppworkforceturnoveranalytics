import React from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock, HardHat, UserCheck, UserMinus, Users } from 'lucide-react';
import type { DashboardViewModel } from '../utils/aggregation';

interface ContractorManagementSectionProps {
  vm: DashboardViewModel;
}

export const ContractorManagementSection: React.FC<ContractorManagementSectionProps> = ({
  vm,
}) => {
  const { contractor, plantFilter } = vm;
  const showFpp1 = plantFilter === 'ALL' || plantFilter === 'FPP1';
  const showFpp2 = plantFilter === 'ALL' || plantFilter === 'FPP2';

  const chartData = contractor.days.map((d) => ({
    date: d.date.slice(0, 5),
    fullDate: d.date,
    ndpFpp1: d.ndpFpp1People,
    taFpp1: d.taFpp1People,
    taFpp2: d.taFpp2People,
    totalOt: d.filteredTotalOt,
    totalPeople: d.filteredTotalPeople,
  }));

  const fpp1CpRows = contractor.cpRows.filter((r) => r.plant === 'FPP1');
  const fpp2CpRows = contractor.cpRows.filter((r) => r.plant === 'FPP2');

  return (
    <section className="space-y-6">
      {/* Header & Top 4 KPI Cards */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-slate-900 font-display font-bold text-lg">
              <HardHat className="w-5 h-5 text-amber-600" />
              Quản lý nhà thầu &amp; Tuyển dụng CP theo ngày
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Theo dõi nhân công ca Ngày/Đêm và giờ OT của Nhân Đức Phát (FPP1), Thiên Ân (FPP1 &amp; FPP2) và tỷ lệ tuyển dụng/nghỉ CP (Further 1 &amp; Further 2)
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
            Ngày gần nhất: <strong className="text-slate-900">{contractor.latestDate || '-'}</strong>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Tổng người nhà thầu ({contractor.latestDate})</span>
              <Users className="w-4 h-4 text-teal-800" />
            </div>
            <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900">
              {contractor.latestTotalPeople.toLocaleString()}
            </div>
            <div className="mt-1 text-[11px] text-slate-600">
              {showFpp1 ? `NĐP FPP1: ${contractor.latestNdpFpp1People} · Thiên Ân FPP1: ${contractor.latestTaFpp1People}` : ''}
              {showFpp1 && showFpp2 ? ' · ' : ''}
              {showFpp2 ? `Thiên Ân FPP2: ${contractor.latestTaFpp2People}` : ''}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              TB kỳ: <strong className="text-slate-700 font-mono">{contractor.avgDailyPeople}</strong> người/ngày
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-amber-50/70">
            <div className="flex items-center justify-between text-xs text-amber-900 font-medium">
              <span>Tổng giờ OT ({contractor.latestDate})</span>
              <Clock className="w-4 h-4 text-amber-700" />
            </div>
            <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-amber-900">
              {contractor.latestTotalOt.toLocaleString()} giờ
            </div>
            <div className="mt-1 text-[11px] text-amber-900/80">
              {showFpp1 ? `NĐP FPP1: ${contractor.latestNdpFpp1Ot}h · T.Ân FPP1: ${contractor.latestTaFpp1Ot}h` : ''}
              {showFpp1 && showFpp2 ? ' · ' : ''}
              {showFpp2 ? `T.Ân FPP2: ${contractor.latestTaFpp2Ot}h` : ''}
            </div>
            <div className="mt-0.5 text-[11px] text-amber-800">
              Lũy kế ({contractor.days.length} ngày): <strong className="font-mono">{contractor.totalOtHours.toLocaleString()}</strong> giờ OT
            </div>
          </div>

          <div className="border border-emerald-200 rounded-xl p-4 bg-emerald-50/60">
            <div className="flex items-center justify-between text-xs text-emerald-900 font-medium">
              <span>Recruited by CP (Further 1 &amp; 2)</span>
              <UserCheck className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-800">
              {contractor.cpRecruitedTotal.toLocaleString()}
            </div>
            <div className="mt-1 text-[11px] text-emerald-800">
              {showFpp1 ? `Further 1: ${contractor.cpRecruitedFpp1}` : ''}
              {showFpp1 && showFpp2 ? ' · ' : ''}
              {showFpp2 ? `Further 2: ${contractor.cpRecruitedFpp2}` : ''}
            </div>
          </div>

          <div className="border border-rose-200 rounded-xl p-4 bg-rose-50/60">
            <div className="flex items-center justify-between text-xs text-rose-900 font-medium">
              <span>Resign / Not coming to work</span>
              <UserMinus className="w-4 h-4 text-rose-700" />
            </div>
            <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-rose-700">
              {contractor.cpResignTotal.toLocaleString()}
            </div>
            <div className="mt-1 text-[11px] text-rose-800">
              {showFpp1 ? `Further 1: ${contractor.cpResignFpp1}` : ''}
              {showFpp1 && showFpp2 ? ' · ' : ''}
              {showFpp2 ? `Further 2: ${contractor.cpResignFpp2}` : ''}
            </div>
          </div>
        </div>
      </div>

      {/* Chart: Stacked Bar Contractor Headcount + OT Hours Line */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h3 className="font-display text-base font-bold text-slate-900">
            Biến động số lượng nhân công nhà thầu &amp; Tổng giờ OT theo ngày
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Đơn vị trục trái: Số người (ca Ngày + Đêm) · Trục phải: Tổng giờ tăng ca (OT)
          </p>
        </div>

        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 18, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: '#475569' }}
                label={{
                  value: 'Số người',
                  angle: -90,
                  position: 'insideLeft',
                  style: { fontSize: 11, fill: '#64748B' },
                }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11, fill: '#B45309' }}
                label={{
                  value: 'Giờ OT',
                  angle: 90,
                  position: 'insideRight',
                  style: { fontSize: 11, fill: '#B45309' },
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0F172A',
                  borderColor: '#1E293B',
                  borderRadius: '8px',
                  color: '#F8FAFC',
                  fontSize: '12px',
                }}
                labelFormatter={(_, payload) =>
                  payload?.[0]?.payload?.fullDate ? `Ngày ${payload[0].payload.fullDate}` : ''
                }
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              {showFpp1 && (
                <Bar
                  yAxisId="left"
                  dataKey="ndpFpp1"
                  stackId="people"
                  name="Nhân Đức Phát – FPP1"
                  fill="#0284C7"
                  radius={[0, 0, 0, 0]}
                />
              )}
              {showFpp1 && (
                <Bar
                  yAxisId="left"
                  dataKey="taFpp1"
                  stackId="people"
                  name="Thiên Ân – FPP1"
                  fill="#0F766E"
                  radius={showFpp2 ? [0, 0, 0, 0] : [4, 4, 0, 0]}
                />
              )}
              {showFpp2 && (
                <Bar
                  yAxisId="left"
                  dataKey="taFpp2"
                  stackId="people"
                  name="Thiên Ân – FPP2"
                  fill="#1D4ED8"
                  radius={[4, 4, 0, 0]}
                />
              )}
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="totalOt"
                name="Tổng OT (giờ)"
                stroke="#D97706"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#D97706' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Detailed Table 1: Grouped Header Contractor Daily Table (Image 1) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">
            Bảng chi tiết nhân công &amp; giờ OT nhà thầu theo ngày (Ca Ngày / Ca Đêm)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Khớp dữ liệu chấm công &amp; tăng ca hàng ngày của các nhà thầu tại FPP1 và FPP2
          </p>
        </div>

        <div className="overflow-x-auto border border-slate-300 rounded-lg">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th
                  rowSpan={2}
                  className="py-2.5 px-3 text-center font-bold bg-slate-100 text-slate-900 border-b border-r border-slate-300 whitespace-nowrap"
                >
                  NGÀY
                </th>
                {showFpp1 && (
                  <th
                    colSpan={4}
                    className="py-2 px-3 text-center font-bold bg-sky-100 text-slate-900 border-b border-r border-slate-300 whitespace-nowrap"
                  >
                    NHÂN ĐỨC PHÁT – FPP1
                  </th>
                )}
                {showFpp1 && (
                  <th
                    colSpan={4}
                    className="py-2 px-3 text-center font-bold bg-emerald-100 text-slate-900 border-b border-r border-slate-300 whitespace-nowrap"
                  >
                    THIÊN ÂN – FPP1
                  </th>
                )}
                {showFpp2 && (
                  <th
                    colSpan={4}
                    className="py-2 px-3 text-center font-bold bg-indigo-100 text-slate-900 border-b border-r border-slate-300 whitespace-nowrap"
                  >
                    THIÊN ÂN – FPP2
                  </th>
                )}
                <th
                  rowSpan={2}
                  className="py-2.5 px-3 text-center font-bold bg-amber-100 text-slate-900 border-b border-r border-slate-300 whitespace-nowrap"
                >
                  TỔNG
                  <br />
                  NGƯỜI
                </th>
                <th
                  rowSpan={2}
                  className="py-2.5 px-3 text-center font-bold bg-amber-100 text-slate-900 border-b border-slate-300 whitespace-nowrap"
                >
                  TỔNG OT
                  <br />
                  (GIỜ)
                </th>
              </tr>
              <tr className="text-[11px] bg-slate-50 text-slate-700">
                {showFpp1 && (
                  <>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-200 whitespace-nowrap">Ngày (Người)</th>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-200 whitespace-nowrap">Ngày OT</th>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-200 whitespace-nowrap">Đêm (Người)</th>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-300 whitespace-nowrap">Đêm OT</th>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-200 whitespace-nowrap">Ngày (Người)</th>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-200 whitespace-nowrap">Ngày OT</th>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-200 whitespace-nowrap">Đêm (Người)</th>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-300 whitespace-nowrap">Đêm OT</th>
                  </>
                )}
                {showFpp2 && (
                  <>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-200 whitespace-nowrap">Ngày (Người)</th>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-200 whitespace-nowrap">Ngày OT</th>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-200 whitespace-nowrap">Đêm (Người)</th>
                    <th className="py-1.5 px-2 text-right border-b border-r border-slate-300 whitespace-nowrap">Đêm OT</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {contractor.days.map((d) => (
                <tr key={d.date} className="hover:bg-slate-50">
                  <td className="py-2 px-3 text-center font-semibold text-slate-900 border-r border-slate-200 whitespace-nowrap">
                    {d.date}
                  </td>
                  {showFpp1 && (
                    <>
                      <td className="py-2 px-2 text-right border-r border-slate-100">{d.ndpFpp1DayPeople}</td>
                      <td className="py-2 px-2 text-right border-r border-slate-100 text-slate-600">{d.ndpFpp1DayOt}</td>
                      <td className="py-2 px-2 text-right border-r border-slate-100">{d.ndpFpp1NightPeople}</td>
                      <td className="py-2 px-2 text-right border-r border-slate-300 text-slate-600">{d.ndpFpp1NightOt}</td>
                      <td className="py-2 px-2 text-right border-r border-slate-100">{d.taFpp1DayPeople}</td>
                      <td className="py-2 px-2 text-right border-r border-slate-100 text-slate-600">{d.taFpp1DayOt}</td>
                      <td className="py-2 px-2 text-right border-r border-slate-100">{d.taFpp1NightPeople}</td>
                      <td className="py-2 px-2 text-right border-r border-slate-300 text-slate-600">{d.taFpp1NightOt}</td>
                    </>
                  )}
                  {showFpp2 && (
                    <>
                      <td className="py-2 px-2 text-right border-r border-slate-100">{d.taFpp2DayPeople}</td>
                      <td className="py-2 px-2 text-right border-r border-slate-100 text-slate-600">{d.taFpp2DayOt}</td>
                      <td className="py-2 px-2 text-right border-r border-slate-100">{d.taFpp2NightPeople}</td>
                      <td className="py-2 px-2 text-right border-r border-slate-300 text-slate-600">{d.taFpp2NightOt}</td>
                    </>
                  )}
                  <td className="py-2 px-3 text-right font-bold bg-amber-50 text-slate-900 border-r border-slate-200">
                    {d.filteredTotalPeople}
                  </td>
                  <td className="py-2 px-3 text-right font-bold bg-amber-50 text-amber-900">
                    {d.filteredTotalOt}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="font-mono tabular-nums border-t-2 border-slate-900">
              <tr className="bg-slate-900 text-white font-bold">
                <td className="py-2 px-3 text-center font-sans border-r border-slate-700 whitespace-nowrap">
                  Tổng ({contractor.days.length} ngày)
                </td>
                {showFpp1 && (
                  <>
                    <td className="py-2 px-2 text-right border-r border-slate-800">{contractor.columnTotals.ndpFpp1DayPeople.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right border-r border-slate-800 text-sky-200">{contractor.columnTotals.ndpFpp1DayOt.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right border-r border-slate-800">{contractor.columnTotals.ndpFpp1NightPeople.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right border-r border-slate-700 text-sky-200">{contractor.columnTotals.ndpFpp1NightOt.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right border-r border-slate-800">{contractor.columnTotals.taFpp1DayPeople.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right border-r border-slate-800 text-emerald-200">{contractor.columnTotals.taFpp1DayOt.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right border-r border-slate-800">{contractor.columnTotals.taFpp1NightPeople.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right border-r border-slate-700 text-emerald-200">{contractor.columnTotals.taFpp1NightOt.toLocaleString()}</td>
                  </>
                )}
                {showFpp2 && (
                  <>
                    <td className="py-2 px-2 text-right border-r border-slate-800">{contractor.columnTotals.taFpp2DayPeople.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right border-r border-slate-800 text-indigo-200">{contractor.columnTotals.taFpp2DayOt.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right border-r border-slate-800">{contractor.columnTotals.taFpp2NightPeople.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right border-r border-slate-700 text-indigo-200">{contractor.columnTotals.taFpp2NightOt.toLocaleString()}</td>
                  </>
                )}
                <td className="py-2 px-3 text-right bg-amber-300 text-slate-900 border-r border-amber-400">
                  {contractor.totalPeopleShifts.toLocaleString()}
                </td>
                <td className="py-2 px-3 text-right bg-amber-300 text-slate-900">
                  {contractor.totalOtHours.toLocaleString()}
                </td>
              </tr>
              <tr className="bg-slate-100 text-slate-800 font-semibold text-[11px]">
                <td className="py-1.5 px-3 text-center font-sans border-r border-slate-300 whitespace-nowrap">
                  TB / ngày
                </td>
                {showFpp1 && (
                  <>
                    <td className="py-1.5 px-2 text-right border-r border-slate-200">{contractor.days.length ? (contractor.columnTotals.ndpFpp1DayPeople / contractor.days.length).toFixed(1) : '0'}</td>
                    <td className="py-1.5 px-2 text-right border-r border-slate-200">{contractor.days.length ? (contractor.columnTotals.ndpFpp1DayOt / contractor.days.length).toFixed(1) : '0'}</td>
                    <td className="py-1.5 px-2 text-right border-r border-slate-200">{contractor.days.length ? (contractor.columnTotals.ndpFpp1NightPeople / contractor.days.length).toFixed(1) : '0'}</td>
                    <td className="py-1.5 px-2 text-right border-r border-slate-300">{contractor.days.length ? (contractor.columnTotals.ndpFpp1NightOt / contractor.days.length).toFixed(1) : '0'}</td>
                    <td className="py-1.5 px-2 text-right border-r border-slate-200">{contractor.days.length ? (contractor.columnTotals.taFpp1DayPeople / contractor.days.length).toFixed(1) : '0'}</td>
                    <td className="py-1.5 px-2 text-right border-r border-slate-200">{contractor.days.length ? (contractor.columnTotals.taFpp1DayOt / contractor.days.length).toFixed(1) : '0'}</td>
                    <td className="py-1.5 px-2 text-right border-r border-slate-200">{contractor.days.length ? (contractor.columnTotals.taFpp1NightPeople / contractor.days.length).toFixed(1) : '0'}</td>
                    <td className="py-1.5 px-2 text-right border-r border-slate-300">{contractor.days.length ? (contractor.columnTotals.taFpp1NightOt / contractor.days.length).toFixed(1) : '0'}</td>
                  </>
                )}
                {showFpp2 && (
                  <>
                    <td className="py-1.5 px-2 text-right border-r border-slate-200">{contractor.days.length ? (contractor.columnTotals.taFpp2DayPeople / contractor.days.length).toFixed(1) : '0'}</td>
                    <td className="py-1.5 px-2 text-right border-r border-slate-200">{contractor.days.length ? (contractor.columnTotals.taFpp2DayOt / contractor.days.length).toFixed(1) : '0'}</td>
                    <td className="py-1.5 px-2 text-right border-r border-slate-200">{contractor.days.length ? (contractor.columnTotals.taFpp2NightPeople / contractor.days.length).toFixed(1) : '0'}</td>
                    <td className="py-1.5 px-2 text-right border-r border-slate-300">{contractor.days.length ? (contractor.columnTotals.taFpp2NightOt / contractor.days.length).toFixed(1) : '0'}</td>
                  </>
                )}
                <td className="py-1.5 px-3 text-right bg-amber-100 text-slate-900 border-r border-slate-300">
                  {contractor.avgDailyPeople}
                </td>
                <td className="py-1.5 px-3 text-right bg-amber-100 text-amber-900">
                  {contractor.avgDailyOt}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Detailed Table 2: Further 1 & Further 2 CP Recruitment & Resign (Image 2) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">
            Theo dõi tuyển dụng CP &amp; Nghỉ việc (Further 1 &amp; Further 2)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Số lao động do CP tuyển mới (Recruited by CP) và nghỉ / không đến làm việc (Resign / Not coming to work)
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {showFpp1 && (
            <div className="border border-slate-300 rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 font-display font-bold text-sm text-slate-900">
                Further 1 (FPP1)
              </div>
              <table className="w-full text-xs border-collapse">
                <thead className="bg-lime-500 text-slate-900 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 text-center border-b border-r border-slate-300">Date</th>
                    <th className="py-2.5 px-3 text-center border-b border-r border-slate-300">Recruited by CP</th>
                    <th className="py-2.5 px-3 text-center border-b border-slate-300">Resign/Not coming to work</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {fpp1CpRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-center border-r border-slate-200">{row.date}</td>
                      <td className="py-2 px-3 text-center border-r border-slate-200 font-semibold text-slate-900">
                        {row.recruitedByCp}
                      </td>
                      <td className="py-2 px-3 text-center font-semibold text-rose-700">
                        {row.resignOrNotComing}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold">
                    <td className="py-2 px-3 text-center border-r border-slate-200 font-sans">Total</td>
                    <td className="py-2 px-3 text-center border-r border-slate-200 text-emerald-800">
                      {contractor.cpRecruitedFpp1}
                    </td>
                    <td className="py-2 px-3 text-center text-rose-700">
                      {contractor.cpResignFpp1}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {showFpp2 && (
            <div className="border border-slate-300 rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 font-display font-bold text-sm text-slate-900">
                Further 2 (FPP2)
              </div>
              <table className="w-full text-xs border-collapse">
                <thead className="bg-lime-500 text-slate-900 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 text-center border-b border-r border-slate-300">Date</th>
                    <th className="py-2.5 px-3 text-center border-b border-r border-slate-300">Recruited by CP</th>
                    <th className="py-2.5 px-3 text-center border-b border-slate-300">Resign/Not coming to work</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {fpp2CpRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-center border-r border-slate-200">{row.date}</td>
                      <td className="py-2 px-3 text-center border-r border-slate-200 font-semibold text-slate-900">
                        {row.recruitedByCp}
                      </td>
                      <td className="py-2 px-3 text-center font-semibold text-rose-700">
                        {row.resignOrNotComing}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold">
                    <td className="py-2 px-3 text-center border-r border-slate-200 font-sans">Total</td>
                    <td className="py-2 px-3 text-center border-r border-slate-200 text-emerald-800">
                      {contractor.cpRecruitedFpp2}
                    </td>
                    <td className="py-2 px-3 text-center text-rose-700">
                      {contractor.cpResignFpp2}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
