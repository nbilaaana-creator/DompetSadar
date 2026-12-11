import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  CalendarClock,
  CheckCircle2,
  Clock,
  Info,
  RotateCcw,
  Save,
} from 'lucide-react';
import { FeatureSpotIllustration } from '../components/PageIllustrations';
import { calculateFundRunway } from '../services/calculationEngine';
import type { FinancialSnapshot, FinancialState, FundRunwayProjection } from '../types/finance';
import { formatDateID, formatRupiah, sanitizeRupiahInput, todayISO } from '../utils/formatters';

interface RunwayPageProps {
  state: FinancialState;
  snapshot: FinancialSnapshot;
  runway: FundRunwayProjection;
  onUpdateRunwaySettings: (nextIncomeDate: string, dailyBurnFallback: number) => Promise<void>;
}

function formatAxisRupiah(val: number): string {
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000;
    return `${sign}Rp${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1).replace('.', ',')}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}Rp${abs}`;
}

export const RunwayPage: React.FC<RunwayPageProps> = ({
  state,
  snapshot,
  runway: baselineRunway,
  onUpdateRunwaySettings,
}) => {
  const [nextIncomeInput, setNextIncomeInput] = useState(state.account.nextIncomeDate);
  const [dailyBurnInput, setDailyBurnInput] = useState(
    state.account.dailyBurnFallback > 0 ? state.account.dailyBurnFallback : baselineRunway.estimatedDailyBurn
  );
  const [horizonDaysInput, setHorizonDaysInput] = useState(30);
  const [useManualBurn, setUseManualBurn] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Keep synced when account loads or resets (e.g., Demo reset)
  useEffect(() => {
    setNextIncomeInput(state.account.nextIncomeDate);
    setDailyBurnInput(
      state.account.dailyBurnFallback > 0 ? state.account.dailyBurnFallback : baselineRunway.estimatedDailyBurn
    );
  }, [state.account.nextIncomeDate, state.account.dailyBurnFallback, baselineRunway.estimatedDailyBurn]);

  const hasCustomDateDiff = nextIncomeInput !== state.account.nextIncomeDate;
  const hasCustomBurnDiff =
    useManualBurn || dailyBurnInput !== (state.account.dailyBurnFallback || baselineRunway.estimatedDailyBurn);

  // Reactive live runway calculation whenever any estimator parameter changes!
  const liveRunway = useMemo(
    () =>
      calculateFundRunway(state, snapshot, todayISO(), {
        nextIncomeDate: nextIncomeInput ? nextIncomeInput : null,
        dailyBurnOverride: useManualBurn ? dailyBurnInput : undefined,
        planningHorizonDays: horizonDaysInput,
        useManualBurn,
      }),
    [state, snapshot, nextIncomeInput, dailyBurnInput, horizonDaysInput, useManualBurn]
  );

  const statusTone = {
    Aman: {
      bg: 'bg-[#E9F8F1]',
      border: 'border-[#C7EBDA]',
      text: 'text-[#1C6B4B]',
      bar: '#A8DCC5',
    },
    'Perlu perhatian': {
      bg: 'bg-[#FEF8E2]',
      border: 'border-[#F5E4AE]',
      text: 'text-[#7A5B0C]',
      bar: '#F6D77A',
    },
    Berisiko: {
      bg: 'bg-[#FDECEC]',
      border: 'border-[#ED9D9D]',
      text: 'text-[#8F2929]',
      bar: '#ED9D9D',
    },
    'Data belum lengkap': {
      bg: 'bg-[#F4EEFC]',
      border: 'border-[#D8C8F4]',
      text: 'text-[#5C4591]',
      bar: '#B9A2E8',
    },
  }[liveRunway.status];

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onUpdateRunwaySettings(nextIncomeInput, dailyBurnInput);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  const handleResetSimulation = () => {
    setNextIncomeInput(state.account.nextIncomeDate);
    setDailyBurnInput(
      state.account.dailyBurnFallback > 0 ? state.account.dailyBurnFallback : baselineRunway.estimatedDailyBurn
    );
    setHorizonDaysInput(30);
    setUseManualBurn(false);
    setSavedNotice(false);
  };

  // Build trajectory chart data with proper Y & X axes
  const chartPoints = liveRunway.timeline.slice(0, liveRunway.planningHorizonDays + 1);
  const rawMax = Math.max(100_000, ...chartPoints.map((p) => p.projectedBalance));
  const rawMin = Math.min(0, ...chartPoints.map((p) => p.projectedBalance));
  const maxVal = Math.ceil(rawMax / 50_000) * 50_000;
  const minVal = rawMin < 0 ? Math.floor(rawMin / 50_000) * 50_000 : 0;
  const span = Math.max(50_000, maxVal - minVal);

  const svgWidth = 720;
  const svgHeight = 250;
  const padLeft = 70;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const getX = (idx: number) =>
    padLeft + (idx / Math.max(1, chartPoints.length - 1)) * plotW;
  const getY = (val: number) => padTop + ((maxVal - val) / span) * plotH;

  const polyline = chartPoints
    .map((pt, i) => `${getX(i).toFixed(1)},${getY(pt.projectedBalance).toFixed(1)}`)
    .join(' ');

  const areaPolygon =
    chartPoints.length > 0
      ? `${getX(0).toFixed(1)},${getY(Math.max(minVal, 0)).toFixed(1)} ${polyline} ${getX(
          chartPoints.length - 1
        ).toFixed(1)},${getY(Math.max(minVal, 0)).toFixed(1)}`
      : '';

  const zeroY = getY(0);
  const yTicks = [maxVal, Math.round((maxVal + minVal) / 2), 0, ...(minVal < 0 ? [minVal] : [])].filter(
    (v, i, arr) => arr.indexOf(v) === i
  );

  const xTickIndices = Array.from(
    new Set([
      0,
      Math.floor((chartPoints.length - 1) * 0.25),
      Math.floor((chartPoints.length - 1) * 0.5),
      Math.floor((chartPoints.length - 1) * 0.75),
      Math.max(0, chartPoints.length - 1),
    ])
  );

  const activePoint =
    hoveredIdx !== null && chartPoints[hoveredIdx] ? chartPoints[hoveredIdx] : null;

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header Banner */}
      <section className="rounded-[2rem] bg-gradient-to-r from-[#F4EEFC] via-[#EBF5FE] to-[#FAF9F6] border border-[#DFD1F6] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <FeatureSpotIllustration variant="runway" size={72} />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#302B3A]">
              Fund Runway Tracker
            </h1>
            <p className="text-sm text-[#5A5568] mt-0.5">
              Simulasi kronologis hari demi hari apakah danamu mencukupi sampai pemasukan berikutnya atau akhir rentang perencanaan.
            </p>
          </div>
        </div>

        <div
          className={`px-4 py-2 rounded-full border text-sm font-extrabold whitespace-nowrap ${statusTone.bg} ${statusTone.border} ${statusTone.text}`}
        >
          Status: {liveRunway.status}
        </div>
      </section>

      {/* Incomplete Data Warning */}
      {(liveRunway.isIncompleteData || liveRunway.usingHorizonFallback) && (
        <section className="rounded-3xl bg-[#F4EEFC] border border-[#D8C8F4] p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#5C4591]">
            <Info className="w-5 h-5 shrink-0" />
            <span>
              {liveRunway.isIncompleteData
                ? 'Hasil Masih Berupa Estimasi — Lengkapi Data Penting'
                : `Simulasi Menggunakan Rentang Perencanaan ${liveRunway.planningHorizonDays} Hari`}
            </span>
          </div>
          <ul className="list-disc pl-5 text-sm text-[#5A5568] space-y-1">
            {liveRunway.missingDataHints.map((hint, i) => (
              <li key={i}>{hint}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Main Metrics Grid (4 Core Indicators) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-white border border-[#E5DFF2] p-5">
          <p className="text-xs font-extrabold text-[#777384]">Perkiraan Daya Tahan Dana</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#302B3A] tabular-nums mt-1">
            {liveRunway.runwayDays} hari
          </p>
          <p className="text-xs text-[#5A5568] mt-1 tabular-nums">
            Dana bebas runway: <strong>{formatRupiah(liveRunway.freeCashForRunway)}</strong>
          </p>
        </div>

        <div className="rounded-3xl bg-[#EBF5FE] border border-[#CFE5FA] p-5">
          <p className="text-xs font-extrabold text-[#1E5C8A]">
            Kebutuhan Periode ({liveRunway.planningHorizonDays} hari)
          </p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#302B3A] tabular-nums mt-1">
            {formatRupiah(liveRunway.estimatedNeededInPeriod)}
          </p>
          <p className="text-xs text-[#1E5C8A] font-bold mt-1 tabular-nums">
            Harian {formatRupiah(liveRunway.estimatedDailyBurn)}/hr + Kewajiban{' '}
            {formatRupiah(liveRunway.scheduledObligationsInPeriod)}
          </p>
        </div>

        <div className="rounded-3xl bg-[#FEF8E2] border border-[#F5E4AE] p-5">
          <p className="text-xs font-extrabold text-[#7A5B0C]">Proyeksi Sisa Saldo Akhir</p>
          <p
            className={`font-display text-2xl sm:text-3xl font-bold tabular-nums mt-1 ${
              liveRunway.projectedEndBalance < 0 ? 'text-[#8F2929]' : 'text-[#302B3A]'
            }`}
          >
            {formatRupiah(liveRunway.projectedEndBalance)}
          </p>
          <p className="text-xs text-[#7A5B0C] font-bold mt-1">
            {liveRunway.nextIncomeDate
              ? `Pada ${formatDateID(liveRunway.nextIncomeDate, true)}`
              : `Akhir rentang ${liveRunway.planningHorizonDays} hari`}
          </p>
        </div>

        <div className={`rounded-3xl border p-5 ${statusTone.bg} ${statusTone.border}`}>
          <p className={`text-xs font-extrabold ${statusTone.text}`}>Status Kecukupan &amp; Buffer</p>
          <p className={`font-display text-2xl font-bold mt-1 ${statusTone.text}`}>
            {liveRunway.status}
          </p>
          <p className={`text-xs font-bold mt-1 tabular-nums ${statusTone.text}`}>
            {liveRunway.bufferDays !== null
              ? liveRunway.bufferDays >= 0
                ? `Buffer +${liveRunway.bufferDays} hari aman`
                : `Defisit ${Math.abs(liveRunway.bufferDays)} hari sebelum akhir periode`
              : '-'}
          </p>
        </div>
      </section>

      {/* Parameter Calibration Form (Immediate Live Simulation WITHOUT mutating actual balance!) */}
      <section className="rounded-3xl bg-white border border-[#E5DFF2] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#5C4591]" />
              <h2 className="font-display text-lg font-bold text-[#302B3A]">
                Sesuaikan Parameter Estimasi Runway
              </h2>
            </div>
            <p className="text-xs text-[#777384] mt-0.5">
              Mengubah parameter langsung memperbarui estimasi di bawah tanpa mengubah saldo aktual, transaksi, atau sumber pemasukanmu.
            </p>
          </div>
          {(hasCustomDateDiff || hasCustomBurnDiff || horizonDaysInput !== 30) && (
            <button
              type="button"
              onClick={handleResetSimulation}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAF9F6] border border-[#DCD5EA] hover:bg-[#F4EEFC] text-xs font-extrabold text-[#5A5568]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset ke Data Aktual</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSaveSettings} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-[#5A5568] mb-1">
              Tanggal Pemasukan Berikutnya
            </label>
            <input
              type="date"
              value={nextIncomeInput}
              onChange={(e) => {
                setNextIncomeInput(e.target.value);
                setSavedNotice(false);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD5EA] text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5A5568] mb-1">
              Rentang Perencanaan (Jika Tgl Kosong)
            </label>
            <select
              value={horizonDaysInput}
              disabled={Boolean(nextIncomeInput)}
              onChange={(e) => setHorizonDaysInput(Number(e.target.value) || 30)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD5EA] text-sm font-semibold disabled:opacity-60"
            >
              <option value={14}>14 hari (2 minggu)</option>
              <option value={30}>30 hari (1 bulan)</option>
              <option value={60}>60 hari (2 bulan)</option>
              <option value={90}>90 hari (3 bulan)</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-[#5A5568]">
                Kebutuhan Harian (Rp/hari)
              </label>
              <button
                type="button"
                onClick={() => setUseManualBurn((v) => !v)}
                className="text-[11px] font-extrabold text-[#5C4591] hover:underline"
              >
                {useManualBurn ? 'Pakai Otomatis' : 'Mode Manual'}
              </button>
            </div>
            <input
              type="text"
              inputMode="numeric"
              value={dailyBurnInput ? dailyBurnInput.toLocaleString('id-ID') : ''}
              onChange={(e) => {
                setDailyBurnInput(sanitizeRupiahInput(e.target.value));
                setUseManualBurn(true);
                setSavedNotice(false);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DCD5EA] text-sm font-bold tabular-nums"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#B9A2E8] hover:bg-[#A68CE0] text-xs font-extrabold text-[#302B3A] transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Preferensi'}</span>
            </button>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1C6B4B]">
                <CheckCircle2 className="w-4 h-4" /> Tersimpan
              </span>
            )}
          </div>
        </form>

        {/* Explanatory factors */}
        <div className="rounded-2xl bg-[#FAF9F6] border border-[#EDE8F5] p-4 space-y-1.5">
          <p className="text-xs font-extrabold text-[#302B3A]">Faktor Penjelas Perhitungan Saat Ini:</p>
          <ul className="list-disc pl-4 space-y-1 text-xs text-[#5A5568]">
            {liveRunway.explanationFactors.map((factor, idx) => (
              <li key={idx}>{factor}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Upgraded Chart: Proyeksi Perubahan Saldo */}
      <section className="rounded-3xl bg-white border border-[#E5DFF2] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#302B3A]">
              Proyeksi Perubahan Saldo
            </h2>
            <p className="text-xs text-[#777384] tabular-nums">
              Kebutuhan harian {formatRupiah(liveRunway.estimatedDailyBurn)}/hari (
              {liveRunway.burnRateSource === 'manual_override'
                ? 'penyesuaian manual simulasi'
                : liveRunway.burnRateSource === 'actual_transactions'
                ? 'rata-rata transaksi aktual'
                : liveRunway.burnRateSource === 'planned_routine'
                ? 'rencana kebutuhan rutin'
                : liveRunway.burnRateSource === 'fallback_estimate'
                ? 'estimasi dasar tersimpan'
                : 'belum tersedia'}
              )
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-bold text-[#5A5568] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <BatteryCharging className="w-4 h-4 text-[#5C4591]" />
              {liveRunway.runwayDays} hari
            </span>
            <span>/</span>
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="w-4 h-4 text-[#1E5C8A]" />
              {liveRunway.planningHorizonDays} hari
            </span>
          </div>
        </div>

        {/* Runway Progress Bar */}
        <div className="h-3.5 rounded-full bg-[#EDE8F5] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${Math.min(
                100,
                Math.round((liveRunway.runwayDays / Math.max(1, liveRunway.planningHorizonDays)) * 100)
              )}%`,
              backgroundColor: statusTone.bar,
            }}
          />
        </div>

        {/* Interactive Hover / Tap Tooltip Readout */}
        <div className="rounded-2xl bg-[#FAF9F6] border border-[#EDE8F5] p-4 space-y-3">
          <div className="min-h-[42px] rounded-xl bg-white border border-[#E5DFF2] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            {activePoint ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-[#302B3A]">
                    {formatDateID(activePoint.date, true)} (Hari ke-{activePoint.dayIndex})
                  </span>
                  {activePoint.eventNames.length > 0 && (
                    <span className="font-bold text-[#7A5B0C]">
                      · Tagihan: {activePoint.eventNames.join(', ')} (-{formatRupiah(activePoint.obligationsDueToday)})
                    </span>
                  )}
                  {activePoint.incomeEventNames.length > 0 && (
                    <span className="font-bold text-[#1C6B4B]">
                      · Masuk: {activePoint.incomeEventNames.join(', ')} (+{formatRupiah(activePoint.scheduledIncomeToday)})
                    </span>
                  )}
                </div>
                <span
                  className={`font-extrabold tabular-nums ${
                    activePoint.isDeficit ? 'text-[#8F2929]' : 'text-[#1C6B4B]'
                  }`}
                >
                  Saldo Proyeksi: {formatRupiah(activePoint.projectedBalance)}
                </span>
              </>
            ) : (
              <span className="text-[#777384] font-semibold">
                Arahkan kursor atau ketuk titik pada grafik di bawah untuk melihat rincian saldo dan transaksi per tanggal.
              </span>
            )}
          </div>

          {liveRunway.isIncompleteData && chartPoints.length <= 1 ? (
            <div className="py-10 text-center text-sm font-bold text-[#777384]">
              Data kebutuhan harian atau kewajiban belum mencukupi untuk membentuk kurva proyeksi.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full min-w-[520px] h-64 select-none"
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {/* Horizontal grid lines + Y-axis labels */}
                {yTicks.map((val) => {
                  const y = getY(val);
                  const isZero = val === 0;
                  return (
                    <g key={val}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke={isZero ? '#ED9D9D' : '#E5DFF2'}
                        strokeDasharray={isZero ? '5 4' : '2 3'}
                        strokeWidth={isZero ? '1.5' : '1'}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10.5"
                        fontWeight="700"
                        fill={val < 0 || isZero ? '#8F2929' : '#777384'}
                      >
                        {formatAxisRupiah(val)}
                      </text>
                    </g>
                  );
                })}

                {/* Soft area fill above zero */}
                {areaPolygon && (
                  <polygon points={areaPolygon} fill="#B9A2E8" fillOpacity="0.14" />
                )}

                {/* Balance Trajectory */}
                <polyline
                  fill="none"
                  stroke="#7C5AC2"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polyline}
                />

                {/* Vertical hover crosshair */}
                {hoveredIdx !== null && chartPoints[hoveredIdx] && (
                  <line
                    x1={getX(hoveredIdx)}
                    y1={padTop}
                    x2={getX(hoveredIdx)}
                    y2={svgHeight - padBottom}
                    stroke="#5C4591"
                    strokeDasharray="3 3"
                    strokeWidth="1.2"
                  />
                )}

                {/* Event Markers (Obligations: Yellow when safe, Red ONLY when deficit; Scheduled Income: Green) */}
                {chartPoints.map((pt, i) => {
                  const x = getX(i);
                  const y = getY(pt.projectedBalance);
                  const hasObligation = pt.obligationsDueToday > 0;
                  const hasIncome = pt.scheduledIncomeToday > 0;
                  const isHovered = hoveredIdx === i;

                  return (
                    <g key={pt.date}>
                      {/* Invisible interactive strip for easy hover/tap */}
                      <rect
                        x={x - Math.max(4, plotW / (chartPoints.length * 2))}
                        y={padTop}
                        width={Math.max(8, plotW / Math.max(1, chartPoints.length))}
                        height={plotH}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredIdx(i)}
                        onClick={() => setHoveredIdx(i)}
                      />

                      {hasIncome && (
                        <circle
                          cx={x}
                          cy={y}
                          r={isHovered ? 7 : 5.5}
                          fill="#A8DCC5"
                          stroke="#1C6B4B"
                          strokeWidth="2"
                          className="pointer-events-none"
                        />
                      )}

                      {hasObligation && (
                        <circle
                          cx={x}
                          cy={y}
                          r={isHovered ? 7 : 5.5}
                          fill={pt.isDeficit ? '#ED9D9D' : '#F6D77A'}
                          stroke={pt.isDeficit ? '#8F2929' : '#7A5B0C'}
                          strokeWidth="2"
                          className="pointer-events-none"
                        />
                      )}

                      {!hasObligation && !hasIncome && (pt.isDeficit || isHovered) && (
                        <circle
                          cx={x}
                          cy={y}
                          r={isHovered ? 5 : 3}
                          fill={pt.isDeficit ? '#ED9D9D' : '#7C5AC2'}
                          stroke="#FFFFFF"
                          strokeWidth="1.5"
                          className="pointer-events-none"
                        />
                      )}
                    </g>
                  );
                })}

                {/* X-Axis Date Labels */}
                {xTickIndices.map((idx) => {
                  const pt = chartPoints[idx];
                  if (!pt) return null;
                  const x = getX(idx);
                  const shortDate = formatDateID(pt.date, true).replace(/\s\d{4}$/, '');
                  return (
                    <text
                      key={idx}
                      x={x}
                      y={svgHeight - 10}
                      textAnchor={idx === 0 ? 'start' : idx === chartPoints.length - 1 ? 'end' : 'middle'}
                      fontSize="10.5"
                      fontWeight="700"
                      fill="#777384"
                    >
                      {shortDate}
                    </text>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Clear Chart Legend */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 border-t border-[#EDE8F5] text-[11px] font-bold text-[#5A5568]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-1 rounded-full bg-[#7C5AC2]" />
              Proyeksi Saldo
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F6D77A] border border-[#7A5B0C]" />
              Jatuh Tempo Kewajiban (Saldo Aman)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ED9D9D] border border-[#8F2929]" />
              Saldo Proyeksi Defisit / Tidak Mencukupi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#A8DCC5] border border-[#1C6B4B]" />
              Pemasukan Terjadwal Masuk
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#8F2929]">
              <span className="w-3.5 border-t border-dashed border-[#ED9D9D]" />
              Batas Rp0 ({zeroY >= padTop && zeroY <= svgHeight ? 'garis merah' : 'di bawah grafik'})
            </span>
          </div>
        </div>

        {/* Warnings if any */}
        {liveRunway.cashflowWarnings.length > 0 && (
          <div className="rounded-2xl bg-[#FDECEC] border border-[#ED9D9D] p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#8F2929]">
              <AlertTriangle className="w-4 h-4" />
              <span>Deteksi Tanggal Rawan Arus Kas</span>
            </div>
            {liveRunway.cashflowWarnings.map((w, idx) => (
              <p key={idx} className="text-xs font-semibold text-[#8F2929]">
                {w.message}
              </p>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
