import * as XLSX from 'xlsx';
import type {
  AreaCode,
  AreaStandardRow,
  ConcretePlant,
  ContractorDailyRow,
  CpRecruitmentRow,
  ExitReasonRow,
  FloorplanZoneRow,
  MonthlyMetricRow,
  PlantVolumeSummary,
  WorkforceDataset,
} from '../types/workforce';
import { DEFAULT_CONTRACTOR_DAILY, DEFAULT_CP_RECRUITMENT } from '../data/defaultWorkforceData';

function normalizePlant(val: unknown): ConcretePlant {
  const s = String(val ?? '').trim().toUpperCase();
  if (s === 'FPP2' || s.includes('FURTHER 2') || s === 'F2') return 'FPP2';
  return 'FPP1';
}

const VALID_AREAS = new Set<Exclude<AreaCode, 'ALL'>>([
  'PREPARATION',
  'TUMBLER',
  'PACKING',
  'IQF',
  'CARTONING',
  'SA_LOWRISK',
  'SA_HIGHRISK',
  'INGREDIENT',
  'PREMIX',
  'ADMIN',
]);

function normalizeAreaCode(val: unknown): Exclude<AreaCode, 'ALL'> {
  const s = String(val ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_');
  if (VALID_AREAS.has(s as Exclude<AreaCode, 'ALL'>)) {
    return s as Exclude<AreaCode, 'ALL'>;
  }
  if (s.includes('PREP') || s.includes('COOK')) return 'PREPARATION';
  if (s.includes('TUMB')) return 'TUMBLER';
  if (s.includes('PACK')) return 'PACKING';
  if (s.includes('IQF') || s.includes('COOL')) return 'IQF';
  if (s.includes('CARTON')) return 'CARTONING';
  if (s.includes('LOW')) return 'SA_LOWRISK';
  if (s.includes('HIGH') || s.includes('SANITATION')) return 'SA_HIGHRISK';
  if (s.includes('INGRED')) return 'INGREDIENT';
  if (s.includes('PREMIX')) return 'PREMIX';
  return 'ADMIN';
}

function num(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  const cleaned = String(val ?? '').replace(/[%,\s]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function downloadSampleExcelTemplate(dataset: WorkforceDataset) {
  const wb = XLSX.utils.book_new();

  // Sheet 0: Instructions
  const guideRows = [
    {
      Muc: '1. Muc dich file mau',
      Chi_Tiet:
        'Dung file Excel nay de nhap lieu nhan su theo khu vuc, dinh bien STD, ty le nghi viec va ly do nghi cho ca 2 nha may FPP1 va FPP2.',
    },
    {
      Muc: '2. Cach dung voi Excel',
      Chi_Tiet:
        'Chinh sua truc tiep cac Sheet 1 -> 7 (giu nguyen ten cot va ten Sheet), sau do tai len Dashboard bang nut "Tai len Excel / CSV".',
    },
    {
      Muc: '3. Cach link Google Sheets',
      Chi_Tiet:
        'Import file .xlsx nay vao Google Sheets -> Chia se quyen "Bat ky ai co duong lien ket deu co the xem" -> Copy URL dan vao o "Dong bo Google Sheet".',
    },
    {
      Muc: '4. Ma nha may (Plant)',
      Chi_Tiet: 'Chi nhap FPP1 hoac FPP2 (hoac Further 1 / Further 2 o Sheet 7_CP_Recruitment).',
    },
    {
      Muc: '5. Ma khu vuc (AreaCode)',
      Chi_Tiet:
        'PREPARATION, TUMBLER, PACKING, IQF, CARTONING, SA_LOWRISK, SA_HIGHRISK, INGREDIENT, PREMIX, ADMIN',
    },
    {
      Muc: '6. Nha thau & Tuyen dung CP',
      Chi_Tiet:
        'Sheet 6_Contractor_Daily (Nhan Duc Phat FPP1, Thien An FPP1, Thien An FPP2 theo Ngay/Dem & OT) va Sheet 7_CP_Recruitment (Further 1, Further 2).',
    },
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 28 }, { wch: 95 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, '0_Huong_Dan');

  // Sheet 1: Floorplan Manpower
  const floorplanRows = dataset.floorplanZones.map((z) => ({
    Plant: z.plant,
    AreaCode: z.areaCode,
    ZoneName: z.zoneName,
    GroupCategory: z.groupCategory,
    Staff_2024: z.staff2024,
    Worker_2024: z.worker2024,
    Staff_2025: z.staff2025,
    Worker_2025: z.worker2025,
    Staff_06_2026: z.staffJun2026,
    Worker_06_2026: z.workerJun2026,
    Staff_11_2026: z.staffNov2026,
    Worker_11_2026: z.workerNov2026,
  }));
  const ws1 = XLSX.utils.json_to_sheet(floorplanRows);
  XLSX.utils.book_append_sheet(wb, ws1, '1_Floorplan_Manpower');

  // Sheet 2: Area STD vs Actual & Turnover
  const stdRows = dataset.areaStandards.map((a) => ({
    Plant: a.plant,
    AreaCode: a.areaCode,
    AreaLabel: a.areaLabel,
    Act_Manpower: a.actManpower,
    STD_Manpower_2027: a.stdManpower2027,
    Turnover_Rate_Nov_Pct: a.turnoverRateNov,
    Quit_Count_Nov: a.quitCountNov,
  }));
  const ws2 = XLSX.utils.json_to_sheet(stdRows);
  XLSX.utils.book_append_sheet(wb, ws2, '2_Area_STD_Turnover');

  // Sheet 3: Monthly Metrics
  const monthlyRows = dataset.monthlyMetrics.map((m) => ({
    Plant: m.plant,
    MonthIndex: m.monthIndex,
    MonthLabel: m.monthLabel,
    Manpower_Actual: m.manpowerActual,
    Manpower_Budget: m.manpowerBudget,
    Quit_Job: m.quitJob,
    Turnover_Target_Pct: m.turnoverTarget,
    Production_Ton: m.productionTon,
    SKU_Count: m.skuCount,
    Utilization_Pct: m.utilizationPct,
    Note: m.note ?? '',
  }));
  const ws3 = XLSX.utils.json_to_sheet(monthlyRows);
  XLSX.utils.book_append_sheet(wb, ws3, '3_Monthly_Metrics');

  // Sheet 4: Exit Reasons
  const exitRows = dataset.exitReasons.map((r) => ({
    Plant: r.plant,
    Reason_EN: r.reasonEn,
    Reason_VI: r.reasonVi,
    Q1: r.q1,
    Q2: r.q2,
    Q3: r.q3,
    Q4: r.q4,
  }));
  const ws4 = XLSX.utils.json_to_sheet(exitRows);
  XLSX.utils.book_append_sheet(wb, ws4, '4_Exit_Reasons');

  // Sheet 5: Volume Summary
  const volRows = dataset.volumeSummary.map((v) => ({
    Plant: v.plant,
    Volume_2024: v.volume2024,
    Volume_2025: v.volume2025,
    Volume_06_2026: v.volumeJun2026,
    Volume_11_2026: v.volumeNov2026,
  }));
  const ws5 = XLSX.utils.json_to_sheet(volRows);
  XLSX.utils.book_append_sheet(wb, ws5, '5_Volume_Summary');

  // Sheet 6: Contractor Daily Attendance & OT (Image 1)
  const contractorSource =
    dataset.contractorDaily && dataset.contractorDaily.length > 0
      ? dataset.contractorDaily
      : DEFAULT_CONTRACTOR_DAILY ?? [];
  const contractorRows = contractorSource.map((c) => {
    const tongNguoi =
      c.ndpFpp1DayPeople +
      c.ndpFpp1NightPeople +
      c.taFpp1DayPeople +
      c.taFpp1NightPeople +
      c.taFpp2DayPeople +
      c.taFpp2NightPeople;
    const tongOt = Number(
      (
        c.ndpFpp1DayOt +
        c.ndpFpp1NightOt +
        c.taFpp1DayOt +
        c.taFpp1NightOt +
        c.taFpp2DayOt +
        c.taFpp2NightOt
      ).toFixed(1)
    );
    return {
      Ngay: c.date,
      NDP_FPP1_Ngay_Nguoi: c.ndpFpp1DayPeople,
      NDP_FPP1_Ngay_OT: c.ndpFpp1DayOt,
      NDP_FPP1_Dem_Nguoi: c.ndpFpp1NightPeople,
      NDP_FPP1_Dem_OT: c.ndpFpp1NightOt,
      ThienAn_FPP1_Ngay_Nguoi: c.taFpp1DayPeople,
      ThienAn_FPP1_Ngay_OT: c.taFpp1DayOt,
      ThienAn_FPP1_Dem_Nguoi: c.taFpp1NightPeople,
      ThienAn_FPP1_Dem_OT: c.taFpp1NightOt,
      ThienAn_FPP2_Ngay_Nguoi: c.taFpp2DayPeople,
      ThienAn_FPP2_Ngay_OT: c.taFpp2DayOt,
      ThienAn_FPP2_Dem_Nguoi: c.taFpp2NightPeople,
      ThienAn_FPP2_Dem_OT: c.taFpp2NightOt,
      Tong_Nguoi: tongNguoi,
      Tong_OT_Gio: tongOt,
    };
  });
  const ws6 = XLSX.utils.json_to_sheet(contractorRows);
  XLSX.utils.book_append_sheet(wb, ws6, '6_Contractor_Daily');

  // Sheet 7: CP Recruitment & Resign (Image 2)
  const cpSource =
    dataset.cpRecruitment && dataset.cpRecruitment.length > 0
      ? dataset.cpRecruitment
      : DEFAULT_CP_RECRUITMENT ?? [];
  const cpRows = cpSource.map((r) => ({
    Plant: r.plant,
    Further_Label: r.plant === 'FPP1' ? 'Further 1' : 'Further 2',
    Date: r.date,
    Recruited_By_CP: r.recruitedByCp,
    Resign_Not_Coming: r.resignOrNotComing,
  }));
  const ws7 = XLSX.utils.json_to_sheet(cpRows);
  XLSX.utils.book_append_sheet(wb, ws7, '7_CP_Recruitment');

  XLSX.writeFile(wb, 'FPP_Workforce_Template.xlsx');
}

export interface ParseResult {
  dataset: WorkforceDataset;
  importedSheets: string[];
  warnings: string[];
}

export type SheetTableKind =
  | 'floorplan'
  | 'area_std'
  | 'monthly'
  | 'exit_reasons'
  | 'volume'
  | 'contractor_daily'
  | 'cp_recruitment';

export function detectSheetTableKind(rows: Record<string, unknown>[]): SheetTableKind | null {
  if (rows.length === 0) return null;
  const keys = Object.keys(rows[0]).map((k) => k.trim().toLowerCase());
  if (keys.some((k) => k.includes('std_manpower') || k.includes('turnover_rate'))) {
    return 'area_std';
  }
  if (keys.some((k) => k.includes('monthindex') || k.includes('quit_job'))) {
    return 'monthly';
  }
  if (keys.some((k) => k.includes('reason_en') || (k.includes('q1') && keys.includes('q2')))) {
    return 'exit_reasons';
  }
  if (keys.some((k) => k.includes('zonename') || k.includes('staff_11_2026'))) {
    return 'floorplan';
  }
  if (keys.some((k) => k.includes('volume_2024') || k.includes('volume_11_2026'))) {
    return 'volume';
  }
  if (
    keys.some(
      (k) =>
        k.includes('ndp_fpp1') ||
        k.includes('thienan_fpp1') ||
        k.includes('nđp -') ||
        k.includes('thiên ân')
    )
  ) {
    return 'contractor_daily';
  }
  if (keys.some((k) => k.includes('recruited_by_cp') || k.includes('resign_not_coming'))) {
    return 'cp_recruitment';
  }
  return null;
}

export interface NamedSheetRows {
  sheetName: string;
  rows: Record<string, unknown>[];
}

export function buildDatasetFromSheetRows(
  tables: NamedSheetRows[],
  fallbackDataset: WorkforceDataset,
  sourceLabel: string
): ParseResult {
  const importedSheets: string[] = [];
  const warnings: string[] = [];

  let floorplanZones: FloorplanZoneRow[] = fallbackDataset.floorplanZones;
  let areaStandards: AreaStandardRow[] = fallbackDataset.areaStandards;
  let monthlyMetrics: MonthlyMetricRow[] = fallbackDataset.monthlyMetrics;
  let exitReasons: ExitReasonRow[] = fallbackDataset.exitReasons;
  let volumeSummary: PlantVolumeSummary[] = fallbackDataset.volumeSummary;
  let contractorDaily: ContractorDailyRow[] =
    fallbackDataset.contractorDaily ?? DEFAULT_CONTRACTOR_DAILY ?? [];
  let cpRecruitment: CpRecruitmentRow[] =
    fallbackDataset.cpRecruitment ?? DEFAULT_CP_RECRUITMENT ?? [];

  const appliedKinds = new Set<SheetTableKind>();

  for (const table of tables) {
    if (!table.rows || table.rows.length === 0) continue;
    const kind = detectSheetTableKind(table.rows);
    if (!kind || appliedKinds.has(kind)) continue;

    if (kind === 'floorplan') {
      floorplanZones = mapFloorplanRows(table.rows);
      appliedKinds.add(kind);
      importedSheets.push(table.sheetName || '1_Floorplan_Manpower');
    } else if (kind === 'area_std') {
      areaStandards = mapAreaStdRows(table.rows);
      appliedKinds.add(kind);
      importedSheets.push(table.sheetName || '2_Area_STD_Turnover');
    } else if (kind === 'monthly') {
      monthlyMetrics = mapMonthlyRows(table.rows);
      appliedKinds.add(kind);
      importedSheets.push(table.sheetName || '3_Monthly_Metrics');
    } else if (kind === 'exit_reasons') {
      exitReasons = mapExitRows(table.rows);
      appliedKinds.add(kind);
      importedSheets.push(table.sheetName || '4_Exit_Reasons');
    } else if (kind === 'volume') {
      volumeSummary = mapVolumeRows(table.rows);
      appliedKinds.add(kind);
      importedSheets.push(table.sheetName || '5_Volume_Summary');
    } else if (kind === 'contractor_daily') {
      contractorDaily = mapContractorDailyRows(table.rows);
      appliedKinds.add(kind);
      importedSheets.push(table.sheetName || '6_Contractor_Daily');
    } else if (kind === 'cp_recruitment') {
      cpRecruitment = mapCpRecruitmentRows(table.rows);
      appliedKinds.add(kind);
      importedSheets.push(table.sheetName || '7_CP_Recruitment');
    }
  }

  if (importedSheets.length === 0) {
    warnings.push(
      'Không tìm thấy cấu trúc cột khớp mẫu (Sheet 1 -> 7).'
    );
  }

  return {
    dataset: {
      sourceLabel,
      lastUpdated: new Date().toISOString(),
      floorplanZones,
      areaStandards,
      monthlyMetrics,
      exitReasons,
      volumeSummary,
      contractorDaily,
      cpRecruitment,
    },
    importedSheets,
    warnings,
  };
}

export function parseWorkbookBuffer(
  buffer: ArrayBuffer,
  fallbackDataset: WorkforceDataset,
  sourceLabel: string,
  isCsv = false
): ParseResult {
  const wb = isCsv
    ? XLSX.read(new TextDecoder('utf-8').decode(buffer), { type: 'string' })
    : XLSX.read(buffer, { type: 'array' });

  const importedSheets: string[] = [];
  const warnings: string[] = [];

  let floorplanZones: FloorplanZoneRow[] = fallbackDataset.floorplanZones;
  let areaStandards: AreaStandardRow[] = fallbackDataset.areaStandards;
  let monthlyMetrics: MonthlyMetricRow[] = fallbackDataset.monthlyMetrics;
  let exitReasons: ExitReasonRow[] = fallbackDataset.exitReasons;
  let volumeSummary: PlantVolumeSummary[] = fallbackDataset.volumeSummary;
  let contractorDaily: ContractorDailyRow[] =
    fallbackDataset.contractorDaily ?? DEFAULT_CONTRACTOR_DAILY ?? [];
  let cpRecruitment: CpRecruitmentRow[] =
    fallbackDataset.cpRecruitment ?? DEFAULT_CP_RECRUITMENT ?? [];

  const findSheet = (keywords: string[]) =>
    wb.SheetNames.find((name) =>
      keywords.some((k) => name.toLowerCase().includes(k.toLowerCase()))
    );

  // If single CSV/sheet uploaded, auto-detect sheet type by header columns
  if (wb.SheetNames.length === 1) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
    if (rows.length === 0) {
      throw new Error('File không có dữ liệu dòng nào.');
    }
    const kind = detectSheetTableKind(rows);
    if (kind === 'area_std') {
      areaStandards = mapAreaStdRows(rows);
      importedSheets.push('2_Area_STD_Turnover');
    } else if (kind === 'monthly') {
      monthlyMetrics = mapMonthlyRows(rows);
      importedSheets.push('3_Monthly_Metrics');
    } else if (kind === 'exit_reasons') {
      exitReasons = mapExitRows(rows);
      importedSheets.push('4_Exit_Reasons');
    } else if (kind === 'floorplan') {
      floorplanZones = mapFloorplanRows(rows);
      importedSheets.push('1_Floorplan_Manpower');
    } else if (kind === 'volume') {
      volumeSummary = mapVolumeRows(rows);
      importedSheets.push('5_Volume_Summary');
    } else if (kind === 'contractor_daily') {
      contractorDaily = mapContractorDailyRows(rows);
      importedSheets.push('6_Contractor_Daily');
    } else if (kind === 'cp_recruitment') {
      cpRecruitment = mapCpRecruitmentRows(rows);
      importedSheets.push('7_CP_Recruitment');
    } else {
      throw new Error(
        'Không nhận diện được cấu trúc cột. Vui lòng tải file Excel mẫu để kiểm tra tên cột chuẩn.'
      );
    }
  } else {
    const s1 = findSheet(['1_floorplan', 'floorplan']);
    if (s1) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[s1]);
      if (rows.length > 0) {
        floorplanZones = mapFloorplanRows(rows);
        importedSheets.push(s1);
      }
    }

    const s2 = findSheet(['2_area', 'area_std', 'std_turnover']);
    if (s2) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[s2]);
      if (rows.length > 0) {
        areaStandards = mapAreaStdRows(rows);
        importedSheets.push(s2);
      }
    }

    const s3 = findSheet(['3_monthly', 'monthly']);
    if (s3) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[s3]);
      if (rows.length > 0) {
        monthlyMetrics = mapMonthlyRows(rows);
        importedSheets.push(s3);
      }
    }

    const s4 = findSheet(['4_exit', 'exit_reason', 'ly_do']);
    if (s4) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[s4]);
      if (rows.length > 0) {
        exitReasons = mapExitRows(rows);
        importedSheets.push(s4);
      }
    }

    const s5 = findSheet(['5_volume', 'volume']);
    if (s5) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[s5]);
      if (rows.length > 0) {
        volumeSummary = mapVolumeRows(rows);
        importedSheets.push(s5);
      }
    }

    const s6 = findSheet(['6_contractor', 'contractor', 'nha_thau']);
    if (s6) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[s6]);
      if (rows.length > 0) {
        contractorDaily = mapContractorDailyRows(rows);
        importedSheets.push(s6);
      }
    }

    const s7 = findSheet(['7_cp', 'cp_recruit', 'further']);
    if (s7) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[s7]);
      if (rows.length > 0) {
        cpRecruitment = mapCpRecruitmentRows(rows);
        importedSheets.push(s7);
      }
    }
  }

  if (importedSheets.length === 0) {
    warnings.push(
      'Không tìm thấy tên Sheet khớp mẫu (Sheet 1 -> 7).'
    );
  }

  return {
    dataset: {
      sourceLabel,
      lastUpdated: new Date().toISOString(),
      floorplanZones,
      areaStandards,
      monthlyMetrics,
      exitReasons,
      volumeSummary,
      contractorDaily,
      cpRecruitment,
    },
    importedSheets,
    warnings,
  };
}

