import type {
  AppTheme,
  FinancialRecapSummary,
  RecapPeriodMode,
  WrappedPrivacyConfig,
  WrappedTrendPoint,
} from '../types/finance';
import { formatDateID, formatRupiah } from './formatters';

export type WrappedExportCardKind =
  | 'summary'
  | 'cover'
  | 'total'
  | 'topCategory'
  | 'biggest'
  | 'pattern'
  | 'insight'
  | 'closing';

interface WrappedExportParams {
  recap: FinancialRecapSummary;
  privacy: WrappedPrivacyConfig;
  displayName: string;
  theme: AppTheme;
  periodMode: RecapPeriodMode;
  selectedYear: number;
  cardKind?: WrappedExportCardKind;
}

interface ThemeCanvasPalette {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  cardBg: string;
  cardBorder: string;
  softCardBg: string;
  accentPillBg: string;
  accentPillText: string;
  accentSecondary: string;
  accentWarm: string;
  accentCoral: string;
  accentSky: string;
  primaryText: string;
  secondaryText: string;
  barTrack: string;
  orbA: string;
  orbB: string;
  orbC: string;
  shadowColor: string;
  footerBg: string;
}

const CANVAS_PALETTES: Record<AppTheme, ThemeCanvasPalette> = {
  pastel: {
    bgTop: '#F4EEFC',
    bgMid: '#FFF7E8',
    bgBottom: '#EBF5FE',
    cardBg: 'rgba(255, 255, 255, 0.95)',
    cardBorder: '#E5DFF2',
    softCardBg: '#FAF9F6',
    accentPillBg: '#B9A2E8',
    accentPillText: '#302B3A',
    accentSecondary: '#A8DCC5',
    accentWarm: '#F6D77A',
    accentCoral: '#F5B99F',
    accentSky: '#9BCBF3',
    primaryText: '#302B3A',
    secondaryText: '#5A5568',
    barTrack: '#EDE8F5',
    orbA: 'rgba(185, 162, 232, 0.28)',
    orbB: 'rgba(168, 220, 197, 0.34)',
    orbC: 'rgba(246, 215, 122, 0.30)',
    shadowColor: 'rgba(92, 69, 145, 0.13)',
    footerBg: 'rgba(255, 255, 255, 0.92)',
  },
  midnight: {
    bgTop: '#0B1120',
    bgMid: '#181E38',
    bgBottom: '#102B24',
    cardBg: 'rgba(21, 30, 50, 0.95)',
    cardBorder: '#2E3A54',
    softCardBg: '#0F172A',
    accentPillBg: '#A78BFA',
    accentPillText: '#0F172A',
    accentSecondary: '#34D399',
    accentWarm: '#FBBF24',
    accentCoral: '#FB923C',
    accentSky: '#38BDF8',
    primaryText: '#F1F5F9',
    secondaryText: '#CBD5E1',
    barTrack: '#2D3A54',
    orbA: 'rgba(167, 139, 250, 0.22)',
    orbB: 'rgba(52, 211, 153, 0.18)',
    orbC: 'rgba(56, 189, 248, 0.16)',
    shadowColor: 'rgba(2, 6, 23, 0.50)',
    footerBg: 'rgba(15, 23, 42, 0.92)',
  },
  ocean: {
    bgTop: '#E0F2FE',
    bgMid: '#EFF7FF',
    bgBottom: '#E6FAF5',
    cardBg: 'rgba(255, 255, 255, 0.96)',
    cardBorder: '#BAE6FD',
    softCardBg: '#F0F9FF',
    accentPillBg: '#0369A1',
    accentPillText: '#FFFFFF',
    accentSecondary: '#14B8A6',
    accentWarm: '#FBBF24',
    accentCoral: '#FB923C',
    accentSky: '#38BDF8',
    primaryText: '#0B2942',
    secondaryText: '#2B506E',
    barTrack: '#E0F2FE',
    orbA: 'rgba(56, 189, 248, 0.24)',
    orbB: 'rgba(45, 212, 191, 0.24)',
    orbC: 'rgba(14, 165, 233, 0.18)',
    shadowColor: 'rgba(11, 41, 66, 0.11)',
    footerBg: 'rgba(255, 255, 255, 0.92)',
  },
};

const CLOSING_TAGLINE = 'Kelola dengan Sadar, Jalani dengan Tenang.';

export function getWrappedExportHeadline(
  periodMode: RecapPeriodMode,
  selectedYear: number
): string {
  if (periodMode === 'monthly' || periodMode === 'yearly') {
    return `My Spending Wrapped ${selectedYear}`;
  }
  if (periodMode === 'last30') {
    return 'My Spending Wrapped 30 Hari';
  }
  return 'My Spending Wrapped';
}

function formatCompactRupiahAxis(amount: number): string {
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

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCardShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  palette: ThemeCanvasPalette,
  fillOverride?: string,
  borderOverride?: string
) {
  ctx.save();
  ctx.shadowColor = palette.shadowColor;
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fillOverride ?? palette.cardBg;
  ctx.fill();
  ctx.restore();

  roundRect(ctx, x, y, w, h, r);
  ctx.lineWidth = 3;
  ctx.strokeStyle = borderOverride ?? palette.cardBorder;
  ctx.stroke();
}

function fitTextWithEllipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.quadraticCurveTo(cx, cy, cx + size, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + size);
  ctx.quadraticCurveTo(cx, cy, cx - size, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawConfettiCapsule(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  angleDeg: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);
  roundRect(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawWalletEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  palette: ThemeCanvasPalette,
  scale = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Halo + floating coin
  ctx.fillStyle = palette.orbC;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();

  // Coin peeking top
  ctx.fillStyle = palette.accentWarm;
  ctx.beginPath();
  ctx.arc(-8, -24, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = palette.primaryText;
  ctx.stroke();

  // Wallet body
  roundRect(ctx, -30, -18, 60, 42, 13);
  ctx.fillStyle = palette.accentPillBg;
  ctx.fill();
  ctx.strokeStyle = palette.primaryText;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Friendly eyes
  ctx.fillStyle = palette.primaryText;
  ctx.beginPath();
  ctx.arc(-12, 0, 2.8, 0, Math.PI * 2);
  ctx.arc(2, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.beginPath();
  ctx.arc(-5, 5, 5.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Clasp
  roundRect(ctx, 10, -7, 23, 18, 9);
  ctx.fillStyle = palette.accentSecondary;
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = palette.primaryText;
  ctx.beginPath();
  ctx.arc(18, 2, 3.0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawShoppingBagMotif(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  palette: ThemeCanvasPalette,
  scale = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = palette.primaryText;
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.arc(0, -18, 13, Math.PI, 0);
  ctx.stroke();

  roundRect(ctx, -22, -16, 44, 42, 11);
  ctx.fillStyle = palette.accentSecondary;
  ctx.fill();
  ctx.stroke();

  drawSparkleStar(ctx, 0, 6, 9, palette.accentWarm);
  ctx.restore();
}

function drawCoinStackMotif(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  palette: ThemeCanvasPalette,
  scale = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = palette.primaryText;
  ctx.lineWidth = 2.5;

  const layers = [14, 0, -14];
  layers.forEach((ly, idx) => {
    ctx.fillStyle = idx === 2 ? palette.accentWarm : idx === 1 ? palette.accentCoral : palette.accentSky;
    ctx.beginPath();
    ctx.ellipse(0, ly, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  drawSparkleStar(ctx, 26, -24, 10, palette.accentWarm);
  ctx.restore();
}

function drawTargetMotif(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  palette: ThemeCanvasPalette,
  scale = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  [34, 23, 12].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle =
      idx === 0 ? palette.accentSky : idx === 1 ? palette.cardBg : palette.accentCoral;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = palette.primaryText;
    ctx.stroke();
  });

  ctx.restore();
}

function drawCalendarMotif(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  palette: ThemeCanvasPalette,
  scale = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = palette.primaryText;
  ctx.lineWidth = 2.5;

  roundRect(ctx, -24, -20, 48, 44, 10);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.stroke();

  roundRect(ctx, -24, -20, 48, 14, 8);
  ctx.fillStyle = palette.accentSky;
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = palette.accentPillBg;
  ctx.beginPath();
  ctx.arc(0, 8, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCanvasBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ThemeCanvasPalette,
  cardKind: WrappedExportCardKind
) {
  // Varied multi-stop gradients + layered abstract vector geometry per card kind (strictly emoji-free)
  const grad =
    cardKind === 'cover' || cardKind === 'closing'
      ? ctx.createLinearGradient(0, 0, width, height)
      : cardKind === 'topCategory' || cardKind === 'biggest'
      ? ctx.createLinearGradient(width, 0, 0, height)
      : ctx.createLinearGradient(0, 0, width * 0.65, height);

  if (cardKind === 'biggest') {
    grad.addColorStop(0, palette.bgMid);
    grad.addColorStop(0.55, palette.bgTop);
    grad.addColorStop(1, palette.bgBottom);
  } else if (cardKind === 'pattern' || cardKind === 'insight') {
    grad.addColorStop(0, palette.bgBottom);
    grad.addColorStop(0.5, palette.bgTop);
    grad.addColorStop(1, palette.bgMid);
  } else {
    grad.addColorStop(0, palette.bgTop);
    grad.addColorStop(0.5, palette.bgMid);
    grad.addColorStop(1, palette.bgBottom);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Soft translucent ambient bubbles
  ctx.fillStyle = palette.orbA;
  ctx.beginPath();
  ctx.arc(cardKind === 'topCategory' ? 140 : 930, 190, 290, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.orbB;
  ctx.beginPath();
  ctx.arc(cardKind === 'biggest' ? 940 : 140, 1700, 340, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.orbC;
  ctx.beginPath();
  ctx.arc(960, 1280, 220, 0, Math.PI * 2);
  ctx.fill();

  // Organic layered wave ribbon near the bottom safe margin (visual polish replacing old text footer)
  ctx.save();
  ctx.fillStyle = palette.orbA;
  ctx.beginPath();
  ctx.moveTo(0, height - 210);
  ctx.bezierCurveTo(width * 0.3, height - 290, width * 0.65, height - 120, width, height - 220);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.orbB;
  ctx.beginPath();
  ctx.moveTo(0, height - 130);
  ctx.bezierCurveTo(width * 0.35, height - 55, width * 0.72, height - 195, width, height - 110);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle decorative geometry & financial vector linework tuned to card character
  ctx.save();
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 3;
  if (cardKind === 'pattern') {
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(60, 1570 + i * 44);
      ctx.lineTo(width - 60, 1570 + i * 44);
      ctx.stroke();
    }
  } else if (cardKind === 'topCategory') {
    ctx.beginPath();
    ctx.arc(width - 90, 190, 130, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(width - 90, 190, 185, 0, Math.PI * 2);
    ctx.stroke();
  } else if (cardKind === 'insight') {
    // Diagonal rounded pill accent top-right
    roundRect(ctx, width - 220, 160, 150, 48, 24);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(130, 230, 96, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Confetti capsules & vector sparkles placed strictly along outer margins
  if (cardKind === 'cover' || cardKind === 'closing' || cardKind === 'summary') {
    drawConfettiCapsule(ctx, 118, 390, 34, 12, -28, palette.accentWarm);
    drawConfettiCapsule(ctx, 968, 330, 38, 12, 32, palette.accentSecondary);
    drawConfettiCapsule(ctx, 956, 1660, 34, 12, -35, palette.accentCoral);
    drawConfettiCapsule(ctx, 126, 1610, 32, 12, 24, palette.accentSky);
    drawConfettiCapsule(ctx, 540, 1790, 30, 10, 14, palette.accentPillBg);
  } else {
    drawConfettiCapsule(ctx, 962, 380, 30, 10, 28, palette.accentCoral);
    drawConfettiCapsule(ctx, 108, 1640, 30, 10, -24, palette.accentSky);
  }

  drawSparkleStar(ctx, 976, 450, 22, palette.accentWarm);
  drawSparkleStar(ctx, 110, 1240, 18, palette.accentSecondary);
  drawSparkleStar(ctx, 945, 1740, 20, palette.accentPillBg);
  drawSparkleStar(ctx, 175, 1750, 16, palette.accentCoral);

  // Geometric dot grid bottom-left
  ctx.fillStyle = palette.cardBorder;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      ctx.beginPath();
      ctx.arc(72 + col * 24, 1796 + row * 24, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCanvasTrendChart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  points: WrappedTrendPoint[],
  granularity: 'daily' | 'weekly' | 'monthly',
  showAmounts: boolean,
  palette: ThemeCanvasPalette
) {
  const maxAmt = Math.max(1, ...points.map((p) => p.amount));
  let peakIdx = 0;
  points.forEach((pt, i) => {
    if (pt.amount > points[peakIdx].amount) peakIdx = i;
  });

  const yAxisW = showAmounts ? 132 : 24;
  const plotX = x + yAxisW;
  const plotW = w - yAxisW - 22;
  const plotTop = y + 32;
  const plotH = h - 92;
  const plotBottom = plotTop + plotH;

  // Horizontal grid lines + Rupiah Y-axis labels
  const gridSteps = [0, 0.5, 1];
  gridSteps.forEach((step) => {
    const gy = plotBottom - step * plotH;
    ctx.save();
    ctx.strokeStyle = palette.barTrack;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
    ctx.restore();

    if (showAmounts) {
      ctx.font = '700 18px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatCompactRupiahAxis(Math.round(maxAmt * step)), plotX - 14, gy);
    }
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const labelStep = Math.max(1, Math.ceil(points.length / 6));

  if (granularity === 'daily') {
    const coords = points.map((pt, idx) => {
      const ratio = points.length === 1 ? 0.5 : idx / (points.length - 1);
      return {
        cx: plotX + ratio * plotW,
        cy: plotBottom - (pt.amount / maxAmt) * plotH,
        pt,
        idx,
      };
    });

    const areaGrad = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
    areaGrad.addColorStop(0, palette.orbA);
    areaGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.beginPath();
    ctx.moveTo(coords[0].cx, plotBottom);
    coords.forEach((c) => ctx.lineTo(c.cx, c.cy));
    ctx.lineTo(coords[coords.length - 1].cx, plotBottom);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();

    ctx.beginPath();
    coords.forEach((c, i) => {
      if (i === 0) ctx.moveTo(c.cx, c.cy);
      else ctx.lineTo(c.cx, c.cy);
    });
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = palette.accentPillBg;
    ctx.stroke();

    coords.forEach((c) => {
      const isPeak = c.idx === peakIdx;
      ctx.beginPath();
      ctx.arc(c.cx, c.cy, isPeak ? 10 : 6, 0, Math.PI * 2);
      ctx.fillStyle = isPeak ? palette.accentWarm : palette.cardBg;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = isPeak ? palette.primaryText : palette.accentPillBg;
      ctx.stroke();

      if (isPeak) {
        ctx.font = '800 16px "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.primaryText;
        ctx.textAlign = 'center';
        ctx.fillText('TERTINGGI', c.cx, Math.max(y, c.cy - 28));
        ctx.textAlign = 'left';
      }

      if (c.idx % labelStep === 0 || c.idx === coords.length - 1) {
        ctx.font = '700 18px "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.secondaryText;
        ctx.textAlign = 'center';
        ctx.fillText(c.pt.label, c.cx, plotBottom + 14);
        ctx.textAlign = 'left';
      }
    });
  } else {
    const displayPts = points.slice(-14);
    let displayPeakIdx = 0;
    displayPts.forEach((pt, idx) => {
      if (pt.amount > displayPts[displayPeakIdx].amount) displayPeakIdx = idx;
    });
    const colW = plotW / displayPts.length;
    displayPts.forEach((pt, idx) => {
      const isPeak = idx === displayPeakIdx;
      const bx = plotX + idx * colW + colW * 0.16;
      const bw = Math.max(14, Math.min(54, colW * 0.68));
      const bh = Math.max(16, Math.round((pt.amount / maxAmt) * plotH));
      roundRect(ctx, bx, plotBottom - bh, bw, bh, Math.min(14, bw / 2));
      ctx.fillStyle = isPeak ? palette.accentWarm : palette.accentSecondary;
      ctx.fill();

      if (isPeak) {
        ctx.font = '800 15px "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.primaryText;
        ctx.textAlign = 'center';
        ctx.fillText('PUNCAK', bx + bw / 2, Math.max(y, plotBottom - bh - 22));
        ctx.textAlign = 'left';
      }

      const showStep = Math.max(1, Math.ceil(displayPts.length / 6));
      if (idx % showStep === 0 || idx === displayPts.length - 1) {
        ctx.font = '700 18px "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.secondaryText;
        ctx.textAlign = 'center';
        ctx.fillText(fitTextWithEllipsis(ctx, pt.label, colW * showStep), bx + bw / 2, plotBottom + 14);
        ctx.textAlign = 'left';
      }
    });
  }
}

export async function renderWrappedStoryBlob({
  recap,
  privacy,
  displayName,
  theme,
  periodMode,
  selectedYear,
  cardKind = 'summary',
}: WrappedExportParams): Promise<{ blob: Blob; filename: string }> {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pembuatan gambar Canvas.');
  }

  const palette = CANVAS_PALETTES[theme];
  drawCanvasBackground(ctx, width, height, palette, cardKind);

  const padX = 72;
  const cardWidth = width - padX * 2;
  const exportTitle = getWrappedExportHeadline(periodMode, selectedYear);

  // Header strip — strictly expense-only My Spending Wrapped identity
  let y = 84;
  ctx.font = '800 24px "Nunito", system-ui, sans-serif';
  const badgeText = exportTitle.toUpperCase();
  const badgeW = Math.min(cardWidth - 140, ctx.measureText(badgeText).width + 60);
  roundRect(ctx, padX, y, badgeW, 56, 28);
  ctx.fillStyle = palette.accentPillBg;
  ctx.fill();

  ctx.fillStyle = palette.accentPillText;
  ctx.textBaseline = 'middle';
  ctx.fillText(fitTextWithEllipsis(ctx, badgeText, badgeW - 44), padX + 30, y + 29);

  drawWalletEmblem(ctx, width - padX - 44, y + 28, palette, 0.92);

  y += 92;
  ctx.textBaseline = 'top';
  ctx.font = '700 54px "Fredoka", "Nunito", system-ui, sans-serif';
  ctx.fillStyle = palette.primaryText;
  ctx.fillText(fitTextWithEllipsis(ctx, recap.periodLabel, cardWidth), padX, y);

  y += 68;
  ctx.font = '700 25px "Nunito", system-ui, sans-serif';
  ctx.fillStyle = palette.secondaryText;
  const ownerSub = privacy.showDisplayName
    ? `${recap.periodDescription} · ${displayName}`
    : recap.periodDescription;
  ctx.fillText(fitTextWithEllipsis(ctx, ownerSub, cardWidth), padX, y);

  y += 66;

  if (cardKind === 'cover') {
    // 1. Opening My Spending Wrapped card (festive celebration composition)
    drawCardShell(ctx, padX, y, cardWidth, 980, 48, palette);

    // Subtle pastel header band inside card
    roundRect(ctx, padX + 24, y + 24, cardWidth - 48, 250, 36);
    ctx.fillStyle = palette.softCardBg;
    ctx.fill();

    drawConfettiCapsule(ctx, width / 2 - 190, y + 100, 28, 10, -25, palette.accentWarm);
    drawConfettiCapsule(ctx, width / 2 + 190, y + 110, 28, 10, 28, palette.accentCoral);
    drawSparkleStar(ctx, width / 2 - 140, y + 205, 14, palette.accentSecondary);
    drawSparkleStar(ctx, width / 2 + 145, y + 195, 14, palette.accentPillBg);

    drawWalletEmblem(ctx, width / 2 - 68, y + 150, palette, 1.5);
    drawShoppingBagMotif(ctx, width / 2 + 76, y + 158, palette, 1.15);

    ctx.textAlign = 'center';
    ctx.font = '800 24px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    ctx.fillText('RINGKASAN PENGELUARAN PERIODE INI', width / 2, y + 320);

    ctx.font = '700 62px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    ctx.fillText(fitTextWithEllipsis(ctx, exportTitle, cardWidth - 100), width / 2, y + 372);

    ctx.font = '700 31px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    const introMsg = privacy.showDisplayName
      ? `${displayName} mencatat ${recap.expenseCount} pengeluaran aktual dalam ${recap.activeSpendingDays} hari aktif.`
      : `${recap.expenseCount} pengeluaran aktual tercatat selama ${recap.activeSpendingDays} hari aktif.`;
    wrapTextLines(ctx, introMsg, cardWidth - 120)
      .slice(0, 3)
      .forEach((ln, idx) => {
        ctx.fillText(ln, width / 2, y + 482 + idx * 46);
      });

    const boxW = (cardWidth - 128) / 2;
    ctx.textAlign = 'left';
    drawCardShell(ctx, padX + 52, y + 690, boxW, 200, 32, palette, palette.softCardBg);
    ctx.font = '800 22px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    ctx.fillText('TRANSAKSI TERCATAT', padX + 82, y + 732);
    ctx.font = '700 52px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    ctx.fillText(`${recap.expenseCount}x`, padX + 82, y + 784);

    drawCardShell(ctx, padX + 76 + boxW, y + 690, boxW, 200, 32, palette, palette.softCardBg);
    ctx.font = '800 22px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    ctx.fillText('HARI AKTIF BELANJA', padX + 106 + boxW, y + 732);
    ctx.font = '700 52px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    ctx.fillText(`${recap.activeSpendingDays} hari`, padX + 106 + boxW, y + 784);
  } else if (cardKind === 'total') {
    // 2. Total Spending card with Coin Stack + Shopping Bag motifs
    drawCardShell(ctx, padX, y, cardWidth, 620, 48, palette);

    roundRect(ctx, padX + 24, y + 24, cardWidth - 48, 22, 11);
    ctx.fillStyle = palette.accentSecondary;
    ctx.fill();

    drawCoinStackMotif(ctx, width - padX - 180, y + 128, palette, 1.05);
    drawShoppingBagMotif(ctx, width - padX - 88, y + 126, palette, 1.05);

    ctx.font = '800 24px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    ctx.fillText('TOTAL PENGELUARAN AKTUAL', padX + 52, y + 78);

    ctx.font = '700 80px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    const bigNum = privacy.showAmounts
      ? formatRupiah(recap.totalActualExpense)
      : `${recap.expenseCount} Transaksi`;
    ctx.fillText(fitTextWithEllipsis(ctx, bigNum, cardWidth - 260), padX + 52, y + 140);

    ctx.font = '700 28px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    ctx.fillText(
      fitTextWithEllipsis(ctx, `Ini jejak pengeluaran aktual selama ${recap.periodLabel}.`, cardWidth - 104),
      padX + 52,
      y + 266
    );

    const boxW = (cardWidth - 128) / 2;
    drawCardShell(ctx, padX + 52, y + 368, boxW, 190, 32, palette, palette.softCardBg);
    ctx.font = '700 23px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    ctx.fillText('RATA-RATA / TRANSAKSI', padX + 82, y + 404);
    ctx.font = '700 38px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    ctx.fillText(
      privacy.showAmounts ? formatRupiah(recap.averageExpensePerTransaction) : 'Disembunyikan',
      padX + 82,
      y + 458
    );

    drawCardShell(ctx, padX + 76 + boxW, y + 368, boxW, 190, 32, palette, palette.softCardBg);
    ctx.font = '700 23px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    ctx.fillText('HARI AKTIF BELANJA', padX + 106 + boxW, y + 404);
    ctx.font = '700 38px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    ctx.fillText(`${recap.activeSpendingDays} hari`, padX + 106 + boxW, y + 458);

    y += 660;
    if (recap.topExpenseCategory) {
      drawCardShell(ctx, padX, y, cardWidth, 240, 40, palette);
      drawTargetMotif(ctx, width - padX - 104, y + 120, palette, 1.0);
      ctx.font = '800 24px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText('KATEGORI PALING DOMINAN', padX + 52, y + 46);
      ctx.font = '700 44px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      ctx.fillText(
        fitTextWithEllipsis(
          ctx,
          `${recap.topExpenseCategory.category} (${recap.topExpenseCategory.percentage}%)`,
          cardWidth - 220
        ),
        padX + 52,
        y + 106
      );
    }
  } else if (cardKind === 'topCategory') {
    // 3. Top Spending Category Card with Target & Distribution Bars
    if (recap.topExpenseCategory) {
      drawCardShell(ctx, padX, y, cardWidth, 300, 44, palette);
      drawTargetMotif(ctx, padX + 76, y + 72, palette, 0.72);

      ctx.font = '800 23px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText('KATEGORI PENGELUARAN TERBESAR', padX + 128, y + 54);

      ctx.font = '700 52px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      ctx.fillText(
        fitTextWithEllipsis(ctx, recap.topExpenseCategory.category, cardWidth - 280),
        padX + 52,
        y + 114
      );

      ctx.font = '700 30px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      const topMeta = privacy.showAmounts
        ? `${formatRupiah(recap.topExpenseCategory.amount)} · ${recap.topExpenseCategory.count} transaksi`
        : `${recap.topExpenseCategory.count} transaksi tercatat`;
      ctx.fillText(topMeta, padX + 52, y + 194);

      roundRect(ctx, width - padX - 204, y + 76, 152, 152, 38);
      ctx.fillStyle = palette.accentPillBg;
      ctx.fill();
      ctx.font = '700 52px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.accentPillText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${recap.topExpenseCategory.percentage}%`, width - padX - 128, y + 154);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      y += 342;
    }

    const cats = recap.categoryBreakdown.slice(0, 6);
    const listH = 148 + Math.max(1, cats.length) * 116;
    drawCardShell(ctx, padX, y, cardWidth, listH, 44, palette);
    ctx.font = '700 36px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    ctx.fillText('Distribusi Kategori Belanja', padX + 52, y + 46);

    let cy = y + 122;
    for (const cat of cats) {
      ctx.fillStyle = cat.color;
      ctx.beginPath();
      ctx.arc(padX + 64, cy + 16, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '800 28px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      ctx.fillText(fitTextWithEllipsis(ctx, cat.category, cardWidth - 390), padX + 88, cy);

      ctx.textAlign = 'right';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText(
        privacy.showAmounts ? `${formatRupiah(cat.amount)} (${cat.percentage}%)` : `${cat.percentage}%`,
        width - padX - 52,
        cy
      );
      ctx.textAlign = 'left';

      const barW = cardWidth - 104;
      roundRect(ctx, padX + 52, cy + 44, barW, 26, 13);
      ctx.fillStyle = palette.barTrack;
      ctx.fill();

      roundRect(ctx, padX + 52, cy + 44, Math.max(26, Math.round((cat.percentage / 100) * barW)), 26, 13);
      ctx.fillStyle = cat.color;
      ctx.fill();

      cy += 112;
    }
  } else if (cardKind === 'biggest') {
    // 4a. Your Biggest Spending Card (spotlight motif; never exposes sensitive notes)
    if (recap.biggestExpense) {
      const tx = recap.biggestExpense;
      drawCardShell(ctx, padX, y, cardWidth, 470, 44, palette);

      roundRect(ctx, padX + 24, y + 24, cardWidth - 48, 20, 10);
      ctx.fillStyle = palette.accentCoral;
      ctx.fill();

      drawSparkleStar(ctx, width - padX - 96, y + 110, 26, palette.accentWarm);
      drawCoinStackMotif(ctx, width - padX - 110, y + 184, palette, 0.95);

      ctx.font = '800 24px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText('PENGELUARAN AKTUAL TERBESAR', padX + 52, y + 72);

      ctx.font = '700 76px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      ctx.fillText(
        fitTextWithEllipsis(
          ctx,
          privacy.showAmounts ? formatRupiah(tx.amount) : 'Nominal Disembunyikan',
          cardWidth - 220
        ),
        padX + 52,
        y + 130
      );

      ctx.font = '700 34px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      const titleDisplay = privacy.showTransactionNames ? tx.name : `Kategori: ${tx.category}`;
      ctx.fillText(fitTextWithEllipsis(ctx, titleDisplay, cardWidth - 104), padX + 52, y + 260);

      roundRect(ctx, padX + 52, y + 328, cardWidth - 104, 86, 24);
      ctx.fillStyle = palette.softCardBg;
      ctx.fill();
      ctx.font = '700 27px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      const dateStr = formatDateID(tx.date, false);
      ctx.fillText(`${tx.category} · ${dateStr}`, padX + 80, y + 356);

      y += 512;
    }

    const otherTop = recap.top5Expenses.slice(1, 4);
    if (otherTop.length > 0) {
      const listH = 138 + otherTop.length * 116;
      drawCardShell(ctx, padX, y, cardWidth, listH, 44, palette);
      ctx.font = '700 34px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      ctx.fillText('Pengeluaran Besar Lainnya', padX + 52, y + 44);

      let ty = y + 116;
      otherTop.forEach((tx, idx) => {
        roundRect(ctx, padX + 52, ty, 52, 52, 16);
        ctx.fillStyle = palette.accentPillBg;
        ctx.fill();
        ctx.font = '800 24px "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.accentPillText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${idx + 2}`, padX + 78, ty + 27);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        ctx.font = '800 28px "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.primaryText;
        const labelText = privacy.showTransactionNames ? tx.name : tx.category;
        ctx.fillText(fitTextWithEllipsis(ctx, labelText, cardWidth - 390), padX + 124, ty);

        ctx.font = '700 22px "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.secondaryText;
        ctx.fillText(`${tx.category} · ${formatDateID(tx.date, true)}`, padX + 124, ty + 38);

        ctx.textAlign = 'right';
        ctx.font = '800 28px "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.primaryText;
        ctx.fillText(
          privacy.showAmounts ? formatRupiah(tx.amount) : 'Disembunyikan',
          width - padX - 52,
          ty + 14
        );
        ctx.textAlign = 'left';

        ty += 110;
      });
    }
  } else if (cardKind === 'pattern') {
    // 4b. Spending Pattern + Clear Axis Chart + Highest/Lowest/Avg Stats + Period Comparison
    drawCardShell(ctx, padX, y, cardWidth, 640, 44, palette);
    drawCalendarMotif(ctx, width - padX - 88, y + 72, palette, 0.9);

    ctx.font = '700 34px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    const chartHeading =
      recap.trendGranularity === 'daily'
        ? 'Tren Pengeluaran Harian'
        : recap.trendGranularity === 'weekly'
        ? 'Pola Pengeluaran Mingguan'
        : 'Perkembangan Pengeluaran per Bulan';
    ctx.fillText(chartHeading, padX + 52, y + 44);

    if (recap.trendSummaryText) {
      ctx.font = '700 24px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText(recap.trendSummaryText, padX + 52, y + 96);
    }

    if (privacy.showTrendAndComparison && recap.expenseTrend.length >= 2) {
      drawCanvasTrendChart(
        ctx,
        padX + 36,
        y + 148,
        cardWidth - 72,
        320,
        recap.expenseTrend,
        recap.trendGranularity,
        privacy.showAmounts,
        palette
      );

      // Supporting pattern stats strip (Highest, Lowest, Average)
      const statY = y + 492;
      const statGap = 18;
      const statW = (cardWidth - 104 - statGap * 2) / 3;

      drawCardShell(ctx, padX + 52, statY, statW, 116, 22, palette, palette.softCardBg);
      ctx.font = '800 18px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText('TERTINGGI', padX + 70, statY + 18);
      ctx.font = '700 24px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      ctx.fillText(
        fitTextWithEllipsis(ctx, recap.highestSpendPoint?.label ?? '-', statW - 36),
        padX + 70,
        statY + 46
      );
      ctx.font = '700 20px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText(
        privacy.showAmounts && recap.highestSpendPoint
          ? formatCompactRupiahAxis(recap.highestSpendPoint.amount)
          : 'Disembunyikan',
        padX + 70,
        statY + 78
      );

      drawCardShell(ctx, padX + 52 + statW + statGap, statY, statW, 116, 22, palette, palette.softCardBg);
      ctx.font = '800 18px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText('TERENDAH', padX + 70 + statW + statGap, statY + 18);
      ctx.font = '700 24px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      ctx.fillText(
        fitTextWithEllipsis(ctx, recap.lowestSpendPoint?.label ?? '-', statW - 36),
        padX + 70 + statW + statGap,
        statY + 46
      );
      ctx.font = '700 20px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText(
        privacy.showAmounts && recap.lowestSpendPoint
          ? formatCompactRupiahAxis(recap.lowestSpendPoint.amount)
          : 'Disembunyikan',
        padX + 70 + statW + statGap,
        statY + 78
      );

      drawCardShell(
        ctx,
        padX + 52 + (statW + statGap) * 2,
        statY,
        statW,
        116,
        22,
        palette,
        palette.softCardBg
      );
      ctx.font = '800 18px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText('RATA-RATA', padX + 70 + (statW + statGap) * 2, statY + 18);
      ctx.font = '700 24px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      ctx.fillText(
        privacy.showAmounts
          ? formatCompactRupiahAxis(recap.patternAverageAmount)
          : 'Disembunyikan',
        padX + 70 + (statW + statGap) * 2,
        statY + 46
      );
      ctx.font = '700 18px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText(
        fitTextWithEllipsis(ctx, recap.patternAverageUnit, statW - 36),
        padX + 70 + (statW + statGap) * 2,
        statY + 80
      );
    } else {
      ctx.font = '700 26px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      const msg = !privacy.showTrendAndComparison
        ? 'Grafik tren disembunyikan melalui pengaturan privasi.'
        : 'Data pengeluaran belum cukup untuk menampilkan grafik tren (minimal 2 titik tanggal/bulan).';
      wrapTextLines(ctx, msg, cardWidth - 104).forEach((ln, idx) => {
        ctx.fillText(ln, padX + 52, y + 210 + idx * 40);
      });
    }

    y += 676;

    if (privacy.showTrendAndComparison && recap.previousMonthComparison) {
      const comp = recap.previousMonthComparison;
      const pct = Math.abs(comp.differencePercent);
      drawCardShell(ctx, padX, y, cardWidth, 270, 44, palette);
      ctx.font = '800 24px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText(`DIBANDING ${comp.previousPeriodLabel.toUpperCase()}`, padX + 52, y + 42);

      ctx.font = '700 52px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      const headline =
        comp.trend === 'turun'
          ? `Lebih Hemat ${pct}%`
          : comp.trend === 'naik'
          ? `Naik ${pct}%`
          : 'Stabil Sama Persis';
      ctx.fillText(headline, padX + 52, y + 92);

      if (privacy.showAmounts) {
        ctx.font = '700 26px "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.secondaryText;
        ctx.fillText(
          `${comp.previousPeriodLabel}: ${formatRupiah(comp.previousTotalExpense)}  ->  Sekarang: ${formatRupiah(
            recap.totalActualExpense
          )}`,
          padX + 52,
          y + 180
        );
      }
      y += 306;
    }

    if (recap.mostFrequentCategory) {
      drawCardShell(ctx, padX, y, cardWidth, 200, 40, palette);
      ctx.font = '800 24px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText('FREKUENSI TRANSAKSI TERTINGGI', padX + 52, y + 40);
      ctx.font = '700 40px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      ctx.fillText(
        fitTextWithEllipsis(
          ctx,
          `${recap.mostFrequentCategory.category} (${recap.mostFrequentCategory.count} kali)`,
          cardWidth - 104
        ),
        padX + 52,
        y + 94
      );
    }
  } else if (cardKind === 'insight') {
    // 5. Spending Insight Card (editorial numbered takeaway blocks)
    const items = privacy.showInsights
      ? [...recap.insights, ...recap.evaluationTips.map((t) => `Tips: ${t}`)].slice(0, 4)
      : ['Insight disembunyikan melalui pengaturan privasi.'];
    const boxH = 160 + Math.max(1, items.length) * 154;
    drawCardShell(ctx, padX, y, cardWidth, boxH, 44, palette);

    drawSparkleStar(ctx, width - padX - 88, y + 66, 20, palette.accentWarm);
    ctx.font = '700 38px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    ctx.fillText('Sorotan Kebiasaan Pengeluaran', padX + 52, y + 48);

    const stripeColors = [
      palette.accentPillBg,
      palette.accentSecondary,
      palette.accentSky,
      palette.accentCoral,
    ];

    let iy = y + 128;
    items.forEach((item, idx) => {
      roundRect(ctx, padX + 52, iy, cardWidth - 104, 134, 24);
      ctx.fillStyle = idx % 2 === 0 ? palette.softCardBg : palette.cardBg;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = palette.cardBorder;
      ctx.stroke();

      roundRect(ctx, padX + 52, iy + 18, 10, 98, 5);
      ctx.fillStyle = stripeColors[idx % stripeColors.length];
      ctx.fill();

      ctx.font = '700 26px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      const lines = wrapTextLines(ctx, item, cardWidth - 170).slice(0, 3);
      lines.forEach((ln, lineIdx) => {
        ctx.fillText(ln, padX + 84, iy + 22 + lineIdx * 34);
      });
      iy += 150;
    });
  } else if (cardKind === 'closing') {
    // 6. Closing Story Card with official tagline "Kelola dengan Sadar, Jalani dengan Tenang."
    drawCardShell(ctx, padX, y, cardWidth, 950, 48, palette);

    // Decorative confetti halo inside top half (never overlaps centered text below)
    drawConfettiCapsule(ctx, width / 2 - 180, y + 92, 26, 10, -28, palette.accentWarm);
    drawConfettiCapsule(ctx, width / 2 + 180, y + 98, 26, 10, 24, palette.accentSecondary);
    drawSparkleStar(ctx, width / 2 - 125, y + 188, 14, palette.accentCoral);
    drawSparkleStar(ctx, width / 2 + 130, y + 178, 14, palette.accentSky);

    drawWalletEmblem(ctx, width / 2, y + 144, palette, 1.55);

    ctx.textAlign = 'center';
    ctx.font = '800 23px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    ctx.fillText('BAB BARU PENGELOLAAN DANA', width / 2, y + 258);

    // Tagline wrapped across 2 clean lines with high prominence
    ctx.font = '700 54px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    const taglineLines = wrapTextLines(ctx, CLOSING_TAGLINE, cardWidth - 120).slice(0, 3);
    taglineLines.forEach((ln, idx) => {
      ctx.fillText(ln, width / 2, y + 312 + idx * 66);
    });

    const afterTaglineY = y + 322 + taglineLines.length * 66 + 26;
    ctx.font = '700 29px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    const closingBody =
      recap.topExpenseCategory
        ? `Periode ${recap.periodLabel} tercatat dengan ${recap.expenseCount} pengeluaran aktual, dipimpin pos ${recap.topExpenseCategory.category}.`
        : `Terima kasih sudah mencatat pengeluaran periode ${recap.periodLabel} di DompetSadar.`;
    wrapTextLines(ctx, closingBody, cardWidth - 140)
      .slice(0, 3)
      .forEach((ln, idx) => {
        ctx.fillText(ln, width / 2, afterTaglineY + idx * 42);
      });

    ctx.textAlign = 'left';
    drawCardShell(ctx, padX + 56, y + 690, cardWidth - 112, 186, 32, palette, palette.softCardBg);
    ctx.font = '800 23px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    ctx.fillText('RINGKASAN AMAN DIBAGIKAN', padX + 92, y + 730);
    ctx.font = '700 38px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    ctx.fillText(
      fitTextWithEllipsis(
        ctx,
        privacy.showAmounts
          ? `${formatRupiah(recap.totalActualExpense)} · ${recap.expenseCount} transaksi`
          : `${recap.expenseCount} pengeluaran · ${recap.activeSpendingDays} hari aktif`,
        cardWidth - 184
      ),
      padX + 92,
      y + 784
    );
  } else {
    // DEFAULT: Full Vertical Infographic Summary Poster
    drawCardShell(ctx, padX, y, cardWidth, 276, 44, palette);
    drawCoinStackMotif(ctx, width - padX - 88, y + 96, palette, 0.88);
    ctx.font = '800 23px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    ctx.fillText('TOTAL PENGELUARAN AKTUAL', padX + 48, y + 40);

    ctx.font = '700 70px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    ctx.fillText(
      fitTextWithEllipsis(
        ctx,
        privacy.showAmounts ? formatRupiah(recap.totalActualExpense) : 'Nominal Disembunyikan',
        cardWidth - 200
      ),
      padX + 48,
      y + 86
    );

    ctx.font = '700 26px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.secondaryText;
    const heroMeta = privacy.showAmounts
      ? `${recap.expenseCount} transaksi · ${recap.activeSpendingDays} hari aktif · rata-rata ${formatRupiah(
          recap.averageExpensePerTransaction
        )}/tx`
      : `${recap.expenseCount} transaksi tercatat pada ${recap.activeSpendingDays} hari aktif`;
    ctx.fillText(fitTextWithEllipsis(ctx, heroMeta, cardWidth - 96), padX + 48, y + 196);
    y += 308;

    const categories = recap.categoryBreakdown.slice(0, 4);
    const catCardHeight = 132 + Math.max(1, categories.length) * 92;
    drawCardShell(ctx, padX, y, cardWidth, catCardHeight, 44, palette);

    ctx.font = '700 32px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = palette.primaryText;
    ctx.fillText('Kategori Pengeluaran Terbesar', padX + 48, y + 38);

    let catY = y + 106;
    for (const cat of categories) {
      ctx.font = '800 26px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      ctx.fillText(fitTextWithEllipsis(ctx, cat.category, cardWidth - 360), padX + 48, catY);

      ctx.textAlign = 'right';
      ctx.fillStyle = palette.secondaryText;
      const rightLabel = privacy.showAmounts
        ? `${formatRupiah(cat.amount)} (${cat.percentage}%)`
        : `${cat.percentage}% (${cat.count}x)`;
      ctx.fillText(rightLabel, width - padX - 48, catY);
      ctx.textAlign = 'left';

      const barW = cardWidth - 96;
      roundRect(ctx, padX + 48, catY + 38, barW, 22, 11);
      ctx.fillStyle = palette.barTrack;
      ctx.fill();

      const fillW = Math.max(24, Math.round((cat.percentage / 100) * barW));
      roundRect(ctx, padX + 48, catY + 38, fillW, 22, 11);
      ctx.fillStyle = cat.color;
      ctx.fill();

      catY += 90;
    }
    y += catCardHeight + 30;

    if (privacy.showTrendAndComparison && (recap.expenseTrend.length >= 2 || recap.previousMonthComparison)) {
      const cardH = 270;
      drawCardShell(ctx, padX, y, cardWidth, cardH, 40, palette);

      const hasBoth = recap.expenseTrend.length >= 2 && recap.previousMonthComparison !== null;
      const trendW = hasBoth ? cardWidth * 0.54 : cardWidth - 96;

      if (recap.expenseTrend.length >= 2) {
        ctx.font = '800 22px "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.secondaryText;
        ctx.fillText(
          recap.trendGranularity === 'daily'
            ? 'TREN HARIAN'
            : recap.trendGranularity === 'weekly'
            ? 'POLA MINGGUAN'
            : 'TREN PER BULAN',
          padX + 44,
          y + 32
        );

        const pts = recap.expenseTrend.slice(-6);
        const maxAmt = Math.max(1, ...pts.map((p) => p.amount));
        let sumPeakIdx = 0;
        pts.forEach((p, i) => {
          if (p.amount > pts[sumPeakIdx].amount) sumPeakIdx = i;
        });
        const colW = (trendW - 20) / pts.length;
        pts.forEach((pt, idx) => {
          const bx = padX + 44 + idx * colW + 6;
          const bw = Math.max(18, colW - 14);
          const bh = Math.max(18, Math.round((pt.amount / maxAmt) * 112));
          roundRect(ctx, bx, y + 198 - bh, bw, bh, 8);
          ctx.fillStyle = idx === sumPeakIdx ? palette.accentWarm : palette.accentSecondary;
          ctx.fill();

          ctx.font = '700 17px "Nunito", system-ui, sans-serif';
          ctx.fillStyle = palette.secondaryText;
          ctx.textAlign = 'center';
          ctx.fillText(fitTextWithEllipsis(ctx, pt.label, colW), bx + bw / 2, y + 210);
          ctx.textAlign = 'left';
        });
      }

      if (recap.previousMonthComparison) {
        const comp = recap.previousMonthComparison;
        const rx = hasBoth ? padX + trendW + 44 : padX + 44;
        const rw = hasBoth ? cardWidth - trendW - 88 : cardWidth - 88;
        const pct = Math.abs(comp.differencePercent);

        ctx.font = '800 22px "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.secondaryText;
        ctx.fillText(fitTextWithEllipsis(ctx, `VS ${comp.previousPeriodLabel.toUpperCase()}`, rw), rx, y + 32);

        ctx.font = '700 40px "Fredoka", "Nunito", system-ui, sans-serif';
        ctx.fillStyle = palette.primaryText;
        const compHead =
          comp.trend === 'turun'
            ? `Hemat ${pct}%`
            : comp.trend === 'naik'
            ? `Naik ${pct}%`
            : 'Stabil 0%';
        ctx.fillText(compHead, rx, y + 86);

        if (privacy.showAmounts) {
          ctx.font = '700 24px "Nunito", system-ui, sans-serif';
          ctx.fillStyle = palette.secondaryText;
          ctx.fillText(
            `${comp.differenceAmount >= 0 ? '+' : '-'}${formatRupiah(
              Math.abs(comp.differenceAmount)
            )}`,
            rx,
            y + 152
          );
        }
      }

      y += cardH + 30;
    }

    if (privacy.showInsights && recap.insights.length > 0 && y < 1490) {
      const insightText = recap.insights[0];
      ctx.font = '700 26px "Nunito", system-ui, sans-serif';
      const lines = wrapTextLines(ctx, insightText, cardWidth - 96).slice(0, 3);
      const boxH = 88 + lines.length * 38;
      drawCardShell(ctx, padX, y, cardWidth, boxH, 36, palette);

      ctx.font = '800 22px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.secondaryText;
      ctx.fillText('INSIGHT PENGELUARAN', padX + 48, y + 30);

      ctx.font = '700 26px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = palette.primaryText;
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, padX + 48, y + 72 + idx * 36);
      });
    }
  }

  // Bottom area intentionally kept clean without DompetSadar / My Spending Wrapped footer text or replacement logo.

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Gagal menghasilkan gambar PNG.'));
      },
      'image/png',
      1.0
    );
  });

  const safePeriod = recap.periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const suffix = cardKind === 'summary' ? '' : `-${cardKind}`;
  return {
    blob,
    filename: `dompetsadar-my-spending-wrapped-${safePeriod}${suffix}.png`,
  };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
