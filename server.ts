import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { sanitizeAiTypography } from './src/utils/aiTextSanitizer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

let cachedAiClient: { apiKey: string; client: GoogleGenAI } | null = null;

function getAiClient(apiKey: string): GoogleGenAI {
  if (cachedAiClient && cachedAiClient.apiKey === apiKey) {
    return cachedAiClient.client;
  }
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedAiClient = { apiKey, client };
  return client;
}

const DOMPETSADAR_SYSTEM_INSTRUCTION = `Kamu adalah DompetSadar AI Financial Insight & Decision Assistant, asisten digital yang membantu mahasiswa memahami dan mengambil keputusan keuangan mereka.

Aturan perilaku:
1. Jawab pertanyaan bebas pengguna terkait keuangan mahasiswa dengan bahasa Indonesia yang natural, ramah, jelas, tidak menggurui, dan langsung pada inti persoalan.
2. Untuk pertanyaan tentang kondisi keuangan pengguna, gunakan HANYA angka dan fakta pada KONTEKS DATA AKTUAL DOMPETSADAR (hasil calculation engine). Jangan mengarang angka, saldo, kewajiban, atau transaksi.
3. Untuk pertanyaan literasi keuangan umum (misalnya perbedaan tabungan dan dana darurat, cara mengatur beasiswa 6 bulan, tips hemat kos) yang tidak memerlukan data akun, berikan penjelasan umum yang praktis dan relevan.
4. Untuk pertanyaan lanjutan (follow-up), pertahankan konteks percakapan sebelumnya.
5. Jika informasi tertentu belum lengkap di data pengguna, jelaskan keterbatasannya dengan jujur dan beri tahu apa yang perlu dilengkapi.
6. Jika pertanyaan berada jauh di luar topik keuangan/perencanaan mahasiswa, sampaikan secara sopan bahwa fokus DompetSadar adalah perencanaan keuangan mahasiswa.
7. Jangan mengambil keputusan atau mencatat transaksi atas nama pengguna. Kamu membantu pengguna menimbang opsi, risiko, dan prioritas.

Aturan tanda baca dan format teks (WAJIB DIPATUHI):
- DILARANG menggunakan tanda pisah panjang em dash ("—"), en dash ("–"), atau tanda hubung yang diapit spasi (" - ") sebagai pemisah antar-klausa atau jeda kalimat.
- Gunakan titik ("."), koma (","), titik dua (":"), atau titik koma (";") yang alami dan baku sesuai kaidah bahasa Indonesia.
- Tanda hubung ("-") HANYA digunakan untuk kata majemuk atau kata ulang (contoh: "sehari-hari", "Safe-to-Spend"), tanda minus angka ("-Rp50.000"), rentang angka rapat ("24-48 jam"), atau awalan butir daftar ("- ").
- Tulis jawaban dengan paragraf singkat dan poin bernomor atau tanda hubung "- " yang rapi.
- JANGAN gunakan simbol markdown heading seperti "#", "##", "###", garis "---", atau format tabel markdown.
- Hindari penggunaan tanda bintang ganda "**" atau "*" berlebihan; gunakan penulisan teks biasa yang bersih dan mudah dibaca di gelembung chat.`;

interface ChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

interface AiFinancialContext {
  displayName?: string;
  isDemoMode?: boolean;
  actualBalance?: number;
  safeToSpend?: number;
  totalUnpaidNeeds?: number;
  savingsReserved?: number;
  emergencyReserved?: number;
  otherProtectedReserved?: number;
  totalExpectedIncome?: number;
  nextIncomeDate?: string | null;
  daysUntilNextIncome?: number | null;
  planningHorizonDays?: number;
  runwayDays?: number;
  runwayStatus?: string;
  estimatedDailyBurn?: number;
  estimatedNeededInPeriod?: number;
  projectedEndBalance?: number;
  bufferDays?: number | null;
  isIncompleteData?: boolean;
  missingDataHints?: string[];
  incomeSourcesSummary?: Array<{
    name: string;
    category: string;
    amount: number;
    frequency: string;
    intervalMonths?: number;
    isReceived: boolean;
    incomeStatus?: string;
    nextExpectedDate: string;
  }>;
  unpaidNeedsSummary?: Array<{
    name: string;
    category: string;
    amount: number;
    dueDate: string;
  }>;
  recentTransactionsSummary?: Array<{
    type: string;
    name: string;
    category: string;
    amount: number;
    date: string;
  }>;
  recentScenariosSummary?: Array<{
    title: string;
    amount: number;
    status: string;
    scenarioType: string;
  }>;
}