function mapFloorplanRows(rows: Record<string, unknown>[]): FloorplanZoneRow[] {
  return rows.map((r, idx) => {
    const plant = normalizePlant(r.Plant ?? r.plant);
    const areaCode = normalizeAreaCode(r.AreaCode ?? r.areaCode);
    const catRaw = String(r.GroupCategory ?? r.groupCategory ?? 'Production');
    const groupCategory: 'Production' | 'Sanitation' | 'Support' =
      catRaw.toLowerCase().includes('sanit')
        ? 'Sanitation'
        : catRaw.toLowerCase().includes('supp')
          ? 'Support'
          : 'Production';
    return {
      id: `${plant.toLowerCase()}-imported-${idx}`,
      plant,
      areaCode,
      zoneName: String(r.ZoneName ?? r.zoneName ?? areaCode),
      groupCategory,
      staff2024: num(r.Staff_2024 ?? r.staff2024),
      worker2024: num(r.Worker_2024 ?? r.worker2024),
      staff2025: num(r.Staff_2025 ?? r.staff2025),
      worker2025: num(r.Worker_2025 ?? r.worker2025),
      staffJun2026: num(r.Staff_06_2026 ?? r.staffJun2026),
      workerJun2026: num(r.Worker_06_2026 ?? r.workerJun2026),
      staffNov2026: num(r.Staff_11_2026 ?? r.staffNov2026),
      workerNov2026: num(r.Worker_11_2026 ?? r.workerNov2026),
    };
  });
}

