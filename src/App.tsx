import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bot,
  Calendar,
  ChevronDown,
  Database,
  FileDown,
  FileText,
  Filter,
  HardHat,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  Presentation,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_WORKFORCE_DATASET } from './data/defaultWorkforceData';
import {
  AREA_OPTIONS,
  DEFAULT_DATE_FILTER,
  type AreaCode,
  type DateFilterState,
  type PlantId,
  type WorkforceDataset,
} from './types/workforce';
import {
  buildDashboardViewModel,
  getAvailableDateMetadata,
  isDateFilterActive,
} from './utils/aggregation';
import { exportSectionsToPDF, exportToPPT } from './utils/exportReports';
import { normalizeDateValue } from './utils/excelSync';
import { syncGoogleSheetSmart } from './utils/gsheetClient';
import { FloorplanManpowerView } from './components/FloorplanManpowerView';
import { HeadcountStdTable } from './components/HeadcountStdTable';
import { TurnoverAnalyticsSection } from './components/TurnoverAnalyticsSection';
import { ExitReasonsTable } from './components/ExitReasonsTable';
import { ContractorManagementSection } from './components/ContractorManagementSection';
import { DataConnectorPanel } from './components/DataConnectorPanel';
import { AiChatDrawer } from './components/AiChatDrawer';
import { LoginScreen } from './components/LoginScreen';

type NavSection = 'overview' | 'floorplan' | 'turnover' | 'exit' | 'contractor' | 'data';

const STORAGE_KEY = 'fpp_workforce_dataset_v1';
const GSHEET_URL_STORAGE_KEY = 'fpp_gsheet_url_v1';

