import { DEFAULT_CONTRACTOR_DAILY, DEFAULT_CP_RECRUITMENT } from '../data/defaultWorkforceData';
import {
  DEFAULT_DATE_FILTER,
  type AreaCode,
  type ContractorDailyRow,
  type CpRecruitmentRow,
  type DateFilterState,
  type PlantId,
  type WorkforceDataset,
} from '../types/workforce';

export interface ParsedDateParts {
  day: number;
  month: number;
  year: number;
  iso: string; // YYYY-MM-DD
  display: string; // DD/MM/YYYY
}

export function parseDisplayDate(dateStr: string): ParsedDateParts | null {
  if (!dateStr) return null;
  const s = String(dateStr).trim();
  let d = 0;
  let m = 0;
  let y = 0;
  const dmy = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (dmy) {
    d = Number(dmy[1]);
    m = Number(dmy[2]);
    y = Number(dmy[3]);
  } else {
    const ymd = s.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/);
    if (ymd) {
      y = Number(ymd[1]);
      m = Number(ymd[2]);
      d = Number(ymd[3]);
    }
  }
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const display = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  return { day: d, month: m, year: y, iso, display };
}

export function isDateFilterActive(filter?: DateFilterState): boolean {
  if (!filter) return false;
  return (
    filter.year !== 'ALL' ||
    filter.month !== 'ALL' ||
    filter.day !== 'ALL' ||
    Boolean(filter.dateFrom) ||
    Boolean(filter.dateTo)
  );
}

export function matchesDateFilter(dateStr: string, filter?: DateFilterState): boolean {
  if (!filter || !isDateFilterActive(filter)) return true;
  const p = parseDisplayDate(dateStr);
  if (!p) return false;
  if (filter.year !== 'ALL' && String(p.year) !== filter.year) return false;
  if (filter.month !== 'ALL' && String(p.month) !== filter.month) return false;
  if (filter.day !== 'ALL' && String(p.day) !== filter.day) return false;
  if (filter.dateFrom && p.iso < filter.dateFrom) return false;
  if (filter.dateTo && p.iso > filter.dateTo) return false;
  return true;
}

export function formatDateFilterLabel(filter?: DateFilterState): string {
  if (!filter || !isDateFilterActive(filter)) return 'Tất cả thời gian';
  const parts: string[] = [];
  if (filter.day !== 'ALL') parts.push(`Ngày ${filter.day.padStart(2, '0')}`);
  if (filter.month !== 'ALL') parts.push(`Tháng ${filter.month.padStart(2, '0')}`);
  if (filter.year !== 'ALL') parts.push(`Năm ${filter.year}`);
  if (filter.dateFrom || filter.dateTo) {
    const fmtIso = (iso: string) => {
      const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
    };
    if (filter.dateFrom && filter.dateTo) {
      parts.push(`${fmtIso(filter.dateFrom)} → ${fmtIso(filter.dateTo)}`);
    } else if (filter.dateFrom) {
      parts.push(`Từ ${fmtIso(filter.dateFrom)}`);
    } else if (filter.dateTo) {
      parts.push(`Đến ${fmtIso(filter.dateTo)}`);
    }
  }
  return parts.join(' · ');
}

export function getAvailableDateMetadata(dataset: WorkforceDataset): {
  years: string[];
  months: number[];
  days: number[];
  minIso: string;
  maxIso: string;
} {
  const rawDays =
    dataset.contractorDaily && dataset.contractorDaily.length > 0
      ? dataset.contractorDaily
      : DEFAULT_CONTRACTOR_DAILY ?? [];
  const rawCp =
    dataset.cpRecruitment && dataset.cpRecruitment.length > 0
      ? dataset.cpRecruitment
      : DEFAULT_CP_RECRUITMENT ?? [];

  const yearSet = new Set<string>(['2026']);
  const monthSet = new Set<number>();
  const daySet = new Set<number>();
  const isos: string[] = [];

  for (const r of [...rawDays, ...rawCp]) {
    const p = parseDisplayDate(r.date);
    if (!p) continue;
    yearSet.add(String(p.year));
    monthSet.add(p.month);
    daySet.add(p.day);
    isos.push(p.iso);
  }
  for (const m of dataset.monthlyMetrics) {
    monthSet.add(m.monthIndex);
  }
  isos.sort();

  return {
    years: Array.from(yearSet).sort(),
    months: Array.from(monthSet).sort((a, b) => a - b),
    days: Array.from(daySet).sort((a, b) => a - b),
    minIso: isos[0] ?? '',
    maxIso: isos[isos.length - 1] ?? '',
  };
}

export interface AggregatedZone {
  zoneKey: string;
  areaCode: Exclude<AreaCode, 'ALL'>;
  zoneName: string;
  groupCategory: 'Production' | 'Sanitation' | 'Support';
  staff2024: number;
  worker2024: number;
  staff2025: number;
  worker2025: number;
  staffJun2026: number;
  workerJun2026: number;
  staffNov2026: number;
  workerNov2026: number;
  totalNov2026: number;
}

