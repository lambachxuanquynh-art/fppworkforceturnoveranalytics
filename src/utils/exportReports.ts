import PptxGenJS from 'pptxgenjs';
import { jsPDF } from 'jspdf';
import { toPng } from 'html-to-image';
import { buildDashboardViewModel, type DashboardViewModel } from './aggregation';
import type { WorkforceDataset } from '../types/workforce';

function addSlideHeader(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  title: string,
  subtitle: string
) {
  slide.background = { color: 'F8FAFC' };
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.333,
    h: 0.72,
    fill: { color: '0F172A' },
    line: { color: '0F172A', pt: 0 },
  });
  slide.addText(title, {
    x: 0.4,
    y: 0.12,
    w: 9.2,
    h: 0.46,
    fontSize: 15,
    bold: true,
    color: 'FFFFFF',
  });
  slide.addText(subtitle, {
    x: 9.6,
    y: 0.17,
    w: 3.33,
    h: 0.36,
    fontSize: 9.5,
    color: '94A3B8',
    align: 'right',
  });
}

function addFloorplanBox(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    title: string;
    fillColor: string;
    borderColor: string;
    staff: [number, number, number, number];
    worker: [number, number, number, number];
    showWorkerRow?: boolean;
  }
) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x: opts.x,
    y: opts.y,
    w: opts.w,
    h: opts.h,
    fill: { color: opts.fillColor },
    line: { color: opts.borderColor, pt: 1.2 },
    rectRadius: 0.06,
  });

  const totalNov = opts.staff[3] + opts.worker[3];
  slide.addText(
    [
      { text: `${opts.title} (${totalNov})\n`, options: { bold: true, fontSize: 8.5, color: '0F172A' } },
      { text: '          2024    2025    6/26   11/26\n', options: { fontSize: 7, color: '64748B', bold: true } },
      {
        text: `${opts.showWorkerRow ? 'Staff ' : 'Total '}  ${String(opts.staff[0]).padStart(3)}     ${String(opts.staff[1]).padStart(3)}     ${String(opts.staff[2]).padStart(3)}     ${String(opts.staff[3]).padStart(3)}`,
        options: { fontSize: 7.5, color: '0F172A', fontFace: 'Courier New', bold: true },
      },
      ...(opts.showWorkerRow
        ? [
            {
              text: `\nWork.   ${String(opts.worker[0]).padStart(3)}     ${String(opts.worker[1]).padStart(3)}     ${String(opts.worker[2]).padStart(3)}     ${String(opts.worker[3]).padStart(3)}`,
              options: { fontSize: 7.5, color: '0F4C5C', fontFace: 'Courier New', bold: true },
            },
          ]
        : []),
    ],
    {
      x: opts.x + 0.07,
      y: opts.y + 0.05,
      w: opts.w - 0.14,
      h: opts.h - 0.1,
      valign: 'top',
    }
  );
}