export default function App() {
  const [dataset, setDataset] = useState<WorkforceDataset>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WorkforceDataset;
        return {
          ...DEFAULT_WORKFORCE_DATASET,
          ...parsed,
          contractorDaily:
            parsed.contractorDaily && parsed.contractorDaily.length > 0
              ? parsed.contractorDaily.map((r) => ({ ...r, date: normalizeDateValue(r.date) }))
              : DEFAULT_WORKFORCE_DATASET.contractorDaily,
          cpRecruitment:
            parsed.cpRecruitment && parsed.cpRecruitment.length > 0
              ? parsed.cpRecruitment.map((r) => ({ ...r, date: normalizeDateValue(r.date) }))
              : DEFAULT_WORKFORCE_DATASET.cpRecruitment,
        };
      }
    } catch {
      // ignore storage read error
    }
    return DEFAULT_WORKFORCE_DATASET;
  });

  const [linkedSheetUrl, setLinkedSheetUrl] = useState<string>(() => {
    try {
      const paramSheet = new URLSearchParams(window.location.search).get('sheet');
      if (paramSheet) return paramSheet.trim();
      return localStorage.getItem(GSHEET_URL_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  // Session token kept strictly in React memory (never persisted in localStorage/sessionStorage)
  const [authSession, setAuthSession] = useState<{ token: string; username: string } | null>(null);

  const [activeTab, setActiveTab] = useState<NavSection>('overview');
  const [plantFilter, setPlantFilter] = useState<PlantId>('ALL');
  const [areaFilter, setAreaFilter] = useState<AreaCode>('ALL');
  const [dateFilter, setDateFilter] = useState<DateFilterState>(DEFAULT_DATE_FILTER);
  const [chatOpen, setChatOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [exporting, setExporting] = useState<'ppt' | 'pdf' | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const floorplanSectionRef = useRef<HTMLDivElement>(null);
  const stdSectionRef = useRef<HTMLDivElement>(null);
  const turnoverSectionRef = useRef<HTMLDivElement>(null);
  const exitSectionRef = useRef<HTMLDivElement>(null);
  const contractorSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
    } catch {
      // ignore storage quota error
    }
  }, [dataset]);

  useEffect(() => {
    try {
      if (linkedSheetUrl) {
        localStorage.setItem(GSHEET_URL_STORAGE_KEY, linkedSheetUrl);
      } else {
        localStorage.removeItem(GSHEET_URL_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota error
    }
  }, [linkedSheetUrl]);

  // Auto-sync when authenticated and opening shared Vercel link with ?sheet=... or saved Google Sheet URL
  useEffect(() => {
    if (!authSession || !linkedSheetUrl) return;
    let cancelled = false;
    syncGoogleSheetSmart(linkedSheetUrl, dataset, authSession.token)
      .then((res) => {
        if (!cancelled) {
          setDataset(res.dataset);
        }
      })
      .catch(() => {
        // Keep cached dataset silently if auto-sync fails on startup
      });
    return () => {
      cancelled = true;
    };
    // Run when session becomes active
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession?.token]);

  const dateMeta = useMemo(() => getAvailableDateMetadata(dataset), [dataset]);
  const hasDateFilter = isDateFilterActive(dateFilter);

  const vm = useMemo(
    () => buildDashboardViewModel(dataset, plantFilter, areaFilter, dateFilter),
    [dataset, plantFilter, areaFilter, dateFilter]
  );

  // Per-area headcount and turnover snapshot for dedicated vertical Area Filter Column
  const areaMetaMap = useMemo(() => {
    const baseVm = buildDashboardViewModel(dataset, plantFilter, 'ALL', dateFilter);
    const map = new Map<AreaCode, { count: number; turnover?: number }>();
    map.set('ALL', {
      count: baseVm.totals.actManpowerTotal,
      turnover: baseVm.totals.avgTurnoverPct,
    });
    for (const a of baseVm.areaStandards) {
      map.set(a.areaCode, { count: a.actManpower, turnover: a.turnoverRateNov });
    }
    const adminZone = baseVm.zones.find((z) => z.areaCode === 'ADMIN');
    if (adminZone) map.set('ADMIN', { count: adminZone.totalNov2026 });
    return map;
  }, [dataset, plantFilter, dateFilter]);

  const handleExportPPT = async () => {
    setExporting('ppt');
    setExportNotice(null);
    try {
      await exportToPPT(vm, dataset);
    } catch (err) {
      setExportNotice(err instanceof Error ? err.message : 'Không thể xuất file PowerPoint.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportPDF = async () => {
    setExporting('pdf');
    setExportNotice(null);
    try {
      if (activeTab !== 'overview') {
        setActiveTab('overview');
        await new Promise((r) => setTimeout(r, 400));
      }
      const sections = [
        floorplanSectionRef.current,
        stdSectionRef.current,
        turnoverSectionRef.current,
        exitSectionRef.current,
        contractorSectionRef.current,
      ].filter((el): el is HTMLDivElement => Boolean(el));
      await exportSectionsToPDF(sections, plantFilter, areaFilter);
    } catch (err) {
      setExportNotice(err instanceof Error ? err.message : 'Không thể xuất file PDF.');
    } finally {
      setExporting(null);
    }
  };

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: 'Báo cáo tổng hợp', icon: LayoutGrid },
    { id: 'floorplan', label: 'Sơ đồ nhân sự xưởng', icon: MapPin },
    { id: 'turnover', label: 'Turnover', icon: BarChart3 },
    { id: 'exit', label: 'Lý do nghỉ việc', icon: Users },
    { id: 'contractor', label: 'Quản lý nhà thầu', icon: HardHat },
    { id: 'data', label: 'Excel & Google Sheet', icon: Database },
  ];

  const activeNavTitle = navItems.find((n) => n.id === activeTab)?.label ?? 'Báo cáo tổng hợp';
  const activeAreaLabel =
    AREA_OPTIONS.find((opt) => opt.code === areaFilter)?.label ?? 'Tất cả khu vực';

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800 shrink-0">
        <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap">
          FPP Workforce
        </span>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Đóng thanh điều hướng"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {/* Đề mục báo cáo (Vertical Navigation) */}
        <div>
          <div className="px-3 mb-2 text-[11px] font-semibold text-slate-400">
            Đề mục báo cáo
          </div>
          <nav className="flex flex-col space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-teal-800 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bộ lọc Nhà máy (Vertical inside unified sidebar) */}
        <div className="border-t border-slate-800 pt-4">
          <div className="px-3 mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
              <Filter className="w-3 h-3" />
              Lọc theo nhà máy
            </span>
            {(plantFilter !== 'ALL' || areaFilter !== 'ALL' || hasDateFilter) && (
              <button
                type="button"
                onClick={() => {
                  setPlantFilter('ALL');
                  setAreaFilter('ALL');
                  setDateFilter(DEFAULT_DATE_FILTER);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-teal-300 hover:text-teal-200"
              >
                <RotateCcw className="w-3 h-3" />
                Đặt lại tất cả
              </button>
            )}
          </div>
          <div className="flex flex-col space-y-1">
            {(
              [
                { id: 'ALL', label: 'Cả xưởng (FPP1 + FPP2)' },
                { id: 'FPP1', label: 'Nhà máy FPP1' },
                { id: 'FPP2', label: 'Nhà máy FPP2' },
              ] as Array<{ id: PlantId; label: string }>
            ).map((plant) => {
              const active = plantFilter === plant.id;
              return (
                <button
                  key={plant.id}
                  type="button"
                  onClick={() => setPlantFilter(plant.id)}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {plant.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-slate-800 text-[11px] text-slate-400 space-y-2 shrink-0">
        <div className="flex items-center gap-1.5 text-slate-300 font-medium truncate">
          <FileText className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{dataset.sourceLabel}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono tabular-nums text-slate-500">
            Cập nhật: {new Date(dataset.lastUpdated).toLocaleDateString('vi-VN')}
          </span>
          <button
            type="button"
            onClick={() => {
              setAuthSession(null);
              setChatOpen(false);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-300 hover:text-rose-200 whitespace-nowrap"
          >
            <LogOut className="w-3 h-3" />
            Đăng xuất ({authSession?.username})
          </button>
        </div>
      </div>
    </div>
  );

  if (!authSession) {
    return (
      <LoginScreen
        onAuthenticated={(token, username) => setAuthSession({ token, username })}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Unified Vertical Sidebar (Đề mục + Bộ lọc Nhà máy & Khu vực) */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900 text-slate-100 border-r border-slate-800 no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-slate-900 text-slate-100 h-full shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Workspace Shell */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 min-w-0 text-sm">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Mở thanh menu và bộ lọc"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-semibold text-slate-900 truncate">{activeNavTitle}</span>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500 hidden sm:inline whitespace-nowrap shrink-0">
              {plantFilter === 'ALL' ? 'Cả xưởng (FPP1 + FPP2)' : plantFilter}
            </span>
            <span className="text-slate-300 hidden md:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500 hidden md:inline truncate">
              {activeAreaLabel}
            </span>
            {hasDateFilter && (
              <>
                <span className="text-slate-300 hidden xl:inline" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-medium text-teal-800 hidden xl:inline truncate">
                  {vm.dateFilterLabel}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportPPT}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Presentation className="w-3.5 h-3.5 text-amber-700" />
              {exporting === 'ppt' ? 'Đang xuất PPT...' : 'Xuất PPT'}
            </button>

            <button
              type="button"
              onClick={handleExportPDF}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5 text-rose-700" />
              {exporting === 'pdf' ? 'Đang xuất PDF...' : 'Xuất PDF'}
            </button>

            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="w-3.5 h-3.5" />
              AI Chat
            </button>
          </div>
        </header>

        {exportNotice && (
          <div className="mx-4 sm:mx-6 mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
            {exportNotice}
          </div>
        )}

        {/* Main Dashboard Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-6">
          {/* Horizontal Filter Bar: Area Dropdown + Date/Month/Year Controls */}
          {activeTab !== 'data' && (
            <section
              aria-label="Bộ lọc khu vực và thời gian"
              className="bg-white border border-slate-200 rounded-xl px-4 py-3 no-print"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap xl:flex-nowrap items-end gap-2.5">
                {/* Area Dropdown */}
                <div className="col-span-2 sm:col-span-3 lg:min-w-[205px] xl:flex-1">
                  <label
                    htmlFor="horizontal-filter-area"
                    className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 mb-1"
                  >
                    <MapPin className="w-3 h-3 text-teal-700" />
                    Khu vực
                  </label>
                  <div className="relative">
                    <select
                      id="horizontal-filter-area"
                      value={areaFilter}
                      onChange={(e) => setAreaFilter(e.target.value as AreaCode)}
                      className="w-full h-9 appearance-none pl-3 pr-8 text-xs font-medium bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-900 rounded-lg focus:outline-none focus:border-teal-700 focus:bg-white transition-colors"
                    >
                      {AREA_OPTIONS.map((opt) => {
                        const meta = areaMetaMap.get(opt.code);
                        const suffix = meta
                          ? ` (${meta.count}${
                              typeof meta.turnover === 'number' && opt.code !== 'ALL'
                                ? ` · ${meta.turnover.toFixed(1)}%`
                                : ''
                            })`
                          : '';
                        return (
                          <option key={opt.code} value={opt.code}>
                            {opt.label}
                            {suffix}
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div className="hidden xl:block w-px h-9 bg-slate-200 shrink-0 mx-0.5" aria-hidden="true" />

                {/* Year Dropdown */}
                <div className="xl:w-[104px] shrink-0">
                  <label
                    htmlFor="filter-year"
                    className="flex items-center gap-1 text-[11px] font-medium text-slate-500 mb-1"
                  >
                    <Calendar className="w-3 h-3 text-slate-400" />
                    Năm
                  </label>
                  <div className="relative">
                    <select
                      id="filter-year"
                      value={dateFilter.year}
                      onChange={(e) => setDateFilter((prev) => ({ ...prev, year: e.target.value }))}
                      className="w-full h-9 appearance-none pl-2.5 pr-7 text-xs font-medium bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-900 rounded-lg focus:outline-none focus:border-teal-700 focus:bg-white transition-colors"
                    >
                      <option value="ALL">Tất cả</option>
                      {dateMeta.years.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {/* Month Dropdown */}
                <div className="xl:w-[118px] shrink-0">
                  <label
                    htmlFor="filter-month"
                    className="block text-[11px] font-medium text-slate-500 mb-1"
                  >
                    Tháng
                  </label>
                  <div className="relative">
                    <select
                      id="filter-month"
                      value={dateFilter.month}
                      onChange={(e) => setDateFilter((prev) => ({ ...prev, month: e.target.value }))}
                      className="w-full h-9 appearance-none pl-2.5 pr-7 text-xs font-medium bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-900 rounded-lg focus:outline-none focus:border-teal-700 focus:bg-white transition-colors"
                    >
                      <option value="ALL">Tất cả</option>
                      {dateMeta.months.map((m) => (
                        <option key={m} value={String(m)}>
                          Tháng {String(m).padStart(2, '0')}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {/* Day Dropdown */}
                <div className="xl:w-[110px] shrink-0">
                  <label
                    htmlFor="filter-day"
                    className="block text-[11px] font-medium text-slate-500 mb-1"
                  >
                    Ngày
                  </label>
                  <div className="relative">
                    <select
                      id="filter-day"
                      value={dateFilter.day}
                      onChange={(e) => setDateFilter((prev) => ({ ...prev, day: e.target.value }))}
                      className="w-full h-9 appearance-none pl-2.5 pr-7 text-xs font-medium bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-900 rounded-lg focus:outline-none focus:border-teal-700 focus:bg-white transition-colors"
                    >
                      <option value="ALL">Tất cả</option>
                      {dateMeta.days.map((d) => (
                        <option key={d} value={String(d)}>
                          Ngày {String(d).padStart(2, '0')}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {/* Date From */}
                <div className="xl:w-[140px] shrink-0">
                  <label
                    htmlFor="filter-date-from"
                    className="block text-[11px] font-medium text-slate-500 mb-1"
                  >
                    Từ ngày
                  </label>
                  <input
                    id="filter-date-from"
                    type="date"
                    value={dateFilter.dateFrom}
                    min={dateMeta.minIso || undefined}
                    max={dateFilter.dateTo || dateMeta.maxIso || undefined}
                    onChange={(e) => setDateFilter((prev) => ({ ...prev, dateFrom: e.target.value }))}
                    className="w-full h-9 px-2.5 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-900 rounded-lg focus:outline-none focus:border-teal-700 focus:bg-white transition-colors"
                  />
                </div>

                {/* Date To */}
                <div className="xl:w-[140px] shrink-0">
                  <label
                    htmlFor="filter-date-to"
                    className="block text-[11px] font-medium text-slate-500 mb-1"
                  >
                    Đến ngày
                  </label>
                  <input
                    id="filter-date-to"
                    type="date"
                    value={dateFilter.dateTo}
                    min={dateFilter.dateFrom || dateMeta.minIso || undefined}
                    max={dateMeta.maxIso || undefined}
                    onChange={(e) => setDateFilter((prev) => ({ ...prev, dateTo: e.target.value }))}
                    className="w-full h-9 px-2.5 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-900 rounded-lg focus:outline-none focus:border-teal-700 focus:bg-white transition-colors"
                  />
                </div>

                {/* Reset Horizontal Filters */}
                <div className="shrink-0">
                  <button
                    type="button"
                    disabled={areaFilter === 'ALL' && !hasDateFilter}
                    onClick={() => {
                      setAreaFilter('ALL');
                      setDateFilter(DEFAULT_DATE_FILTER);
                    }}
                    className="h-9 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    Đặt lại
                  </button>
                </div>
              </div>
            </section>
          )}
          {activeTab === 'overview' && (
            <>
              <div ref={floorplanSectionRef}>
                <FloorplanManpowerView vm={vm} onSelectArea={setAreaFilter} />
              </div>
              <div ref={stdSectionRef}>
                <HeadcountStdTable vm={vm} onSelectArea={setAreaFilter} />
              </div>
              <div ref={turnoverSectionRef}>
                <TurnoverAnalyticsSection vm={vm} onSelectArea={setAreaFilter} />
              </div>
              <div ref={exitSectionRef}>
                <ExitReasonsTable vm={vm} />
              </div>
              <div ref={contractorSectionRef}>
                <ContractorManagementSection
                  vm={vm}
                  onResetDateFilter={() => setDateFilter(DEFAULT_DATE_FILTER)}
                />
              </div>
            </>
          )}

          {activeTab === 'floorplan' && (
            <>
              <FloorplanManpowerView vm={vm} onSelectArea={setAreaFilter} />
              <HeadcountStdTable vm={vm} onSelectArea={setAreaFilter} />
            </>
          )}

          {activeTab === 'turnover' && (
            <>
              <TurnoverAnalyticsSection vm={vm} onSelectArea={setAreaFilter} />
              <HeadcountStdTable vm={vm} onSelectArea={setAreaFilter} />
            </>
          )}

          {activeTab === 'exit' && <ExitReasonsTable vm={vm} />}

          {activeTab === 'contractor' && (
            <ContractorManagementSection
              vm={vm}
              onResetDateFilter={() => setDateFilter(DEFAULT_DATE_FILTER)}
            />
          )}

          {activeTab === 'data' && (
            <DataConnectorPanel
              dataset={dataset}
              authToken={authSession.token}
              linkedSheetUrl={linkedSheetUrl}
              onLinkedSheetUrlChange={setLinkedSheetUrl}
              onDatasetChange={setDataset}
              onResetDefault={() => setDataset(DEFAULT_WORKFORCE_DATASET)}
            />
          )}
        </main>
      </div>

      {/* AI Chat Box Drawer */}
      <AiChatDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        vm={vm}
        dataset={dataset}
        authToken={authSession.token}
      />
    </div>
  );
}