function mapAreaStdRows(rows: Record<string, unknown>[]): AreaStandardRow[] {
  return rows.map((r) => ({
    plant: normalizePlant(r.Plant ?? r.plant),
    areaCode: normalizeAreaCode(r.AreaCode ?? r.areaCode),
    areaLabel: String(r.AreaLabel ?? r.areaLabel ?? r.AreaCode ?? ''),
    actManpower: num(r.Act_Manpower ?? r.actManpower),
    stdManpower2027: num(r.STD_Manpower_2027 ?? r.stdManpower2027),
    turnoverRateNov: num(r.Turnover_Rate_Nov_Pct ?? r.turnoverRateNov),
    quitCountNov: num(r.Quit_Count_Nov ?? r.quitCountNov),
  }));
}

function mapMonthlyRows(rows: Record<string, unknown>[]): MonthlyMetricRow[] {
  return rows.map((r, idx) => ({
    plant: normalizePlant(r.Plant ?? r.plant),
    monthIndex: num(r.MonthIndex ?? r.monthIndex, (idx % 11) + 1),
    monthLabel: String(r.MonthLabel ?? r.monthLabel ?? `T${(idx % 11) + 1}`),
    manpowerActual: num(r.Manpower_Actual ?? r.manpowerActual),
    manpowerBudget: num(r.Manpower_Budget ?? r.manpowerBudget),
    quitJob: num(r.Quit_Job ?? r.quitJob),
    turnoverTarget: num(r.Turnover_Target_Pct ?? r.turnoverTarget, 5.0),
    productionTon: num(r.Production_Ton ?? r.productionTon),
    skuCount: num(r.SKU_Count ?? r.skuCount),
    utilizationPct: num(r.Utilization_Pct ?? r.utilizationPct, 90),
    note: String(r.Note ?? r.note ?? ''),
  }));
}

