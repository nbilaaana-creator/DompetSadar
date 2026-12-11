import React, { useId, useState } from 'react';
import { formatRupiah } from '../utils/formatters';

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
  subtitle?: string;
}

interface PastelDonutChartProps {
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
  emptyMessage?: string;
  layout?: 'stacked' | 'wide';
}

function adjustHexBrightness(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const r = Math.max(0, Math.min(255, parseInt(clean.slice(0, 2), 16) + amount));
  const g = Math.max(0, Math.min(255, parseInt(clean.slice(2, 4), 16) + amount));
  const b = Math.max(0, Math.min(255, parseInt(clean.slice(4, 6), 16) + amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

export const PastelDonutChart: React.FC<PastelDonutChartProps> = ({
  slices,
  centerLabel,
  centerValue,
  emptyMessage = 'Belum ada nominal dialokasikan.',
  layout = 'wide',
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const uid = useId().replace(/:/g, '');
  const nonZero = slices.filter((s) => s.value > 0);
  const total = nonZero.reduce((sum, s) => sum + s.value, 0);

  if (total <= 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center animate-fade-slide-up">
        <div className="w-36 h-36 rounded-full border-[14px] border-[#EDE8F5] flex flex-col items-center justify-center p-3 shadow-inner">
          <span className="text-[11px] font-bold text-[#777384]">{centerLabel}</span>
          <span className="text-sm font-extrabold text-[#302B3A] tabular-nums mt-0.5">Rp0</span>
        </div>
        <p className="mt-3 text-xs font-bold text-[#777384] max-w-xs">{emptyMessage}</p>
      </div>
    );
  }

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const activeSlice = nonZero.find((s) => s.id === activeId) ?? null;
  const activePct = activeSlice ? Math.round((activeSlice.value / total) * 100) : 0;

  return (
    <div className="space-y-4">
      <div
        className={
          layout === 'stacked'
            ? 'flex flex-col items-center gap-5'
            : 'flex flex-col xl:flex-row items-center gap-6'
        }
      >
        <div className="relative w-44 h-44 shrink-0 animate-fade-slide-up">
          <svg
            viewBox="0 0 160 160"
            className="w-full h-full -rotate-90 drop-shadow-[0_6px_14px_rgba(92,69,145,0.12)]"
            role="img"
            aria-label="Diagram alokasi dana"
          >
            <defs>
              {nonZero.map((slice) => (
                <linearGradient
                  key={`grad-${slice.id}`}
                  id={`donut-grad-${uid}-${slice.id}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor={adjustHexBrightness(slice.color, 18)} />
                  <stop offset="100%" stopColor={adjustHexBrightness(slice.color, -10)} />
                </linearGradient>
              ))}
            </defs>

            {/* Subtle background track ring */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="transparent"
              stroke="#EDE8F5"
              strokeWidth="20"
            />

            {nonZero.map((slice) => {
              const fraction = slice.value / total;
              const dashLength = Math.max(0, fraction * circumference);
              const offset = -cumulative * circumference;
              cumulative += fraction;
              const isActive = activeId === slice.id;
              const isDimmed = activeId !== null && !isActive;

              return (
                <circle
                  key={slice.id}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="transparent"
                  stroke={`url(#donut-grad-${uid}-${slice.id})`}
                  strokeWidth={isActive ? 24 : 20}
                  strokeOpacity={isDimmed ? 0.45 : 1}
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                  className="transition-all duration-300 ease-out cursor-pointer"
                  onMouseEnter={() => setActiveId(slice.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onClick={() => setActiveId((curr) => (curr === slice.id ? null : slice.id))}
                />
              );
            })}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 pointer-events-none">
            <span className="text-[11px] font-bold text-[#777384] truncate max-w-full">
              {activeSlice ? activeSlice.label : centerLabel}
            </span>
            <span className="text-sm font-extrabold text-[#302B3A] tabular-nums mt-0.5 transition-all duration-200">
              {activeSlice ? formatRupiah(activeSlice.value) : centerValue}
            </span>
            {activeSlice && (
              <span className="text-[10px] font-bold text-[#5C4591] tabular-nums">
                {activePct}%
              </span>
            )}
          </div>
        </div>

        <div className="w-full flex-1 min-w-0 space-y-2">
          {slices.map((slice) => {
            const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
            const isActive = activeId === slice.id;
            return (
              <button
                key={slice.id}
                type="button"
                onMouseEnter={() => setActiveId(slice.id)}
                onMouseLeave={() => setActiveId(null)}
                onClick={() => setActiveId((curr) => (curr === slice.id ? null : slice.id))}
                className={`w-full text-left flex items-start sm:items-center justify-between gap-3 px-3 py-2 rounded-xl border transition-all duration-200 ${
                  isActive
                    ? 'bg-[#F4EEFC]/75 border-[#D8C8F4] shadow-xs -translate-y-0.5'
                    : 'border-transparent hover:bg-[#FAF9F6]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 mt-1 border border-[#302B3A]/15 shadow-xs"
                    style={{
                      background: `linear-gradient(135deg, ${adjustHexBrightness(
                        slice.color,
                        16
                      )}, ${adjustHexBrightness(slice.color, -10)})`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#302B3A] leading-snug break-words">
                      {slice.label}
                    </p>
                    {slice.subtitle && (
                      <p className="text-[11px] text-[#777384] leading-snug break-words">
                        {slice.subtitle}
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums whitespace-nowrap">
                  <span className="text-xs font-extrabold text-[#302B3A] block">
                    {formatRupiah(slice.value)}
                  </span>
                  <span className="text-[11px] font-bold text-[#5C4591]">{pct}%</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Tooltip Readout Bar */}
      <div className="rounded-2xl bg-[#FAF9F6] border border-[#EDE8F5] px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 min-h-[38px]">
        {activeSlice ? (
          <>
            <span className="font-bold text-[#302B3A]">
              {activeSlice.label}
              {activeSlice.subtitle ? ` (${activeSlice.subtitle})` : ''}
            </span>
            <span className="font-extrabold text-[#5C4591] tabular-nums">
              {formatRupiah(activeSlice.value)} · {activePct}% dari alokasi
            </span>
          </>
        ) : (
          <span className="text-[#777384]">
            Arahkan kursor atau ketuk salah satu bagian grafik untuk melihat rincian alokasi.
          </span>
        )}
      </div>
    </div>
  );
};