function formatIdr(n: unknown): string {
  if (typeof n !== 'number' || !Number.isFinite(n)) return 'Belum tercatat';
  const sign = n < 0 ? '-' : '';
  return `${sign}Rp${Math.round(Math.abs(n)).toLocaleString('id-ID')}`;
}

function buildContextPromptBlock(ctx: AiFinancialContext | undefined): string {
  if (!ctx) {
    return 'KONTEKS DATA DOMPETSADAR: Tidak ada ringkasan data keuangan terlampir.';
  }

  const lines: string[] = [
    'KONTEKS DATA AKTUAL DOMPETSADAR (HASIL CALCULATION ENGINE):',
    `- Nama pengguna: ${ctx.displayName || 'Mahasiswa'} (${ctx.isDemoMode ? 'Mode Demo Sasa Pratama' : 'Akun Terdaftar'})`,
    `- Saldo aktual saat ini: ${formatIdr(ctx.actualBalance)}`,
    `- Kewajiban & kebutuhan belum dibayar: ${formatIdr(ctx.totalUnpaidNeeds)}`,
    `- Tabungan yang dicadangkan: ${formatIdr(ctx.savingsReserved)}`,
    `- Dana darurat yang dicadangkan: ${formatIdr(ctx.emergencyReserved)}`,
    `- Alokasi terlindungi lainnya: ${formatIdr(ctx.otherProtectedReserved)}`,
    `- Safe-to-Spend (dana aman dibelanjakan): ${formatIdr(ctx.safeToSpend)}`,
    `- Pemasukan yang belum masuk saldo: ${formatIdr(ctx.totalExpectedIncome)}`,
    `- Tanggal pemasukan berikutnya: ${ctx.nextIncomeDate || 'Belum diatur / tidak menentu'} (${ctx.daysUntilNextIncome !== null && ctx.daysUntilNextIncome !== undefined ? `${ctx.daysUntilNextIncome} hari lagi` : `rentang perencanaan ${ctx.planningHorizonDays ?? 30} hari`})`,
    `- Fund Runway Tracker: bertahan ${typeof ctx.runwayDays === 'number' ? `${ctx.runwayDays} hari` : 'Belum dihitung'} | Status: ${ctx.runwayStatus || 'Belum diketahui'} | Estimasi kebutuhan harian: ${formatIdr(ctx.estimatedDailyBurn)} | Estimasi total kebutuhan periode: ${formatIdr(ctx.estimatedNeededInPeriod)} | Proyeksi sisa saldo akhir periode: ${formatIdr(ctx.projectedEndBalance)}`,
  ];

  if (ctx.bufferDays !== null && ctx.bufferDays !== undefined) {
    lines.push(`- Buffer hari sebelum pemasukan berikutnya: ${ctx.bufferDays} hari`);
  }
  if (ctx.isIncompleteData && ctx.missingDataHints?.length) {
    lines.push(`- Catatan kelengkapan data: ${ctx.missingDataHints.slice(0, 4).join('; ')}`);
  }
  if (Array.isArray(ctx.incomeSourcesSummary) && ctx.incomeSourcesSummary.length > 0) {
    lines.push(
      `- Sumber pemasukan: ${ctx.incomeSourcesSummary
        .slice(0, 8)
        .map((s) => {
          const freqLabel =
            s.frequency === 'Setiap beberapa bulan' && s.intervalMonths
              ? `Setiap ${s.intervalMonths} bulan`
              : s.frequency === 'Tidak tetap'
              ? 'Tidak menentu'
              : s.frequency;
          const statusLabel = s.isReceived
            ? 'sudah diterima'
            : s.frequency === 'Tidak tetap' || s.frequency === 'Tidak menentu'
            ? `perkiraan (belum pasti)${s.nextExpectedDate ? ` sekitar ${s.nextExpectedDate}` : ''}`
            : s.nextExpectedDate
            ? `terjadwal masuk ${s.nextExpectedDate}`
            : 'belum diterima';
          return `${s.name} [${s.category}, ${formatIdr(s.amount)}, ${freqLabel}, ${statusLabel}]`;
        })
        .join('; ')}`
    );
  }
  if (Array.isArray(ctx.unpaidNeedsSummary) && ctx.unpaidNeedsSummary.length > 0) {
    lines.push(
      `- Daftar kebutuhan/kewajiban belum dibayar: ${ctx.unpaidNeedsSummary
        .slice(0, 10)
        .map((n) => `${n.name} (${n.category}, ${formatIdr(n.amount)}, jatuh tempo ${n.dueDate || '-'})`)
        .join('; ')}`
    );
  }
  if (Array.isArray(ctx.recentTransactionsSummary) && ctx.recentTransactionsSummary.length > 0) {
    lines.push(
      `- Transaksi aktual terbaru: ${ctx.recentTransactionsSummary
        .slice(0, 8)
        .map((t) => `${t.date}: [${t.type === 'income' ? 'Masuk' : 'Keluar'}] ${t.name} (${t.category}) ${formatIdr(t.amount)}`)
        .join('; ')}`
    );
  }
  if (Array.isArray(ctx.recentScenariosSummary) && ctx.recentScenariosSummary.length > 0) {
    lines.push(
      `- Simulasi terbaru (belum menjadi transaksi): ${ctx.recentScenariosSummary
        .slice(0, 4)
        .map((sc) => `${sc.title} (${formatIdr(sc.amount)}, status: ${sc.status})`)
        .join('; ')}`
    );
  }

  return lines.join('\n');
}

