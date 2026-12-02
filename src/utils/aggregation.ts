import type {
  AreaCode,
  AreaStandardRow,
  ExitReasonRow,
  FloorplanZoneRow,
  MonthlyMetricRow,
  PlantId,
  WorkforceDataset,
} from '../types/workforce';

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

export interface DashboardViewModel {
  plantFilter: PlantId;
  areaFilter: AreaCode;
  zones: AggregatedZone[];
  areaStandards: AggregatedAreaStd[];
  monthlySeries: AggregatedMonthlyPoint[];
  exitReasons: AggregatedExitReason[];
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
  areaFilter: AreaCode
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

  // 3. Monthly series
  const monthlyRows = dataset.monthlyMetrics.filter(matchPlant);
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

  return {
    plantFilter,
    areaFilter,
    zones: allZonesForPlant,
    areaStandards: allAreaStandards,
    monthlySeries,
    exitReasons,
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