export interface AggregatedAreaStd {
  areaCode: Exclude<AreaCode, 'ALL'>;
  areaLabel: string;
  actManpower: number;
  stdManpower2027: number;
  diff: number;
  turnoverRateNov: number;
  quitCountNov: number;
}

export interface AggregatedMonthlyPoint {
  monthIndex: number;
  monthLabel: string;
  manpowerActual: number;
  manpowerBudget: number;
  quitJob: number;
  turnoverPct: number;
  turnoverTarget: number;
  productionTon: number;
  skuCount: number;
  utilizationPct: number;
  note: string;
}

export interface AggregatedExitReason {
  reasonEn: string;
  reasonVi: string;
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  total: number;
  pctRate: number;
}

export interface AggregatedContractorDay extends ContractorDailyRow {
  ndpFpp1People: number;
  ndpFpp1Ot: number;
  taFpp1People: number;
  taFpp1Ot: number;
  taFpp2People: number;
  taFpp2Ot: number;
  ndpFpp1OtPerPerson: number;
  taFpp1OtPerPerson: number;
  taFpp2OtPerPerson: number;
  filteredOtPerPerson: number;
  filteredTotalPeople: number;
  filteredTotalOt: number;
}

export interface VendorPerformanceMetric {
  vendorKey: 'NDP_FPP1' | 'TA_FPP1' | 'TA_FPP2';
  vendorName: string;
  plant: 'FPP1' | 'FPP2';
  totalPeopleShifts: number;
  dayPeopleShifts: number;
  nightPeopleShifts: number;
  daySharePct: number;
  nightSharePct: number;
  totalOtHours: number;
  dayOtHours: number;
  nightOtHours: number;
  otPerPerson: number;
  otSharePct: number;
  peopleSharePct: number;
  activeDays: number;
  avgActiveDayPeople: number;
  minActiveDayPeople: number;
  maxActiveDayPeople: number;
  stabilityPct: number;
  latestPeople: number;
  latestOt: number;
}

export interface ContractorSummary {
  days: AggregatedContractorDay[];
  cpRows: CpRecruitmentRow[];
  vendorPerformance: VendorPerformanceMetric[];
  latestDate: string;
  latestTotalPeople: number;
  latestTotalOt: number;
  latestNdpFpp1People: number;
  latestNdpFpp1Ot: number;
  latestTaFpp1People: number;
  latestTaFpp1Ot: number;
  latestTaFpp2People: number;
  latestTaFpp2Ot: number;
  avgDailyPeople: number;
  avgDailyOt: number;
  overallOtPerPerson: number;
  totalPeopleShifts: number;
  totalOtHours: number;
  ndpFpp1TotalPeopleShifts: number;
  taFpp1TotalPeopleShifts: number;
  taFpp2TotalPeopleShifts: number;
  ndpFpp1TotalOt: number;
  taFpp1TotalOt: number;
  taFpp2TotalOt: number;
  columnTotals: {
    ndpFpp1DayPeople: number;
    ndpFpp1DayOt: number;
    ndpFpp1NightPeople: number;
    ndpFpp1NightOt: number;
    taFpp1DayPeople: number;
    taFpp1DayOt: number;
    taFpp1NightPeople: number;
    taFpp1NightOt: number;
    taFpp2DayPeople: number;
    taFpp2DayOt: number;
    taFpp2NightPeople: number;
    taFpp2NightOt: number;
  };
  peakOtDay: { date: string; totalOt: number } | null;
  peakPeopleDay: { date: string; totalPeople: number } | null;
  cpRecruitedFpp1: number;
  cpResignFpp1: number;
  cpNetFpp1: number;
  cpRetentionRateFpp1: number;
  cpRecruitedFpp2: number;
  cpResignFpp2: number;
  cpNetFpp2: number;
  cpRetentionRateFpp2: number;
  cpRecruitedTotal: number;
  cpResignTotal: number;
  cpNetTotal: number;
  cpRetentionRateTotal: number;
}

export interface DashboardViewModel {
  plantFilter: PlantId;
  areaFilter: AreaCode;
  dateFilter: DateFilterState;
  dateFilterLabel: string;
  monthlyFilterNote?: string;
  zones: AggregatedZone[];
  areaStandards: AggregatedAreaStd[];
  monthlySeries: AggregatedMonthlyPoint[];
  exitReasons: AggregatedExitReason[];
  contractor: ContractorSummary;
  totals: {
    worker2024: number;
    worker2025: number;
    workerJun2026: number;
    workerNov2026: number;
    staffNov2026: number;
    totalManpower2024: number;
    totalManpower2025: number;
    totalManpowerJun2026: number;
    totalManpowerNov2026: number;
    volume2024: number;
    volume2025: number;
    volumeJun2026: number;
    volumeNov2026: number;
    actManpowerTotal: number;
    stdManpowerTotal: number;
    diffTotal: number;
    avgTurnoverPct: number;
    kpiTargetPct: number;
    novTurnoverPct: number;
    latestBudget: number;
    latestActual: number;
    latestDiff: number;
    latestProduction: number;
    latestUtilization: number;
    exitGrandTotal: number;
    exitQ1: number;
    exitQ2: number;
    exitQ3: number;
    exitQ4: number;
  };
}

