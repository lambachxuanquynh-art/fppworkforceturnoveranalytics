export type PlantId = 'ALL' | 'FPP1' | 'FPP2';
export type ConcretePlant = 'FPP1' | 'FPP2';

export type AreaCode =
  | 'ALL'
  | 'PREPARATION'
  | 'TUMBLER'
  | 'PACKING'
  | 'IQF'
  | 'CARTONING'
  | 'SA_LOWRISK'
  | 'SA_HIGHRISK'
  | 'INGREDIENT'
  | 'PREMIX'
  | 'ADMIN';

export interface FloorplanZoneRow {
  id: string;
  plant: ConcretePlant;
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
}

export interface AreaStandardRow {
  plant: ConcretePlant;
  areaCode: Exclude<AreaCode, 'ALL'>;
  areaLabel: string;
  actManpower: number;
  stdManpower2027: number;
  turnoverRateNov: number;
  quitCountNov: number;
}

export interface MonthlyMetricRow {
  plant: ConcretePlant;
  monthIndex: number; // 1..11
  monthLabel: string; // Jan..Nov
  manpowerActual: number;
  manpowerBudget: number;
  quitJob: number;
  turnoverTarget: number; // e.g., 5.0 (%)
  productionTon: number;
  skuCount: number;
  utilizationPct: number;
  note?: string;
}

export interface ExitReasonRow {
  plant: ConcretePlant;
  reasonEn: string;
  reasonVi: string;
  q1: number;
  q2: number;
  q3: number;
  q4: number;
}

export interface PlantVolumeSummary {
  plant: ConcretePlant;
  volume2024: number;
  volume2025: number;
  volumeJun2026: number;
  volumeNov2026: number;
}

export interface ContractorDailyRow {
  date: string; // e.g. '19/11/2026'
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
}

export interface CpRecruitmentRow {
  plant: ConcretePlant; // FPP1 = Further 1, FPP2 = Further 2
  date: string; // e.g. '01/12/2026'
  recruitedByCp: number;
  resignOrNotComing: number;
}

export interface DateFilterState {
  year: string; // 'ALL' | '2026' | ...
  month: string; // 'ALL' | '1'..'12'
  day: string; // 'ALL' | '1'..'31'
  dateFrom: string; // '' | 'YYYY-MM-DD'
  dateTo: string; // '' | 'YYYY-MM-DD'
}

export const DEFAULT_DATE_FILTER: DateFilterState = {
  year: 'ALL',
  month: 'ALL',
  day: 'ALL',
  dateFrom: '',
  dateTo: '',
};

export interface WorkforceDataset {
  sourceLabel: string;
  lastUpdated: string;
  floorplanZones: FloorplanZoneRow[];
  areaStandards: AreaStandardRow[];
  monthlyMetrics: MonthlyMetricRow[];
  exitReasons: ExitReasonRow[];
  volumeSummary: PlantVolumeSummary[];
  contractorDaily?: ContractorDailyRow[];
  cpRecruitment?: CpRecruitmentRow[];
}

export const AREA_OPTIONS: Array<{ code: AreaCode; label: string }> = [
  { code: 'ALL', label: 'Tất cả khu vực' },
  { code: 'PREPARATION', label: 'Preparation & Cooking' },
  { code: 'TUMBLER', label: 'Tumbler / Tumbling' },
  { code: 'PACKING', label: 'Packing' },
  { code: 'IQF', label: 'IQF / Cooling' },
  { code: 'CARTONING', label: 'Cartoning' },
  { code: 'SA_LOWRISK', label: 'SA Low Risk' },
  { code: 'SA_HIGHRISK', label: 'SA High Risk' },
  { code: 'INGREDIENT', label: 'Ingredient Worker' },
  { code: 'PREMIX', label: 'Premix Worker' },
  { code: 'ADMIN', label: 'Admin + Data' },
];
