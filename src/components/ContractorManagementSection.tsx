import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarX2, Clock, HardHat, RotateCcw, UserCheck, UserMinus, Users } from 'lucide-react';
import type { DashboardViewModel } from '../utils/aggregation';

interface ContractorManagementSectionProps {
  vm: DashboardViewModel;
  onResetDateFilter?: () => void;
}

export const ContractorManagementSection: React.FC<ContractorManagementSectionProps> = ({
  vm,
  onResetDateFilter,
}) => {
  const { contractor, plantFilter } = vm;
  const showFpp1 = plantFilter === 'ALL' || plantFilter === 'FPP1';
  const showFpp2 = plantFilter === 'ALL' || plantFilter === 'FPP2';

  const hasAnyData = contractor.days.length > 0 || contractor.cpRows.length > 0;

  const chartData = contractor.days.map((d) => ({
    date: d.date.slice(0, 5),
    fullDate: d.date,
    ndpFpp1: d.ndpFpp1People,
    taFpp1: d.taFpp1People,
    taFpp2: d.taFpp2People,
    totalOt: d.filteredTotalOt,
    totalPeople: d.filteredTotalPeople,
    ndpFpp1OtPerPerson: d.ndpFpp1OtPerPerson,
    taFpp1OtPerPerson: d.taFpp1OtPerPerson,
    taFpp2OtPerPerson: d.taFpp2OtPerPerson,
    overallOtPerPerson: d.filteredOtPerPerson,
  }));

  const vendorComparisonData = contractor.vendorPerformance.map((v) => ({
    name: v.vendorName.replace(' – ', '\n'),
    shortName: v.vendorName,
    totalPeopleShifts: v.totalPeopleShifts,
    totalOtHours: v.totalOtHours,
    otPerPerson: v.otPerPerson,
    dayPeopleShifts: v.dayPeopleShifts,
    nightPeopleShifts: v.nightPeopleShifts,
    daySharePct: v.daySharePct,
    nightSharePct: v.nightSharePct,
    stabilityPct: v.stabilityPct,
    avgActiveDayPeople: v.avgActiveDayPeople,
  }));

  const cpEvaluationData = [
    ...(showFpp1
      ? [
          {
            plantLabel: 'Further 1 (FPP1)',
            recruited: contractor.cpRecruitedFpp1,
            retained: contractor.cpNetFpp1,
            resign: contractor.cpResignFpp1,
            retentionPct: contractor.cpRetentionRateFpp1,
          },
        ]
      : []),
    ...(showFpp2
      ? [
          {
            plantLabel: 'Further 2 (FPP2)',
            recruited: contractor.cpRecruitedFpp2,
            retained: contractor.cpNetFpp2,
            resign: contractor.cpResignFpp2,
            retentionPct: contractor.cpRetentionRateFpp2,
          },
        ]
      : []),
  ];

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
              Theo dõi nhân công ca Ngày/Đêm, giờ OT, hiệu quả vận hành của Nhân Đức Phát (FPP1), Thiên Ân (FPP1 &amp; FPP2) và tuyển dụng CP
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
            <span>Kỳ lọc: <strong className="text-slate-900">{vm.dateFilterLabel}</strong></span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>Ngày gần nhất: <strong className="text-slate-900">{contractor.latestDate || '-'}</strong></span>
          </div>
        </div>

        {!hasAnyData ? (
          <div className="border border-slate-200 rounded-xl p-8 text-center bg-slate-50 space-y-3">
            <CalendarX2 className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="font-display font-semibold text-sm text-slate-900">
              Không có dữ liệu nhà thầu trong khoảng thời gian đã chọn
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Bộ lọc hiện tại ({vm.dateFilterLabel}) không khớp với ngày chấm công nhà thầu hoặc tuyển dụng CP nào.
            </p>
            {onResetDateFilter && (
              <button
                type="button"
                onClick={onResetDateFilter}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Đặt lại bộ lọc ngày
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Tổng người nhà thầu ({contractor.latestDate || '-'})</span>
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
                TB kỳ ({contractor.days.length} ngày): <strong className="text-slate-700 font-mono">{contractor.avgDailyPeople}</strong> người/ngày
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 bg-amber-50/70">
              <div className="flex items-center justify-between text-xs text-amber-900 font-medium">
                <span>Tổng giờ OT ({contractor.latestDate || '-'})</span>
                <Clock className="w-4 h-4 text-amber-700" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-amber-900">
                {contractor.latestTotalOt.toLocaleString()} giờ
              </div>
              <div className="mt-1 text-[11px] text-amber-900/80">
                {showFpp1 ? `NĐP FPP1: ${contractor.latestNdpFpp1Ot}g · T.Ân FPP1: ${contractor.latestTaFpp1Ot}g` : ''}
                {showFpp1 && showFpp2 ? ' · ' : ''}
                {showFpp2 ? `T.Ân FPP2: ${contractor.latestTaFpp2Ot}g` : ''}
              </div>
              <div className="mt-0.5 text-[11px] text-amber-800">
                Lũy kế: <strong className="font-mono">{contractor.totalOtHours.toLocaleString()}g</strong> · OT TB: <strong className="font-mono">{contractor.overallOtPerPerson}g/người</strong>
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
              <div className="mt-0.5 text-[11px] text-emerald-800">
                Giữ lại thực nhận: <strong className="font-mono">{contractor.cpNetTotal}</strong> ({contractor.cpRetentionRateTotal}%)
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
              <div className="mt-0.5 text-[11px] text-rose-800">
                Tỷ lệ nghỉ CP: <strong className="font-mono">
                  {contractor.cpRecruitedTotal > 0
                    ? ((contractor.cpResignTotal / contractor.cpRecruitedTotal) * 100).toFixed(1)
                    : '0.0'}%
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>

      {hasAnyData && (
        <>
          {/* Chart 1: Stacked Bar Contractor Headcount + OT Hours Line */}
          {contractor.days.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="mb-4">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Biến động số lượng nhân công nhà thầu &amp; Tổng giờ OT theo ngày
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Đơn vị trục trái: Số người (ca Ngày + Đêm) · Trục phải: Tổng giờ tăng ca (OT)
                </p>
              </div>

              <div className="h-[310px] w-full">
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
          )}

          {/* Contractor Efficiency & Performance Evaluation Charts */}
          {contractor.days.length > 0 && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Chart 2A: Vendor Comparison (Total People-Shifts vs Total OT vs OT/Person) */}
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="mb-4">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Đánh giá quy mô &amp; cường độ OT theo từng Nhà thầu
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      So sánh Tổng lượt người, Tổng giờ OT (trục trái) và OT bình quân / người (trục phải)
                    </p>
                  </div>
                  <div className="h-[290px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={vendorComparisonData}
                        margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#334155' }} />
                        <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fontSize: 11, fill: '#DC2626' }}
                          unit="g"
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0F172A',
                            borderColor: '#1E293B',
                            borderRadius: '8px',
                            color: '#F8FAFC',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                        <Bar
                          yAxisId="left"
                          dataKey="totalPeopleShifts"
                          name="Tổng lượt người"
                          fill="#0F766E"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          yAxisId="left"
                          dataKey="totalOtHours"
                          name="Tổng giờ OT"
                          fill="#F59E0B"
                          radius={[4, 4, 0, 0]}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="otPerPerson"
                          name="OT TB / người (giờ)"
                          stroke="#DC2626"
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: '#DC2626' }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart 2B: Daily OT per Worker Intensity Trend by Vendor */}
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="mb-4">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Cường độ tăng ca bình quân (Giờ OT / Người) theo ngày
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Phát hiện ngày cao điểm tăng ca và mức phân bổ giờ OT giữa 3 nhóm nhà thầu
                    </p>
                  </div>
                  <div className="h-[290px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="g" />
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
                          <Line
                            type="monotone"
                            dataKey="ndpFpp1OtPerPerson"
                            name="NĐP – FPP1 (g/người)"
                            stroke="#0284C7"
                            strokeWidth={2.2}
                            dot={{ r: 3 }}
                          />
                        )}
                        {showFpp1 && (
                          <Line
                            type="monotone"
                            dataKey="taFpp1OtPerPerson"
                            name="Thiên Ân – FPP1 (g/người)"
                            stroke="#0F766E"
                            strokeWidth={2.2}
                            dot={{ r: 3 }}
                          />
                        )}
                        {showFpp2 && (
                          <Line
                            type="monotone"
                            dataKey="taFpp2OtPerPerson"
                            name="Thiên Ân – FPP2 (g/người)"
                            stroke="#1D4ED8"
                            strokeWidth={2.2}
                            dot={{ r: 3 }}
                          />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Chart 2C: Day Shift vs Night Shift Structure + Stability */}
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="mb-4">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Cơ cấu cung ứng Ca Ngày vs Ca Đêm theo Nhà thầu
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tổng lượt người làm việc phân theo ca Ngày và ca Đêm trong kỳ đang lọc
                    </p>
                  </div>
                  <div className="h-[270px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={vendorComparisonData}
                        margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#334155' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0F172A',
                            borderColor: '#1E293B',
                            borderRadius: '8px',
                            color: '#F8FAFC',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                        <Bar
                          dataKey="dayPeopleShifts"
                          stackId="shift"
                          name="Ca Ngày (Lượt người)"
                          fill="#0EA5E9"
                          radius={[0, 0, 0, 0]}
                        />
                        <Bar
                          dataKey="nightPeopleShifts"
                          stackId="shift"
                          name="Ca Đêm (Lượt người)"
                          fill="#1E293B"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart 2D: CP Recruitment & Retention Efficiency */}
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        Hiệu quả tuyển dụng &amp; giữ chân nhân sự CP
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Đối chiếu Tuyển mới (Recruited), Thực giữ lại (Net) và Nghỉ việc (Resign)
                      </p>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-emerald-800">
                      Tỷ lệ giữ chân chung: <strong>{contractor.cpRetentionRateTotal}%</strong>
                    </div>
                  </div>
                  {contractor.cpRows.length === 0 ? (
                    <div className="h-[270px] flex items-center justify-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
                      Không có bản ghi tuyển dụng CP trong khoảng ngày đang lọc
                    </div>
                  ) : (
                    <div className="h-[270px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={cpEvaluationData}
                          margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                          <XAxis dataKey="plantLabel" tick={{ fontSize: 11, fill: '#334155' }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0F172A',
                              borderColor: '#1E293B',
                              borderRadius: '8px',
                              color: '#F8FAFC',
                              fontSize: '12px',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                          <Bar dataKey="recruited" name="Tuyển mới (CP)" fill="#0284C7" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="retained" name="Thực giữ lại (Net)" fill="#16A34A" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="resign" name="Nghỉ / Không đến" fill="#DC2626" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* Exact Contractor Performance Summary Table */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Bảng chỉ số đánh giá hiệu quả từng Nhà thầu ({contractor.days.length} ngày)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Số liệu tính trực tiếp 100% từ dữ liệu chấm công &amp; tăng ca trong khoảng thời gian đang lọc
                  </p>
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-slate-900 text-white">
                      <tr>
                        <th className="py-2.5 px-3 text-left font-semibold whitespace-nowrap">Nhà thầu</th>
                        <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">Tổng lượt người</th>
                        <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">Tỷ trọng NL (%)</th>
                        <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">TB ngày chính</th>
                        <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">Min – Max ngày</th>
                        <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">Độ ổn định (%)</th>
                        <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">Ca Ngày / Ca Đêm</th>
                        <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">Tổng giờ OT</th>
                        <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">OT TB / người</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                      {contractor.vendorPerformance.map((v) => (
                        <tr key={v.vendorKey} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 text-left font-sans font-semibold text-slate-900 whitespace-nowrap">
                            {v.vendorName}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                            {v.totalPeopleShifts.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-700">
                            {v.peopleSharePct.toFixed(1)}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-teal-800">
                            {v.avgActiveDayPeople} ng ({v.activeDays}n)
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600">
                            {v.minActiveDayPeople} – {v.maxActiveDayPeople}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">
                            {v.stabilityPct.toFixed(1)}%
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-700 whitespace-nowrap">
                            {v.daySharePct.toFixed(1)}% / {v.nightSharePct.toFixed(1)}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-amber-900">
                            {v.totalOtHours.toLocaleString()}g ({v.otSharePct.toFixed(1)}%)
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                            {v.otPerPerson.toFixed(2)}g
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-slate-500">
                  Ghi chú công thức: TB ngày chính &amp; Độ ổn định = 100% × (1 − Độ lệch chuẩn / Trung bình) tính trên các ngày sản xuất chính (&gt; 10 người/ngày, loại trừ ngày trực bảo trì cuối tuần); OT TB / người = Tổng giờ OT / Tổng lượt người.
                </p>
              </div>
            </div>
          )}

          {/* Detailed Table 1: Grouped Header Contractor Daily Table */}
          {contractor.days.length > 0 && (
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
          )}

          {/* Detailed Table 2: Further 1 & Further 2 CP Recruitment & Resign */}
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
                  <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 font-display font-bold text-sm text-slate-900 flex items-center justify-between">
                    <span>Further 1 (FPP1)</span>
                    <span className="font-mono tabular-nums text-xs text-emerald-800">
                      Giữ chân: {contractor.cpRetentionRateFpp1}%
                    </span>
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
                      {fpp1CpRows.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-3 px-3 text-center text-slate-500 font-sans">
                            Không có dữ liệu CP trong kỳ lọc
                          </td>
                        </tr>
                      ) : (
                        fpp1CpRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-2 px-3 text-center border-r border-slate-200">{row.date}</td>
                            <td className="py-2 px-3 text-center border-r border-slate-200 font-semibold text-slate-900">
                              {row.recruitedByCp}
                            </td>
                            <td className="py-2 px-3 text-center font-semibold text-rose-700">
                              {row.resignOrNotComing}
                            </td>
                          </tr>
                        ))
                      )}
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
                  <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 font-display font-bold text-sm text-slate-900 flex items-center justify-between">
                    <span>Further 2 (FPP2)</span>
                    <span className="font-mono tabular-nums text-xs text-emerald-800">
                      Giữ chân: {contractor.cpRetentionRateFpp2}%
                    </span>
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
                      {fpp2CpRows.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-3 px-3 text-center text-slate-500 font-sans">
                            Không có dữ liệu CP trong kỳ lọc
                          </td>
                        </tr>
                      ) : (
                        fpp2CpRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-2 px-3 text-center border-r border-slate-200">{row.date}</td>
                            <td className="py-2 px-3 text-center border-r border-slate-200 font-semibold text-slate-900">
                              {row.recruitedByCp}
                            </td>
                            <td className="py-2 px-3 text-center font-semibold text-rose-700">
                              {row.resignOrNotComing}
                            </td>
                          </tr>
                        ))
                      )}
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
        </>
      )}
    </section>
  );
};
