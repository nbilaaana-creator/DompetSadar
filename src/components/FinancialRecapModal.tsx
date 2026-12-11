import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Compass,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Layers,
  Lock,
  PieChart,
  PlusCircle,
  Receipt,
  RotateCcw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AppTheme,
  FinancialTransaction,
  RecapPeriodMode,
  WrappedPrivacyConfig,
  WrappedTrendPoint,
} from '../types/finance';
import { calculateFinancialRecap } from '../services/calculationEngine';
import { formatDateID, formatRupiah } from '../utils/formatters';
import {
  getWrappedExportHeadline,
  renderWrappedStoryBlob,
  triggerBlobDownload,
  type WrappedExportCardKind,
} from '../utils/wrappedExport';
import { DompetMascot } from './DompetMascot';

interface FinancialRecapModalProps {
  open: boolean;
  onClose: () => void;
  transactions: FinancialTransaction[];
  displayName: string;
  theme: AppTheme;
  reducedMotion?: boolean;
  onGoToPlanning: () => void;
}

type RecapMode = 'wrapped' | 'share';

type JourneySectionId =
  | 'opening'
  | 'cashflow'
  | 'spending'
  | 'categories'
  | 'biggest'
  | 'pattern'
  | 'insight'
  | 'nextChapter';

const JOURNEY_SECTIONS: Array<{
  id: JourneySectionId;
  title: string;
  gradient: string;
}> = [
  {
    id: 'opening',
    title: 'Your Money Journey',
    gradient: 'from-[#F4EEFC] via-[#FFF7E8] to-[#EBF5FE]',
  },
  {
    id: 'cashflow',
    title: 'Your Cashflow Story',
    gradient: 'from-[#E9F8F1] via-[#EBF5FE] to-[#FAF9F6]',
  },
  {
    id: 'spending',
    title: 'Your Spending Journey',
    gradient: 'from-[#EBF5FE] via-[#F4EEFC] to-[#E9F8F1]',
  },
  {
    id: 'categories',
    title: 'Where Did Your Money Go?',
    gradient: 'from-[#FEF8E2] via-[#FFF0E8] to-[#F4EEFC]',
  },
  {
    id: 'biggest',
    title: 'Your Biggest Spending',
    gradient: 'from-[#FFF0E8] via-[#FEF8E2] to-[#F4EEFC]',
  },
  {
    id: 'pattern',
    title: 'Your Spending Pattern',
    gradient: 'from-[#EBF5FE] via-[#FAF9F6] to-[#E9F8F1]',
  },
  {
    id: 'insight',
    title: 'Your Financial Insight',
    gradient: 'from-[#F4EEFC] via-[#E9F8F1] to-[#FFF7E8]',
  },
  {
    id: 'nextChapter',
    title: 'Your Next Financial Chapter',
    gradient: 'from-[#E9F8F1] via-[#FEF8E2] to-[#F4EEFC]',
  },
];

const CLOSING_TAGLINE = 'Kelola dengan Sadar, Jalani dengan Tenang.';

function formatCompactAxisRupiah(amount: number): string {
  if (amount <= 0) return 'Rp0';
  if (amount >= 1_000_000) {
    const jt = amount / 1_000_000;
    return `Rp${Number.isInteger(jt) ? jt : jt.toFixed(1).replace('.', ',')} juta`;
  }
  if (amount >= 1_000) {
    return `Rp${Math.round(amount / 1_000)} ribu`;
  }
  return `Rp${amount}`;
}

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const SHARE_CARD_LABELS: Record<WrappedExportCardKind, { label: string; desc: string }> = {
  summary: { label: 'Poster Ringkasan', desc: 'Ringkasan 9:16 lengkap' },
  cover: { label: '1. Opening Story', desc: 'Sampul My Spending Wrapped' },
  total: { label: '2. Total Spending', desc: 'Total pengeluaran & rata-rata' },
  topCategory: { label: '3. Top Category', desc: 'Kategori terbesar & porsinya' },
  biggest: { label: '4a. Biggest Spending', desc: 'Transaksi pengeluaran terbesar' },
  pattern: { label: '4b. Spending Pattern', desc: 'Tren & perbandingan periode' },
  insight: { label: '5. Spending Insight', desc: 'Sorotan pola belanja aktual' },
  closing: { label: '6. Closing Story', desc: 'Penutup cerita pengeluaran' },
};

const PREVIEW_THEME_STYLES: Record<
  AppTheme,
  {
    bg: string;
    card: string;
    border: string;
    ink: string;
    subInk: string;
    pill: string;
    pillText: string;
    track: string;
  }
> = {
  pastel: {
    bg: 'linear-gradient(155deg, #F4EEFC 0%, #FFF7E8 52%, #EBF5FE 100%)',
    card: 'rgba(255, 255, 255, 0.94)',
    border: '#E5DFF2',
    ink: '#302B3A',
    subInk: '#5A5568',
    pill: '#B9A2E8',
    pillText: '#302B3A',
    track: '#EDE8F5',
  },
  midnight: {
    bg: 'linear-gradient(155deg, #0B1120 0%, #181E38 52%, #102B24 100%)',
    card: 'rgba(21, 30, 50, 0.94)',
    border: '#2E3A54',
    ink: '#F1F5F9',
    subInk: '#CBD5E1',
    pill: '#A78BFA',
    pillText: '#0F172A',
    track: '#2D3A54',
  },
  ocean: {
    bg: 'linear-gradient(155deg, #E0F2FE 0%, #EFF7FF 52%, #E6FAF5 100%)',
    card: 'rgba(255, 255, 255, 0.96)',
    border: '#BAE6FD',
    ink: '#0B2942',
    subInk: '#2B506E',
    pill: '#0369A1',
    pillText: '#FFFFFF',
    track: '#E0F2FE',
  },
};

