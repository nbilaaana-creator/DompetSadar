import type {
  ChatMessage,
  FinancialSnapshot,
  FinancialState,
  FundRunwayProjection,
} from '../types/finance';
import { sanitizeAiTypography } from '../utils/aiTextSanitizer';

export interface AiChatResponse {
  reply?: string;
  error?: string;
  code?: string;
}

export function buildSafeAiContext(
  state: FinancialState,
  snapshot: FinancialSnapshot,
  runway: FundRunwayProjection,
  isDemoMode: boolean
) {
  return {
    displayName: state.account.displayName,
    isDemoMode,
    actualBalance: snapshot.actualBalance,
    safeToSpend: snapshot.safeToSpend,
    totalUnpaidNeeds: snapshot.totalUnpaidNeeds,
    savingsReserved: snapshot.savingsReserved,
    emergencyReserved: snapshot.emergencyReserved,
    otherProtectedReserved: snapshot.otherProtectedReserved,
    totalExpectedIncome: snapshot.totalExpectedIncome,
    nextIncomeDate: runway.nextIncomeDate,
    daysUntilNextIncome: runway.daysUntilNextIncome,
    planningHorizonDays: runway.planningHorizonDays,
    runwayDays: runway.runwayDays,
    runwayStatus: runway.status,
    estimatedDailyBurn: runway.estimatedDailyBurn,
    estimatedNeededInPeriod: runway.estimatedNeededInPeriod,
    projectedEndBalance: runway.projectedEndBalance,
    bufferDays: runway.bufferDays,
    isIncompleteData: runway.isIncompleteData,
    missingDataHints: runway.missingDataHints.slice(0, 4),
    incomeSourcesSummary: state.incomeSources.slice(0, 8).map((s) => ({
      name: s.name,
      category: s.category,
      amount: s.amount,
      frequency: s.frequency,
      intervalMonths: s.intervalMonths,
      isReceived: s.isReceived,
      incomeStatus:
        s.incomeStatus ??
        (s.isReceived
          ? 'received'
          : s.frequency === 'Tidak menentu' || s.frequency === 'Tidak tetap'
          ? 'estimated'
          : 'scheduled'),
      nextExpectedDate: s.nextExpectedDate,
    })),
    unpaidNeedsSummary: state.plannedNeeds
      .filter((n) => n.status === 'unpaid')
      .slice(0, 10)
      .map((n) => ({
        name: n.name,
        category: n.category,
        amount: n.amount,
        dueDate: n.dueDate,
      })),
    recentTransactionsSummary: [...state.transactions]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8)
      .map((t) => ({
        type: t.type,
        name: t.name,
        category: t.category,
        amount: t.amount,
        date: t.date,
      })),
    recentScenariosSummary: state.scenarios.slice(0, 4).map((sc) => ({
      title: sc.title,
      amount: sc.amount,
      status: sc.status,
      scenarioType: sc.scenarioType,
    })),
  };
}

function trimHistoryPayload(history: ChatMessage[]) {
  return history
    .filter((m) => !m.error && m.text.trim().length > 0)
    .slice(-8)
    .map((m) => ({ role: m.role, text: m.text.slice(0, 2000) }));
}

function isHtmlPayload(contentType: string, trimmedBody: string): boolean {
  return (
    trimmedBody.startsWith('<!DOCTYPE') ||
    trimmedBody.startsWith('<!doctype') ||
    trimmedBody.startsWith('<html') ||
    (!contentType.includes('application/json') &&
      !contentType.includes('text/event-stream') &&
      trimmedBody.startsWith('<'))
  );
}

