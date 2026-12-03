import React from 'react';
import { Factory, Snowflake, Package, Box, Utensils, FlaskConical, ShieldCheck, Users, Layers } from 'lucide-react';
import type { AreaCode } from '../types/workforce';
import type { AggregatedZone, DashboardViewModel } from '../utils/aggregation';

interface FloorplanManpowerViewProps {
  vm: DashboardViewModel;
  onSelectArea: (area: AreaCode) => void;
}

function getZoneIcon(areaCode: Exclude<AreaCode, 'ALL'>) {
  switch (areaCode) {
    case 'PREPARATION':
      return Utensils;
    case 'PACKING':
      return Package;
    case 'CARTONING':
      return Box;
    case 'IQF':
      return Snowflake;
    case 'TUMBLER':
      return Layers;
    case 'INGREDIENT':
    case 'PREMIX':
      return FlaskConical;
    case 'SA_HIGHRISK':
    case 'SA_LOWRISK':
      return ShieldCheck;
    default:
      return Users;
  }
}

function ZoneCard({
  zone,
  selectedArea,
  onSelectArea,
  compact = false,
}: {
  zone: AggregatedZone;
  selectedArea: AreaCode;
  onSelectArea: (area: AreaCode) => void;
  compact?: boolean;
}) {
  const Icon = getZoneIcon(zone.areaCode);
  const isSelected = selectedArea === zone.areaCode;
  const isDimmed = selectedArea !== 'ALL' && !isSelected;

  const accentStyle =
    zone.areaCode === 'SA_HIGHRISK'
      ? 'border-rose-300 bg-rose-50/50'
      : zone.areaCode === 'SA_LOWRISK'
        ? 'border-amber-300 bg-amber-50/50'
        : zone.areaCode === 'ADMIN'
          ? 'border-sky-300 bg-sky-50/40'
          : 'border-emerald-300 bg-emerald-50/40';

  const hasWorkers =
    zone.worker2024 > 0 ||
    zone.worker2025 > 0 ||
    zone.workerJun2026 > 0 ||
    zone.workerNov2026 > 0;

  return (
    <button
      type="button"
      onClick={() => onSelectArea(isSelected ? 'ALL' : zone.areaCode)}
      className={`text-left rounded-lg border p-3 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-teal-700 ${accentStyle} ${
        isSelected
          ? 'ring-2 ring-teal-700 bg-white shadow-sm'
          : 'hover:bg-white hover:border-slate-400'
      } ${isDimmed ? 'opacity-40' : 'opacity-100'}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-4 h-4 text-slate-700 shrink-0" />
          <span className="font-display font-bold text-xs text-slate-900 truncate">
            {zone.zoneName}
          </span>
        </div>
        <span className="font-mono tabular-nums text-[11px] font-semibold text-teal-900 shrink-0">
          {zone.totalNov2026} người
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1 text-[11px] font-mono tabular-nums text-slate-600">
        <div className="text-slate-400 font-sans font-medium">Nhóm</div>
        <div className="text-right font-semibold text-slate-500">2024</div>
        <div className="text-right font-semibold text-slate-500">2025</div>
        <div className="text-right font-semibold text-slate-500">6/26</div>
        <div className="text-right font-bold text-slate-900">11/26</div>

        <div className="text-slate-600 font-sans">{hasWorkers ? 'Staff' : 'Total'}</div>
        <div className="text-right">{zone.staff2024}</div>
        <div className="text-right">{zone.staff2025}</div>
        <div className="text-right">{zone.staffJun2026}</div>
        <div className="text-right font-bold text-slate-900">{zone.staffNov2026}</div>

        {hasWorkers && !compact && (
          <>
            <div className="text-slate-600 font-sans">Worker</div>
            <div className="text-right">{zone.worker2024}</div>
            <div className="text-right">{zone.worker2025}</div>
            <div className="text-right">{zone.workerJun2026}</div>
            <div className="text-right font-bold text-teal-800">{zone.workerNov2026}</div>
            <div className="text-slate-500 font-sans border-t border-slate-300/70 pt-0.5">Tổng</div>
            <div className="text-right border-t border-slate-300/70 pt-0.5 font-semibold text-slate-700">
              {zone.staff2024 + zone.worker2024}
            </div>
            <div className="text-right border-t border-slate-300/70 pt-0.5 font-semibold text-slate-700">
              {zone.staff2025 + zone.worker2025}
            </div>
            <div className="text-right border-t border-slate-300/70 pt-0.5 font-semibold text-slate-700">
              {zone.staffJun2026 + zone.workerJun2026}
            </div>
            <div className="text-right border-t border-slate-300/70 pt-0.5 font-bold text-slate-900">
              {zone.totalNov2026}
            </div>
          </>
        )}
      </div>
    </button>
  );
}

export const FloorplanManpowerView: React.FC<FloorplanManpowerViewProps> = ({
  vm,
  onSelectArea,
}) => {
  const findZone = (name: string) => vm.zones.find((z) => z.zoneName === name);

  const topRowZones = [
    findZone('SA HIGH RISK Maid'),
    findZone('SA HIGH RISK Checker'),
    findZone('Admin + data'),
    findZone('SA LOW RISK Checker (Zone A)'),
    findZone('SA LOW RISK Maid'),
  ].filter((z): z is AggregatedZone => Boolean(z));

  const midRowZones = [
    findZone('SA HIGH RISK (Staff + Worker)'),
    findZone('SA LOW RISK (Staff + Worker)'),
    findZone('SA LOW RISK Checker (Zone B)'),
  ].filter((z): z is AggregatedZone => Boolean(z));

  const prodMainZones = [
    findZone('CARTONING'),
    findZone('PACKING'),
    findZone('PREPARATION & COOKING'),
    findZone('PREMIX'),
  ].filter((z): z is AggregatedZone => Boolean(z));

  const prodBottomZones = [
    findZone('COOLING (IQF)'),
    findZone('TUMBLING'),
    findZone('INGREDIENT'),
  ].filter((z): z is AggregatedZone => Boolean(z));

  const { totals } = vm;
  const pct = (cur: number, prev: number) =>
    prev > 0 ? `${cur >= prev ? '+' : ''}${(((cur - prev) / prev) * 100).toFixed(1)}%` : '0%';

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Sơ đồ mặt bằng & Số người tại từng khu vực (2024 – 11/2026)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Nhấn vào từng phòng/khu vực trên sơ đồ để lọc chi tiết · Hiển thị Staff &amp; Worker theo mốc thời gian
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
            Sản xuất
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
            SA High Risk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
            SA Low Risk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 inline-block" />
            Admin + Data
          </span>
        </div>
      </div>

      {/* Architectural Floorplan Canvas */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        {/* Top Sanitation & Admin Corridor */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {topRowZones.map((zone) => (
            <ZoneCard
              key={zone.zoneKey}
              zone={zone}
              selectedArea={vm.areaFilter}
              onSelectArea={onSelectArea}
              compact
            />
          ))}
        </div>

        {/* Middle Buffer Rooms + Sanitation Operations */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          <div className="lg:col-span-3 rounded-lg border border-dashed border-slate-300 bg-white/70 p-3 flex flex-col justify-center text-xs text-slate-500">
            <div className="font-semibold text-slate-700">Khu phụ trợ đầu vào</div>
            <div>Daily Storage · Carton Finishing · Bag Preparing Room</div>
          </div>
          <div className="lg:col-span-9 grid grid-cols-1 md:grid-cols-3 gap-3">
            {midRowZones.map((zone) => (
              <ZoneCard
                key={zone.zoneKey}
                zone={zone}
                selectedArea={vm.areaFilter}
                onSelectArea={onSelectArea}
              />
            ))}
          </div>
        </div>

        {/* Core Production Line */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {prodMainZones.map((zone) => (
            <ZoneCard
              key={zone.zoneKey}
              zone={zone}
              selectedArea={vm.areaFilter}
              onSelectArea={onSelectArea}
            />
          ))}
        </div>

        {/* Secondary Production & Cooling Wing */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          <div className="lg:col-span-2 rounded-lg border border-dashed border-slate-300 bg-white/70 p-3 flex flex-col justify-center text-xs text-slate-500">
            <div className="font-semibold text-slate-700">Airlocking &amp; Ante</div>
            <div>Reception · Shoes · In &amp; Out</div>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-3">
            {prodBottomZones.map((zone) => (
              <ZoneCard
                key={zone.zoneKey}
                zone={zone}
                selectedArea={vm.areaFilter}
                onSelectArea={onSelectArea}
              />
            ))}
          </div>
          <div className="lg:col-span-2 rounded-lg border border-dashed border-slate-300 bg-white/70 p-3 flex flex-col justify-center text-xs text-slate-500">
            <div className="font-semibold text-slate-700">Utility &amp; Chill</div>
            <div>Machine Room · Chill Room 1</div>
          </div>
        </div>
      </div>

      {/* Bottom Total Manpower & Volume Growth Strip (matches Page 1 footer bar) */}
      <div className="rounded-lg border border-slate-800 bg-slate-900 text-white p-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-teal-600/20 border border-teal-500/40 flex items-center justify-center shrink-0">
              <Factory className="w-5 h-5 text-teal-300" />
            </div>
            <div>
              <div className="font-display font-bold text-sm tracking-tight">
                TOTAL MANPOWER &amp; VOLUME
              </div>
              <div className="text-xs text-slate-400">
                {vm.plantFilter === 'ALL' ? 'FPP1 + FPP2' : vm.plantFilter} ·{' '}
                {vm.areaFilter === 'ALL' ? 'Toàn bộ khu vực' : vm.areaFilter}
              </div>
            </div>
          </div>

          <div className="lg:col-span-9 overflow-x-auto">
            <div className="grid grid-cols-5 gap-3 min-w-[560px] text-xs font-mono tabular-nums">
              <div>
                <div className="text-slate-400 font-sans">2024</div>
                <div className="text-base font-bold">{totals.totalManpower2024.toLocaleString()} ng</div>
                <div className="text-[11px] text-slate-300">Worker: {totals.worker2024.toLocaleString()}</div>
                <div className="text-emerald-300">{totals.volume2024.toLocaleString()} tấn/th</div>
              </div>
              <div>
                <div className="text-slate-400 font-sans">2025</div>
                <div className="text-base font-bold">
                  {totals.totalManpower2025.toLocaleString()}{' '}
                  <span className="text-[11px] text-emerald-400">
                    ({pct(totals.totalManpower2025, totals.totalManpower2024)})
                  </span>
                </div>
                <div className="text-[11px] text-slate-300">Worker: {totals.worker2025.toLocaleString()}</div>
                <div className="text-emerald-300">
                  {totals.volume2025.toLocaleString()}{' '}
                  <span className="text-[11px]">
                    ({pct(totals.volume2025, totals.volume2024)})
                  </span>
                </div>
              </div>
              <div>
                <div className="text-slate-400 font-sans">6/2026</div>
                <div className="text-base font-bold">
                  {totals.totalManpowerJun2026.toLocaleString()}{' '}
                  <span className="text-[11px] text-emerald-400">
                    ({pct(totals.totalManpowerJun2026, totals.totalManpower2025)})
                  </span>
                </div>
                <div className="text-[11px] text-slate-300">Worker: {totals.workerJun2026.toLocaleString()}</div>
                <div className="text-emerald-300">
                  {totals.volumeJun2026.toLocaleString()}{' '}
                  <span className="text-[11px]">
                    ({pct(totals.volumeJun2026, totals.volume2025)})
                  </span>
                </div>
              </div>
              <div>
                <div className="text-slate-400 font-sans">11/2026</div>
                <div className="text-base font-bold text-teal-300">
                  {totals.totalManpowerNov2026.toLocaleString()}{' '}
                  <span className="text-[11px] text-emerald-400">
                    ({pct(totals.totalManpowerNov2026, totals.totalManpowerJun2026)})
                  </span>
                </div>
                <div className="text-[11px] text-slate-300">Worker: {totals.workerNov2026.toLocaleString()}</div>
                <div className="text-emerald-300 font-semibold">
                  {totals.volumeNov2026.toLocaleString()}{' '}
                  <span className="text-[11px]">
                    ({pct(totals.volumeNov2026, totals.volumeJun2026)})
                  </span>
                </div>
              </div>
              <div className="border-l border-slate-700 pl-3">
                <div className="text-slate-400 font-sans">Tăng trưởng (24–11/26)</div>
                <div className="text-base font-bold text-emerald-400">
                  +{(totals.totalManpowerNov2026 - totals.totalManpower2024).toLocaleString()} (
                  {pct(totals.totalManpowerNov2026, totals.totalManpower2024)})
                </div>
                <div className="text-[11px] text-slate-300">
                  Worker: +{(totals.workerNov2026 - totals.worker2024).toLocaleString()}
                </div>
                <div className="text-emerald-300 font-semibold">
                  +{(totals.volumeNov2026 - totals.volume2024).toLocaleString()} tấn (
                  {pct(totals.volumeNov2026, totals.volume2024)})
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