export const FinancialRecapModal: React.FC<FinancialRecapModalProps> = ({
  open,
  onClose,
  transactions,
  displayName,
  theme,
  reducedMotion = false,
  onGoToPlanning,
}) => {
  const now = new Date();
  const [mode, setMode] = useState<RecapMode>('wrapped');
  const [periodMode, setPeriodMode] = useState<RecapPeriodMode>('monthly');
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [sectionIndex, setSectionIndex] = useState<number>(0);
  const [showPrivacyPanel, setShowPrivacyPanel] = useState<boolean>(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);
  const [patternChartView, setPatternChartView] = useState<'auto' | 'monthly' | 'weekly' | 'daily'>('auto');
  const [hoveredCatName, setHoveredCatName] = useState<string | null>(null);
  const [activeShareCard, setActiveShareCard] = useState<WrappedExportCardKind>('summary');
  const [selectedExportCards, setSelectedExportCards] = useState<WrappedExportCardKind[]>([
    'cover',
    'total',
    'topCategory',
    'biggest',
    'pattern',
    'insight',
    'closing',
  ]);
  const touchStartXRef = useRef<number | null>(null);

  const [privacy, setPrivacy] = useState<WrappedPrivacyConfig>({
    showAmounts: true,
    showTrendAndComparison: true,
    showInsights: true,
    showDisplayName: false,
    showTransactionNames: false,
    hiddenCategories: [],
  });

  useEffect(() => {
    if (open) {
      setMode('wrapped');
      setSectionIndex(0);
      setExportStatus(null);
      setShowPrivacyPanel(false);
      setPatternChartView('auto');
      setHoveredTrendIdx(null);
    }
  }, [open]);

  // Only years that genuinely contain transaction history are valid Yearly options
  const yearsWithData = useMemo(() => {
    const years = new Set<number>();
    for (const tx of transactions) {
      if (/^\d{4}-\d{2}-\d{2}/.test(tx.date)) {
        const y = Number(tx.date.slice(0, 4));
        if (Number.isFinite(y) && y > 2000) years.add(y);
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [transactions]);

  const availableYears = useMemo(() => {
    const years = new Set<number>([now.getFullYear(), now.getFullYear() - 1, ...yearsWithData]);
    return Array.from(years).sort((a, b) => b - a);
  }, [yearsWithData, now]);

  useEffect(() => {
    if (periodMode === 'yearly' && yearsWithData.length > 0 && !yearsWithData.includes(selectedYear)) {
      setSelectedYear(yearsWithData[0]);
    }
  }, [periodMode, yearsWithData, selectedYear]);

  const allExpenseCategories = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.category.trim()) {
        set.add(tx.category.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [transactions]);

  const recap = useMemo(
    () =>
      calculateFinancialRecap(
        transactions,
        periodMode,
        selectedMonth,
        selectedYear,
        privacy.hiddenCategories
      ),
    [transactions, periodMode, selectedMonth, selectedYear, privacy.hiddenCategories]
  );

  // Shareable My Spending Wrapped deck adapts cleanly to available data & privacy settings
  const availableShareCards = useMemo<WrappedExportCardKind[]>(() => {
    if (!recap.hasExpenses) return [];
    const cards: WrappedExportCardKind[] = ['summary', 'cover', 'total', 'topCategory'];
    if (recap.biggestExpense) {
      cards.push('biggest');
    }
    if (privacy.showTrendAndComparison && (recap.expenseTrend.length > 0 || recap.previousMonthComparison)) {
      cards.push('pattern');
    }
    if (privacy.showInsights && recap.insights.length > 0) {
      cards.push('insight');
    }
    cards.push('closing');
    return cards;
  }, [
    recap.hasExpenses,
    recap.biggestExpense,
    recap.expenseTrend.length,
    recap.previousMonthComparison,
    recap.insights.length,
    privacy.showTrendAndComparison,
    privacy.showInsights,
  ]);

  useEffect(() => {
    if (availableShareCards.length > 0 && !availableShareCards.includes(activeShareCard)) {
      setActiveShareCard(availableShareCards[0]);
    }
  }, [availableShareCards, activeShareCard]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (mode === 'wrapped' && !showPrivacyPanel) {
        if (e.key === 'ArrowRight') {
          setSectionIndex((i) => Math.min(JOURNEY_SECTIONS.length - 1, i + 1));
        } else if (e.key === 'ArrowLeft') {
          setSectionIndex((i) => Math.max(0, i - 1));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, showPrivacyPanel, mode]);

  if (!open) return null;

  const currentSection = JOURNEY_SECTIONS[sectionIndex] ?? JOURNEY_SECTIONS[0];
  const exportHeadline = getWrappedExportHeadline(periodMode, selectedYear);
  const floatAnimClass = reducedMotion ? '' : 'animate-dompet-float';
  const maxCashflowAmount = Math.max(1, recap.totalActualIncome, recap.totalActualExpenseUnfiltered);

  const toggleHiddenCategory = (cat: string) => {
    setPrivacy((prev) => {
      const exists = prev.hiddenCategories.includes(cat);
      return {
        ...prev,
        hiddenCategories: exists
          ? prev.hiddenCategories.filter((c) => c !== cat)
          : [...prev.hiddenCategories, cat],
      };
    });
  };

  const toggleExportCardSelection = (kind: WrappedExportCardKind) => {
    setSelectedExportCards((prev) =>
      prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]
    );
  };

  const stepSelectedMonth = (delta: number) => {
    let nextMonth = selectedMonth + delta;
    let nextYear = selectedYear;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    setSelectedMonth(nextMonth);
    setSelectedYear(nextYear);
    setSectionIndex(0);
    setHoveredTrendIdx(null);
  };

  const handleDownloadCard = async (cardKind: WrappedExportCardKind) => {
    if (!recap.hasExpenses) return;
    setExporting(true);
    setExportStatus(null);
    try {
      const { blob, filename } = await renderWrappedStoryBlob({
        recap,
        privacy,
        displayName,
        theme,
        periodMode,
        selectedYear,
        cardKind,
      });
      triggerBlobDownload(blob, filename);
      setExportStatus(
        `Kartu "${SHARE_CARD_LABELS[cardKind].label}" berhasil diunduh sebagai PNG siap bagikan.`
      );
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Gagal mengekspor gambar.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadSelectedCards = async () => {
    const queue = availableShareCards.filter(
      (k) => k !== 'summary' && selectedExportCards.includes(k)
    );
    const finalQueue = queue.length > 0 ? queue : availableShareCards;
    if (finalQueue.length === 0) return;

    setExporting(true);
    setExportStatus(null);
    try {
      for (const kind of finalQueue) {
        const { blob, filename } = await renderWrappedStoryBlob({
          recap,
          privacy,
          displayName,
          theme,
          periodMode,
          selectedYear,
          cardKind: kind,
        });
        triggerBlobDownload(blob, filename);
        await new Promise((r) => setTimeout(r, 180));
      }
      setExportStatus(
        `${finalQueue.length} kartu Story My Spending Wrapped berhasil diunduh (PNG).`
      );
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Gagal mengunduh rangkaian kartu.');
    } finally {
      setExporting(false);
    }
  };

  const handleNativeShare = async (cardKind: WrappedExportCardKind = activeShareCard) => {
    if (!recap.hasExpenses) return;
    setExporting(true);
    setExportStatus(null);
    try {
      const { blob, filename } = await renderWrappedStoryBlob({
        recap,
        privacy,
        displayName,
        theme,
        periodMode,
        selectedYear,
        cardKind,
      });
      const file = new File([blob], filename, { type: 'image/png' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `${exportHeadline} · ${recap.periodLabel}`,
          text: `Ringkasan kebiasaan pengeluaran aktual di DompetSadar (${recap.periodLabel}).`,
          files: [file],
        });
        setExportStatus('Berhasil membuka menu berbagi perangkat.');
      } else {
        triggerBlobDownload(blob, filename);
        setExportStatus(
          'Browser belum mendukung Web Share file langsung. Gambar Story PNG otomatis diunduh agar siap dibagikan ke Instagram Story atau WhatsApp Status.'
        );
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setExportStatus('Berbagi dibatalkan.');
      } else {
        setExportStatus(err instanceof Error ? err.message : 'Gagal membagikan Story.');
      }
    } finally {
      setExporting(false);
    }
  };

  const handleGoToNextPlanning = () => {
    onClose();
    onGoToPlanning();
  };

  const previewPalette = PREVIEW_THEME_STYLES[theme];

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#302B3A]/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto ${
        reducedMotion ? 'reduce-motion' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Your Money Wrapped DompetSadar"
    >
      <div className="w-full max-w-3xl bg-white rounded-[2rem] border border-[#E5DFF2] shadow-2xl overflow-hidden animate-fade-slide-up my-auto">
        {/* Top Bar: Identity, Mode Tabs, Period Filter, Privacy, Close */}
        <div className="px-5 py-4 border-b border-[#EDE8F5] bg-[#FAF9F6] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#F4EEFC] border border-[#D8C8F4] flex items-center justify-center text-[#5C4591]">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display font-bold text-base sm:text-lg text-[#302B3A] leading-tight">
                  Your Money Wrapped
                </h2>
                <p className="text-[11px] font-bold text-[#777384]">
                  Financial Recap &amp; My Spending Wrapped
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center flex-wrap p-1 rounded-full bg-white border border-[#E2DCEB]">
                {(
                  [
                    { id: 'monthly', label: 'Bulanan (1 bulan kalender)', short: 'Bulanan' },
                    { id: 'yearly', label: 'Tahunan (1 tahun penuh / tahun berjalan)', short: 'Tahunan' },
                    { id: 'last30', label: '30 Hari Terakhir', short: '30 Hari' },
                    {
                      id: 'all',
                      label: 'Sejak Awal Menggunakan DompetSadar',
                      short: 'All Time',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.label}
                    onClick={() => {
                      setPeriodMode(opt.id);
                      if (
                        opt.id === 'yearly' &&
                        yearsWithData.length > 0 &&
                        !yearsWithData.includes(selectedYear)
                      ) {
                        setSelectedYear(yearsWithData[0]);
                      }
                      setSectionIndex(0);
                      setPatternChartView('auto');
                      setHoveredTrendIdx(null);
                    }}
                    className={`px-2.5 py-1 rounded-full text-xs font-extrabold transition-colors ${
                      periodMode === opt.id
                        ? 'bg-[#B9A2E8] text-[#302B3A]'
                        : 'text-[#777384] hover:text-[#302B3A]'
                    }`}
                  >
                    {opt.short}
                  </button>
                ))}
              </div>

              {periodMode === 'monthly' && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => stepSelectedMonth(-1)}
                    aria-label="Bulan sebelumnya"
                    className="p-1.5 rounded-xl bg-white border border-[#E2DCEB] text-[#5A5568] hover:text-[#302B3A]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <select
                    value={selectedMonth}
                    onChange={(e) => {
                      setSelectedMonth(Number(e.target.value));
                      setSectionIndex(0);
                      setHoveredTrendIdx(null);
                    }}
                    aria-label="Pilih bulan rekap"
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E2DCEB] text-xs font-bold text-[#302B3A]"
                  >
                    {MONTHS_ID.map((m, idx) => (
                      <option key={m} value={idx}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedYear}
                    onChange={(e) => {
                      setSelectedYear(Number(e.target.value));
                      setSectionIndex(0);
                      setHoveredTrendIdx(null);
                    }}
                    aria-label="Pilih tahun rekap"
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E2DCEB] text-xs font-bold text-[#302B3A]"
                  >
                    {Array.from(new Set([...availableYears, selectedYear]))
                      .sort((a, b) => b - a)
                      .map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => stepSelectedMonth(1)}
                    aria-label="Bulan berikutnya"
                    className="p-1.5 rounded-xl bg-white border border-[#E2DCEB] text-[#5A5568] hover:text-[#302B3A]"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {periodMode === 'yearly' && (
                <div className="flex items-center gap-1">
                  {yearsWithData.length > 0 ? (
                    <>
                      <button
                        type="button"
                        disabled={yearsWithData.indexOf(selectedYear) >= yearsWithData.length - 1}
                        onClick={() => {
                          const idx = yearsWithData.indexOf(selectedYear);
                          if (idx >= 0 && idx < yearsWithData.length - 1) {
                            setSelectedYear(yearsWithData[idx + 1]);
                            setSectionIndex(0);
                            setHoveredTrendIdx(null);
                          }
                        }}
                        aria-label="Tahun sebelumnya dengan transaksi"
                        className="p-1.5 rounded-xl bg-white border border-[#E2DCEB] text-[#5A5568] hover:text-[#302B3A] disabled:opacity-40"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <select
                        value={selectedYear}
                        onChange={(e) => {
                          setSelectedYear(Number(e.target.value));
                          setSectionIndex(0);
                          setHoveredTrendIdx(null);
                        }}
                        aria-label="Pilih tahun rekap tahunan"
                        className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E2DCEB] text-xs font-bold text-[#302B3A]"
                      >
                        {yearsWithData.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={yearsWithData.indexOf(selectedYear) <= 0}
                        onClick={() => {
                          const idx = yearsWithData.indexOf(selectedYear);
                          if (idx > 0) {
                            setSelectedYear(yearsWithData[idx - 1]);
                            setSectionIndex(0);
                            setHoveredTrendIdx(null);
                          }
                        }}
                        aria-label="Tahun berikutnya dengan transaksi"
                        className="p-1.5 rounded-xl bg-white border border-[#E2DCEB] text-[#5A5568] hover:text-[#302B3A] disabled:opacity-40"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="px-2.5 py-1 rounded-xl bg-white border border-[#E2DCEB] text-[11px] font-bold text-[#777384]">
                      Belum ada riwayat tahunan
                    </span>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowPrivacyPanel((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-extrabold transition-colors ${
                  showPrivacyPanel
                    ? 'bg-[#B9A2E8] border-[#9A7DD8] text-[#302B3A]'
                    : 'bg-white border-[#E2DCEB] text-[#5C4591] hover:bg-[#F4EEFC]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Privasi</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-white border border-[#E2DCEB] text-[#5A5568] hover:text-[#302B3A]"
                aria-label="Tutup Your Money Wrapped"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Clear Period Coverage Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/90 border border-[#E5DFF2] px-3.5 py-2 text-[11px]">
            <span className="font-extrabold text-[#302B3A] inline-flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-[#5C4591] shrink-0" />
              <span>
                {periodMode === 'all'
                  ? 'Sejak Awal Menggunakan DompetSadar (All Time)'
                  : periodMode === 'yearly'
                  ? `Tahunan · ${recap.periodLabel}`
                  : periodMode === 'last30'
                  ? '30 Hari Terakhir'
                  : `Bulanan · ${recap.periodLabel}`}
              </span>
              {recap.isOngoingPeriod && (
                <span className="px-2 py-0.5 rounded-full bg-[#FEF8E2] border border-[#F5E4AE] text-[10px] font-extrabold text-[#7A5B0C]">
                  Tahun berjalan
                </span>
              )}
            </span>
            <span className="font-semibold text-[#5A5568] tabular-nums">
              {recap.periodDescription}
            </span>
          </div>

          {/* Primary Experience Switcher: Your Money Wrapped (8 Sections + Financial Recap) vs My Spending Wrapped (Shareable) */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white border border-[#E5DFF2]">
            <button
              type="button"
              onClick={() => setMode('wrapped')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${
                mode === 'wrapped'
                  ? 'bg-[#302B3A] text-white shadow-xs'
                  : 'text-[#5A5568] hover:bg-[#FAF9F6]'
              }`}
            >
              <Compass className="w-4 h-4 shrink-0" />
              <span className="truncate">Your Money Wrapped (8 Bagian)</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('share')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${
                mode === 'share'
                  ? 'bg-[#B9A2E8] text-[#302B3A] shadow-xs'
                  : 'text-[#5A5568] hover:bg-[#FAF9F6]'
              }`}
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span className="truncate">My Spending Wrapped (Bagikan)</span>
            </button>
          </div>
        </div>

        {/* Privacy Settings Drawer */}
        {showPrivacyPanel && (
          <div className="p-5 sm:p-6 bg-[#FAF9F6] border-b border-[#EDE8F5] space-y-4 animate-fade-slide-up">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#302B3A] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#5C4591]" />
                  <span>Pengaturan Privasi My Spending Wrapped</span>
                </h3>
                <p className="text-xs text-[#777384] mt-0.5">
                  Atur detail yang muncul saat membagikan <strong>My Spending Wrapped</strong>. Data
                  pemasukan, arus kas, saldo, tabungan, dana darurat, dan kewajiban hanya tampil di{' '}
                  <strong>Financial Recap</strong> pribadi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPrivacyPanel(false)}
                className="px-3.5 py-1.5 rounded-full bg-[#302B3A] text-white text-xs font-extrabold shrink-0"
              >
                Terapkan
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  {
                    key: 'showAmounts',
                    label: 'Tampilkan nominal Rupiah',
                    desc: 'Jika mati, hanya tampil persentase & jumlah transaksi',
                  },
                  {
                    key: 'showTrendAndComparison',
                    label: 'Tampilkan tren & perbandingan',
                    desc: 'Grafik tren pengeluaran & selisih periode sebelumnya',
                  },
                  {
                    key: 'showInsights',
                    label: 'Tampilkan insight pengeluaran',
                    desc: 'Sorotan pola belanja untuk kartu & ekspor PNG',
                  },
                  {
                    key: 'showDisplayName',
                    label: 'Tampilkan nama profil',
                    desc: 'Disembunyikan secara bawaan agar aman dibagikan',
                  },
                  {
                    key: 'showTransactionNames',
                    label: 'Tampilkan nama transaksi terbesar di ekspor',
                    desc: 'Bawaan hanya menampilkan kategori, nominal & tanggal',
                  },
                ] as const
              ).map((item) => {
                const checked = Boolean(privacy[item.key]);
                return (
                  <label
                    key={item.key}
                    className="flex items-start justify-between gap-3 rounded-2xl bg-white border border-[#E5DFF2] p-3 cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-[#302B3A]">{item.label}</p>
                      <p className="text-[11px] text-[#777384] mt-0.5">{item.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setPrivacy((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                      }
                      className="mt-0.5"
                    />
                  </label>
                );
              })}
            </div>

            {allExpenseCategories.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-[#302B3A]">
                  Filter Kategori Pengeluaran (Berlaku pada Spending Wrapped &amp; Ekspor):
                </p>
                <div className="flex flex-wrap gap-2">
                  {allExpenseCategories.map((cat) => {
                    const isHidden = privacy.hiddenCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleHiddenCategory(cat)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold transition-colors ${
                          isHidden
                            ? 'bg-[#FDECEC] border-[#ED9D9D] text-[#8F2929] line-through'
                            : 'bg-white border-[#D8C8F4] text-[#302B3A] hover:bg-[#F4EEFC]'
                        }`}
                      >
                        {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            MODE 1: YOUR MONEY WRAPPED (8-SECTION COMPLETE PERSONAL RECAP)
            ============================================================ */}
        {mode === 'wrapped' && (
          <div
            className={`relative overflow-hidden bg-gradient-to-br ${currentSection.gradient} p-5 sm:p-8 select-none transition-colors duration-300`}
            onTouchStart={(e) => {
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartXRef.current === null) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
              const diff = touchStartXRef.current - endX;
              if (diff > 45) {
                setSectionIndex((i) => Math.min(JOURNEY_SECTIONS.length - 1, i + 1));
              } else if (diff < -45) {
                setSectionIndex((i) => Math.max(0, i - 1));
              }
              touchStartXRef.current = null;
            }}
          >
            {/* Ambient geometric & financial motif ornaments */}
            <div className={`pointer-events-none absolute -right-12 -top-12 w-44 h-44 rounded-full bg-white/35 ${floatAnimClass}`} />
            <div className={`pointer-events-none absolute -left-10 bottom-14 w-32 h-32 rounded-full bg-[#B9A2E8]/20 ${floatAnimClass}`} />
            <div className="pointer-events-none absolute right-6 top-16 opacity-25 text-[#5C4591]">
              <Coins className="w-10 h-10" />
            </div>

            {/* 8-Step Story Progress Bars (without redundant top 'Bagian X dari 8') */}
            <div className="relative z-10 space-y-1.5 mb-4">
              <div
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${JOURNEY_SECTIONS.length}, minmax(0, 1fr))` }}
              >
                {JOURNEY_SECTIONS.map((sec, idx) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSectionIndex(idx)}
                    aria-label={sec.title}
                    className={`h-2 rounded-full transition-all ${
                      idx === sectionIndex
                        ? 'bg-[#302B3A]'
                        : idx < sectionIndex
                        ? 'bg-[#B9A2E8]'
                        : 'bg-[#302B3A]/15'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-end text-[11px] font-extrabold text-[#5A5568]">
                <span className="tabular-nums">{recap.periodLabel}</span>
              </div>
            </div>

            {/* Active Story Section Content */}
            <div className="relative z-10 min-h-[385px] flex flex-col justify-between">
              {/* SECTION 1: OPENING - YOUR MONEY JOURNEY */}
              {currentSection.id === 'opening' && (
                <div className="text-center space-y-4 py-2 animate-fade-slide-up">
                  <div className="flex justify-center relative">
                    <div className={floatAnimClass}>
                      <DompetMascot mood="celebrate" size={126} showCoins />
                    </div>
                  </div>
                  <h3 className="font-display text-3xl sm:text-4xl font-bold text-[#302B3A] leading-tight">
                    Your Money Journey
                  </h3>
                  <p className="text-xs font-extrabold text-[#5C4591] uppercase tracking-wider">
                    {recap.periodLabel}
                  </p>
                  <p className="text-sm sm:text-base text-[#5A5568] max-w-lg mx-auto leading-relaxed">
                    Hai <strong>{displayName}</strong>, mari kilas balik perjalanan uangmu periode
                    ini. Mulai dari ringkasan <strong>Financial Recap</strong> di dalam aplikasi hingga cerita{' '}
                    <strong>My Spending Wrapped</strong> yang siap dibagikan.
                  </p>

                  <div className="grid grid-cols-2 gap-3 max-w-md mx-auto pt-2 tabular-nums">
                    <div className="rounded-2xl bg-white/90 border border-[#C7EBDA] p-3.5 text-left">
                      <div className="flex items-center justify-between text-xs font-bold text-[#1C6B4B]">
                        <span>Pemasukan Aktual</span>
                        <CalendarDays className="w-4 h-4" />
                      </div>
                      <p className="font-display text-2xl font-bold text-[#302B3A] mt-1">
                        {recap.incomeCount} transaksi
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/90 border border-[#CFE5FA] p-3.5 text-left">
                      <div className="flex items-center justify-between text-xs font-bold text-[#1E5C8A]">
                        <span>Pengeluaran Aktual</span>
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                      <p className="font-display text-2xl font-bold text-[#302B3A] mt-1">
                        {recap.expenseCount} transaksi
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 2: YOUR CASHFLOW STORY (PRIVATE FINANCIAL RECAP) */}
              {currentSection.id === 'cashflow' && (
                <div className="space-y-4 animate-fade-slide-up">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#302B3A]">
                        Your Cashflow Story
                      </h3>
                      <p className="text-xs font-bold text-[#1C6B4B] flex items-center gap-1.5 mt-1">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Financial Recap · Khusus di Aplikasi</span>
                      </p>
                    </div>
                    <div className="w-11 h-11 rounded-2xl bg-white/90 border border-[#C7EBDA] flex items-center justify-center text-[#1C6B4B] shrink-0">
                      <Wallet className="w-5 h-5" />
                    </div>
                  </div>

                  {recap.incomeCount === 0 && recap.totalActualExpenseUnfiltered === 0 ? (
                    <div className="rounded-3xl bg-white/90 border border-[#E5DFF2] p-6 text-center space-y-2">
                      <p className="font-display text-xl font-bold text-[#302B3A]">
                        Belum Ada Arus Kas Aktual di {recap.periodLabel}
                      </p>
                      <p className="text-xs sm:text-sm text-[#777384] max-w-md mx-auto">
                        Belum ada pemasukan diterima atau pengeluaran terbayar pada periode ini.
                        Pemasukan perkiraan dan kewajiban belum dibayar tidak dimasukkan.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                        <div className="rounded-2xl bg-white/95 border border-[#C7EBDA] p-4">
                          <p className="text-xs font-bold text-[#1C6B4B]">Total Pemasukan Aktual</p>
                          <p className="font-display text-xl sm:text-2xl font-bold text-[#302B3A] mt-1">
                            {formatRupiah(recap.totalActualIncome)}
                          </p>
                          <p className="text-[11px] text-[#777384] mt-1">
                            {recap.incomeCount} pemasukan diterima
                          </p>
                        </div>

                        <div className="rounded-2xl bg-white/95 border border-[#F7D7C7] p-4">
                          <p className="text-xs font-bold text-[#8B3E22]">Total Pengeluaran Aktual</p>
                          <p className="font-display text-xl sm:text-2xl font-bold text-[#302B3A] mt-1">
                            {formatRupiah(recap.totalActualExpenseUnfiltered)}
                          </p>
                          <p className="text-[11px] text-[#777384] mt-1">
                            Seluruh pembayaran aktual periode ini
                          </p>
                        </div>

                        <div
                          className={`rounded-2xl border p-4 ${
                            recap.netCashflowUnfiltered >= 0
                              ? 'bg-[#E9F8F1] border-[#A8DCC5]'
                              : 'bg-[#FDECEC] border-[#ED9D9D]'
                          }`}
                        >
                          <p
                            className={`text-xs font-bold ${
                              recap.netCashflowUnfiltered >= 0 ? 'text-[#1C6B4B]' : 'text-[#8F2929]'
                            }`}
                          >
                            Selisih Arus Kas Aktual
                          </p>
                          <p
                            className={`font-display text-xl sm:text-2xl font-bold mt-1 ${
                              recap.netCashflowUnfiltered >= 0 ? 'text-[#1C6B4B]' : 'text-[#8F2929]'
                            }`}
                          >
                            {recap.netCashflowUnfiltered >= 0 ? '+' : '-'}
                            {formatRupiah(Math.abs(recap.netCashflowUnfiltered))}
                          </p>
                          <p className="text-[11px] text-[#5A5568] mt-1">
                            {recap.netCashflowUnfiltered >= 0 ? 'Surplus arus kas' : 'Pengeluaran melebihi pemasukan'}
                          </p>
                        </div>
                      </div>

                      {/* Two-bar actual cashflow comparison */}
                      <div className="rounded-3xl bg-white/95 border border-[#EDE8F5] p-4 space-y-3">
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-xs font-bold">
                            <span className="text-[#1C6B4B]">Dana Masuk Diterima</span>
                            <span className="tabular-nums text-[#302B3A]">
                              {formatRupiah(recap.totalActualIncome)}
                            </span>
                          </div>
                          <div className="h-3 rounded-full bg-[#EDE8F5] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${Math.round((recap.totalActualIncome / maxCashflowAmount) * 100)}%`,
                                background: 'linear-gradient(90deg, #A8DCC5, #1C6B4B)',
                              }}
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between text-xs font-bold">
                            <span className="text-[#8B3E22]">Dana Keluar Terbayar</span>
                            <span className="tabular-nums text-[#302B3A]">
                              {formatRupiah(recap.totalActualExpenseUnfiltered)}
                            </span>
                          </div>
                          <div className="h-3 rounded-full bg-[#EDE8F5] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${Math.round(
                                  (recap.totalActualExpenseUnfiltered / maxCashflowAmount) * 100
                                )}%`,
                                background: 'linear-gradient(90deg, #F5B99F, #ED9D9D)',
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  <p className="text-[11px] font-semibold text-[#5A5568] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#1C6B4B] shrink-0" />
                    <span>
                      Pemasukan perkiraan &amp; kewajiban belum dibayar tidak dihitung. Bagian ini
                      bersifat pribadi dan tidak masuk ke hasil My Spending Wrapped.
                    </span>
                  </p>
                </div>
              )}

              {/* SECTION 3: YOUR SPENDING JOURNEY */}
              {currentSection.id === 'spending' && (
                <div className="space-y-4 animate-fade-slide-up">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#302B3A]">
                        Your Spending Journey
                      </h3>
                      <p className="text-xs sm:text-sm font-semibold text-[#1E5C8A] mt-0.5">
                        Ini jejak pengeluaranmu periode ini.
                      </p>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#CFE5FA] flex items-center justify-center text-[#1E5C8A] shrink-0">
                      <Receipt className="w-6 h-6" />
                    </div>
                  </div>

                  {!recap.hasExpenses ? (
                    <div className="rounded-3xl bg-white/95 border border-[#CFE5FA] p-6 text-center space-y-3">
                      <DompetMascot mood="thinking" size={88} showCoins={false} className="mx-auto" />
                      <p className="font-display text-xl font-bold text-[#302B3A]">
                        Belum Ada Pengeluaran Aktual di {recap.periodLabel}
                      </p>
                      <p className="text-xs sm:text-sm text-[#777384] max-w-md mx-auto">
                        {privacy.hiddenCategories.length > 0
                          ? 'Semua kategori pengeluaran di periode ini sedang disembunyikan di filter Privasi.'
                          : 'Rencana kebutuhan atau simulasi tidak dihitung sebagai pengeluaran aktual.'}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-3xl bg-white/95 border border-[#CFE5FA] p-6 shadow-sm space-y-2">
                        <p className="text-xs font-bold text-[#777384]">
                          Total Pengeluaran Aktual · {recap.periodLabel}
                        </p>
                        <p className="font-display text-3xl sm:text-5xl font-bold text-[#302B3A] tabular-nums">
                          {privacy.showAmounts
                            ? formatRupiah(recap.totalActualExpense)
                            : 'Nominal Disembunyikan'}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                        <div className="rounded-2xl bg-white/90 border border-[#E5DFF2] p-4">
                          <p className="text-xs font-bold text-[#777384]">Total Transaksi</p>
                          <p className="font-display text-xl font-bold text-[#5C4591] mt-1">
                            {recap.expenseCount} kali
                          </p>
                        </div>
                        <div className="rounded-2xl bg-white/90 border border-[#C7EBDA] p-4">
                          <p className="text-xs font-bold text-[#777384]">Hari Aktif Belanja</p>
                          <p className="font-display text-xl font-bold text-[#1C6B4B] mt-1">
                            {recap.activeSpendingDays} hari
                          </p>
                        </div>
                        <div className="rounded-2xl bg-white/90 border border-[#F5E4AE] p-4">
                          <p className="text-xs font-bold text-[#777384]">Rata-rata / Transaksi</p>
                          <p className="font-display text-xl font-bold text-[#7A5B0C] mt-1">
                            {privacy.showAmounts
                              ? formatRupiah(recap.averageExpensePerTransaction)
                              : 'Disembunyikan'}
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* SECTION 4: WHERE DID YOUR MONEY GO? */}
              {currentSection.id === 'categories' && (
                <div className="space-y-4 animate-fade-slide-up">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#302B3A]">
                        Where Did Your Money Go?
                      </h3>
                      <p className="text-xs sm:text-sm font-semibold text-[#7A5B0C] mt-0.5">
                        Pos belanja paling dominan periode ini.
                      </p>
                    </div>
                    <div className="w-11 h-11 rounded-2xl bg-white/90 border border-[#F6D77A] flex items-center justify-center text-[#7A5B0C] shrink-0">
                      <PieChart className="w-5 h-5" />
                    </div>
                  </div>

                  {!recap.hasExpenses || !recap.topExpenseCategory ? (
                    <div className="rounded-3xl bg-white/95 border border-[#F5E4AE] p-6 text-center space-y-2">
                      <p className="font-display text-xl font-bold text-[#302B3A]">
                        Belum Ada Distribusi Kategori
                      </p>
                      <p className="text-xs sm:text-sm text-[#777384]">
                        Catat transaksi pengeluaran aktual agar sebaran kategori terlihat di sini.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-3xl bg-white/95 border border-[#F5E4AE] p-5 flex items-center justify-between gap-4 shadow-xs">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#777384]">Kategori Nominal Terbesar</p>
                          <p className="font-display text-2xl font-bold text-[#302B3A] mt-0.5 truncate">
                            {recap.topExpenseCategory.category}
                          </p>
                          <p className="text-sm font-extrabold text-[#7A5B0C] tabular-nums mt-1">
                            {privacy.showAmounts
                              ? `${formatRupiah(recap.topExpenseCategory.amount)} · `
                              : ''}
                            {recap.topExpenseCategory.count} transaksi tercatat
                          </p>
                        </div>
                        <div className="w-16 h-16 rounded-2xl bg-[#FEF8E2] border border-[#F6D77A] flex items-center justify-center font-display text-xl font-bold text-[#7A5B0C] tabular-nums shrink-0">
                          {recap.topExpenseCategory.percentage}%
                        </div>
                      </div>

                      {/* Interactive 2D Stacked Strip + Category Bars with Tooltip */}
                      <div className="space-y-3 bg-white/95 rounded-3xl p-4 border border-[#EDE8F5]">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-extrabold text-[#302B3A]">
                            Diagram Distribusi Kategori
                          </span>
                          <span className="font-bold text-[#5C4591] tabular-nums">
                            {hoveredCatName
                              ? (() => {
                                  const hit = recap.categoryBreakdown.find(
                                    (c) => c.category === hoveredCatName
                                  );
                                  if (!hit) return '';
                                  return privacy.showAmounts
                                    ? `${hit.category}: ${formatRupiah(hit.amount)} (${hit.percentage}%)`
                                    : `${hit.category}: ${hit.percentage}% (${hit.count}x)`;
                                })()
                              : 'Sentuh/arahkan ke kategori untuk detail'}
                          </span>
                        </div>

                        {/* Stacked proportion ribbon */}
                        <div className="h-4 rounded-full overflow-hidden flex gap-0.5 bg-[#EDE8F5] p-0.5">
                          {recap.categoryBreakdown.map((cat) => (
                            <button
                              key={`seg-${cat.category}`}
                              type="button"
                              onMouseEnter={() => setHoveredCatName(cat.category)}
                              onClick={() => setHoveredCatName(cat.category)}
                              aria-label={`${cat.category} ${cat.percentage}%`}
                              className="h-full first:rounded-l-full last:rounded-r-full transition-opacity"
                              style={{
                                width: `${Math.max(4, cat.percentage)}%`,
                                backgroundColor: cat.color,
                                opacity: hoveredCatName && hoveredCatName !== cat.category ? 0.45 : 1,
                              }}
                            />
                          ))}
                        </div>

                        <div className="space-y-2 pt-1">
                          {recap.categoryBreakdown.map((cat) => (
                            <button
                              key={cat.category}
                              type="button"
                              onMouseEnter={() => setHoveredCatName(cat.category)}
                              onMouseLeave={() => setHoveredCatName(null)}
                              onClick={() => setHoveredCatName(cat.category)}
                              className="w-full text-left space-y-1 group"
                            >
                              <div className="flex items-center justify-between text-xs font-bold gap-2">
                                <span className="inline-flex items-center gap-2 text-[#302B3A] truncate">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: cat.color }}
                                  />
                                  <span className="truncate">{cat.category}</span>
                                </span>
                                <span className="tabular-nums text-[#5A5568] shrink-0">
                                  {privacy.showAmounts ? `${formatRupiah(cat.amount)} · ` : ''}
                                  {cat.percentage}% ({cat.count}x)
                                </span>
                              </div>
                              <div className="h-2.5 rounded-full bg-[#EDE8F5] overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-500"
                                  style={{
                                    width: `${Math.max(4, cat.percentage)}%`,
                                    background: `linear-gradient(90deg, ${cat.color}, ${cat.color}CC)`,
                                  }}
                                />
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* SECTION 5: YOUR BIGGEST SPENDING */}
              {currentSection.id === 'biggest' && (
                <div className="space-y-4 animate-fade-slide-up">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#302B3A]">
                        Your Biggest Spending
                      </h3>
                      <p className="text-xs sm:text-sm font-semibold text-[#8B3E22] mt-0.5">
                        Pengeluaran aktual terbesar periode ini.
                      </p>
                    </div>
                    <div className="w-11 h-11 rounded-2xl bg-white/90 border border-[#F2DFD5] flex items-center justify-center text-[#8B3E22] shrink-0">
                      <Award className="w-5 h-5" />
                    </div>
                  </div>

                  {!recap.biggestExpense ? (
                    <div className="rounded-3xl bg-white/95 border border-[#F2DFD5] p-6 text-center space-y-2">
                      <p className="font-display text-xl font-bold text-[#302B3A]">
                        Belum Ada Transaksi Pengeluaran Terbesar
                      </p>
                      <p className="text-xs sm:text-sm text-[#777384]">
                        Belum ditemukan pengeluaran aktual yang sesuai pada {recap.periodLabel}.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-3xl bg-white/95 border border-[#F2DFD5] p-6 shadow-sm space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#8B3E22]">
                            Transaksi Nominal Tertinggi
                          </span>
                          <span className="text-xs font-bold text-[#777384] tabular-nums">
                            {formatDateID(recap.biggestExpense.date, false)}
                          </span>
                        </div>
                        <p className="font-display text-3xl sm:text-5xl font-bold text-[#302B3A] tabular-nums">
                          {privacy.showAmounts
                            ? formatRupiah(recap.biggestExpense.amount)
                            : 'Nominal Disembunyikan'}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold text-[#5A5568]">
                          <span>Kategori: {recap.biggestExpense.category}</span>
                          {privacy.showTransactionNames && (
                            <>
                              <span>·</span>
                              <span>{recap.biggestExpense.name}</span>
                            </>
                          )}
                        </div>
                        <p className="text-[11px] text-[#777384]">
                          Catatan pribadi transaksi tidak ditampilkan secara otomatis demi privasi.
                        </p>
                      </div>

                      {recap.top5Expenses.length > 1 && (
                        <div className="space-y-2">
                          {recap.top5Expenses.slice(1, 3).map((tx, idx) => (
                            <div
                              key={tx.id}
                              className="flex items-center justify-between gap-3 rounded-2xl bg-white/90 border border-[#F2DFD5] px-4 py-2.5"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-7 h-7 rounded-xl bg-[#FFF0E8] text-[#8B3E22] font-display font-bold text-xs flex items-center justify-center shrink-0">
                                  #{idx + 2}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-sm font-extrabold text-[#302B3A] truncate">
                                    {privacy.showTransactionNames ? tx.name : tx.category}
                                  </p>
                                  <p className="text-xs text-[#777384] truncate">
                                    {tx.category} · {formatDateID(tx.date, true)}
                                  </p>
                                </div>
                              </div>
                              <span className="text-sm font-extrabold text-[#302B3A] tabular-nums shrink-0">
                                {privacy.showAmounts ? formatRupiah(tx.amount) : 'Disembunyikan'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* SECTION 6: YOUR SPENDING PATTERN */}
              {currentSection.id === 'pattern' &&
                (() => {
                  const effectiveGranularity: 'daily' | 'weekly' | 'monthly' =
                    periodMode === 'yearly' || periodMode === 'all'
                      ? 'monthly'
                      : patternChartView === 'daily'
                      ? 'daily'
                      : patternChartView === 'weekly'
                      ? 'weekly'
                      : recap.trendGranularity === 'weekly'
                      ? 'weekly'
                      : 'daily';

                  const activePoints: WrappedTrendPoint[] =
                    effectiveGranularity === 'monthly'
                      ? recap.monthlyExpenseTrend
                      : effectiveGranularity === 'weekly'
                      ? recap.weeklyExpenseTrend
                      : recap.dailyExpenseTrend;

                  const chartMax = Math.max(1, ...activePoints.map((p) => p.amount));
                  let peakIdx = 0;
                  activePoints.forEach((pt, idx) => {
                    if (pt.amount > activePoints[peakIdx].amount) peakIdx = idx;
                  });
                  const activePeakPoint = activePoints.length > 0 ? activePoints[peakIdx] : null;
                  const activeLowestPoint =
                    activePoints.length >= 2
                      ? activePoints.reduce(
                          (min, pt) => (pt.amount < min.amount ? pt : min),
                          activePoints[0]
                        )
                      : null;
                  const activeAverageAmount =
                    activePoints.length > 0
                      ? Math.round(
                          activePoints.reduce((s, p) => s + p.amount, 0) / activePoints.length
                        )
                      : 0;
                  const activeAverageUnit =
                    effectiveGranularity === 'daily'
                      ? 'per hari aktif'
                      : effectiveGranularity === 'weekly'
                      ? 'per minggu tercatat'
                      : 'per bulan tercatat';

                  const canSwitchDailyWeekly =
                    (periodMode === 'monthly' || periodMode === 'last30') &&
                    recap.weeklyExpenseTrend.length >= 2 &&
                    recap.dailyExpenseTrend.length >= 2;
                  const xLabelStep = Math.max(1, Math.ceil(activePoints.length / 6));

                  // Build SVG coordinates for Daily Area/Line Chart
                  const svgW = 580;
                  const svgH = 205;
                  const padLeft = 74;
                  const padRight = 22;
                  const padTop = 28;
                  const padBottom = 34;
                  const plotW = svgW - padLeft - padRight;
                  const plotH = svgH - padTop - padBottom;
                  const plotBottom = padTop + plotH;

                  const lineCoords = activePoints.map((pt, idx) => {
                    const ratio = activePoints.length <= 1 ? 0.5 : idx / (activePoints.length - 1);
                    return {
                      x: padLeft + ratio * plotW,
                      y: plotBottom - (pt.amount / chartMax) * plotH,
                      pt,
                      idx,
                    };
                  });

                  const linePath = lineCoords
                    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
                    .join(' ');
                  const areaPath =
                    lineCoords.length >= 2
                      ? `${linePath} L ${lineCoords[lineCoords.length - 1].x.toFixed(
                          1
                        )} ${plotBottom} L ${lineCoords[0].x.toFixed(1)} ${plotBottom} Z`
                      : '';

                  return (
                    <div className="space-y-4 animate-fade-slide-up">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#302B3A]">
                            Your Spending Pattern
                          </h3>
                          <p className="text-xs sm:text-sm font-semibold text-[#1E5C8A] mt-0.5">
                            {periodMode === 'yearly' && recap.isOngoingPeriod
                              ? 'Pola per bulan tahun berjalan (hanya bulan dengan transaksi tercatat).'
                              : 'Frekuensi, skala pengeluaran, titik puncak, dan perbandingan periode.'}
                          </p>
                        </div>
                        {recap.mostFrequentCategory && (
                          <div className="rounded-2xl bg-white/95 border border-[#CFE5FA] px-3.5 py-2 text-xs">
                            <span className="text-[#777384] font-bold block">Pos Paling Sering</span>
                            <span className="font-extrabold text-[#1E5C8A]">
                              {recap.mostFrequentCategory.category} ({recap.mostFrequentCategory.count}x)
                            </span>
                          </div>
                        )}
                      </div>

                      {!recap.hasExpenses ? (
                        <div className="rounded-3xl bg-white/95 border border-[#CFE5FA] p-6 text-center space-y-2">
                          <p className="font-display text-xl font-bold text-[#302B3A]">
                            Pola Belanja Belum Terbentuk
                          </p>
                          <p className="text-xs sm:text-sm text-[#777384]">
                            Catat minimal satu pengeluaran aktual pada {recap.periodLabel} untuk
                            melihat tren dari waktu ke waktu.
                          </p>
                        </div>
                      ) : (
                        <>
                          {/* Adaptive Trend Visualization with Y-axis Rupiah scale & highest marker */}
                          <div className="rounded-3xl bg-white/95 border border-[#CFE5FA] p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 font-extrabold text-[#1E5C8A]">
                                  <BarChart3 className="w-4 h-4" />
                                  {effectiveGranularity === 'daily'
                                    ? 'Tren Pengeluaran Harian'
                                    : effectiveGranularity === 'weekly'
                                    ? 'Pola Pengeluaran Mingguan'
                                    : periodMode === 'yearly'
                                    ? `Perkembangan Pengeluaran per Bulan (${selectedYear})`
                                    : 'Perkembangan Pengeluaran per Bulan'}
                                </span>
                                {recap.trendSummaryText && activePoints.length >= 2 && (
                                  <span className="px-2.5 py-0.5 rounded-full bg-[#EBF5FE] border border-[#CFE5FA] text-[10px] font-extrabold text-[#1E5C8A]">
                                    {recap.trendSummaryText}
                                  </span>
                                )}
                              </div>

                              {canSwitchDailyWeekly && (
                                <div className="flex items-center p-0.5 rounded-full bg-[#FAF9F6] border border-[#E2DCEB]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPatternChartView('weekly');
                                      setHoveredTrendIdx(null);
                                    }}
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold transition-colors ${
                                      effectiveGranularity === 'weekly'
                                        ? 'bg-[#B9A2E8] text-[#302B3A]'
                                        : 'text-[#777384]'
                                    }`}
                                  >
                                    Mingguan
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPatternChartView('daily');
                                      setHoveredTrendIdx(null);
                                    }}
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold transition-colors ${
                                      effectiveGranularity === 'daily'
                                        ? 'bg-[#B9A2E8] text-[#302B3A]'
                                        : 'text-[#777384]'
                                    }`}
                                  >
                                    Harian
                                  </button>
                                </div>
                              )}
                            </div>

                            {activePoints.length < 2 ? (
                              <div className="rounded-2xl bg-[#FAF9F6] border border-[#EDE8F5] p-4 text-xs text-[#5A5568] space-y-1">
                                <p className="font-extrabold text-[#302B3A]">
                                  Data Belum Cukup untuk Grafik Tren
                                </p>
                                <p>
                                  Baru terdapat pengeluaran pada 1{' '}
                                  {effectiveGranularity === 'daily'
                                    ? 'tanggal'
                                    : effectiveGranularity === 'weekly'
                                    ? 'minggu'
                                    : 'bulan'}{' '}
                                  ({activePoints[0]?.fullLabel ?? recap.periodLabel}
                                  {privacy.showAmounts && activePoints[0]
                                    ? `: ${formatRupiah(activePoints[0].amount)}`
                                    : ''}
                                  ). Catat transaksi di{' '}
                                  {effectiveGranularity === 'daily' ? 'tanggal' : 'bulan'} berbeda
                                  agar perbandingan antarwaktu terlihat jelas.
                                </p>
                              </div>
                            ) : (
                              <>
                                {/* Interactive Tooltip Strip */}
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF9F6] border border-[#EDE8F5] px-3 py-1.5 text-xs">
                                  <span className="font-bold text-[#777384]">
                                    {hoveredTrendIdx !== null && activePoints[hoveredTrendIdx]
                                      ? activePoints[hoveredTrendIdx].fullLabel ??
                                        activePoints[hoveredTrendIdx].label
                                      : 'Pilih atau arahkan kursor ke titik grafik untuk detail'}
                                  </span>
                                  {hoveredTrendIdx !== null && activePoints[hoveredTrendIdx] ? (
                                    <span className="font-extrabold text-[#5C4591] tabular-nums">
                                      {privacy.showAmounts
                                        ? formatRupiah(activePoints[hoveredTrendIdx].amount)
                                        : `${activePoints[hoveredTrendIdx].count ?? 1} transaksi`}
                                      {activePoints[hoveredTrendIdx].count
                                        ? ` · ${activePoints[hoveredTrendIdx].count}x`
                                        : ''}
                                    </span>
                                  ) : (
                                    activePeakPoint && (
                                      <span className="font-extrabold text-[#7A5B0C] tabular-nums">
                                        Puncak: {activePeakPoint.label}
                                      </span>
                                    )
                                  )}
                                </div>

                                {effectiveGranularity === 'daily' ? (
                                  <div
                                    className="w-full"
                                    onMouseLeave={() => setHoveredTrendIdx(null)}
                                  >
                                    <svg
                                      viewBox={`0 0 ${svgW} ${svgH}`}
                                      className="w-full h-48 sm:h-52 overflow-visible"
                                      role="img"
                                      aria-label="Grafik area tren pengeluaran harian"
                                    >
                                      <defs>
                                        <linearGradient
                                          id="dailySpendingAreaGrad"
                                          x1="0"
                                          y1="0"
                                          x2="0"
                                          y2="1"
                                        >
                                          <stop offset="0%" stopColor="#9BCBF3" stopOpacity="0.55" />
                                          <stop offset="100%" stopColor="#B9A2E8" stopOpacity="0.04" />
                                        </linearGradient>
                                      </defs>

                                      {/* Horizontal gridlines + Y-axis Rupiah scale */}
                                      {[0, 0.5, 1].map((step) => {
                                        const gy = plotBottom - step * plotH;
                                        return (
                                          <g key={step}>
                                            <line
                                              x1={padLeft}
                                              y1={gy}
                                              x2={svgW - padRight}
                                              y2={gy}
                                              stroke="#E5DFF2"
                                              strokeDasharray="4 4"
                                              strokeWidth="1.2"
                                            />
                                            <text
                                              x={padLeft - 8}
                                              y={gy + 4}
                                              textAnchor="end"
                                              fill="#777384"
                                              fontSize="10"
                                              fontWeight="700"
                                            >
                                              {privacy.showAmounts
                                                ? formatCompactAxisRupiah(Math.round(chartMax * step))
                                                : step === 1
                                                ? 'Maks'
                                                : ''}
                                            </text>
                                          </g>
                                        );
                                      })}

                                      {areaPath && (
                                        <path d={areaPath} fill="url(#dailySpendingAreaGrad)" />
                                      )}

                                      <path
                                        d={linePath}
                                        fill="none"
                                        stroke="#5C4591"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />

                                      {/* Data points + peak highlight + sparse X-axis labels */}
                                      {lineCoords.map((c) => {
                                        const isActive = hoveredTrendIdx === c.idx;
                                        const isPeak = c.idx === peakIdx;
                                        const showXLabel =
                                          c.idx % xLabelStep === 0 ||
                                          c.idx === lineCoords.length - 1;
                                        return (
                                          <g
                                            key={c.pt.key ?? c.pt.label}
                                            className="cursor-pointer"
                                            onMouseEnter={() => setHoveredTrendIdx(c.idx)}
                                            onClick={() => setHoveredTrendIdx(c.idx)}
                                          >
                                            <rect
                                              x={c.x - 16}
                                              y={padTop}
                                              width={32}
                                              height={plotH + 18}
                                              fill="transparent"
                                            />
                                            {isActive && (
                                              <line
                                                x1={c.x}
                                                y1={padTop}
                                                x2={c.x}
                                                y2={plotBottom}
                                                stroke="#B9A2E8"
                                                strokeWidth="1.5"
                                                strokeDasharray="3 3"
                                              />
                                            )}
                                            <circle
                                              cx={c.x}
                                              cy={c.y}
                                              r={isActive ? 7 : isPeak ? 6 : 4.2}
                                              fill={isPeak ? '#F6D77A' : isActive ? '#B9A2E8' : '#FFFFFF'}
                                              stroke={isPeak ? '#7A5B0C' : '#5C4591'}
                                              strokeWidth="2.5"
                                            />
                                            {isPeak && (
                                              <text
                                                x={c.x}
                                                y={Math.max(12, c.y - 12)}
                                                textAnchor="middle"
                                                fill="#7A5B0C"
                                                fontSize="9.5"
                                                fontWeight="800"
                                              >
                                                Tertinggi
                                              </text>
                                            )}
                                            {showXLabel && (
                                              <text
                                                x={c.x}
                                                y={plotBottom + 18}
                                                textAnchor="middle"
                                                fill="#777384"
                                                fontSize="10"
                                                fontWeight="700"
                                              >
                                                {c.pt.label}
                                              </text>
                                            )}
                                          </g>
                                        );
                                      })}
                                    </svg>
                                  </div>
                                ) : (
                                  /* Weekly / Monthly Column Bar Chart with Rupiah scale & highest marker */
                                  <div
                                    className="flex gap-2 items-stretch pt-2"
                                    onMouseLeave={() => setHoveredTrendIdx(null)}
                                  >
                                    {privacy.showAmounts && (
                                      <div className="flex flex-col justify-between text-[10px] font-bold text-[#777384] tabular-nums pb-5 pr-1 shrink-0 text-right">
                                        <span>{formatCompactAxisRupiah(chartMax)}</span>
                                        <span>{formatCompactAxisRupiah(Math.round(chartMax / 2))}</span>
                                        <span>Rp0</span>
                                      </div>
                                    )}
                                    <div className="flex-1 overflow-x-auto">
                                      <div
                                        className="grid gap-1.5 items-end h-40 pt-5"
                                        style={{
                                          minWidth:
                                            activePoints.length > 10
                                              ? `${activePoints.length * 42}px`
                                              : undefined,
                                          gridTemplateColumns: `repeat(${activePoints.length}, minmax(0, 1fr))`,
                                        }}
                                      >
                                        {activePoints.map((point, idx) => {
                                          const heightPct = Math.max(
                                            10,
                                            Math.round((point.amount / chartMax) * 100)
                                          );
                                          const isHovered = hoveredTrendIdx === idx;
                                          const isPeak = idx === peakIdx;
                                          const showLabel =
                                            activePoints.length <= 12 ||
                                            idx % xLabelStep === 0 ||
                                            idx === activePoints.length - 1;
                                          return (
                                            <button
                                              key={point.key ?? point.label}
                                              type="button"
                                              onMouseEnter={() => setHoveredTrendIdx(idx)}
                                              onClick={() => setHoveredTrendIdx(idx)}
                                              className="flex flex-col items-center justify-end h-full gap-1 focus:outline-none relative"
                                              aria-label={`${point.fullLabel ?? point.label}: ${formatRupiah(
                                                point.amount
                                              )}`}
                                            >
                                              {isPeak && (
                                                <span className="px-1.5 py-0.5 rounded-full bg-[#FEF8E2] border border-[#F6D77A] text-[9px] font-extrabold text-[#7A5B0C] leading-none mb-0.5 shrink-0">
                                                  Tertinggi
                                                </span>
                                              )}
                                              <div className="w-full flex-1 flex items-end justify-center border-b border-[#EDE8F5]">
                                                <div
                                                  className="w-full max-w-[32px] rounded-t-xl transition-all duration-300"
                                                  style={{
                                                    height: `${heightPct}%`,
                                                    background: isHovered
                                                      ? 'linear-gradient(180deg, #5C4591, #B9A2E8)'
                                                      : isPeak
                                                      ? 'linear-gradient(180deg, #E8B931, #F6D77A)'
                                                      : 'linear-gradient(180deg, #9BCBF3, #CFE5FA)',
                                                  }}
                                                />
                                              </div>
                                              <span className="h-4 text-[10px] font-bold text-[#777384] truncate max-w-full">
                                                {showLabel ? point.label : ''}
                                              </span>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </>
                            )}
                          </div>

                          {/* Supporting Pattern Stats derived strictly from real data */}
                          {activePeakPoint && (
                            <div
                              className={`grid gap-2.5 tabular-nums ${
                                activeLowestPoint && activePoints.length >= 2
                                  ? 'grid-cols-1 sm:grid-cols-3'
                                  : 'grid-cols-1 sm:grid-cols-2'
                              }`}
                            >
                              <div className="rounded-2xl bg-white/95 border border-[#F5E4AE] p-3.5">
                                <p className="text-[11px] font-bold text-[#7A5B0C]">
                                  Periode Pengeluaran Tertinggi
                                </p>
                                <p className="font-display text-lg font-bold text-[#302B3A] mt-0.5 truncate">
                                  {activePeakPoint.fullLabel ?? activePeakPoint.label}
                                </p>
                                <p className="text-xs font-extrabold text-[#5A5568]">
                                  {privacy.showAmounts
                                    ? formatRupiah(activePeakPoint.amount)
                                    : `${activePeakPoint.count ?? 1} transaksi`}
                                </p>
                              </div>

                              {activeLowestPoint && activePoints.length >= 2 && (
                                <div className="rounded-2xl bg-white/95 border border-[#C7EBDA] p-3.5">
                                  <p className="text-[11px] font-bold text-[#1C6B4B]">
                                    Periode Pengeluaran Terendah
                                  </p>
                                  <p className="font-display text-lg font-bold text-[#302B3A] mt-0.5 truncate">
                                    {activeLowestPoint.fullLabel ?? activeLowestPoint.label}
                                  </p>
                                  <p className="text-xs font-extrabold text-[#5A5568]">
                                    {privacy.showAmounts
                                      ? formatRupiah(activeLowestPoint.amount)
                                      : `${activeLowestPoint.count ?? 1} transaksi`}
                                  </p>
                                </div>
                              )}

                              <div className="rounded-2xl bg-white/95 border border-[#E5DFF2] p-3.5">
                                <p className="text-[11px] font-bold text-[#5C4591]">
                                  Rata-rata Pengeluaran
                                </p>
                                <p className="font-display text-lg font-bold text-[#302B3A] mt-0.5">
                                  {privacy.showAmounts
                                    ? formatRupiah(activeAverageAmount)
                                    : 'Disembunyikan'}
                                </p>
                                <p className="text-xs font-semibold text-[#777384]">
                                  {activeAverageUnit}
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Comparable Period Comparison (Only if previous period has real data) */}
                          {recap.previousMonthComparison ? (
                            <div className="rounded-3xl bg-white/95 border border-[#C7EBDA] p-4 flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                                    recap.previousMonthComparison.trend === 'turun'
                                      ? 'bg-[#E9F8F1] text-[#1C6B4B]'
                                      : 'bg-[#FFF0E8] text-[#8B3E22]'
                                  }`}
                                >
                                  {recap.previousMonthComparison.trend === 'turun' ? (
                                    <TrendingDown className="w-5 h-5" />
                                  ) : (
                                    <TrendingUp className="w-5 h-5" />
                                  )}
                                </div>
                                <div>
                                  <p className="text-xs font-bold text-[#777384]">
                                    Dibanding {recap.previousMonthComparison.previousPeriodLabel}
                                  </p>
                                  <p className="font-display text-xl font-bold text-[#302B3A] tabular-nums">
                                    {recap.previousMonthComparison.trend === 'turun'
                                      ? `Lebih Hemat ${Math.abs(
                                          recap.previousMonthComparison.differencePercent
                                        )}%`
                                      : recap.previousMonthComparison.trend === 'naik'
                                      ? `Naik ${Math.abs(
                                          recap.previousMonthComparison.differencePercent
                                        )}%`
                                      : 'Stabil Sama Persis'}
                                  </p>
                                </div>
                              </div>

                              {privacy.showAmounts && (
                                <div className="text-right text-xs font-bold text-[#5A5568] tabular-nums">
                                  <p>
                                    Sebelumnya:{' '}
                                    {formatRupiah(recap.previousMonthComparison.previousTotalExpense)}
                                  </p>
                                  <p>Sekarang: {formatRupiah(recap.totalActualExpense)}</p>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="rounded-2xl bg-white/85 border border-[#E5DFF2] p-3.5 text-xs font-semibold text-[#5A5568]">
                              {recap.comparisonInsufficientReason ??
                                'Data periode pembanding belum tersedia untuk dibandingkan secara seimbang.'}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })()}

              {/* SECTION 7: YOUR FINANCIAL INSIGHT */}
              {currentSection.id === 'insight' && (
                <div className="space-y-4 animate-fade-slide-up">
                  <div>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#302B3A]">
                      Your Financial Insight
                    </h3>
                    <p className="text-xs sm:text-sm font-semibold text-[#5C4591] mt-0.5">
                      Sorotan berbasis data aktualmu.
                    </p>
                  </div>

                  {!recap.hasExpenses && recap.incomeCount === 0 ? (
                    <div className="rounded-3xl bg-white/95 border border-[#E5DFF2] p-6 text-center space-y-2">
                      <p className="font-display text-xl font-bold text-[#302B3A]">
                        Belum Ada Cukup Data untuk Analisis
                      </p>
                      <p className="text-xs sm:text-sm text-[#777384]">
                        Insight personal hanya disusun dari transaksi aktual yang tercatat di
                        DompetSadar, bukan saran generik.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {recap.totalActualIncome > 0 && (
                        <div className="rounded-2xl bg-[#EBF5FE] border border-[#CFE5FA] p-4 text-xs sm:text-sm font-bold text-[#1E5C8A] leading-relaxed text-justify hyphens-auto">
                          Catatan Financial Recap: Pengeluaran aktualmu memakai{' '}
                          {Math.min(
                            999,
                            Math.round(
                              (recap.totalActualExpenseUnfiltered / recap.totalActualIncome) * 100
                            )
                          )}
                          % dari pemasukan aktual yang diterima pada {recap.periodLabel}.
                        </div>
                      )}

                      {recap.insights.map((insight, i) => (
                        <div
                          key={i}
                          className={`rounded-2xl bg-white/95 border border-[#E5DFF2] p-4 text-sm font-semibold text-[#302B3A] leading-relaxed ${
                            insight.length >= 70 ? 'text-justify hyphens-auto' : 'text-left'
                          }`}
                        >
                          {insight}
                        </div>
                      ))}

                      {recap.evaluationTips.map((tip, i) => (
                        <div
                          key={`tip-${i}`}
                          className={`rounded-2xl bg-[#E9F8F1] border border-[#C7EBDA] p-4 text-xs sm:text-sm font-bold text-[#1C6B4B] leading-relaxed ${
                            tip.length >= 70 ? 'text-justify hyphens-auto' : 'text-left'
                          }`}
                        >
                          Langkah relevan: {tip}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 8: YOUR NEXT FINANCIAL CHAPTER */}
              {currentSection.id === 'nextChapter' && (
                <div className="text-center space-y-4 py-2 animate-fade-slide-up">
                  <div className="flex justify-center">
                    <div className={floatAnimClass}>
                      <DompetMascot mood="waving" size={112} showCoins />
                    </div>
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#302B3A]">
                    Your Next Financial Chapter
                  </h3>
                  <p className="text-sm font-extrabold text-[#1C6B4B]">
                    Siap melangkah lebih tenang di siklus berikutnya?
                  </p>
                  <p className="text-sm text-[#5A5568] max-w-lg mx-auto leading-relaxed">
                    Gunakan pelajaran dari periode {recap.periodLabel} untuk memperbarui batas
                    pos pengeluaran, jadwal pemasukan, dan cadangan tabunganmu.
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleGoToNextPlanning}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#302B3A] hover:bg-[#463F54] text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors"
                    >
                      <CalendarDays className="w-4 h-4" />
                      <span>Atur Rencana Siklus Berikutnya</span>
                    </button>

                    {recap.hasExpenses && (
                      <button
                        type="button"
                        onClick={() => setMode('share')}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#B9A2E8] hover:bg-[#A68CE0] text-[#302B3A] text-xs sm:text-sm font-extrabold transition-colors"
                      >
                        <Share2 className="w-4 h-4" />
                        <span>Buka My Spending Wrapped (Bagikan)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSectionIndex(0)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-[#E2DCEB] text-xs font-extrabold text-[#5A5568] hover:text-[#302B3A]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Ulangi dari Awal</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom Story Navigation Controls */}
              <div className="mt-6 pt-4 border-t border-[#302B3A]/10 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSectionIndex((i) => Math.max(0, i - 1))}
                  disabled={sectionIndex === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E2DCEB] text-xs font-extrabold text-[#302B3A] disabled:opacity-40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </button>

                <span className="text-xs font-bold text-[#777384] tabular-nums">
                  Bagian {sectionIndex + 1} / {JOURNEY_SECTIONS.length}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    sectionIndex < JOURNEY_SECTIONS.length - 1
                      ? setSectionIndex((i) => i + 1)
                      : onClose()
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#302B3A] text-white text-xs font-extrabold"
                >
                  <span>
                    {sectionIndex < JOURNEY_SECTIONS.length - 1 ? 'Lanjut' : 'Tutup'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            MODE 2: MY SPENDING WRAPPED (EXPENSE-ONLY SHAREABLE STUDIO)
            ============================================================ */}
        {mode === 'share' && (
          <div className="p-5 sm:p-6 bg-[#FAF9F6] space-y-5">
            {!recap.hasExpenses ? (
              <div className="rounded-3xl bg-white border border-[#E5DFF2] p-8 text-center space-y-4">
                <DompetMascot mood="thinking" size={105} showCoins={false} className="mx-auto" />
                <h3 className="font-display text-2xl font-bold text-[#302B3A]">
                  Belum Ada Pengeluaran untuk Dibagikan
                </h3>
                <p className="text-sm text-[#777384] max-w-md mx-auto leading-relaxed">
                  {privacy.hiddenCategories.length > 0
                    ? 'Seluruh kategori pengeluaran di periode ini sedang disembunyikan di filter Privasi.'
                    : `Belum ada transaksi pengeluaran aktual di ${recap.periodLabel}. My Spending Wrapped hanya memuat pengeluaran aktual yang aman dibagikan.`}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  {privacy.hiddenCategories.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPrivacy((p) => ({ ...p, hiddenCategories: [] }))}
                      className="px-5 py-2.5 rounded-full bg-white border border-[#D8C8F4] text-xs font-extrabold text-[#5C4591]"
                    >
                      Tampilkan Semua Kategori
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleGoToNextPlanning}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B9A2E8] hover:bg-[#A68CE0] text-xs font-extrabold text-[#302B3A]"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Catat Pengeluaran Aktual</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                {/* Left Column: Live 9:16 Vertical Story Preview */}
                <div className="md:col-span-5 flex flex-col items-center space-y-2.5">
                  <div
                    className="w-full max-w-[270px] aspect-[9/16] rounded-[1.75rem] border p-4 pb-6 flex flex-col justify-start gap-4 shadow-lg relative overflow-hidden"
                    style={{
                      background: previewPalette.bg,
                      borderColor: previewPalette.border,
                      color: previewPalette.ink,
                    }}
                  >
                    {/* Dynamic Emoji-Free Vector & Graphic Background Ornaments */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute -top-8 -right-8 w-28 h-28 rounded-full opacity-35 ${
                        reducedMotion ? '' : 'animate-wrapped-drift'
                      }`}
                      style={{ backgroundColor: previewPalette.pill }}
                    />
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute -bottom-10 -left-8 w-32 h-32 rounded-full opacity-25 ${
                        reducedMotion ? '' : 'animate-wrapped-drift-reverse'
                      }`}
                      style={{ backgroundColor: previewPalette.pill }}
                    />
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-28 -left-4 w-12 h-12 rounded-2xl rotate-12 opacity-20 border-2 ${
                        reducedMotion ? '' : 'animate-wrapped-drift'
                      }`}
                      style={{ borderColor: previewPalette.pill }}
                    />

                    {/* Organic bottom SVG waves */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 270 72"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-16 opacity-30"
                    >
                      <path
                        d="M0 34 C65 8, 155 62, 270 24 L270 72 L0 72 Z"
                        fill={previewPalette.pill}
                      />
                      <path
                        d="M0 50 C85 68, 180 28, 270 52 L270 72 L0 72 Z"
                        fill={previewPalette.border}
                      />
                    </svg>

                    {/* Geometric 4-point sparkle stars & floating confetti capsules */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 40 40"
                      className={`pointer-events-none absolute right-3 top-16 w-6 h-6 opacity-65 ${
                        reducedMotion ? '' : 'animate-wrapped-twinkle'
                      }`}
                    >
                      <path
                        d="M20 4 Q20 20 36 20 Q20 20 20 36 Q20 20 4 20 Q20 20 20 4 Z"
                        fill={previewPalette.pill}
                      />
                    </svg>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 40 40"
                      className={`pointer-events-none absolute left-4 bottom-12 w-5 h-5 opacity-55 ${
                        reducedMotion ? '' : 'animate-wrapped-twinkle'
                      }`}
                    >
                      <path
                        d="M20 6 Q20 20 34 20 Q20 20 20 34 Q20 20 6 20 Q20 20 20 6 Z"
                        fill={previewPalette.pill}
                      />
                    </svg>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-7 bottom-14 w-6 h-2 rounded-full -rotate-24 opacity-45"
                      style={{ backgroundColor: previewPalette.pill }}
                    />

                    {/* Card-specific subtle vector watermark inside background */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute right-4 bottom-8 opacity-15"
                      style={{ color: previewPalette.ink }}
                    >
                      {activeShareCard === 'topCategory' ? (
                        <Target className="w-10 h-10" />
                      ) : activeShareCard === 'pattern' ? (
                        <BarChart3 className="w-10 h-10" />
                      ) : activeShareCard === 'biggest' ? (
                        <CreditCard className="w-10 h-10" />
                      ) : (
                        <Coins className="w-10 h-10" />
                      )}
                    </div>

                    {/* Preview Header */}
                    <div className="space-y-1.5 relative z-10">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="px-2.5 py-1 rounded-full text-[9px] font-extrabold tracking-wide truncate"
                          style={{
                            backgroundColor: previewPalette.pill,
                            color: previewPalette.pillText,
                          }}
                        >
                          {exportHeadline.toUpperCase()}
                        </span>
                        <Wallet className="w-4 h-4 shrink-0" style={{ color: previewPalette.ink }} />
                      </div>
                      <p className="font-display text-lg font-bold leading-tight truncate">
                        {recap.periodLabel}
                      </p>
                      <p className="text-[10px] font-bold truncate" style={{ color: previewPalette.subInk }}>
                        {privacy.showDisplayName
                          ? `Cerita Pengeluaran · ${displayName}`
                          : 'Cerita Pengeluaran Aktual'}
                      </p>
                    </div>

                    {/* Preview Center Body dynamically mirrors activeShareCard (strictly zero emojis) */}
                    <div
                      className="rounded-2xl border p-3.5 space-y-2.5 relative z-10 my-auto"
                      style={{
                        backgroundColor: previewPalette.card,
                        borderColor: previewPalette.border,
                      }}
                    >
                      {activeShareCard === 'cover' && (
                        <div className="text-center space-y-2.5 py-3">
                          <div className="flex justify-center">
                            <Sparkles className="w-4 h-4" style={{ color: previewPalette.subInk }} />
                          </div>
                          <DompetMascot mood="celebrate" size={64} showCoins className="mx-auto" />
                          <p className="font-display text-base font-bold">{exportHeadline}</p>
                          <p className="text-[11px]" style={{ color: previewPalette.subInk }}>
                            {recap.expenseCount} transaksi pada {recap.activeSpendingDays} hari aktif
                          </p>
                        </div>
                      )}

                      {activeShareCard === 'total' && (
                        <div className="space-y-2 py-1">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-extrabold" style={{ color: previewPalette.subInk }}>
                              TOTAL PENGELUARAN AKTUAL
                            </p>
                            <ShoppingBag className="w-3.5 h-3.5" style={{ color: previewPalette.subInk }} />
                          </div>
                          <p className="font-display text-2xl font-bold tabular-nums">
                            {privacy.showAmounts
                              ? formatRupiah(recap.totalActualExpense)
                              : `${recap.expenseCount} Transaksi`}
                          </p>
                          <p className="text-[10px]" style={{ color: previewPalette.subInk }}>
                            Rata-rata:{' '}
                            {privacy.showAmounts
                              ? formatRupiah(recap.averageExpensePerTransaction)
                              : 'Disembunyikan'}
                          </p>
                        </div>
                      )}

                      {activeShareCard === 'topCategory' && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-extrabold" style={{ color: previewPalette.subInk }}>
                              KATEGORI TERBESAR
                            </p>
                            <Target className="w-3.5 h-3.5" style={{ color: previewPalette.subInk }} />
                          </div>
                          {recap.topExpenseCategory && (
                            <p className="font-display text-base font-bold truncate">
                              {recap.topExpenseCategory.category} ({recap.topExpenseCategory.percentage}%)
                            </p>
                          )}
                          <div className="space-y-1.5">
                            {recap.categoryBreakdown.slice(0, 3).map((cat) => (
                              <div key={cat.category} className="space-y-0.5">
                                <div className="flex justify-between text-[10px] font-bold">
                                  <span className="truncate">{cat.category}</span>
                                  <span>{cat.percentage}%</span>
                                </div>
                                <div
                                  className="h-1.5 rounded-full overflow-hidden"
                                  style={{ backgroundColor: previewPalette.track }}
                                >
                                  <div
                                    className="h-full rounded-full"
                                    style={{ width: `${cat.percentage}%`, backgroundColor: cat.color }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeShareCard === 'biggest' && recap.biggestExpense && (
                        <div className="space-y-2 py-1">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-extrabold" style={{ color: previewPalette.subInk }}>
                              PENGELUARAN TERBESAR
                            </p>
                            <Award className="w-3.5 h-3.5" style={{ color: previewPalette.subInk }} />
                          </div>
                          <p className="font-display text-xl font-bold tabular-nums">
                            {privacy.showAmounts
                              ? formatRupiah(recap.biggestExpense.amount)
                              : 'Nominal Disembunyikan'}
                          </p>
                          <p className="text-xs font-bold truncate">
                            {privacy.showTransactionNames
                              ? recap.biggestExpense.name
                              : recap.biggestExpense.category}
                          </p>
                          <p className="text-[10px]" style={{ color: previewPalette.subInk }}>
                            {recap.biggestExpense.category} ·{' '}
                            {formatDateID(recap.biggestExpense.date, true)}
                          </p>
                        </div>
                      )}

                      {activeShareCard === 'pattern' &&
                        (() => {
                          const previewPts = recap.expenseTrend.slice(-6);
                          const previewMax = Math.max(1, ...previewPts.map((p) => p.amount));
                          let previewPeakIdx = 0;
                          previewPts.forEach((p, idx) => {
                            if (p.amount > previewPts[previewPeakIdx].amount) previewPeakIdx = idx;
                          });
                          return (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <p className="text-[10px] font-extrabold" style={{ color: previewPalette.subInk }}>
                                  {recap.trendGranularity === 'daily'
                                    ? 'TREN HARIAN'
                                    : recap.trendGranularity === 'weekly'
                                    ? 'POLA MINGGUAN'
                                    : 'TREN PER BULAN'}
                                </p>
                                <BarChart3 className="w-3.5 h-3.5" style={{ color: previewPalette.subInk }} />
                              </div>

                              {previewPts.length >= 2 ? (
                                <div className="flex items-stretch gap-1.5 pt-1">
                                  {privacy.showAmounts && (
                                    <div
                                      className="flex flex-col justify-between text-[7px] font-bold pb-3.5 shrink-0 text-right tabular-nums"
                                      style={{ color: previewPalette.subInk }}
                                    >
                                      <span>{formatCompactAxisRupiah(previewMax)}</span>
                                      <span>Rp0</span>
                                    </div>
                                  )}
                                  <div className="flex-1 flex items-end gap-1 h-16">
                                    {previewPts.map((pt, idx) => {
                                      const isPeak = idx === previewPeakIdx;
                                      return (
                                        <div
                                          key={pt.key ?? pt.label}
                                          className="flex-1 flex flex-col items-center gap-0.5 h-full justify-end"
                                        >
                                          <div
                                            className="w-full rounded-t"
                                            style={{
                                              height: `${Math.max(
                                                16,
                                                Math.round((pt.amount / previewMax) * 100)
                                              )}%`,
                                              backgroundColor: isPeak
                                                ? '#E8B931'
                                                : previewPalette.pill,
                                            }}
                                          />
                                          <span
                                            className="text-[7px] font-bold truncate max-w-full"
                                            style={{ color: previewPalette.subInk }}
                                          >
                                            {pt.label}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : (
                                <p className="text-[10px]" style={{ color: previewPalette.subInk }}>
                                  Perlu minimal 2 titik periode untuk grafik tren.
                                </p>
                              )}

                              {recap.highestSpendPoint && (
                                <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[9px]">
                                  <div
                                    className="rounded-lg px-2 py-1"
                                    style={{ backgroundColor: previewPalette.track }}
                                  >
                                    <span className="block font-bold" style={{ color: previewPalette.subInk }}>
                                      Tertinggi
                                    </span>
                                    <span className="font-extrabold truncate block">
                                      {recap.highestSpendPoint.label}
                                    </span>
                                  </div>
                                  <div
                                    className="rounded-lg px-2 py-1"
                                    style={{ backgroundColor: previewPalette.track }}
                                  >
                                    <span className="block font-bold" style={{ color: previewPalette.subInk }}>
                                      Rata-rata
                                    </span>
                                    <span className="font-extrabold truncate block tabular-nums">
                                      {privacy.showAmounts
                                        ? formatCompactAxisRupiah(recap.patternAverageAmount)
                                        : 'Disembunyikan'}
                                    </span>
                                  </div>
                                </div>
                              )}

                              {recap.previousMonthComparison && (
                                <p className="text-[9.5px] font-bold">
                                  Vs {recap.previousMonthComparison.previousPeriodLabel}:{' '}
                                  {recap.previousMonthComparison.trend === 'turun'
                                    ? `Hemat ${Math.abs(recap.previousMonthComparison.differencePercent)}%`
                                    : `Naik ${Math.abs(recap.previousMonthComparison.differencePercent)}%`}
                                </p>
                              )}
                            </div>
                          );
                        })()}

                      {activeShareCard === 'insight' && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-extrabold" style={{ color: previewPalette.subInk }}>
                              SOROTAN PENGELUARAN
                            </p>
                            <Sparkles className="w-3.5 h-3.5" style={{ color: previewPalette.subInk }} />
                          </div>
                          {recap.insights.slice(0, 2).map((ins, i) => (
                            <p
                              key={i}
                              className={`text-[10px] leading-snug ${
                                ins.length >= 70 ? 'text-justify hyphens-auto' : 'text-left'
                              }`}
                            >
                              {ins}
                            </p>
                          ))}
                        </div>
                      )}

                      {activeShareCard === 'closing' && (
                        <div className="text-center space-y-2 py-2">
                          <div className="flex justify-center">
                            <Sparkles className="w-4 h-4" style={{ color: previewPalette.subInk }} />
                          </div>
                          <DompetMascot mood="waving" size={56} showCoins={false} className="mx-auto" />
                          <p className="font-display text-sm font-bold leading-snug">
                            {CLOSING_TAGLINE}
                          </p>
                          <p className="text-[10px]" style={{ color: previewPalette.subInk }}>
                            {privacy.showAmounts
                              ? `${formatRupiah(recap.totalActualExpense)} · ${recap.expenseCount} transaksi`
                              : `${recap.expenseCount} pengeluaran aktual`}
                          </p>
                        </div>
                      )}

                      {activeShareCard === 'summary' && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-extrabold" style={{ color: previewPalette.subInk }}>
                              TOTAL PENGELUARAN AKTUAL
                            </p>
                            <Coins className="w-3.5 h-3.5" style={{ color: previewPalette.subInk }} />
                          </div>
                          <p className="font-display text-xl font-bold tabular-nums">
                            {privacy.showAmounts
                              ? formatRupiah(recap.totalActualExpense)
                              : 'Nominal Disembunyikan'}
                          </p>
                          <div className="space-y-1">
                            {recap.categoryBreakdown.slice(0, 3).map((cat) => (
                              <div key={cat.category} className="flex justify-between text-[10px] font-bold">
                                <span className="truncate">{cat.category}</span>
                                <span>{cat.percentage}%</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] font-bold text-[#777384] text-center">
                    Pratinjau langsung format vertikal Story (IG Story / WA Status)
                  </p>
                </div>

                {/* Right Column: Card Selector, Privacy Assurances, Export & Share Actions */}
                <div className="md:col-span-7 space-y-4">
                  <div className="rounded-2xl bg-[#E9F8F1] border border-[#C7EBDA] p-3.5 flex items-start gap-2.5 text-xs text-[#1C6B4B] font-semibold">
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>My Spending Wrapped</strong> hanya memuat pengeluaran aktual yang kamu
                      pilih. Pemasukan, arus kas, saldo, tabungan, dana darurat, dan kewajiban
                      otomatis dikecualikan.
                    </span>
                  </div>

                  <div className="rounded-3xl bg-white border border-[#E5DFF2] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-[#302B3A]">
                        Pilih Kartu untuk Pratinjau &amp; Unduh
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowPrivacyPanel(true)}
                        className="text-xs font-extrabold text-[#5C4591] hover:underline"
                      >
                        Atur Privasi →
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {availableShareCards.map((kind) => {
                        const info = SHARE_CARD_LABELS[kind];
                        const isPreviewing = activeShareCard === kind;
                        const isChecked = kind === 'summary' || selectedExportCards.includes(kind);

                        return (
                          <div
                            key={kind}
                            className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                              isPreviewing
                                ? 'bg-[#F4EEFC] border-[#B9A2E8]'
                                : 'bg-[#FAF9F6] border-[#EDE8F5] hover:border-[#D8C8F4]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setActiveShareCard(kind)}
                              className="text-left min-w-0 flex-1"
                            >
                              <p className="text-xs font-extrabold text-[#302B3A] truncate">
                                {info.label}
                              </p>
                              <p className="text-[10px] text-[#777384] truncate">{info.desc}</p>
                            </button>

                            {kind !== 'summary' && (
                              <button
                                type="button"
                                onClick={() => toggleExportCardSelection(kind)}
                                aria-label={`Sertakan ${info.label} dalam unduhan`}
                                className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                                  isChecked
                                    ? 'bg-[#302B3A] border-[#302B3A] text-white'
                                    : 'bg-white border-[#DCD5EA] text-transparent'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Export & Share Actions */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => void handleDownloadCard(activeShareCard)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#B9A2E8] hover:bg-[#A68CE0] text-xs sm:text-sm font-extrabold text-[#302B3A] disabled:opacity-60"
                    >
                      <Download className="w-4 h-4" />
                      <span>{exporting ? 'Memproses...' : 'Unduh Kartu Ini (PNG)'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => void handleDownloadSelectedCards()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-[#F4EEFC] border border-[#D8C8F4] text-xs sm:text-sm font-extrabold text-[#5C4591] disabled:opacity-60"
                    >
                      <Layers className="w-4 h-4" />
                      <span>Unduh Kartu Terpilih</span>
                    </button>

                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => void handleNativeShare(activeShareCard)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#302B3A] hover:bg-[#463F54] text-xs sm:text-sm font-extrabold text-white disabled:opacity-60"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Bagikan</span>
                    </button>
                  </div>

                  {exportStatus && (
                    <p className="text-xs font-bold text-[#1C6B4B] leading-relaxed">
                      {exportStatus}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