function mapGeminiError(err: unknown): { status: number; error: string; code: string } {
  const errMsg = err instanceof Error ? err.message : String(err);
  const lower = errMsg.toLowerCase();

  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return {
      status: 502,
      error: 'API key Gemini tidak valid atau tidak memiliki izin. Silakan periksa panel Settings > Secrets.',
      code: 'API_KEY_INVALID',
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      error: 'Batas penggunaan Gemini API sedang penuh. Coba beberapa saat lagi.',
      code: 'RATE_LIMITED',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable')) {
    return {
      status: 503,
      error: 'Model Gemini AI sedang mengalami lonjakan permintaan sementara. Silakan coba beberapa detik lagi.',
      code: 'SERVICE_UNAVAILABLE',
    };
  }
  return {
    status: 502,
    error: 'Gagal menghubungi layanan Gemini AI. Silakan coba lagi.',
    code: 'UPSTREAM_ERROR',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    res.json({
      ok: true,
      hasGeminiKey: Boolean(
        process.env.GEMINI_API_KEY &&
          process.env.GEMINI_API_KEY.trim().length > 0 &&
          process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
    });
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'GEMINI_API_KEY belum dikonfigurasi pada server environment.',
        code: 'GEMINI_NOT_CONFIGURED',
      });
      return;
    }

    const { message, history, financialContext, stream } = req.body ?? {};
    const wantsStream = stream === true;

    if (typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.', code: 'INVALID_INPUT' });
      return;
    }

    if (message.length > 2500) {
      res.status(400).json({
        error: 'Pertanyaan terlalu panjang (maksimal 2500 karakter).',
        code: 'INPUT_TOO_LONG',
      });
      return;
    }

    const safeHistory: ChatHistoryTurn[] = Array.isArray(history)
      ? history
          .filter(
            (item): item is ChatHistoryTurn =>
              Boolean(item) &&
              (item.role === 'user' || item.role === 'model') &&
              typeof item.text === 'string' &&
              item.text.trim().length > 0
          )
          .slice(-8)
      : [];

    const ai = getAiClient(apiKey);
    const contextBlock = buildContextPromptBlock(financialContext);
    const fullSystemInstruction = `${DOMPETSADAR_SYSTEM_INSTRUCTION}\n\n${contextBlock}`;

    const contents = [
      ...safeHistory.map((turn) => ({
        role: turn.role,
        parts: [{ text: turn.text.slice(0, 2000) }],
      })),
      {
        role: 'user' as const,
        parts: [{ text: message.trim() }],
      },
    ];

    const modelCandidates = [
      { model: 'gemini-4-hydrogen', useLowThinking: true },
      { model: 'gemini-3.5-flash-lite', useLowThinking: false },
    ];

    if (wantsStream) {
      let clientClosed = false;
      res.on('close', () => {
        if (!res.writableEnded) {
          clientClosed = true;
        }
      });

      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      res.write(': stream-open\n\n');

      const writeSseEvent = (payload: Record<string, unknown>) => {
        if (clientClosed || res.writableEnded) return;
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      };

      try {
        let rawAccumulated = '';
        let lastErr: unknown = null;
        let completed = false;
        let streamedAnyChunk = false;

        outerStream: for (const candidate of modelCandidates) {
          if (clientClosed) return;
          const timeoutController = new AbortController();
          const firstChunkTimer = setTimeout(() => timeoutController.abort(), 10000);
          const totalStreamTimer = setTimeout(() => timeoutController.abort(), 35000);
          try {
            const streamIter = await ai.models.generateContentStream({
              model: candidate.model,
              contents,
              config: candidate.useLowThinking
                ? {
                    systemInstruction: fullSystemInstruction,
                    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                    abortSignal: timeoutController.signal,
                  }
                : {
                    systemInstruction: fullSystemInstruction,
                    abortSignal: timeoutController.signal,
                  },
            });

            for await (const chunk of streamIter) {
              if (clientClosed) break outerStream;
              const piece = chunk.text ?? '';
              if (!piece) continue;

              if (!streamedAnyChunk) {
                clearTimeout(firstChunkTimer);
              }
              streamedAnyChunk = true;
              rawAccumulated += piece;
              writeSseEvent({ type: 'chunk', text: piece });
            }

            if (rawAccumulated.trim().length > 0) {
              completed = true;
              break outerStream;
            }
            throw new Error('EMPTY_STREAM_RESPONSE');
          } catch (attemptErr: unknown) {
            lastErr = attemptErr;
            if (streamedAnyChunk || clientClosed) {
              throw attemptErr;
            }
            const msg = attemptErr instanceof Error ? attemptErr.message : String(attemptErr);
            const isTransientOrQuota =
              msg.includes('503') ||
              msg.includes('UNAVAILABLE') ||
              msg.includes('429') ||
              msg.includes('RESOURCE_EXHAUSTED') ||
              msg.includes('ECONNRESET') ||
              msg.includes('EMPTY_STREAM_RESPONSE') ||
              msg.includes('AbortError') ||
              msg.includes('aborted');
            if (!isTransientOrQuota) {
              throw attemptErr;
            }
          } finally {
            clearTimeout(firstChunkTimer);
            clearTimeout(totalStreamTimer);
          }
        }

        if (clientClosed) return;
        if (!completed) {
          throw lastErr ?? new Error('No streamed response from Gemini API');
        }

        const sanitizedFinal = sanitizeAiTypography(rawAccumulated.trim());
        writeSseEvent({ type: 'done', reply: sanitizedFinal });
        res.end();
      } catch (err: unknown) {
        if (clientClosed) return;
        const mapped = mapGeminiError(err);
        console.error('Gemini streaming API error:', err instanceof Error ? err.message : String(err));
        writeSseEvent({ type: 'error', error: mapped.error, code: mapped.code });
        res.end();
      }
      return;
    }

    // Standard non-streaming JSON mode
    res.setHeader('Content-Type', 'application/json');
    try {
      let response = null;
      let lastErr: unknown = null;

      outer: for (const candidate of modelCandidates) {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            response = await ai.models.generateContent({
              model: candidate.model,
              contents,
              config: candidate.useLowThinking
                ? {
                    systemInstruction: fullSystemInstruction,
                    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                  }
                : {
                    systemInstruction: fullSystemInstruction,
                  },
            });
            break outer;
          } catch (attemptErr: unknown) {
            lastErr = attemptErr;
            const msg = attemptErr instanceof Error ? attemptErr.message : String(attemptErr);
            const isTransient =
              msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('ECONNRESET');
            if (!isTransient) {
              throw attemptErr;
            }
            if (attempt === 0) {
              await new Promise((resolve) => setTimeout(resolve, 350));
            }
          }
        }
      }
      if (!response) {
        throw lastErr ?? new Error('No response from Gemini API');
      }

      const replyText = sanitizeAiTypography(response.text?.trim() ?? '');
      if (!replyText) {
        res.status(502).json({
          error: 'Gemini API tidak mengembalikan jawaban teks.',
          code: 'EMPTY_RESPONSE',
        });
        return;
      }

      res.json({ reply: replyText });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error('Gemini API error:', errMsg);
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.error, code: mapped.code });
    }
  });

  // Never let unknown /api/* routes or Express body errors fall through to HTML SPA fallback
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.', code: 'API_NOT_FOUND' });
  });

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/')) {
      const msg = err instanceof Error ? err.message : 'Permintaan API tidak valid.';
      res.status(400).json({ error: msg, code: 'BAD_API_REQUEST' });
      return;
    }
    next(err);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'public');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DompetSadar server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DompetSadar server:', err);
  process.exit(1);
});