export async function exportToPPT(vm: DashboardViewModel, dataset: WorkforceDataset) {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pptx.author = 'FPP HR & IT Analytics';
  pptx.title = `FPP Workforce Report (${vm.plantFilter})`;

  const plantLabel = vm.plantFilter === 'ALL' ? 'Cả xưởng (FPP1 + FPP2)' : vm.plantFilter;
  const areaLabel = vm.areaFilter === 'ALL' ? 'Tất cả khu vực' : vm.areaFilter;
  const dateStr = new Date().toLocaleDateString('vi-VN');
  const subtitle = `${plantLabel} · ${areaLabel}${vm.dateFilterLabel !== 'Tất cả thời gian' ? ` · ${vm.dateFilterLabel}` : ''} · ${dateStr}`;

  const vmFpp1 = buildDashboardViewModel(dataset, 'FPP1', vm.areaFilter, vm.dateFilter);
  const vmFpp2 = buildDashboardViewModel(dataset, 'FPP2', vm.areaFilter, vm.dateFilter);
  const vmAll = buildDashboardViewModel(dataset, 'ALL', vm.areaFilter, vm.dateFilter);

  // =========================================================================
  // SLIDE 1: 7 Native Editable KPI Cards + FPP1 vs FPP2 Comparison Table
  // =========================================================================
  const s1 = pptx.addSlide();
  addSlideHeader(pptx, s1, 'TỔNG QUAN NHÂN SỰ, ĐỊNH BIÊN & SO SÁNH FPP1 / FPP2', subtitle);

  const kpiCards = [
    { label: 'Avg. Turnover (Jan–Nov)', val: `${vm.totals.avgTurnoverPct.toFixed(1)}%`, color: vm.totals.avgTurnoverPct <= vm.totals.kpiTargetPct ? '16A34A' : 'DC2626', bg: 'FFFFFF' },
    { label: 'KPI Target', val: `${vm.totals.kpiTargetPct.toFixed(1)}%`, color: '0F172A', bg: 'FFFFFF' },
    { label: 'Budget Manpower', val: vm.totals.latestBudget.toLocaleString(), color: 'FFFFFF', bg: '0F172A', labelColor: '94A3B8' },
    { label: 'Actual Manpower (T11)', val: vm.totals.latestActual.toLocaleString(), color: '0F172A', bg: 'FFFFFF' },
    { label: 'Diff (Act - Budget)', val: vm.totals.latestDiff > 0 ? `+${vm.totals.latestDiff}` : String(vm.totals.latestDiff), color: vm.totals.latestDiff < 0 ? 'DC2626' : '16A34A', bg: 'FFFFFF' },
    { label: 'Sản lượng T11 (Tấn)', val: vm.totals.latestProduction.toLocaleString(), color: '16A34A', bg: 'FFFFFF' },
    { label: 'Utilization', val: `${vm.totals.latestUtilization}%`, color: '0F4C5C', bg: 'FFFFFF' },
  ];

  kpiCards.forEach((k, idx) => {
    const x = 0.4 + idx * 1.81;
    s1.addShape(pptx.ShapeType.roundRect, {
      x,
      y: 0.92,
      w: 1.72,
      h: 1.15,
      fill: { color: k.bg },
      line: { color: k.bg === '0F172A' ? '0F172A' : 'CBD5E1', pt: 1 },
      rectRadius: 0.06,
    });
    s1.addText(k.label, {
      x: x + 0.1,
      y: 1.0,
      w: 1.52,
      h: 0.36,
      fontSize: 8.5,
      color: k.labelColor ?? '64748B',
      bold: true,
    });
    s1.addText(k.val, {
      x: x + 0.1,
      y: 1.38,
      w: 1.52,
      h: 0.55,
      fontSize: 18,
      bold: true,
      color: k.color,
    });
  });

  s1.addText('Bảng đối chiếu tổng hợp giữa Nhà máy FPP1, FPP2 và Cả xưởng', {
    x: 0.4,
    y: 2.28,
    w: 12.5,
    h: 0.32,
    fontSize: 12.5,
    bold: true,
    color: '0F172A',
  });

  const compHeader = [
    [
      { text: 'Chỉ số vận hành (KPI)', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF' } },
      { text: 'Nhà máy FPP1', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Nhà máy FPP2', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Cả xưởng (FPP1 + FPP2)', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
    ],
  ];

  const compRows = [
    ['Tổng nhân sự trên sơ đồ (Staff + Worker 11/2026)', vmFpp1.totals.totalManpowerNov2026, vmFpp2.totals.totalManpowerNov2026, vmAll.totals.totalManpowerNov2026],
    ['Công nhân trực tiếp trên sơ đồ (Worker 11/2026)', vmFpp1.totals.workerNov2026, vmFpp2.totals.workerNov2026, vmAll.totals.workerNov2026],
    ['Nhân sự 9 khu vực định biên (Act. 11/2026)', vmFpp1.totals.actManpowerTotal, vmFpp2.totals.actManpowerTotal, vmAll.totals.actManpowerTotal],
    ['Định biên chuẩn 2027 (STD Manpower)', vmFpp1.totals.stdManpowerTotal, vmFpp2.totals.stdManpowerTotal, vmAll.totals.stdManpowerTotal],
    ['Chênh lệch định biên (Act - STD)', vmFpp1.totals.diffTotal, vmFpp2.totals.diffTotal, vmAll.totals.diffTotal],
    ['Budget Manpower (Tháng 11)', vmFpp1.totals.latestBudget, vmFpp2.totals.latestBudget, vmAll.totals.latestBudget],
    ['Avg. Turnover (Jan – Nov)', `${vmFpp1.totals.avgTurnoverPct.toFixed(1)}%`, `${vmFpp2.totals.avgTurnoverPct.toFixed(1)}%`, `${vmAll.totals.avgTurnoverPct.toFixed(1)}%`],
    ['Turnover tháng 11 (%)', `${vmFpp1.totals.novTurnoverPct.toFixed(1)}%`, `${vmFpp2.totals.novTurnoverPct.toFixed(1)}%`, `${vmAll.totals.novTurnoverPct.toFixed(1)}%`],
    ['Sản lượng T11 (Tấn/tháng)', vmFpp1.totals.latestProduction, vmFpp2.totals.latestProduction, vmAll.totals.latestProduction],
    ['Hiệu suất sử dụng nhân lực (Utilization %)', `${vmFpp1.totals.latestUtilization}%`, `${vmFpp2.totals.latestUtilization}%`, `${vmAll.totals.latestUtilization}%`],
    ['Tổng lượt nghỉ việc cả năm (Q1–Q4)', vmFpp1.totals.exitGrandTotal, vmFpp2.totals.exitGrandTotal, vmAll.totals.exitGrandTotal],
  ].map((r, idx) => {
    const bg = idx % 2 === 0 ? 'FFFFFF' : 'F1F5F9';
    return r.map((cell, cIdx) => ({
      text: typeof cell === 'number' ? cell.toLocaleString() : String(cell),
      options: {
        fill: { color: bg },
        bold: cIdx === 0 || cIdx === 3,
        align: (cIdx === 0 ? 'left' : 'right') as 'left' | 'right',
      },
    }));
  });

  s1.addTable([...compHeader, ...compRows], {
    x: 0.4,
    y: 2.65,
    w: 12.53,
    fontSize: 10,
    border: { pt: 0.5, color: 'CBD5E1' },
    rowH: 0.35,
  });

  s1.addText(`Nguồn dữ liệu: ${dataset.sourceLabel}`, {
    x: 0.4,
    y: 7.1,
    w: 12.5,
    h: 0.25,
    fontSize: 8.5,
    color: '64748B',
  });

  // =========================================================================
  // SLIDE 2: 100% Editable Factory Floorplan Diagram (Native Shapes & Text)
  // =========================================================================
  const s2 = pptx.addSlide();
  addSlideHeader(pptx, s2, 'SƠ ĐỒ MẶT BẰNG & SỐ NGƯỜI TẠI TỪNG KHU VỰC (CHỈNH SỬA TRỰC TIẾP)', subtitle);

  const findZone = (name: string) => vm.zones.find((z) => z.zoneName === name);
  const styleForZone = (cat: string, areaCode: string) => {
    if (areaCode === 'SA_HIGHRISK') return { fill: 'FFF1F2', border: 'FDA4AF' };
    if (areaCode === 'SA_LOWRISK') return { fill: 'FFFBEB', border: 'FCD34D' };
    if (cat === 'Support') return { fill: 'F0F9FF', border: '7DD3FC' };
    return { fill: 'ECFDF5', border: '6EE7B7' };
  };

  const topNames = [
    'SA HIGH RISK Maid',
    'SA HIGH RISK Checker',
    'Admin + data',
    'SA LOW RISK Checker (Zone A)',
    'SA LOW RISK Maid',
  ];
  topNames.forEach((name, idx) => {
    const z = findZone(name);
    if (!z) return;
    const st = styleForZone(z.groupCategory, z.areaCode);
    addFloorplanBox(pptx, s2, {
      x: 0.4 + idx * 2.52,
      y: 0.9,
      w: 2.42,
      h: 0.95,
      title: z.zoneName,
      fillColor: st.fill,
      borderColor: st.border,
      staff: [z.staff2024, z.staff2025, z.staffJun2026, z.staffNov2026],
      worker: [z.worker2024, z.worker2025, z.workerJun2026, z.workerNov2026],
      showWorkerRow: false,
    });
  });

  // Middle Row: Auxiliary box + 3 Sanitation boxes
  s2.addShape(pptx.ShapeType.roundRect, {
    x: 0.4,
    y: 1.98,
    w: 2.42,
    h: 1.25,
    fill: { color: 'FFFFFF' },
    line: { color: 'CBD5E1', pt: 1, dashType: 'dash' },
    rectRadius: 0.06,
  });
  s2.addText('Khu phụ trợ đầu vào\nDaily Storage · Carton Finishing\nBag Preparing Room', {
    x: 0.5,
    y: 2.15,
    w: 2.22,
    h: 0.9,
    fontSize: 8.5,
    color: '475569',
    align: 'center',
  });

  const midNames = [
    'SA HIGH RISK (Staff + Worker)',
    'SA LOW RISK (Staff + Worker)',
    'SA LOW RISK Checker (Zone B)',
  ];
  midNames.forEach((name, idx) => {
    const z = findZone(name);
    if (!z) return;
    const st = styleForZone(z.groupCategory, z.areaCode);
    addFloorplanBox(pptx, s2, {
      x: 2.95 + idx * 3.35,
      y: 1.98,
      w: 3.22,
      h: 1.25,
      title: z.zoneName,
      fillColor: st.fill,
      borderColor: st.border,
      staff: [z.staff2024, z.staff2025, z.staffJun2026, z.staffNov2026],
      worker: [z.worker2024, z.worker2025, z.workerJun2026, z.workerNov2026],
      showWorkerRow: z.workerNov2026 > 0 || z.worker2024 > 0,
    });
  });

  // Main Production Row (4 zones)
  const prodNames = ['CARTONING', 'PACKING', 'PREPARATION & COOKING', 'PREMIX'];
  prodNames.forEach((name, idx) => {
    const z = findZone(name);
    if (!z) return;
    const st = styleForZone(z.groupCategory, z.areaCode);
    addFloorplanBox(pptx, s2, {
      x: 0.4 + idx * 3.16,
      y: 3.36,
      w: 3.04,
      h: 1.32,
      title: z.zoneName,
      fillColor: st.fill,
      borderColor: st.border,
      staff: [z.staff2024, z.staff2025, z.staffJun2026, z.staffNov2026],
      worker: [z.worker2024, z.worker2025, z.workerJun2026, z.workerNov2026],
      showWorkerRow: true,
    });
  });

  // Bottom Production Row (3 zones + 2 auxiliary rooms)
  s2.addShape(pptx.ShapeType.roundRect, {
    x: 0.4,
    y: 4.82,
    w: 1.85,
    h: 1.3,
    fill: { color: 'FFFFFF' },
    line: { color: 'CBD5E1', pt: 1, dashType: 'dash' },
    rectRadius: 0.06,
  });
  s2.addText('Airlocking & Ante\nReception · Shoes\nIn & Out', {
    x: 0.45,
    y: 5.05,
    w: 1.75,
    h: 0.85,
    fontSize: 8,
    color: '475569',
    align: 'center',
  });

  const bottomNames = ['COOLING (IQF)', 'TUMBLING', 'INGREDIENT'];
  bottomNames.forEach((name, idx) => {
    const z = findZone(name);
    if (!z) return;
    const st = styleForZone(z.groupCategory, z.areaCode);
    addFloorplanBox(pptx, s2, {
      x: 2.38 + idx * 2.95,
      y: 4.82,
      w: 2.83,
      h: 1.3,
      title: z.zoneName,
      fillColor: st.fill,
      borderColor: st.border,
      staff: [z.staff2024, z.staff2025, z.staffJun2026, z.staffNov2026],
      worker: [z.worker2024, z.worker2025, z.workerJun2026, z.workerNov2026],
      showWorkerRow: true,
    });
  });

  s2.addShape(pptx.ShapeType.roundRect, {
    x: 11.23,
    y: 4.82,
    w: 1.7,
    h: 1.3,
    fill: { color: 'FFFFFF' },
    line: { color: 'CBD5E1', pt: 1, dashType: 'dash' },
    rectRadius: 0.06,
  });
  s2.addText('Utility & Chill\nMachine Room\nChill Room 1', {
    x: 11.28,
    y: 5.05,
    w: 1.6,
    h: 0.85,
    fontSize: 8,
    color: '475569',
    align: 'center',
  });

  // Bottom Editable TOTAL MANPOWER & VOLUME Banner
  s2.addShape(pptx.ShapeType.roundRect, {
    x: 0.4,
    y: 6.26,
    w: 12.53,
    h: 0.96,
    fill: { color: '0F172A' },
    line: { color: '0F172A', pt: 0 },
    rectRadius: 0.06,
  });
  s2.addText(
    `TOTAL MANPOWER (Staff+Worker):   2024: ${vm.totals.totalManpower2024} (Worker: ${vm.totals.worker2024})   →   2025: ${vm.totals.totalManpower2025} (Worker: ${vm.totals.worker2025})   →   6/2026: ${vm.totals.totalManpowerJun2026} (Worker: ${vm.totals.workerJun2026})   →   11/2026: ${vm.totals.totalManpowerNov2026} (Worker: ${vm.totals.workerNov2026})\n` +
      `PRODUCTION VOLUME (Tấn/tháng):   2024: ${vm.totals.volume2024}   →   2025: ${vm.totals.volume2025}   →   6/2026: ${vm.totals.volumeJun2026}   →   11/2026: ${vm.totals.volumeNov2026}`,
    {
      x: 0.6,
      y: 6.38,
      w: 12.13,
      h: 0.72,
      fontSize: 10.5,
      bold: true,
      color: '34D399',
    }
  );

  // =========================================================================
  // SLIDE 3: Editable Floorplan Zone History Table
  // =========================================================================
  const s3 = pptx.addSlide();
  addSlideHeader(pptx, s3, 'CHI TIẾT NHÂN SỰ THEO PHÒNG / KHU VỰC (2024 – 11/2026)', subtitle);

  const zoneHeader = [
    [
      { text: 'Phòng / Khu vực', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF' } },
      { text: 'Nhóm', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF' } },
      { text: '2024 (S+W)', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: '2025 (S+W)', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: '6/2026 (S+W)', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Staff 11/26', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Worker 11/26', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Tổng 11/2026', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
    ],
  ];

  const zoneRows = vm.zones.map((z, idx) => {
    const bg = idx % 2 === 0 ? 'FFFFFF' : 'F1F5F9';
    return [
      { text: z.zoneName, options: { fill: { color: bg }, bold: true } },
      { text: z.groupCategory, options: { fill: { color: bg } } },
      { text: String(z.staff2024 + z.worker2024), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(z.staff2025 + z.worker2025), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(z.staffJun2026 + z.workerJun2026), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(z.staffNov2026), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(z.workerNov2026), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(z.totalNov2026), options: { fill: { color: bg }, bold: true, color: '0F4C5C', align: 'right' as const } },
    ];
  });

  const zTot24 = vm.zones.reduce((s, z) => s + z.staff2024 + z.worker2024, 0);
  const zTot25 = vm.zones.reduce((s, z) => s + z.staff2025 + z.worker2025, 0);
  const zTotJun = vm.zones.reduce((s, z) => s + z.staffJun2026 + z.workerJun2026, 0);
  const zStaffNov = vm.zones.reduce((s, z) => s + z.staffNov2026, 0);
  const zWorkerNov = vm.zones.reduce((s, z) => s + z.workerNov2026, 0);
  const zTotNov = vm.zones.reduce((s, z) => s + z.totalNov2026, 0);

  const zoneTotalRow = [
    { text: 'Tổng cộng (15 phòng)', options: { fill: { color: 'FCD34D' }, bold: true } },
    { text: '', options: { fill: { color: 'FCD34D' }, bold: true } },
    { text: String(zTot24), options: { fill: { color: 'FCD34D' }, bold: true, align: 'right' as const } },
    { text: String(zTot25), options: { fill: { color: 'FCD34D' }, bold: true, align: 'right' as const } },
    { text: String(zTotJun), options: { fill: { color: 'FCD34D' }, bold: true, align: 'right' as const } },
    { text: String(zStaffNov), options: { fill: { color: 'FCD34D' }, bold: true, align: 'right' as const } },
    { text: String(zWorkerNov), options: { fill: { color: 'FCD34D' }, bold: true, align: 'right' as const } },
    { text: String(zTotNov), options: { fill: { color: 'FCD34D' }, bold: true, align: 'right' as const } },
  ];

  s3.addTable([...zoneHeader, ...zoneRows, zoneTotalRow], {
    x: 0.4,
    y: 0.9,
    w: 12.53,
    fontSize: 9.5,
    border: { pt: 0.5, color: 'CBD5E1' },
    rowH: 0.35,
  });

  // =========================================================================
  // SLIDE 4: Editable Area STD 2027 vs Actual Table + Native Grouped Bar Chart
  // =========================================================================
  const s4 = pptx.addSlide();
  addSlideHeader(pptx, s4, 'ĐỊNH BIÊN NHÂN SỰ THEO KHU VỰC (ACTUAL vs STD 2027)', subtitle);

  const stdHeader = [
    [
      { text: 'Khu vực', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF' } },
      { text: 'Act. 11/26', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'STD 2027', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Diff', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'TO T11', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
    ],
  ];

  const stdRows = vm.areaStandards.map((r, i) => {
    const bg = i % 2 === 0 ? 'FFFFFF' : 'F1F5F9';
    const overKpi = r.turnoverRateNov > vm.totals.kpiTargetPct;
    return [
      { text: r.areaLabel, options: { fill: { color: bg }, bold: true } },
      { text: String(r.actManpower), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(r.stdManpower2027), options: { fill: { color: bg }, align: 'right' as const } },
      {
        text: r.diff > 0 ? `+${r.diff}` : String(r.diff),
        options: { fill: { color: bg }, bold: true, color: r.diff < 0 ? 'DC2626' : '16A34A', align: 'right' as const },
      },
      {
        text: `${r.turnoverRateNov.toFixed(1)}%`,
        options: { fill: { color: bg }, bold: true, color: overKpi ? 'DC2626' : '0F172A', align: 'right' as const },
      },
    ];
  });

  const stdActSum = vm.areaStandards.reduce((s, r) => s + r.actManpower, 0);
  const stdTargetSum = vm.areaStandards.reduce((s, r) => s + r.stdManpower2027, 0);
  const stdDiffSum = stdActSum - stdTargetSum;
  const stdWeightedNov =
    stdActSum > 0
      ? (vm.areaStandards.reduce((s, r) => s + r.turnoverRateNov * r.actManpower, 0) / stdActSum).toFixed(1)
      : '0.0';

  const stdTotalRow = [
    { text: 'Total', options: { fill: { color: 'FCD34D' }, bold: true } },
    { text: String(stdActSum), options: { fill: { color: 'FCD34D' }, bold: true, align: 'right' as const } },
    { text: String(stdTargetSum), options: { fill: { color: 'FCD34D' }, bold: true, align: 'right' as const } },
    {
      text: stdDiffSum > 0 ? `+${stdDiffSum}` : String(stdDiffSum),
      options: { fill: { color: 'FCD34D' }, bold: true, align: 'right' as const },
    },
    { text: `${stdWeightedNov}%`, options: { fill: { color: 'FCD34D' }, bold: true, align: 'right' as const } },
  ];

  s4.addTable([...stdHeader, ...stdRows, stdTotalRow], {
    x: 0.4,
    y: 0.95,
    w: 6.1,
    fontSize: 10,
    border: { pt: 0.5, color: '94A3B8' },
    rowH: 0.52,
  });

  s4.addChart(
    pptx.ChartType.bar,
    [
      {
        name: 'Act. Manpower (11/2026)',
        labels: vm.areaStandards.map((a) => a.areaLabel),
        values: vm.areaStandards.map((a) => a.actManpower),
      },
      {
        name: 'STD Manpower 2027',
        labels: vm.areaStandards.map((a) => a.areaLabel),
        values: vm.areaStandards.map((a) => a.stdManpower2027),
      },
    ],
    {
      x: 6.7,
      y: 0.95,
      w: 6.23,
      h: 5.9,
      barDir: 'bar',
      barGrouping: 'clustered',
      chartColors: ['0F4C5C', '94A3B8'],
      showLegend: true,
      legendPos: 'b',
      showValue: true,
      dataLabelFontSize: 8,
      showTitle: true,
      title: 'So sánh Actual 11/2026 vs STD 2027 theo khu vực',
      titleFontSize: 11,
    }
  );

  // =========================================================================
  // SLIDE 5: Native Editable Combo Chart (Monthly Turnover vs KPI) + Area Bar
  // =========================================================================
  const s5 = pptx.addSlide();
  addSlideHeader(pptx, s5, 'XU HƯỚNG TURNOVER THEO THÁNG & KHU VỰC (BIỂU ĐỒ CHỈNH SỬA TRỰC TIẾP)', subtitle);

  const monthLabels = vm.monthlySeries.map((m) => m.monthLabel);
  s5.addChart(
    [
      {
        type: pptx.ChartType.bar,
        data: [
          {
            name: 'Manpower',
            labels: monthLabels,
            values: vm.monthlySeries.map((m) => m.manpowerActual),
          },
          {
            name: 'Quit job',
            labels: monthLabels,
            values: vm.monthlySeries.map((m) => m.quitJob),
          },
        ],
        options: {
          barDir: 'col',
          barGrouping: 'clustered',
          chartColors: ['0F4C5C', '94D2BD'],
          showValue: true,
          dataLabelFontSize: 8,
        },
      },
      {
        type: pptx.ChartType.line,
        data: [
          {
            name: '% Turn Over',
            labels: monthLabels,
            values: vm.monthlySeries.map((m) => m.turnoverPct),
          },
          {
            name: '% KPI Target',
            labels: monthLabels,
            values: vm.monthlySeries.map((m) => m.turnoverTarget),
          },
        ],
        options: {
          secondaryValAxis: true,
          secondaryCatAxis: true,
          chartColors: ['0284C7', 'DC2626'],
          lineDataSymbol: 'circle',
          lineSize: 2.5,
          showValue: true,
          dataLabelFontSize: 8,
        },
      },
    ],
    undefined as unknown as never[],
    {
      x: 0.4,
      y: 0.92,
      w: 8.1,
      h: 5.75,
      showLegend: true,
      legendPos: 'b',
      showTitle: true,
      title: `Monthly Turnover Trend vs KPI (Avg: ${vm.totals.avgTurnoverPct.toFixed(1)}% / Target: ${vm.totals.kpiTargetPct.toFixed(1)}%)`,
      titleFontSize: 11,
      catAxes: [{ catAxisLabelFontSize: 9 }, { catAxisHidden: true }],
      valAxes: [
        { showValAxisTitle: true, valAxisTitle: 'Manpower / Quit (người)', valAxisLabelFontSize: 9 },
        {
          showValAxisTitle: true,
          valAxisTitle: '% Turnover',
          valAxisMinVal: 0,
          valAxisMaxVal: 12,
          valAxisLabelFontSize: 9,
        },
      ],
    }
  );

  const areaSorted = [...vm.areaStandards].sort((a, b) => a.turnoverRateNov - b.turnoverRateNov);
  s5.addChart(
    pptx.ChartType.bar,
    [
      {
        name: 'Turnover % (T11)',
        labels: areaSorted.map((a) => a.areaLabel),
        values: areaSorted.map((a) => a.turnoverRateNov),
      },
    ],
    {
      x: 8.65,
      y: 0.92,
      w: 4.28,
      h: 5.75,
      barDir: 'bar',
      chartColors: ['0F172A'],
      showLegend: false,
      showValue: true,
      dataLabelFontSize: 9,
      showTitle: true,
      title: 'Tỷ lệ nghỉ theo khu vực (T11, %)',
      titleFontSize: 11,
      valAxisMinVal: 0,
    }
  );

  const calloutNote = vm.monthlySeries.find((m) => m.note)?.note;
  if (calloutNote) {
    s5.addShape(pptx.ShapeType.roundRect, {
      x: 0.4,
      y: 6.78,
      w: 12.53,
      h: 0.42,
      fill: { color: 'FEF2F2' },
      line: { color: 'FECACA', pt: 1 },
      rectRadius: 0.04,
    });
    s5.addText(`Ghi chú biến động: ${calloutNote}`, {
      x: 0.55,
      y: 6.84,
      w: 12.2,
      h: 0.3,
      fontSize: 10,
      bold: true,
      color: '991B1B',
    });
  }

  // =========================================================================
  // SLIDE 6: Native Editable Combo Chart (Production, SKU & Budget vs Actual)
  // =========================================================================
  const s6 = pptx.addSlide();
  addSlideHeader(pptx, s6, 'TƯƠNG QUAN SẢN LƯỢNG (TẤN/THÁNG), SKU & NHÂN LỰC BUDGET vs ACTUAL', subtitle);

  s6.addChart(
    [
      {
        type: pptx.ChartType.bar,
        data: [
          {
            name: 'Actual Manpower',
            labels: monthLabels,
            values: vm.monthlySeries.map((m) => m.manpowerActual),
          },
        ],
        options: {
          barDir: 'col',
          chartColors: ['1E293B'],
          showValue: true,
          dataLabelFontSize: 8.5,
        },
      },
      {
        type: pptx.ChartType.line,
        data: [
          {
            name: 'Budget Manpower',
            labels: monthLabels,
            values: vm.monthlySeries.map((m) => m.manpowerBudget),
          },
        ],
        options: {
          chartColors: ['EAB308'],
          lineDataSymbol: 'none',
          lineSize: 2.5,
        },
      },
      {
        type: pptx.ChartType.line,
        data: [
          {
            name: 'Production (Tấn/tháng)',
            labels: monthLabels,
            values: vm.monthlySeries.map((m) => m.productionTon),
          },
          {
            name: 'SKU / tháng',
            labels: monthLabels,
            values: vm.monthlySeries.map((m) => m.skuCount),
          },
        ],
        options: {
          secondaryValAxis: true,
          secondaryCatAxis: true,
          chartColors: ['16A34A', '2563EB'],
          lineDataSymbol: 'circle',
          lineSize: 2.5,
          showValue: true,
          dataLabelFontSize: 8,
        },
      },
    ],
    undefined as unknown as never[],
    {
      x: 0.4,
      y: 0.92,
      w: 12.53,
      h: 5.1,
      showLegend: true,
      legendPos: 'b',
      showTitle: true,
      title: 'Actual & Budget Manpower vs Production (Ton/Month) & SKU',
      titleFontSize: 12,
      catAxes: [{ catAxisLabelFontSize: 9.5 }, { catAxisHidden: true }],
      valAxes: [
        { showValAxisTitle: true, valAxisTitle: 'Manpower (người)', valAxisLabelFontSize: 9.5 },
        { showValAxisTitle: true, valAxisTitle: 'Production (Tấn) / SKU', valAxisLabelFontSize: 9.5 },
      ],
    }
  );

  s6.addShape(pptx.ShapeType.roundRect, {
    x: 0.4,
    y: 6.2,
    w: 12.53,
    h: 0.9,
    fill: { color: '0F172A' },
    line: { color: '0F172A', pt: 0 },
    rectRadius: 0.06,
  });
  s6.addText(
    `Budget: ${vm.totals.latestBudget.toLocaleString()}   |   Actual T11: ${vm.totals.latestActual.toLocaleString()}   |   Diff (Act-Budget): ${vm.totals.latestDiff > 0 ? `+${vm.totals.latestDiff}` : vm.totals.latestDiff}   |   Avg. Turnover: ${vm.totals.avgTurnoverPct.toFixed(1)}%   |   Sản lượng T11: ${vm.totals.latestProduction.toLocaleString()} Tấn/th   |   Utilization: ${vm.totals.latestUtilization}%`,
    {
      x: 0.6,
      y: 6.38,
      w: 12.13,
      h: 0.55,
      fontSize: 12,
      bold: true,
      color: 'FFFFFF',
      align: 'center',
    }
  );

  // =========================================================================
  // SLIDE 7: Editable Monthly Data Table (Jan - Nov)
  // =========================================================================
  const s7 = pptx.addSlide();
  addSlideHeader(pptx, s7, 'BẢNG SỐ LIỆU CHI TIẾT THEO THÁNG (JAN – NOV)', subtitle);

  const monthHeader = [
    [
      { text: 'Tháng', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF' } },
      { text: 'Actual Man', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Budget Man', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Quit Job', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: '% Turnover', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'KPI Target', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Production (Tấn)', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'SKU', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Util %', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Ghi chú', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF' } },
    ],
  ];

  const monthRows = vm.monthlySeries.map((m, i) => {
    const bg = i % 2 === 0 ? 'FFFFFF' : 'F1F5F9';
    const over = m.turnoverPct > m.turnoverTarget;
    return [
      { text: m.monthLabel, options: { fill: { color: bg }, bold: true } },
      { text: String(m.manpowerActual), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(m.manpowerBudget), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(m.quitJob), options: { fill: { color: bg }, align: 'right' as const } },
      {
        text: `${m.turnoverPct.toFixed(1)}%`,
        options: { fill: { color: bg }, bold: true, color: over ? 'DC2626' : '16A34A', align: 'right' as const },
      },
      { text: `${m.turnoverTarget.toFixed(1)}%`, options: { fill: { color: bg }, align: 'right' as const } },
      { text: m.productionTon.toLocaleString(), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(m.skuCount), options: { fill: { color: bg }, align: 'right' as const } },
      { text: `${m.utilizationPct}%`, options: { fill: { color: bg }, align: 'right' as const } },
      { text: m.note || '-', options: { fill: { color: bg }, color: m.note ? 'DC2626' : '64748B' } },
    ];
  });

  s7.addTable([...monthHeader, ...monthRows], {
    x: 0.4,
    y: 0.92,
    w: 12.53,
    fontSize: 10,
    border: { pt: 0.5, color: 'CBD5E1' },
    rowH: 0.46,
  });

  // =========================================================================
  // SLIDE 8: Editable Exit Reasons Table + Native Editable Exit Reason Bar Chart
  // =========================================================================
  const s8 = pptx.addSlide();
  addSlideHeader(pptx, s8, 'PHÂN TÍCH LÝ DO NGHỈ VIỆC THEO QUÝ (Q1 – Q4)', subtitle);

  const exitHeader = [
    [
      { text: 'Lý do nghỉ việc (Exit Reason)', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF' } },
      { text: 'Total', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: '%', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Q1', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Q2', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Q3', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Q4', options: { bold: true, fill: { color: '0F4C5C' }, color: 'FFFFFF', align: 'right' as const } },
    ],
  ];

  const exitRows = vm.exitReasons.map((r, i) => {
    const bg = r.pctRate >= 15 ? 'FEF2F2' : i % 2 === 0 ? 'FFFFFF' : 'F0FDFA';
    return [
      { text: `${r.reasonEn}\n(${r.reasonVi})`, options: { fill: { color: bg }, bold: r.pctRate >= 15 } },
      { text: String(r.total), options: { fill: { color: bg }, bold: true, align: 'right' as const } },
      { text: `${r.pctRate}%`, options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(r.q1), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(r.q2), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(r.q3), options: { fill: { color: bg }, align: 'right' as const } },
      { text: String(r.q4), options: { fill: { color: bg }, align: 'right' as const } },
    ];
  });

  const exitTotalRow = [
    { text: 'Grand Total', options: { fill: { color: '0F4C5C' }, color: 'FFFFFF', bold: true } },
    { text: String(vm.totals.exitGrandTotal), options: { fill: { color: '0F4C5C' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
    { text: '100%', options: { fill: { color: '0F4C5C' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
    { text: String(vm.totals.exitQ1), options: { fill: { color: '0F4C5C' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
    { text: String(vm.totals.exitQ2), options: { fill: { color: '0F4C5C' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
    { text: String(vm.totals.exitQ3), options: { fill: { color: '0F4C5C' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
    { text: String(vm.totals.exitQ4), options: { fill: { color: '0F4C5C' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
  ];

  s8.addTable([...exitHeader, ...exitRows, exitTotalRow], {
    x: 0.4,
    y: 0.92,
    w: 7.5,
    fontSize: 9,
    border: { pt: 0.5, color: 'CBD5E1' },
    rowH: 0.52,
  });

  const nonZeroReasons = vm.exitReasons.filter((r) => r.total > 0);
  s8.addChart(
    pptx.ChartType.bar,
    [
      {
        name: 'Số người nghỉ',
        labels: nonZeroReasons.map((r) => r.reasonEn),
        values: nonZeroReasons.map((r) => r.total),
      },
    ],
    {
      x: 8.1,
      y: 0.92,
      w: 4.83,
      h: 5.9,
      barDir: 'bar',
      chartColors: ['0F4C5C'],
      showLegend: false,
      showValue: true,
      dataLabelFontSize: 9,
      showTitle: true,
      title: 'Cơ cấu số lượt nghỉ theo lý do',
      titleFontSize: 11,
    }
  );

  // =========================================================================
  // SLIDE 9: Contractor Daily Attendance & OT + CP Recruitment Tables
  // =========================================================================
  const s9 = pptx.addSlide();
  addSlideHeader(pptx, s9, 'QUẢN LÝ NHÀ THẦU: NHÂN CÔNG, TĂNG CA & TUYỂN DỤNG CP', subtitle);

  const showFpp1 = vm.plantFilter === 'ALL' || vm.plantFilter === 'FPP1';
  const showFpp2 = vm.plantFilter === 'ALL' || vm.plantFilter === 'FPP2';

  const cHeaderRow = [
    { text: 'Ngày', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF' } },
    ...(showFpp1
      ? [
          { text: 'NĐP FPP1\n(Người)', options: { bold: true, fill: { color: '0284C7' }, color: 'FFFFFF', align: 'right' as const } },
          { text: 'NĐP FPP1\n(OT giờ)', options: { bold: true, fill: { color: '0284C7' }, color: 'FFFFFF', align: 'right' as const } },
          { text: 'Thiên Ân FPP1\n(Người)', options: { bold: true, fill: { color: '0F766E' }, color: 'FFFFFF', align: 'right' as const } },
          { text: 'Thiên Ân FPP1\n(OT giờ)', options: { bold: true, fill: { color: '0F766E' }, color: 'FFFFFF', align: 'right' as const } },
        ]
      : []),
    ...(showFpp2
      ? [
          { text: 'Thiên Ân FPP2\n(Người)', options: { bold: true, fill: { color: '1D4ED8' }, color: 'FFFFFF', align: 'right' as const } },
          { text: 'Thiên Ân FPP2\n(OT giờ)', options: { bold: true, fill: { color: '1D4ED8' }, color: 'FFFFFF', align: 'right' as const } },
        ]
      : []),
    { text: 'TỔNG\nNGƯỜI', options: { bold: true, fill: { color: 'D97706' }, color: 'FFFFFF', align: 'right' as const } },
    { text: 'TỔNG OT\n(GIỜ)', options: { bold: true, fill: { color: 'D97706' }, color: 'FFFFFF', align: 'right' as const } },
  ];

  const displayedDays = vm.contractor.days.slice(-13);
  const cBodyRows = displayedDays.map((d, i) => {
    const bg = i % 2 === 0 ? 'FFFFFF' : 'F1F5F9';
    return [
      { text: d.date, options: { fill: { color: bg }, bold: true } },
      ...(showFpp1
        ? [
            { text: String(d.ndpFpp1People), options: { fill: { color: bg }, align: 'right' as const } },
            { text: String(d.ndpFpp1Ot), options: { fill: { color: bg }, align: 'right' as const } },
            { text: String(d.taFpp1People), options: { fill: { color: bg }, align: 'right' as const } },
            { text: String(d.taFpp1Ot), options: { fill: { color: bg }, align: 'right' as const } },
          ]
        : []),
      ...(showFpp2
        ? [
            { text: String(d.taFpp2People), options: { fill: { color: bg }, align: 'right' as const } },
            { text: String(d.taFpp2Ot), options: { fill: { color: bg }, align: 'right' as const } },
          ]
        : []),
      { text: String(d.filteredTotalPeople), options: { fill: { color: 'FEF3C7' }, bold: true, align: 'right' as const } },
      { text: String(d.filteredTotalOt), options: { fill: { color: 'FEF3C7' }, bold: true, align: 'right' as const } },
    ];
  });

  const dayCount = vm.contractor.days.length;
  const cTotalRow = [
    { text: `Tổng (${dayCount} ngày)`, options: { fill: { color: '0F172A' }, color: 'FFFFFF', bold: true } },
    ...(showFpp1
      ? [
          { text: vm.contractor.ndpFpp1TotalPeopleShifts.toLocaleString(), options: { fill: { color: '0F172A' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
          { text: vm.contractor.ndpFpp1TotalOt.toLocaleString(), options: { fill: { color: '0F172A' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
          { text: vm.contractor.taFpp1TotalPeopleShifts.toLocaleString(), options: { fill: { color: '0F172A' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
          { text: vm.contractor.taFpp1TotalOt.toLocaleString(), options: { fill: { color: '0F172A' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
        ]
      : []),
    ...(showFpp2
      ? [
          { text: vm.contractor.taFpp2TotalPeopleShifts.toLocaleString(), options: { fill: { color: '0F172A' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
          { text: vm.contractor.taFpp2TotalOt.toLocaleString(), options: { fill: { color: '0F172A' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
        ]
      : []),
    { text: vm.contractor.totalPeopleShifts.toLocaleString(), options: { fill: { color: 'B45309' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
    { text: vm.contractor.totalOtHours.toLocaleString(), options: { fill: { color: 'B45309' }, color: 'FFFFFF', bold: true, align: 'right' as const } },
  ];

  const avgVal = (total: number) => (dayCount > 0 ? (Math.round((total / dayCount) * 10) / 10).toLocaleString() : '0');
  const cAvgRow = [
    { text: 'TB / ngày', options: { fill: { color: 'E2E8F0' }, color: '0F172A', bold: true } },
    ...(showFpp1
      ? [
          { text: avgVal(vm.contractor.ndpFpp1TotalPeopleShifts), options: { fill: { color: 'E2E8F0' }, bold: true, align: 'right' as const } },
          { text: avgVal(vm.contractor.ndpFpp1TotalOt), options: { fill: { color: 'E2E8F0' }, bold: true, align: 'right' as const } },
          { text: avgVal(vm.contractor.taFpp1TotalPeopleShifts), options: { fill: { color: 'E2E8F0' }, bold: true, align: 'right' as const } },
          { text: avgVal(vm.contractor.taFpp1TotalOt), options: { fill: { color: 'E2E8F0' }, bold: true, align: 'right' as const } },
        ]
      : []),
    ...(showFpp2
      ? [
          { text: avgVal(vm.contractor.taFpp2TotalPeopleShifts), options: { fill: { color: 'E2E8F0' }, bold: true, align: 'right' as const } },
          { text: avgVal(vm.contractor.taFpp2TotalOt), options: { fill: { color: 'E2E8F0' }, bold: true, align: 'right' as const } },
        ]
      : []),
    { text: String(vm.contractor.avgDailyPeople), options: { fill: { color: 'FDE68A' }, bold: true, align: 'right' as const } },
    { text: String(vm.contractor.avgDailyOt), options: { fill: { color: 'FDE68A' }, bold: true, align: 'right' as const } },
  ];

  s9.addTable([cHeaderRow, ...cBodyRows, cTotalRow, cAvgRow], {
    x: 0.4,
    y: 0.9,
    w: 8.6,
    fontSize: 8,
    border: { pt: 0.5, color: 'CBD5E1' },
    rowH: 0.36,
  });

  // Right side: Contractor KPI Summary + CP Recruitment (Further 1 & 2) Table
  s9.addText('Tuyển dụng CP & Nghỉ việc (Further 1 / Further 2)', {
    x: 9.2,
    y: 0.9,
    w: 3.73,
    h: 0.35,
    fontSize: 11,
    bold: true,
    color: '0F172A',
  });

  const cpHeader = [
    [
      { text: 'Nhà máy / Ngày', options: { bold: true, fill: { color: '15803D' }, color: 'FFFFFF' } },
      { text: 'Recruited\nby CP', options: { bold: true, fill: { color: '15803D' }, color: 'FFFFFF', align: 'right' as const } },
      { text: 'Resign / Not\ncoming', options: { bold: true, fill: { color: '15803D' }, color: 'FFFFFF', align: 'right' as const } },
    ],
  ];
  const cpTableRows = vm.contractor.cpRows.map((r, idx) => {
    const bg = idx % 2 === 0 ? 'FFFFFF' : 'F0FDF4';
    return [
      { text: `${r.plant === 'FPP1' ? 'Further 1 (FPP1)' : 'Further 2 (FPP2)'}\n${r.date}`, options: { fill: { color: bg }, bold: true } },
      { text: String(r.recruitedByCp), options: { fill: { color: bg }, bold: true, align: 'right' as const } },
      { text: String(r.resignOrNotComing), options: { fill: { color: bg }, bold: true, color: r.resignOrNotComing > 0 ? 'DC2626' : '0F172A', align: 'right' as const } },
    ];
  });
  const cpTotalRow = [
    { text: 'Total', options: { fill: { color: 'DCFCE7' }, bold: true } },
    { text: String(vm.contractor.cpRecruitedTotal), options: { fill: { color: 'DCFCE7' }, bold: true, align: 'right' as const } },
    { text: String(vm.contractor.cpResignTotal), options: { fill: { color: 'DCFCE7' }, bold: true, align: 'right' as const } },
  ];

  s9.addTable([...cpHeader, ...cpTableRows, cpTotalRow], {
    x: 9.2,
    y: 1.32,
    w: 3.73,
    fontSize: 9.5,
    border: { pt: 0.5, color: 'CBD5E1' },
    rowH: 0.45,
  });

  s9.addShape(pptx.ShapeType.roundRect, {
    x: 9.2,
    y: 3.45,
    w: 3.73,
    h: 3.45,
    fill: { color: '0F172A' },
    line: { color: '0F172A', pt: 0 },
    rectRadius: 0.06,
  });
  s9.addText(
    [
      { text: `TỔNG HỢP NHÀ THẦU (${dayCount} NGÀY)\n\n`, options: { bold: true, fontSize: 10.5, color: '34D399' } },
      { text: `Ngày gần nhất (${vm.contractor.latestDate}):\n`, options: { fontSize: 9, color: '94A3B8' } },
      { text: `• Tổng: ${vm.contractor.latestTotalPeople} người | ${vm.contractor.latestTotalOt} giờ OT\n`, options: { fontSize: 10, bold: true, color: 'FFFFFF' } },
      ...(showFpp1
        ? [
            { text: `• NĐP FPP1: ${vm.contractor.latestNdpFpp1People} người (${vm.contractor.latestNdpFpp1Ot}g OT)\n`, options: { fontSize: 9, color: '7DD3FC' } },
            { text: `• Thiên Ân FPP1: ${vm.contractor.latestTaFpp1People} người (${vm.contractor.latestTaFpp1Ot}g OT)\n`, options: { fontSize: 9, color: '5EEAD4' } },
          ]
        : []),
      ...(showFpp2
        ? [{ text: `• Thiên Ân FPP2: ${vm.contractor.latestTaFpp2People} người (${vm.contractor.latestTaFpp2Ot}g OT)\n`, options: { fontSize: 9, color: '93C5FD' } }]
        : []),
      { text: `\nTB ngày: ${vm.contractor.avgDailyPeople} người | ${vm.contractor.avgDailyOt}g OT\n`, options: { fontSize: 9.5, bold: true, color: 'FBBF24' } },
      { text: `Tổng lượt: ${vm.contractor.totalPeopleShifts.toLocaleString()} | Tổng OT: ${vm.contractor.totalOtHours.toLocaleString()}g`, options: { fontSize: 9.5, color: 'E2E8F0' } },
    ],
    {
      x: 9.36,
      y: 3.6,
      w: 3.42,
      h: 3.15,
      valign: 'top',
    }
  );

  // =========================================================================
  // SLIDE 10: Native Editable Contractor Headcount & OT Trend Chart
  // =========================================================================
  if (vm.contractor.days.length > 0) {
    const s10 = pptx.addSlide();
    addSlideHeader(pptx, s10, 'BIỂU ĐỒ NHÂN CÔNG & TĂNG CA NHÀ THẦU THEO NGÀY (CHỈNH SỬA TRỰC TIẾP)', subtitle);

    const dayLabels = vm.contractor.days.map((d) => d.date.slice(0, 5));
    s10.addChart(
      [
        {
          type: pptx.ChartType.bar,
          data: [
            ...(showFpp1
              ? [
                  {
                    name: 'NĐP FPP1 (Người)',
                    labels: dayLabels,
                    values: vm.contractor.days.map((d) => d.ndpFpp1People),
                  },
                  {
                    name: 'Thiên Ân FPP1 (Người)',
                    labels: dayLabels,
                    values: vm.contractor.days.map((d) => d.taFpp1People),
                  },
                ]
              : []),
            ...(showFpp2
              ? [
                  {
                    name: 'Thiên Ân FPP2 (Người)',
                    labels: dayLabels,
                    values: vm.contractor.days.map((d) => d.taFpp2People),
                  },
                ]
              : []),
          ],
          options: {
            barDir: 'col',
            barGrouping: 'stacked',
            chartColors: showFpp1 && showFpp2 ? ['0284C7', '0F766E', '1D4ED8'] : showFpp1 ? ['0284C7', '0F766E'] : ['1D4ED8'],
          },
        },
        {
          type: pptx.ChartType.line,
          data: [
            {
              name: 'Tổng OT (Giờ)',
              labels: dayLabels,
              values: vm.contractor.days.map((d) => d.filteredTotalOt),
            },
          ],
          options: {
            secondaryValAxis: true,
            secondaryCatAxis: true,
            chartColors: ['D97706'],
            lineDataSymbol: 'circle',
            lineSize: 2.5,
            showValue: true,
            dataLabelFontSize: 8,
          },
        },
      ],
      undefined as unknown as never[],
      {
        x: 0.4,
        y: 0.92,
        w: 12.53,
        h: 5.95,
        showLegend: true,
        legendPos: 'b',
        showTitle: true,
        title: 'Số người theo nhà thầu (Cột chồng) & Tổng giờ OT (Đường cam)',
        titleFontSize: 12,
        catAxes: [{ catAxisLabelFontSize: 9 }, { catAxisHidden: true }],
        valAxes: [
          { showValAxisTitle: true, valAxisTitle: 'Số người (Người)', valAxisLabelFontSize: 9.5 },
          { showValAxisTitle: true, valAxisTitle: 'Tổng giờ OT (Giờ)', valAxisLabelFontSize: 9.5 },
        ],
      }
    );

    // =========================================================================
    // SLIDE 11: Native Editable Contractor Performance Evaluation & CP Retention
    // =========================================================================
    const s11 = pptx.addSlide();
    addSlideHeader(pptx, s11, 'ĐÁNH GIÁ HIỆU QUẢ NHÀ THẦU: QUY MÔ, CƯỜNG ĐỘ OT & ỔN ĐỊNH', subtitle);

    const vendorLabels = vm.contractor.vendorPerformance.map((v) => v.vendorName);
    if (vendorLabels.length > 0) {
      s11.addChart(
        [
          {
            type: pptx.ChartType.bar,
            data: [
              {
                name: 'Ca Ngày (Lượt người)',
                labels: vendorLabels,
                values: vm.contractor.vendorPerformance.map((v) => v.dayPeopleShifts),
              },
              {
                name: 'Ca Đêm (Lượt người)',
                labels: vendorLabels,
                values: vm.contractor.vendorPerformance.map((v) => v.nightPeopleShifts),
              },
            ],
            options: {
              barDir: 'col',
              barGrouping: 'stacked',
              chartColors: ['0EA5E9', '1E293B'],
              showValue: true,
              dataLabelFontSize: 8,
            },
          },
          {
            type: pptx.ChartType.line,
            data: [
              {
                name: 'OT TB / người (Giờ)',
                labels: vendorLabels,
                values: vm.contractor.vendorPerformance.map((v) => v.otPerPerson),
              },
            ],
            options: {
              secondaryValAxis: true,
              secondaryCatAxis: true,
              chartColors: ['DC2626'],
              lineDataSymbol: 'diamond',
              lineSize: 2.5,
              showValue: true,
              dataLabelFontSize: 9,
            },
          },
        ],
        undefined as unknown as never[],
        {
          x: 0.4,
          y: 0.9,
          w: 6.15,
          h: 3.45,
          showLegend: true,
          legendPos: 'b',
          showTitle: true,
          title: 'Cơ cấu Ca Ngày/Đêm (Lượt) & Cường độ OT/người',
          titleFontSize: 10.5,
          catAxes: [{ catAxisLabelFontSize: 8.5 }, { catAxisHidden: true }],
          valAxes: [
            { showValAxisTitle: true, valAxisTitle: 'Lượt người', valAxisLabelFontSize: 8.5 },
            { showValAxisTitle: true, valAxisTitle: 'OT TB/người (g)', valAxisLabelFontSize: 8.5 },
          ],
        }
      );
    }

    s11.addChart(
      pptx.ChartType.line,
      [
        ...(showFpp1
          ? [
              {
                name: 'NĐP FPP1 (g/ng)',
                labels: dayLabels,
                values: vm.contractor.days.map((d) => d.ndpFpp1OtPerPerson),
              },
              {
                name: 'Thiên Ân FPP1 (g/ng)',
                labels: dayLabels,
                values: vm.contractor.days.map((d) => d.taFpp1OtPerPerson),
              },
            ]
          : []),
        ...(showFpp2
          ? [
              {
                name: 'Thiên Ân FPP2 (g/ng)',
                labels: dayLabels,
                values: vm.contractor.days.map((d) => d.taFpp2OtPerPerson),
              },
            ]
          : []),
      ],
      {
        x: 6.75,
        y: 0.9,
        w: 6.18,
        h: 3.45,
        chartColors: showFpp1 && showFpp2 ? ['0284C7', '0F766E', '1D4ED8'] : showFpp1 ? ['0284C7', '0F766E'] : ['1D4ED8'],
        showLegend: true,
        legendPos: 'b',
        showTitle: true,
        title: 'Xu hướng giờ OT bình quân / người / ngày',
        titleFontSize: 10.5,
        lineDataSymbol: 'circle',
        lineSize: 2,
        catAxisLabelFontSize: 8,
        valAxisLabelFontSize: 8.5,
      }
    );

    const perfHeader = [
      [
        { text: 'Nhà thầu', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF' } },
        { text: 'Tổng lượt người', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
        { text: 'Tỷ trọng (%)', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
        { text: 'TB ngày chính', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
        { text: 'Min – Max', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
        { text: 'Độ ổn định (%)', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
        { text: 'Ca Ngày / Đêm', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
        { text: 'Tổng giờ OT', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
        { text: 'OT TB/người', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' as const } },
      ],
    ];
    const perfRows = vm.contractor.vendorPerformance.map((v, idx) => {
      const bg = idx % 2 === 0 ? 'FFFFFF' : 'F1F5F9';
      return [
        { text: v.vendorName, options: { fill: { color: bg }, bold: true } },
        { text: v.totalPeopleShifts.toLocaleString(), options: { fill: { color: bg }, align: 'right' as const } },
        { text: `${v.peopleSharePct.toFixed(1)}%`, options: { fill: { color: bg }, align: 'right' as const } },
        { text: `${v.avgActiveDayPeople} ng (${v.activeDays}n)`, options: { fill: { color: bg }, align: 'right' as const } },
        { text: `${v.minActiveDayPeople}–${v.maxActiveDayPeople}`, options: { fill: { color: bg }, align: 'right' as const } },
        { text: `${v.stabilityPct.toFixed(1)}%`, options: { fill: { color: bg }, bold: true, color: '15803D', align: 'right' as const } },
        { text: `${v.daySharePct.toFixed(1)}% / ${v.nightSharePct.toFixed(1)}%`, options: { fill: { color: bg }, align: 'right' as const } },
        { text: `${v.totalOtHours.toLocaleString()}g`, options: { fill: { color: bg }, align: 'right' as const } },
        { text: `${v.otPerPerson.toFixed(2)}g`, options: { fill: { color: 'FEF3C7' }, bold: true, align: 'right' as const } },
      ];
    });

    s11.addTable([...perfHeader, ...perfRows], {
      x: 0.4,
      y: 4.55,
      w: 12.53,
      fontSize: 9,
      border: { pt: 0.5, color: 'CBD5E1' },
      rowH: 0.45,
    });

    s11.addText(
      `Tuyển dụng CP: Tuyển mới ${vm.contractor.cpRecruitedTotal} · Thực giữ lại ${vm.contractor.cpNetTotal} (${vm.contractor.cpRetentionRateTotal}%) · Nghỉ/không đến ${vm.contractor.cpResignTotal}. Độ ổn định = 100% × (1 - Độ lệch chuẩn / TB) trên ngày sản xuất chính (>10 người).`,
      {
        x: 0.4,
        y: 6.55,
        w: 12.53,
        h: 0.45,
        fontSize: 8.5,
        color: '475569',
      }
    );
  }

  const fileName = `FPP_Workforce_EditableReport_${vm.plantFilter}_${new Date().toISOString().slice(0, 10)}.pptx`;
  await pptx.writeFile({ fileName });
}

export async function exportSectionsToPDF(
  elements: HTMLElement[],
  plantFilter: string,
  areaFilter: string
) {
  const validEls = elements.filter((el) => el && el.offsetHeight > 0);
  if (validEls.length === 0) {
    throw new Error('Không tìm thấy vùng dữ liệu để xuất PDF.');
  }

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 297mm
  const pageHeight = pdf.internal.pageSize.getHeight(); // 210mm
  const margin = 10;
  const maxImgW = pageWidth - margin * 2;
  const maxImgH = pageHeight - margin * 2 - 8;

  for (let i = 0; i < validEls.length; i++) {
    if (i > 0) pdf.addPage();

    const dataUrl = await toPng(validEls[i], {
      backgroundColor: '#F8FAFC',
      pixelRatio: 2,
      cacheBust: true,
    });

    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Không thể render ảnh section PDF'));
      img.src = dataUrl;
    });

    const ratio = Math.min(maxImgW / img.width, maxImgH / img.height);
    const renderW = img.width * ratio;
    const renderH = img.height * ratio;

    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      `FPP Workforce Report · Plant: ${plantFilter} · Area: ${areaFilter} · Page ${i + 1}/${validEls.length}`,
      margin,
      7
    );

    pdf.addImage(dataUrl, 'PNG', margin, 10, renderW, renderH);
  }

  const fileName = `FPP_Workforce_Report_${plantFilter}_${new Date().toISOString().slice(0, 10)}.pdf`;
  pdf.save(fileName);
}