export function buildDashboardViewModel(
  dataset: WorkforceDataset,
  plantFilter: PlantId,
  areaFilter: AreaCode,
  dateFilter: DateFilterState = DEFAULT_DATE_FILTER
): DashboardViewModel {
  const matchPlant = <T extends { plant: 'FPP1' | 'FPP2' }>(row: T) =>
    plantFilter === 'ALL' || row.plant === plantFilter;

  // 1. Floorplan zones (aggregated across FPP1 + FPP2 when plantFilter === 'ALL')
  const plantZones = dataset.floorplanZones.filter(matchPlant);
  const zoneMap = new Map<string, AggregatedZone>();

  for (const z of plantZones) {
    const key = z.zoneName;
    const existing = zoneMap.get(key);
    if (!existing) {
      zoneMap.set(key, {
        zoneKey: key,
        areaCode: z.areaCode,
        zoneName: z.zoneName,
        groupCategory: z.groupCategory,
        staff2024: z.staff2024,
        worker2024: z.worker2024,
        staff2025: z.staff2025,
        worker2025: z.worker2025,
        staffJun2026: z.staffJun2026,
        workerJun2026: z.workerJun2026,
        staffNov2026: z.staffNov2026,
        workerNov2026: z.workerNov2026,
        totalNov2026: z.staffNov2026 + z.workerNov2026,
      });
    } else {
      existing.staff2024 += z.staff2024;
      existing.worker2024 += z.worker2024;
      existing.staff2025 += z.staff2025;
      existing.worker2025 += z.worker2025;
      existing.staffJun2026 += z.staffJun2026;
      existing.workerJun2026 += z.workerJun2026;
      existing.staffNov2026 += z.staffNov2026;
      existing.workerNov2026 += z.workerNov2026;
      existing.totalNov2026 += z.staffNov2026 + z.workerNov2026;
    }
  }

  const allZonesForPlant = Array.from(zoneMap.values());
  const activeZones =
    areaFilter === 'ALL'
      ? allZonesForPlant
      : allZonesForPlant.filter((z) => z.areaCode === areaFilter);

  const worker2024 = activeZones.reduce((s, z) => s + z.worker2024, 0);
  const staff2024 = activeZones.reduce((s, z) => s + z.staff2024, 0);
  const worker2025 = activeZones.reduce((s, z) => s + z.worker2025, 0);
  const staff2025 = activeZones.reduce((s, z) => s + z.staff2025, 0);
  const workerJun2026 = activeZones.reduce((s, z) => s + z.workerJun2026, 0);
  const staffJun2026 = activeZones.reduce((s, z) => s + z.staffJun2026, 0);
  const workerNov2026 = activeZones.reduce((s, z) => s + z.workerNov2026, 0);
  const staffNov2026 = activeZones.reduce((s, z) => s + z.staffNov2026, 0);

  // 2. Area STD vs Actual
  const stdRows = dataset.areaStandards.filter(matchPlant);
  const stdMap = new Map<
    Exclude<AreaCode, 'ALL'>,
    {
      areaCode: Exclude<AreaCode, 'ALL'>;
      areaLabel: string;
      actManpower: number;
      stdManpower2027: number;
      quitCountNov: number;
      weightedTurnoverSum: number;
    }
  >();

  for (const row of stdRows) {
    const cur = stdMap.get(row.areaCode);
    if (!cur) {
      stdMap.set(row.areaCode, {
        areaCode: row.areaCode,
        areaLabel: row.areaLabel,
        actManpower: row.actManpower,
        stdManpower2027: row.stdManpower2027,
        quitCountNov: row.quitCountNov,
        weightedTurnoverSum: row.turnoverRateNov * row.actManpower,
      });
    } else {
      cur.actManpower += row.actManpower;
      cur.stdManpower2027 += row.stdManpower2027;
      cur.quitCountNov += row.quitCountNov;
      cur.weightedTurnoverSum += row.turnoverRateNov * row.actManpower;
    }
  }

  const allAreaStandards: AggregatedAreaStd[] = Array.from(stdMap.values()).map((a) => ({
    areaCode: a.areaCode,
    areaLabel: a.areaLabel,
    actManpower: a.actManpower,
    stdManpower2027: a.stdManpower2027,
    diff: a.actManpower - a.stdManpower2027,
    turnoverRateNov:
      a.actManpower > 0 ? Number((a.weightedTurnoverSum / a.actManpower).toFixed(1)) : 0,
    quitCountNov: a.quitCountNov,
  }));

  const filteredAreaStandards =
    areaFilter === 'ALL'
      ? allAreaStandards
      : allAreaStandards.filter((a) => a.areaCode === areaFilter);

  const actManpowerTotal = filteredAreaStandards.reduce((s, a) => s + a.actManpower, 0);
  const stdManpowerTotal = filteredAreaStandards.reduce((s, a) => s + a.stdManpower2027, 0);
  const diffTotal = actManpowerTotal - stdManpowerTotal;

  // Area proportion factor when filtering monthly series by specific area
  const totalPlantAct = allAreaStandards.reduce((s, a) => s + a.actManpower, 0);
  const areaShareRatio =
    areaFilter === 'ALL' || totalPlantAct === 0
      ? 1
      : Math.max(0.02, actManpowerTotal / totalPlantAct);
  const selectedAreaTurnoverNov =
    filteredAreaStandards.length === 1 ? filteredAreaStandards[0].turnoverRateNov : null;

  // 3. Monthly series (respects month / dateFrom / dateTo filter when months 1..11 are matched)
  const allPlantMonthlyRows = dataset.monthlyMetrics.filter(matchPlant);
  let monthlyFilterNote: string | undefined;
  let monthlyRows = allPlantMonthlyRows;

  if (dateFilter.month !== 'ALL') {
    const mNum = Number(dateFilter.month);
    const matched = allPlantMonthlyRows.filter((m) => m.monthIndex === mNum);
    if (matched.length > 0) {
      monthlyRows = matched;
    } else {
      monthlyFilterNote = `Chưa có dữ liệu Turnover tháng ${dateFilter.month.padStart(2, '0')} — đang hiển thị cả kỳ Jan–Nov`;
    }
  } else if (dateFilter.dateFrom || dateFilter.dateTo) {
    const startMonth = dateFilter.dateFrom ? Number(dateFilter.dateFrom.slice(5, 7)) : 1;
    const endMonth = dateFilter.dateTo ? Number(dateFilter.dateTo.slice(5, 7)) : 12;
    const startYear = dateFilter.dateFrom ? Number(dateFilter.dateFrom.slice(0, 4)) : 2026;
    const endYear = dateFilter.dateTo ? Number(dateFilter.dateTo.slice(0, 4)) : 2026;

    if (startYear <= 2026 && endYear >= 2026) {
      const lowM = startYear < 2026 ? 1 : startMonth;
      const highM = endYear > 2026 ? 12 : endMonth;
      const matched = allPlantMonthlyRows.filter(
        (m) => m.monthIndex >= lowM && m.monthIndex <= highM
      );
      if (matched.length > 0) {
        monthlyRows = matched;
      } else {
        monthlyFilterNote = 'Khoảng ngày chọn nằm ngoài kỳ Turnover Jan–Nov — đang hiển thị Jan–Nov';
      }
    }
  }

  const monthMap = new Map<
    number,
    {
      monthIndex: number;
      monthLabel: string;
      manpowerActual: number;
      manpowerBudget: number;
      quitJob: number;
      turnoverTargetSum: number;
      productionTon: number;
      skuCount: number;
      utilizationSum: number;
      count: number;
      notes: string[];
    }
  >();

  for (const m of monthlyRows) {
    const cur = monthMap.get(m.monthIndex);
    if (!cur) {
      monthMap.set(m.monthIndex, {
        monthIndex: m.monthIndex,
        monthLabel: m.monthLabel,
        manpowerActual: m.manpowerActual,
        manpowerBudget: m.manpowerBudget,
        quitJob: m.quitJob,
        turnoverTargetSum: m.turnoverTarget,
        productionTon: m.productionTon,
        skuCount: m.skuCount,
        utilizationSum: m.utilizationPct,
        count: 1,
        notes: m.note ? [m.note] : [],
      });
    } else {
      cur.manpowerActual += m.manpowerActual;
      cur.manpowerBudget += m.manpowerBudget;
      cur.quitJob += m.quitJob;
      cur.turnoverTargetSum += m.turnoverTarget;
      cur.productionTon += m.productionTon;
      cur.skuCount = Math.max(cur.skuCount, m.skuCount);
      cur.utilizationSum += m.utilizationPct;
      cur.count += 1;
      if (m.note && !cur.notes.includes(m.note)) cur.notes.push(m.note);
    }
  }

  const monthlySeries: AggregatedMonthlyPoint[] = Array.from(monthMap.values())
    .sort((a, b) => a.monthIndex - b.monthIndex)
    .map((m) => {
      const scaledMan =
        areaFilter === 'ALL' ? m.manpowerActual : Math.round(m.manpowerActual * areaShareRatio);
      const scaledBudget =
        areaFilter === 'ALL' ? m.manpowerBudget : Math.round(m.manpowerBudget * areaShareRatio);
      const baseTurnover = m.manpowerActual > 0 ? (m.quitJob / m.manpowerActual) * 100 : 0;
      const adjustedQuit =
        areaFilter === 'ALL'
          ? m.quitJob
          : Math.max(
              0,
              Math.round(
                m.quitJob *
                  areaShareRatio *
                  (selectedAreaTurnoverNov !== null ? Math.max(0.3, selectedAreaTurnoverNov / 3.2) : 1)
              )
            );
      const turnoverPct =
        areaFilter === 'ALL'
          ? Number(baseTurnover.toFixed(1))
          : Number((scaledMan > 0 ? (adjustedQuit / scaledMan) * 100 : 0).toFixed(1));

      return {
        monthIndex: m.monthIndex,
        monthLabel: m.monthLabel,
        manpowerActual: scaledMan,
        manpowerBudget: scaledBudget,
        quitJob: adjustedQuit,
        turnoverPct,
        turnoverTarget: Number((m.turnoverTargetSum / m.count).toFixed(1)),
        productionTon: m.productionTon,
        skuCount: m.skuCount,
        utilizationPct: Math.round(m.utilizationSum / m.count),
        note: m.notes.join(' · '),
      };
    });

  const avgTurnoverPct =
    monthlySeries.length > 0
      ? Number(
          (
            monthlySeries.reduce((s, p) => s + p.turnoverPct, 0) / monthlySeries.length
          ).toFixed(1)
        )
      : 0;
  const kpiTargetPct = monthlySeries[0]?.turnoverTarget ?? 5.0;
  const latestMonth = monthlySeries[monthlySeries.length - 1];

  // 4. Volume summary
  const plantVolumes = dataset.volumeSummary.filter(matchPlant);
  const volume2024 = plantVolumes.reduce((s, v) => s + v.volume2024, 0);
  const volume2025 = plantVolumes.reduce((s, v) => s + v.volume2025, 0);
  const volumeJun2026 = plantVolumes.reduce((s, v) => s + v.volumeJun2026, 0);
  const volumeNov2026 = plantVolumes.reduce((s, v) => s + v.volumeNov2026, 0);

  // 5. Exit reasons
  const exitRows = dataset.exitReasons.filter(matchPlant);
  const exitMap = new Map<
    string,
    { reasonEn: string; reasonVi: string; q1: number; q2: number; q3: number; q4: number }
  >();
  for (const r of exitRows) {
    const cur = exitMap.get(r.reasonEn);
    const scale = areaFilter === 'ALL' ? 1 : areaShareRatio;
    const q1 = Math.round(r.q1 * scale);
    const q2 = Math.round(r.q2 * scale);
    const q3 = Math.round(r.q3 * scale);
    const q4 = Math.round(r.q4 * scale);
    if (!cur) {
      exitMap.set(r.reasonEn, {
        reasonEn: r.reasonEn,
        reasonVi: r.reasonVi,
        q1,
        q2,
        q3,
        q4,
      });
    } else {
      cur.q1 += q1;
      cur.q2 += q2;
      cur.q3 += q3;
      cur.q4 += q4;
    }
  }

  const exitEntries = Array.from(exitMap.values()).map((e) => ({
    ...e,
    total: e.q1 + e.q2 + e.q3 + e.q4,
  }));
  const exitGrandTotal = exitEntries.reduce((s, e) => s + e.total, 0);
  const exitReasons: AggregatedExitReason[] = exitEntries.map((e) => ({
    ...e,
    pctRate: exitGrandTotal > 0 ? Math.round((e.total / exitGrandTotal) * 100) : 0,
  }));

  // 6. Contractor Daily Attendance & OT + CP Recruitment (filtered by Date/Month/Year & sorted chronologically)
  const rawContractorDaysAll =
    dataset.contractorDaily && dataset.contractorDaily.length > 0
      ? dataset.contractorDaily
      : DEFAULT_CONTRACTOR_DAILY ?? [];
  const rawCpRowsAll =
    dataset.cpRecruitment && dataset.cpRecruitment.length > 0
      ? dataset.cpRecruitment
      : DEFAULT_CP_RECRUITMENT ?? [];

  const rawContractorDays = rawContractorDaysAll
    .filter((d) => matchesDateFilter(d.date, dateFilter))
    .slice()
    .sort((a, b) => {
      const pa = parseDisplayDate(a.date);
      const pb = parseDisplayDate(b.date);
      if (pa && pb) return pa.iso.localeCompare(pb.iso);
      return 0;
    });

  const rawCpRows = rawCpRowsAll
    .filter((r) => matchesDateFilter(r.date, dateFilter))
    .slice()
    .sort((a, b) => {
      const pa = parseDisplayDate(a.date);
      const pb = parseDisplayDate(b.date);
      if (pa && pb) return pa.iso.localeCompare(pb.iso);
      return 0;
    });

  const includeFpp1 = plantFilter === 'ALL' || plantFilter === 'FPP1';
  const includeFpp2 = plantFilter === 'ALL' || plantFilter === 'FPP2';

  const contractorDays: AggregatedContractorDay[] = rawContractorDays.map((d) => {
    const ndpFpp1People = d.ndpFpp1DayPeople + d.ndpFpp1NightPeople;
    const ndpFpp1Ot = Number((d.ndpFpp1DayOt + d.ndpFpp1NightOt).toFixed(1));
    const taFpp1People = d.taFpp1DayPeople + d.taFpp1NightPeople;
    const taFpp1Ot = Number((d.taFpp1DayOt + d.taFpp1NightOt).toFixed(1));
    const taFpp2People = d.taFpp2DayPeople + d.taFpp2NightPeople;
    const taFpp2Ot = Number((d.taFpp2DayOt + d.taFpp2NightOt).toFixed(1));

    const filteredTotalPeople =
      (includeFpp1 ? ndpFpp1People + taFpp1People : 0) + (includeFpp2 ? taFpp2People : 0);
    const filteredTotalOt = Number(
      ((includeFpp1 ? ndpFpp1Ot + taFpp1Ot : 0) + (includeFpp2 ? taFpp2Ot : 0)).toFixed(1)
    );

    return {
      ...d,
      ndpFpp1People,
      ndpFpp1Ot,
      taFpp1People,
      taFpp1Ot,
      taFpp2People,
      taFpp2Ot,
      ndpFpp1OtPerPerson: ndpFpp1People > 0 ? Number((ndpFpp1Ot / ndpFpp1People).toFixed(2)) : 0,
      taFpp1OtPerPerson: taFpp1People > 0 ? Number((taFpp1Ot / taFpp1People).toFixed(2)) : 0,
      taFpp2OtPerPerson: taFpp2People > 0 ? Number((taFpp2Ot / taFpp2People).toFixed(2)) : 0,
      filteredOtPerPerson:
        filteredTotalPeople > 0 ? Number((filteredTotalOt / filteredTotalPeople).toFixed(2)) : 0,
      filteredTotalPeople,
      filteredTotalOt,
    };
  });

  const latestContractorDay = contractorDays[contractorDays.length - 1];
  const totalPeopleShifts = contractorDays.reduce((s, d) => s + d.filteredTotalPeople, 0);
  const avgDailyPeople =
    contractorDays.length > 0
      ? Number((totalPeopleShifts / contractorDays.length).toFixed(1))
      : 0;
  const totalOtHours = Number(
    contractorDays.reduce((s, d) => s + d.filteredTotalOt, 0).toFixed(1)
  );
  const avgDailyOt =
    contractorDays.length > 0
      ? Number((totalOtHours / contractorDays.length).toFixed(1))
      : 0;
  const overallOtPerPerson =
    totalPeopleShifts > 0 ? Number((totalOtHours / totalPeopleShifts).toFixed(2)) : 0;

  const round1 = (n: number) => Number(n.toFixed(1));
  const round2 = (n: number) => Number(n.toFixed(2));
  const columnTotals = {
    ndpFpp1DayPeople: contractorDays.reduce((s, d) => s + d.ndpFpp1DayPeople, 0),
    ndpFpp1DayOt: round1(contractorDays.reduce((s, d) => s + d.ndpFpp1DayOt, 0)),
    ndpFpp1NightPeople: contractorDays.reduce((s, d) => s + d.ndpFpp1NightPeople, 0),
    ndpFpp1NightOt: round1(contractorDays.reduce((s, d) => s + d.ndpFpp1NightOt, 0)),
    taFpp1DayPeople: contractorDays.reduce((s, d) => s + d.taFpp1DayPeople, 0),
    taFpp1DayOt: round1(contractorDays.reduce((s, d) => s + d.taFpp1DayOt, 0)),
    taFpp1NightPeople: contractorDays.reduce((s, d) => s + d.taFpp1NightPeople, 0),
    taFpp1NightOt: round1(contractorDays.reduce((s, d) => s + d.taFpp1NightOt, 0)),
    taFpp2DayPeople: contractorDays.reduce((s, d) => s + d.taFpp2DayPeople, 0),
    taFpp2DayOt: round1(contractorDays.reduce((s, d) => s + d.taFpp2DayOt, 0)),
    taFpp2NightPeople: contractorDays.reduce((s, d) => s + d.taFpp2NightPeople, 0),
    taFpp2NightOt: round1(contractorDays.reduce((s, d) => s + d.taFpp2NightOt, 0)),
  };

  const ndpFpp1TotalPeopleShifts = contractorDays.reduce((s, d) => s + d.ndpFpp1People, 0);
  const taFpp1TotalPeopleShifts = contractorDays.reduce((s, d) => s + d.taFpp1People, 0);
  const taFpp2TotalPeopleShifts = contractorDays.reduce((s, d) => s + d.taFpp2People, 0);
  const ndpFpp1TotalOt = round1(contractorDays.reduce((s, d) => s + d.ndpFpp1Ot, 0));
  const taFpp1TotalOt = round1(contractorDays.reduce((s, d) => s + d.taFpp1Ot, 0));
  const taFpp2TotalOt = round1(contractorDays.reduce((s, d) => s + d.taFpp2Ot, 0));

  const buildVendorMetric = (
    vendorKey: 'NDP_FPP1' | 'TA_FPP1' | 'TA_FPP2',
    vendorName: string,
    plant: 'FPP1' | 'FPP2',
    dayPeopleShifts: number,
    nightPeopleShifts: number,
    dayOtHours: number,
    nightOtHours: number,
    dailyPeopleSeries: number[],
    latestPeople: number,
    latestOt: number
  ): VendorPerformanceMetric => {
    const totalPeople = dayPeopleShifts + nightPeopleShifts;
    const totalOt = round1(dayOtHours + nightOtHours);
    // Regular operating days (> 10 workers/day) vs fallback (> 0) so weekend 3-person guard shifts do not skew mean/CV
    const regularSeries = dailyPeopleSeries.filter((n) => n > 10);
    const activeSeries =
      regularSeries.length > 0 ? regularSeries : dailyPeopleSeries.filter((n) => n > 0);
    const activeDays = activeSeries.length;
    const meanActive =
      activeDays > 0 ? activeSeries.reduce((s, v) => s + v, 0) / activeDays : 0;
    const minActive = activeDays > 0 ? Math.min(...activeSeries) : 0;
    const maxActive = activeDays > 0 ? Math.max(...activeSeries) : 0;
    const variance =
      activeDays > 1
        ? activeSeries.reduce((s, v) => s + Math.pow(v - meanActive, 2), 0) / activeDays
        : 0;
    const stdDev = Math.sqrt(variance);
    const stabilityPct =
      activeDays <= 1
        ? activeDays === 1
          ? 100
          : 0
        : round1(Math.max(0, (1 - (meanActive > 0 ? stdDev / meanActive : 0)) * 100));

    return {
      vendorKey,
      vendorName,
      plant,
      totalPeopleShifts: totalPeople,
      dayPeopleShifts,
      nightPeopleShifts,
      daySharePct: totalPeople > 0 ? round1((dayPeopleShifts / totalPeople) * 100) : 0,
      nightSharePct: totalPeople > 0 ? round1((nightPeopleShifts / totalPeople) * 100) : 0,
      totalOtHours: totalOt,
      dayOtHours: round1(dayOtHours),
      nightOtHours: round1(nightOtHours),
      otPerPerson: totalPeople > 0 ? round2(totalOt / totalPeople) : 0,
      otSharePct: totalOtHours > 0 ? round1((totalOt / totalOtHours) * 100) : 0,
      peopleSharePct: totalPeopleShifts > 0 ? round1((totalPeople / totalPeopleShifts) * 100) : 0,
      activeDays,
      avgActiveDayPeople: round1(meanActive),
      minActiveDayPeople: minActive,
      maxActiveDayPeople: maxActive,
      stabilityPct,
      latestPeople,
      latestOt,
    };
  };

  const vendorPerformance: VendorPerformanceMetric[] = [
    ...(includeFpp1
      ? [
          buildVendorMetric(
            'NDP_FPP1',
            'Nhân Đức Phát – FPP1',
            'FPP1',
            columnTotals.ndpFpp1DayPeople,
            columnTotals.ndpFpp1NightPeople,
            columnTotals.ndpFpp1DayOt,
            columnTotals.ndpFpp1NightOt,
            contractorDays.map((d) => d.ndpFpp1People),
            latestContractorDay?.ndpFpp1People ?? 0,
            latestContractorDay?.ndpFpp1Ot ?? 0
          ),
          buildVendorMetric(
            'TA_FPP1',
            'Thiên Ân – FPP1',
            'FPP1',
            columnTotals.taFpp1DayPeople,
            columnTotals.taFpp1NightPeople,
            columnTotals.taFpp1DayOt,
            columnTotals.taFpp1NightOt,
            contractorDays.map((d) => d.taFpp1People),
            latestContractorDay?.taFpp1People ?? 0,
            latestContractorDay?.taFpp1Ot ?? 0
          ),
        ]
      : []),
    ...(includeFpp2
      ? [
          buildVendorMetric(
            'TA_FPP2',
            'Thiên Ân – FPP2',
            'FPP2',
            columnTotals.taFpp2DayPeople,
            columnTotals.taFpp2NightPeople,
            columnTotals.taFpp2DayOt,
            columnTotals.taFpp2NightOt,
            contractorDays.map((d) => d.taFpp2People),
            latestContractorDay?.taFpp2People ?? 0,
            latestContractorDay?.taFpp2Ot ?? 0
          ),
        ]
      : []),
  ];

  const peakOtDay =
    contractorDays.length > 0
      ? contractorDays.reduce(
          (best, cur) => (cur.filteredTotalOt > best.filteredTotalOt ? cur : best),
          contractorDays[0]
        )
      : null;
  const peakPeopleDay =
    contractorDays.length > 0
      ? contractorDays.reduce(
          (best, cur) => (cur.filteredTotalPeople > best.filteredTotalPeople ? cur : best),
          contractorDays[0]
        )
      : null;

  const cpRows = rawCpRows.filter(matchPlant);
  const cpRecruitedFpp1 = rawCpRows
    .filter((r) => r.plant === 'FPP1')
    .reduce((s, r) => s + r.recruitedByCp, 0);
  const cpResignFpp1 = rawCpRows
    .filter((r) => r.plant === 'FPP1')
    .reduce((s, r) => s + r.resignOrNotComing, 0);
  const cpNetFpp1 = cpRecruitedFpp1 - cpResignFpp1;
  const cpRetentionRateFpp1 =
    cpRecruitedFpp1 > 0 ? round1((cpNetFpp1 / cpRecruitedFpp1) * 100) : 0;

  const cpRecruitedFpp2 = rawCpRows
    .filter((r) => r.plant === 'FPP2')
    .reduce((s, r) => s + r.recruitedByCp, 0);
  const cpResignFpp2 = rawCpRows
    .filter((r) => r.plant === 'FPP2')
    .reduce((s, r) => s + r.resignOrNotComing, 0);
  const cpNetFpp2 = cpRecruitedFpp2 - cpResignFpp2;
  const cpRetentionRateFpp2 =
    cpRecruitedFpp2 > 0 ? round1((cpNetFpp2 / cpRecruitedFpp2) * 100) : 0;

  const cpRecruitedTotal = cpRows.reduce((s, r) => s + r.recruitedByCp, 0);
  const cpResignTotal = cpRows.reduce((s, r) => s + r.resignOrNotComing, 0);
  const cpNetTotal = cpRecruitedTotal - cpResignTotal;
  const cpRetentionRateTotal =
    cpRecruitedTotal > 0 ? round1((cpNetTotal / cpRecruitedTotal) * 100) : 0;

  return {
    plantFilter,
    areaFilter,
    dateFilter,
    dateFilterLabel: formatDateFilterLabel(dateFilter),
    monthlyFilterNote,
    zones: allZonesForPlant,
    areaStandards: allAreaStandards,
    monthlySeries,
    exitReasons,
    contractor: {
      days: contractorDays,
      cpRows,
      vendorPerformance,
      latestDate: latestContractorDay?.date ?? '',
      latestTotalPeople: latestContractorDay?.filteredTotalPeople ?? 0,
      latestTotalOt: latestContractorDay?.filteredTotalOt ?? 0,
      latestNdpFpp1People: latestContractorDay?.ndpFpp1People ?? 0,
      latestNdpFpp1Ot: latestContractorDay?.ndpFpp1Ot ?? 0,
      latestTaFpp1People: latestContractorDay?.taFpp1People ?? 0,
      latestTaFpp1Ot: latestContractorDay?.taFpp1Ot ?? 0,
      latestTaFpp2People: latestContractorDay?.taFpp2People ?? 0,
      latestTaFpp2Ot: latestContractorDay?.taFpp2Ot ?? 0,
      avgDailyPeople,
      avgDailyOt,
      overallOtPerPerson,
      totalPeopleShifts,
      totalOtHours,
      ndpFpp1TotalPeopleShifts,
      taFpp1TotalPeopleShifts,
      taFpp2TotalPeopleShifts,
      ndpFpp1TotalOt,
      taFpp1TotalOt,
      taFpp2TotalOt,
      columnTotals,
      peakOtDay: peakOtDay ? { date: peakOtDay.date, totalOt: peakOtDay.filteredTotalOt } : null,
      peakPeopleDay: peakPeopleDay
        ? { date: peakPeopleDay.date, totalPeople: peakPeopleDay.filteredTotalPeople }
        : null,
      cpRecruitedFpp1,
      cpResignFpp1,
      cpNetFpp1,
      cpRetentionRateFpp1,
      cpRecruitedFpp2,
      cpResignFpp2,
      cpNetFpp2,
      cpRetentionRateFpp2,
      cpRecruitedTotal,
      cpResignTotal,
      cpNetTotal,
      cpRetentionRateTotal,
    },
    totals: {
      worker2024,
      worker2025,
      workerJun2026,
      workerNov2026,
      staffNov2026,
      totalManpower2024: worker2024 + staff2024,
      totalManpower2025: worker2025 + staff2025,
      totalManpowerJun2026: workerJun2026 + staffJun2026,
      totalManpowerNov2026: workerNov2026 + staffNov2026,
      volume2024,
      volume2025,
      volumeJun2026,
      volumeNov2026,
      actManpowerTotal,
      stdManpowerTotal,
      diffTotal,
      avgTurnoverPct,
      kpiTargetPct,
      novTurnoverPct: latestMonth?.turnoverPct ?? 0,
      latestBudget: latestMonth?.manpowerBudget ?? 0,
      latestActual: latestMonth?.manpowerActual ?? 0,
      latestDiff: (latestMonth?.manpowerActual ?? 0) - (latestMonth?.manpowerBudget ?? 0),
      latestProduction: latestMonth?.productionTon ?? 0,
      latestUtilization: latestMonth?.utilizationPct ?? 0,
      exitGrandTotal,
      exitQ1: exitReasons.reduce((s, r) => s + r.q1, 0),
      exitQ2: exitReasons.reduce((s, r) => s + r.q2, 0),
      exitQ3: exitReasons.reduce((s, r) => s + r.q3, 0),
      exitQ4: exitReasons.reduce((s, r) => s + r.q4, 0),
    },
  };
}