function mapExitRows(rows: Record<string, unknown>[]): ExitReasonRow[] {
  return rows.map((r) => ({
    plant: normalizePlant(r.Plant ?? r.plant),
    reasonEn: String(r.Reason_EN ?? r.reasonEn ?? 'Other'),
    reasonVi: String(r.Reason_VI ?? r.reasonVi ?? r.Reason_EN ?? 'Khác'),
    q1: num(r.Q1 ?? r.q1),
    q2: num(r.Q2 ?? r.q2),
    q3: num(r.Q3 ?? r.q3),
    q4: num(r.Q4 ?? r.q4),
  }));
}

function mapVolumeRows(rows: Record<string, unknown>[]): PlantVolumeSummary[] {
  return rows.map((r) => ({
    plant: normalizePlant(r.Plant ?? r.plant),
    volume2024: num(r.Volume_2024 ?? r.volume2024),
    volume2025: num(r.Volume_2025 ?? r.volume2025),
    volumeJun2026: num(r.Volume_06_2026 ?? r.volumeJun2026),
    volumeNov2026: num(r.Volume_11_2026 ?? r.volumeNov2026),
  }));
}

function mapContractorDailyRows(rows: Record<string, unknown>[]): ContractorDailyRow[] {
  return rows
    .filter((r) => {
      const d = String(r.Ngay ?? r.NGÀY ?? r.Date ?? r.date ?? '').trim();
      return d !== '' && d.toLowerCase() !== 'total' && !d.toLowerCase().includes('tổng');
    })
    .map((r) => ({
      date: String(r.Ngay ?? r.NGÀY ?? r.Date ?? r.date ?? ''),
      ndpFpp1DayPeople: num(r.NDP_FPP1_Ngay_Nguoi ?? r['NĐP - Ngày Số người']),
      ndpFpp1DayOt: num(r.NDP_FPP1_Ngay_OT ?? r['NĐP - Ngày OT (giờ)']),
      ndpFpp1NightPeople: num(r.NDP_FPP1_Dem_Nguoi ?? r['NĐP - Đêm Số người']),
      ndpFpp1NightOt: num(r.NDP_FPP1_Dem_OT ?? r['NĐP - Đêm OT (giờ)']),
      taFpp1DayPeople: num(r.ThienAn_FPP1_Ngay_Nguoi ?? r['Thiên Ân FPP1 - Ngày Số người']),
      taFpp1DayOt: num(r.ThienAn_FPP1_Ngay_OT ?? r['Thiên Ân FPP1 - Ngày OT (giờ)']),
      taFpp1NightPeople: num(r.ThienAn_FPP1_Dem_Nguoi ?? r['Thiên Ân FPP1 - Đêm Số người']),
      taFpp1NightOt: num(r.ThienAn_FPP1_Dem_OT ?? r['Thiên Ân FPP1 - Đêm OT (giờ)']),
      taFpp2DayPeople: num(r.ThienAn_FPP2_Ngay_Nguoi ?? r['Thiên Ân FPP2 - Ngày Số người']),
      taFpp2DayOt: num(r.ThienAn_FPP2_Ngay_OT ?? r['Thiên Ân FPP2 - Ngày OT (giờ)']),
      taFpp2NightPeople: num(r.ThienAn_FPP2_Dem_Nguoi ?? r['Thiên Ân FPP2 - Đêm Số người']),
      taFpp2NightOt: num(r.ThienAn_FPP2_Dem_OT ?? r['Thiên Ân FPP2 - Đêm OT (giờ)']),
    }));
}

function mapCpRecruitmentRows(rows: Record<string, unknown>[]): CpRecruitmentRow[] {
  return rows
    .filter((r) => {
      const d = String(r.Date ?? r.date ?? '').trim();
      return d.toLowerCase() !== 'total';
    })
    .map((r) => ({
      plant: normalizePlant(r.Plant ?? r.plant ?? r.Further_Label),
      date: String(r.Date ?? r.date ?? ''),
      recruitedByCp: num(r.Recruited_By_CP ?? r['Recruited by CP'] ?? r.recruitedByCp),
      resignOrNotComing: num(
        r.Resign_Not_Coming ?? r['Resign/Not coming to work'] ?? r.resignOrNotComing
      ),
    }));
}
