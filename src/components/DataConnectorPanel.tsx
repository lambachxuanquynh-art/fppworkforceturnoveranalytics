import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Link2,
  RefreshCw,
  RotateCcw,
  Share2,
  Upload,
} from 'lucide-react';
import type { WorkforceDataset } from '../types/workforce';
import { downloadSampleExcelTemplate, parseWorkbookBuffer } from '../utils/excelSync';
import { parseGoogleSheetUrl, syncGoogleSheetSmart } from '../utils/gsheetClient';

import { DEFAULT_CONTRACTOR_DAILY, DEFAULT_CP_RECRUITMENT } from '../data/defaultWorkforceData';

interface DataConnectorPanelProps {
  dataset: WorkforceDataset;
  authToken: string | null;
  linkedSheetUrl: string;
  onLinkedSheetUrlChange: (url: string) => void;
  onDatasetChange: (next: WorkforceDataset) => void;
  onResetDefault: () => void;
}

type SchemaTab =
  | 'floorplan'
  | 'area_std'
  | 'monthly'
  | 'exit_reasons'
  | 'volume'
  | 'contractor_daily'
  | 'cp_recruitment';

export const DataConnectorPanel: React.FC<DataConnectorPanelProps> = ({
  dataset,
  authToken,
  linkedSheetUrl,
  onLinkedSheetUrlChange,
  onDatasetChange,
  onResetDefault,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [gsheetUrl, setGsheetUrl] = useState(linkedSheetUrl);
  const [syncing, setSyncing] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [activeSchema, setActiveSchema] = useState<SchemaTab>('area_std');
  const [copiedTab, setCopiedTab] = useState<string | null>(null);

  useEffect(() => {
    setGsheetUrl(linkedSheetUrl);
  }, [linkedSheetUrl]);

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMessage(null);
    try {
      const buffer = await file.arrayBuffer();
      const isCsv = file.name.toLowerCase().endsWith('.csv');
      const result = parseWorkbookBuffer(
        buffer,
        dataset,
        `Excel: ${file.name}`,
        isCsv
      );
      onDatasetChange(result.dataset);
      setStatusMessage({
        type: 'success',
        text: `Đã nạp thành công từ "${file.name}" (${result.importedSheets.join(', ')})`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Lỗi đọc file Excel.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleGoogleSheetSync = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = gsheetUrl.trim();
    if (!trimmedUrl) {
      setStatusMessage({ type: 'error', text: 'Vui lòng dán đường dẫn Google Sheets.' });
      return;
    }

    setSyncing(true);
    setStatusMessage(null);
    try {
      const result = await syncGoogleSheetSmart(trimmedUrl, dataset, authToken);
      onLinkedSheetUrlChange(trimmedUrl);
      onDatasetChange(result.dataset);
      setStatusMessage({
        type: 'success',
        text: `Đồng bộ Google Sheets thành công (${result.importedSheets.join(', ')})`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Lỗi kết nối Google Sheets.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const copyShareableDashboardLink = async () => {
    const trimmed = gsheetUrl.trim();
    if (!parseGoogleSheetUrl(trimmed)) {
      setStatusMessage({
        type: 'error',
        text: 'Vui lòng nhập link Google Sheets hợp lệ trước khi tạo link chia sẻ.',
      });
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('sheet', trimmed);
    await navigator.clipboard.writeText(url.toString());
    setCopiedShareLink(true);
    setTimeout(() => setCopiedShareLink(false), 2500);
  };

  const copySchemaTSV = async (tab: SchemaTab) => {
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];

    if (tab === 'floorplan') {
      headers = [
        'Plant', 'AreaCode', 'ZoneName', 'GroupCategory',
        'Staff_2024', 'Worker_2024', 'Staff_2025', 'Worker_2025',
        'Staff_06_2026', 'Worker_06_2026', 'Staff_11_2026', 'Worker_11_2026',
      ];
      rows = dataset.floorplanZones.map((z) => [
        z.plant, z.areaCode, z.zoneName, z.groupCategory,
        z.staff2024, z.worker2024, z.staff2025, z.worker2025,
        z.staffJun2026, z.workerJun2026, z.staffNov2026, z.workerNov2026,
      ]);
    } else if (tab === 'area_std') {
      headers = [
        'Plant', 'AreaCode', 'AreaLabel', 'Act_Manpower',
        'STD_Manpower_2027', 'Turnover_Rate_Nov_Pct', 'Quit_Count_Nov',
      ];
      rows = dataset.areaStandards.map((a) => [
        a.plant, a.areaCode, a.areaLabel, a.actManpower,
        a.stdManpower2027, a.turnoverRateNov, a.quitCountNov,
      ]);
    } else if (tab === 'monthly') {
      headers = [
        'Plant', 'MonthIndex', 'MonthLabel', 'Manpower_Actual', 'Manpower_Budget',
        'Quit_Job', 'Turnover_Target_Pct', 'Production_Ton', 'SKU_Count', 'Utilization_Pct', 'Note',
      ];
      rows = dataset.monthlyMetrics.map((m) => [
        m.plant, m.monthIndex, m.monthLabel, m.manpowerActual, m.manpowerBudget,
        m.quitJob, m.turnoverTarget, m.productionTon, m.skuCount, m.utilizationPct, m.note ?? '',
      ]);
    } else if (tab === 'exit_reasons') {
      headers = ['Plant', 'Reason_EN', 'Reason_VI', 'Q1', 'Q2', 'Q3', 'Q4'];
      rows = dataset.exitReasons.map((r) => [
        r.plant, r.reasonEn, r.reasonVi, r.q1, r.q2, r.q3, r.q4,
      ]);
    } else if (tab === 'volume') {
      headers = ['Plant', 'Volume_2024', 'Volume_2025', 'Volume_06_2026', 'Volume_11_2026'];
      rows = dataset.volumeSummary.map((v) => [
        v.plant, v.volume2024, v.volume2025, v.volumeJun2026, v.volumeNov2026,
      ]);
    } else if (tab === 'contractor_daily') {
      headers = [
        'Ngay',
        'NDP_FPP1_Ngay_Nguoi', 'NDP_FPP1_Ngay_OT', 'NDP_FPP1_Dem_Nguoi', 'NDP_FPP1_Dem_OT',
        'ThienAn_FPP1_Ngay_Nguoi', 'ThienAn_FPP1_Ngay_OT', 'ThienAn_FPP1_Dem_Nguoi', 'ThienAn_FPP1_Dem_OT',
        'ThienAn_FPP2_Ngay_Nguoi', 'ThienAn_FPP2_Ngay_OT', 'ThienAn_FPP2_Dem_Nguoi', 'ThienAn_FPP2_Dem_OT',
      ];
      const src =
        dataset.contractorDaily && dataset.contractorDaily.length > 0
          ? dataset.contractorDaily
          : DEFAULT_CONTRACTOR_DAILY ?? [];
      rows = src.map((c) => [
        c.date,
        c.ndpFpp1DayPeople, c.ndpFpp1DayOt, c.ndpFpp1NightPeople, c.ndpFpp1NightOt,
        c.taFpp1DayPeople, c.taFpp1DayOt, c.taFpp1NightPeople, c.taFpp1NightOt,
        c.taFpp2DayPeople, c.taFpp2DayOt, c.taFpp2NightPeople, c.taFpp2NightOt,
      ]);
    } else {
      headers = ['Plant', 'Further_Label', 'Date', 'Recruited_By_CP', 'Resign_Not_Coming'];
      const src =
        dataset.cpRecruitment && dataset.cpRecruitment.length > 0
          ? dataset.cpRecruitment
          : DEFAULT_CP_RECRUITMENT ?? [];
      rows = src.map((r) => [
        r.plant,
        r.plant === 'FPP1' ? 'Further 1' : 'Further 2',
        r.date,
        r.recruitedByCp,
        r.resignOrNotComing,
      ]);
    }

    const tsv = [headers.join('\t'), ...rows.map((r) => r.join('\t'))].join('\n');
    await navigator.clipboard.writeText(tsv);
    setCopiedTab(tab);
    setTimeout(() => setCopiedTab(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Grid: Excel Upload/Template + Google Sheets Link */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Excel Import & Template */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-teal-900 font-display font-bold text-base">
              <FileSpreadsheet className="w-5 h-5" />
              Nguồn dữ liệu Excel (.xlsx / .csv)
            </div>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Tải về file Excel mẫu chứa đầy đủ 7 sheet chuẩn cho cả <strong>FPP1</strong> và{' '}
              <strong>FPP2</strong> (gồm cả Quản lý nhà thầu &amp; Tuyển dụng CP), nhập số liệu rồi tải ngược lên Dashboard.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => downloadSampleExcelTemplate(dataset)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Tải file Excel mẫu (.xlsx)
            </button>

            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 cursor-pointer transition-colors whitespace-nowrap shrink-0">
              <Upload className="w-4 h-4" />
              Tải lên Excel / CSV
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleExcelUpload}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setGsheetUrl('');
                onLinkedSheetUrlChange('');
                onResetDefault();
                setStatusMessage({ type: 'success', text: 'Đã khôi phục dữ liệu mẫu gốc.' });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Khôi phục mẫu gốc
            </button>
          </div>
        </section>

        {/* Google Sheets Connector */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-slate-900 font-display font-bold text-base">
              <Link2 className="w-5 h-5 text-emerald-700" />
              Liên kết Google Sheets trực tiếp (Chạy ổn định trên Vercel)
            </div>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Upload file mẫu lên Google Drive &rarr; Mở bằng Google Sheets &rarr; Chia sẻ chế độ{' '}
              <strong>&ldquo;Bất kỳ ai có đường liên kết đều có thể xem&rdquo;</strong> &rarr; Dán link vào đây.
            </p>
          </div>

          <div className="space-y-2.5">
            <form onSubmit={handleGoogleSheetSync} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                value={gsheetUrl}
                onChange={(e) => setGsheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
              <button
                type="submit"
                disabled={syncing}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Đang đồng bộ...' : 'Đồng bộ Google Sheet'}
              </button>
            </form>

            {gsheetUrl.trim() && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-500">
                  Link sẽ được lưu tự động để cập nhật khi mở lại trang.
                </span>
                <button
                  type="button"
                  onClick={copyShareableDashboardLink}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-900 hover:text-teal-700 whitespace-nowrap shrink-0"
                >
                  {copiedShareLink ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Đã copy link web kèm Sheet
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      Copy link chia sẻ (Vercel)
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {statusMessage && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs font-medium ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Sample Data Structure Reference */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Cấu trúc dữ liệu mẫu cần nhập (7 Sheet chuẩn cho Excel &amp; Google Sheets)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn từng sheet bên dưới để xem tên cột bắt buộc và bấm Copy để dán thẳng vào Google Sheets
            </p>
          </div>
          <button
            type="button"
            onClick={() => copySchemaTSV(activeSchema)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-900 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedTab === activeSchema ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Đã copy bảng dữ liệu
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy mẫu dán vào Google Sheet
              </>
            )}
          </button>
        </div>

        {/* Vertical Sheet Selector + Preview Table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-3 flex flex-col gap-1 p-1.5 bg-slate-100 rounded-lg">
            {[
              { id: 'area_std', label: '2_Area_STD_Turnover' },
              { id: 'monthly', label: '3_Monthly_Metrics' },
              { id: 'floorplan', label: '1_Floorplan_Manpower' },
              { id: 'exit_reasons', label: '4_Exit_Reasons' },
              { id: 'volume', label: '5_Volume_Summary' },
              { id: 'contractor_daily', label: '6_Contractor_Daily' },
              { id: 'cp_recruitment', label: '7_CP_Recruitment' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSchema(tab.id as SchemaTab)}
                className={`w-full text-left px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  activeSchema === tab.id
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Preview Table */}
          <div className="lg:col-span-9 overflow-x-auto border border-slate-200 rounded-lg">
          {activeSchema === 'area_std' && (
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-900 text-white font-mono">
                <tr>
                  <th className="py-2 px-3 text-left">Plant</th>
                  <th className="py-2 px-3 text-left">AreaCode</th>
                  <th className="py-2 px-3 text-left">AreaLabel</th>
                  <th className="py-2 px-3 text-right">Act_Manpower</th>
                  <th className="py-2 px-3 text-right">STD_Manpower_2027</th>
                  <th className="py-2 px-3 text-right">Turnover_Rate_Nov_Pct</th>
                  <th className="py-2 px-3 text-right">Quit_Count_Nov</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {dataset.areaStandards.slice(0, 6).map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold">{r.plant}</td>
                    <td className="py-2 px-3">{r.areaCode}</td>
                    <td className="py-2 px-3 font-sans">{r.areaLabel}</td>
                    <td className="py-2 px-3 text-right">{r.actManpower}</td>
                    <td className="py-2 px-3 text-right">{r.stdManpower2027}</td>
                    <td className="py-2 px-3 text-right">{r.turnoverRateNov}</td>
                    <td className="py-2 px-3 text-right">{r.quitCountNov}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeSchema === 'monthly' && (
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-900 text-white font-mono">
                <tr>
                  <th className="py-2 px-3 text-left">Plant</th>
                  <th className="py-2 px-3 text-right">MonthIndex</th>
                  <th className="py-2 px-3 text-left">MonthLabel</th>
                  <th className="py-2 px-3 text-right">Manpower_Actual</th>
                  <th className="py-2 px-3 text-right">Manpower_Budget</th>
                  <th className="py-2 px-3 text-right">Quit_Job</th>
                  <th className="py-2 px-3 text-right">Turnover_Target_Pct</th>
                  <th className="py-2 px-3 text-right">Production_Ton</th>
                  <th className="py-2 px-3 text-right">SKU_Count</th>
                  <th className="py-2 px-3 text-right">Utilization_Pct</th>
                  <th className="py-2 px-3 text-left">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {dataset.monthlyMetrics.slice(0, 6).map((m, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold">{m.plant}</td>
                    <td className="py-2 px-3 text-right">{m.monthIndex}</td>
                    <td className="py-2 px-3">{m.monthLabel}</td>
                    <td className="py-2 px-3 text-right">{m.manpowerActual}</td>
                    <td className="py-2 px-3 text-right">{m.manpowerBudget}</td>
                    <td className="py-2 px-3 text-right">{m.quitJob}</td>
                    <td className="py-2 px-3 text-right">{m.turnoverTarget}</td>
                    <td className="py-2 px-3 text-right">{m.productionTon}</td>
                    <td className="py-2 px-3 text-right">{m.skuCount}</td>
                    <td className="py-2 px-3 text-right">{m.utilizationPct}</td>
                    <td className="py-2 px-3 font-sans">{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeSchema === 'floorplan' && (
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-900 text-white font-mono">
                <tr>
                  <th className="py-2 px-2.5 text-left">Plant</th>
                  <th className="py-2 px-2.5 text-left">AreaCode</th>
                  <th className="py-2 px-2.5 text-left">ZoneName</th>
                  <th className="py-2 px-2.5 text-left">GroupCategory</th>
                  <th className="py-2 px-2.5 text-right">Staff_2024</th>
                  <th className="py-2 px-2.5 text-right">Worker_2024</th>
                  <th className="py-2 px-2.5 text-right">Staff_2025</th>
                  <th className="py-2 px-2.5 text-right">Worker_2025</th>
                  <th className="py-2 px-2.5 text-right">Staff_06_2026</th>
                  <th className="py-2 px-2.5 text-right">Worker_06_2026</th>
                  <th className="py-2 px-2.5 text-right">Staff_11_2026</th>
                  <th className="py-2 px-2.5 text-right">Worker_11_2026</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {dataset.floorplanZones.slice(0, 6).map((z) => (
                  <tr key={z.id} className="hover:bg-slate-50">
                    <td className="py-2 px-2.5 font-semibold">{z.plant}</td>
                    <td className="py-2 px-2.5">{z.areaCode}</td>
                    <td className="py-2 px-2.5 font-sans whitespace-nowrap">{z.zoneName}</td>
                    <td className="py-2 px-2.5 font-sans">{z.groupCategory}</td>
                    <td className="py-2 px-2.5 text-right">{z.staff2024}</td>
                    <td className="py-2 px-2.5 text-right">{z.worker2024}</td>
                    <td className="py-2 px-2.5 text-right">{z.staff2025}</td>
                    <td className="py-2 px-2.5 text-right">{z.worker2025}</td>
                    <td className="py-2 px-2.5 text-right">{z.staffJun2026}</td>
                    <td className="py-2 px-2.5 text-right">{z.workerJun2026}</td>
                    <td className="py-2 px-2.5 text-right">{z.staffNov2026}</td>
                    <td className="py-2 px-2.5 text-right">{z.workerNov2026}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeSchema === 'exit_reasons' && (
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-900 text-white font-mono">
                <tr>
                  <th className="py-2 px-3 text-left">Plant</th>
                  <th className="py-2 px-3 text-left">Reason_EN</th>
                  <th className="py-2 px-3 text-left">Reason_VI</th>
                  <th className="py-2 px-3 text-right">Q1</th>
                  <th className="py-2 px-3 text-right">Q2</th>
                  <th className="py-2 px-3 text-right">Q3</th>
                  <th className="py-2 px-3 text-right">Q4</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {dataset.exitReasons.slice(0, 6).map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold">{r.plant}</td>
                    <td className="py-2 px-3 font-sans">{r.reasonEn}</td>
                    <td className="py-2 px-3 font-sans">{r.reasonVi}</td>
                    <td className="py-2 px-3 text-right">{r.q1}</td>
                    <td className="py-2 px-3 text-right">{r.q2}</td>
                    <td className="py-2 px-3 text-right">{r.q3}</td>
                    <td className="py-2 px-3 text-right">{r.q4}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeSchema === 'volume' && (
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-900 text-white font-mono">
                <tr>
                  <th className="py-2 px-3 text-left">Plant</th>
                  <th className="py-2 px-3 text-right">Volume_2024</th>
                  <th className="py-2 px-3 text-right">Volume_2025</th>
                  <th className="py-2 px-3 text-right">Volume_06_2026</th>
                  <th className="py-2 px-3 text-right">Volume_11_2026</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {dataset.volumeSummary.map((v) => (
                  <tr key={v.plant} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold">{v.plant}</td>
                    <td className="py-2 px-3 text-right">{v.volume2024}</td>
                    <td className="py-2 px-3 text-right">{v.volume2025}</td>
                    <td className="py-2 px-3 text-right">{v.volumeJun2026}</td>
                    <td className="py-2 px-3 text-right">{v.volumeNov2026}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeSchema === 'contractor_daily' && (
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-900 text-white font-mono">
                <tr>
                  <th className="py-2 px-2 text-left">Ngay</th>
                  <th className="py-2 px-2 text-right">NDP_FPP1_Ngay_Nguoi</th>
                  <th className="py-2 px-2 text-right">NDP_FPP1_Ngay_OT</th>
                  <th className="py-2 px-2 text-right">NDP_FPP1_Dem_Nguoi</th>
                  <th className="py-2 px-2 text-right">NDP_FPP1_Dem_OT</th>
                  <th className="py-2 px-2 text-right">ThienAn_FPP1_Ngay_Nguoi</th>
                  <th className="py-2 px-2 text-right">ThienAn_FPP1_Ngay_OT</th>
                  <th className="py-2 px-2 text-right">ThienAn_FPP1_Dem_Nguoi</th>
                  <th className="py-2 px-2 text-right">ThienAn_FPP1_Dem_OT</th>
                  <th className="py-2 px-2 text-right">ThienAn_FPP2_Ngay_Nguoi</th>
                  <th className="py-2 px-2 text-right">ThienAn_FPP2_Ngay_OT</th>
                  <th className="py-2 px-2 text-right">ThienAn_FPP2_Dem_Nguoi</th>
                  <th className="py-2 px-2 text-right">ThienAn_FPP2_Dem_OT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {(dataset.contractorDaily ?? DEFAULT_CONTRACTOR_DAILY ?? []).slice(0, 6).map((c) => (
                  <tr key={c.date} className="hover:bg-slate-50">
                    <td className="py-2 px-2 font-semibold whitespace-nowrap">{c.date}</td>
                    <td className="py-2 px-2 text-right">{c.ndpFpp1DayPeople}</td>
                    <td className="py-2 px-2 text-right">{c.ndpFpp1DayOt}</td>
                    <td className="py-2 px-2 text-right">{c.ndpFpp1NightPeople}</td>
                    <td className="py-2 px-2 text-right">{c.ndpFpp1NightOt}</td>
                    <td className="py-2 px-2 text-right">{c.taFpp1DayPeople}</td>
                    <td className="py-2 px-2 text-right">{c.taFpp1DayOt}</td>
                    <td className="py-2 px-2 text-right">{c.taFpp1NightPeople}</td>
                    <td className="py-2 px-2 text-right">{c.taFpp1NightOt}</td>
                    <td className="py-2 px-2 text-right">{c.taFpp2DayPeople}</td>
                    <td className="py-2 px-2 text-right">{c.taFpp2DayOt}</td>
                    <td className="py-2 px-2 text-right">{c.taFpp2NightPeople}</td>
                    <td className="py-2 px-2 text-right">{c.taFpp2NightOt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeSchema === 'cp_recruitment' && (
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-900 text-white font-mono">
                <tr>
                  <th className="py-2 px-3 text-left">Plant</th>
                  <th className="py-2 px-3 text-left">Further_Label</th>
                  <th className="py-2 px-3 text-left">Date</th>
                  <th className="py-2 px-3 text-right">Recruited_By_CP</th>
                  <th className="py-2 px-3 text-right">Resign_Not_Coming</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {(dataset.cpRecruitment ?? DEFAULT_CP_RECRUITMENT ?? []).map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold">{r.plant}</td>
                    <td className="py-2 px-3 font-sans">{r.plant === 'FPP1' ? 'Further 1' : 'Further 2'}</td>
                    <td className="py-2 px-3">{r.date}</td>
                    <td className="py-2 px-3 text-right">{r.recruitedByCp}</td>
                    <td className="py-2 px-3 text-right">{r.resignOrNotComing}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          </div>
        </div>
      </section>
    </div>
  );
};