export async function sendAiChatMessage(params: {
  message: string;
  history: ChatMessage[];
  state: FinancialState;
  snapshot: FinancialSnapshot;
  runway: FundRunwayProjection;
  isDemoMode: boolean;
  signal?: AbortSignal;
}): Promise<{ reply: string }> {
  const { message, history, state, snapshot, runway, isDemoMode, signal } = params;
  const financialContext = buildSafeAiContext(state, snapshot, runway, isDemoMode);

  let response: Response;
  try {
    response = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal,
      body: JSON.stringify({
        message,
        history: trimHistoryPayload(history),
        financialContext,
        stream: false,
      }),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error('Tidak dapat menjangkau server AI. Periksa koneksi internetmu lalu coba lagi.');
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const rawBody = await response.text();
  const trimmed = rawBody.trim();

  if (isHtmlPayload(contentType, trimmed)) {
    throw new Error(
      'Endpoint backend AI mengembalikan halaman HTML, bukan JSON. Pastikan server backend Express DompetSadar berjalan dan meneruskan rute /api/ai/chat.'
    );
  }

  let data: AiChatResponse = {};
  if (trimmed.length > 0) {
    try {
      data = JSON.parse(trimmed) as AiChatResponse;
    } catch {
      throw new Error(
        `Respons server AI tidak berformat JSON yang valid (HTTP ${response.status}).`
      );
    }
  }

  if (!response.ok || !data.reply) {
    throw new Error(
      data.error || `Gagal menghubungi DompetSadar AI (kode status ${response.status}).`
    );
  }

  return { reply: sanitizeAiTypography(data.reply) };
}

export async function streamAiChatMessage(params: {
  message: string;
  history: ChatMessage[];
  state: FinancialState;
  snapshot: FinancialSnapshot;
  runway: FundRunwayProjection;
  isDemoMode: boolean;
  onChunk: (partialSanitizedText: string) => void;
  signal?: AbortSignal;
}): Promise<{ reply: string }> {
  const { message, history, state, snapshot, runway, isDemoMode, onChunk, signal } = params;
  const financialContext = buildSafeAiContext(state, snapshot, runway, isDemoMode);

  let response: Response;
  try {
    response = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream, application/json',
      },
      signal,
      body: JSON.stringify({
        message,
        history: trimHistoryPayload(history),
        financialContext,
        stream: true,
      }),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error('Tidak dapat menjangkau server AI. Periksa koneksi internetmu lalu coba lagi.');
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();

  // Handle standard JSON responses (errors or fallback JSON responses)
  if (!contentType.includes('text/event-stream')) {
    const rawBody = await response.text();
    const trimmed = rawBody.trim();

    if (isHtmlPayload(contentType, trimmed)) {
      throw new Error(
        'Endpoint backend AI mengembalikan halaman HTML, bukan JSON/SSE. Pastikan server backend Express DompetSadar berjalan.'
      );
    }

    let data: AiChatResponse = {};
    if (trimmed.length > 0) {
      try {
        data = JSON.parse(trimmed) as AiChatResponse;
      } catch {
        throw new Error(
          `Respons server AI tidak valid (HTTP ${response.status}).`
        );
      }
    }

    if (!response.ok || !data.reply) {
      throw new Error(
        data.error || `Gagal menghubungi DompetSadar AI (kode status ${response.status}).`
      );
    }

    const sanitized = sanitizeAiTypography(data.reply);
    onChunk(sanitized);
    return { reply: sanitized };
  }

  if (!response.body) {
    throw new Error('Browser tidak mendukung streaming respons AI.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let rawAccumulated = '';
  let finalReply = '';
  let streamError: string | null = null;

  const processEventBlock = (block: string) => {
    const lines = block.split(/\r?\n/);
    const dataLines = lines
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim());
    if (dataLines.length === 0) return;

    const payloadRaw = dataLines.join('\n');
    try {
      const event = JSON.parse(payloadRaw) as {
        type?: 'chunk' | 'done' | 'error';
        text?: string;
        reply?: string;
        error?: string;
      };
      if (event.type === 'chunk' && typeof event.text === 'string') {
        rawAccumulated += event.text;
        onChunk(sanitizeAiTypography(rawAccumulated));
      } else if (event.type === 'done') {
        const resolved = event.reply && event.reply.trim().length > 0 ? event.reply : rawAccumulated;
        finalReply = sanitizeAiTypography(resolved.trim());
      } else if (event.type === 'error') {
        streamError = event.error || 'Terjadi gangguan saat menerima respons AI.';
      }
    } catch {
      // Ignore malformed SSE keepalive frames
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      const tail = decoder.decode();
      if (tail) buffer += tail;
      break;
    }
    buffer += decoder.decode(value, { stream: true });

    let sepIdx = buffer.indexOf('\n\n');
    while (sepIdx !== -1) {
      const eventBlock = buffer.slice(0, sepIdx).trim();
      buffer = buffer.slice(sepIdx + 2);
      if (eventBlock) {
        processEventBlock(eventBlock);
        if (streamError) {
          await reader.cancel().catch(() => {});
          throw new Error(streamError);
        }
      }
      sepIdx = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) {
    processEventBlock(buffer.trim());
    if (streamError) {
      throw new Error(streamError);
    }
  }

  const resolvedFinal = finalReply || sanitizeAiTypography(rawAccumulated.trim());
  if (!resolvedFinal) {
    throw new Error('DompetSadar AI tidak mengembalikan jawaban teks.');
  }

  return { reply: resolvedFinal };
}
