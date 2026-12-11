import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit2,
  PlusCircle,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { DompetMascot } from '../components/DompetMascot';
import { streamAiChatMessage } from '../services/aiService';
import { loadChatHistory, saveChatHistory } from '../services/storageService';
import type {
  ChatMessage,
  FinancialSnapshot,
  FinancialState,
  FundRunwayProjection,
} from '../types/finance';
import { formatRupiah, generateId } from '../utils/formatters';

interface InsightPageProps {
  state: FinancialState;
  snapshot: FinancialSnapshot;
  runway: FundRunwayProjection;
  isDemoMode: boolean;
}

const STARTER_PROMPTS = [
  'Apakah uang saya cukup sampai pemasukan berikutnya?',
  'Mengapa Safe-to-Spend saya bernilai seperti ini?',
  'Apa perbedaan tabungan dan dana darurat?',
  'Apa yang harus aku prioritaskan bulan ini?',
  'Bagaimana cara membagi uang beasiswa untuk enam bulan?',
  'Bagaimana jika pemasukan berikutnya terlambat dua minggu?',
];

function renderCleanParagraphLine(line: string, lineKey: string): React.ReactNode {
  const cleaned = line
    .replace(/^#{1,6}\s+/, '')
    .replace(/`([^`]+)`/g, '$1');

  const parts: React.ReactNode[] = [];
  const boldRegex = /\*\*([^*]+)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = boldRegex.exec(cleaned);
  let partIdx = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      parts.push(cleaned.slice(lastIndex, match.index));
    }
    parts.push(
      <strong key={`${lineKey}-b-${partIdx++}`} className="font-extrabold">
        {match[1]}
      </strong>
    );
    lastIndex = boldRegex.lastIndex;
    match = boldRegex.exec(cleaned);
  }

  if (lastIndex < cleaned.length) {
    parts.push(cleaned.slice(lastIndex));
  }

  return parts.length > 0 ? parts : cleaned;
}

function renderFormattedAiMessage(text: string): React.ReactNode {
  const rawLines = text.split(/\r?\n/);
  const filteredLines = rawLines.filter((line) => !/^\s*[-*_—–]{3,}\s*$/.test(line));

  return (
    <div className="space-y-1.5">
      {filteredLines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={`sp-${idx}`} className="h-1" />;
        }
        return (
          <p key={`ln-${idx}`} className="leading-relaxed break-words">
            {renderCleanParagraphLine(line, `ln-${idx}`)}
          </p>
        );
      })}
    </div>
  );
}

export const InsightPage: React.FC<InsightPageProps> = ({
  state,
  snapshot,
  runway,
  isDemoMode,
}) => {
  const chatScopeId = `${state.account.ownerId || 'guest'}${isDemoMode ? '_demo' : ''}`;
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatHistory(chatScopeId));
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const activeScopeRef = useRef(chatScopeId);
  const sendingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (activeScopeRef.current !== chatScopeId) {
      abortControllerRef.current?.abort();
      sendingRef.current = false;
      setLoading(false);
      setStreamingMsgId(null);
      activeScopeRef.current = chatScopeId;
      setMessages(loadChatHistory(chatScopeId));
      setEditingMessageId(null);
      setEditingText('');
      setLastFailedPrompt(null);
    }
  }, [chatScopeId]);

  useEffect(() => {
    const completedOnly = streamingMsgId
      ? messages.filter((m) => m.id !== streamingMsgId)
      : messages;
    saveChatHistory(chatScopeId, completedOnly);
  }, [chatScopeId, messages, streamingMsgId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: streamingMsgId ? 'auto' : 'smooth' });
  }, [messages, loading, streamingMsgId]);

  const executeAiRequest = async (
    textToSend: string,
    historyBeforeSend: ChatMessage[],
    baseMessagesToShow: ChatMessage[]
  ) => {
    if (sendingRef.current) return;
    sendingRef.current = true;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const placeholderId = generateId('msg');
    setLoading(true);
    setStreamingMsgId(null);
    setLastFailedPrompt(null);

    let hasReceivedChunk = false;

    try {
      const { reply } = await streamAiChatMessage({
        message: textToSend,
        history: historyBeforeSend,
        state,
        snapshot,
        runway,
        isDemoMode,
        signal: controller.signal,
        onChunk: (partialText) => {
          if (!partialText) return;
          if (!hasReceivedChunk) {
            hasReceivedChunk = true;
            setStreamingMsgId(placeholderId);
          }
          const streamingBubble: ChatMessage = {
            id: placeholderId,
            role: 'model',
            text: partialText,
            timestamp: new Date().toISOString(),
          };
          setMessages([...baseMessagesToShow, streamingBubble]);
        },
      });

      const finalModelMsg: ChatMessage = {
        id: placeholderId,
        role: 'model',
        text: reply,
        timestamp: new Date().toISOString(),
      };
      setMessages([...baseMessagesToShow, finalModelMsg]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const errText =
        err instanceof Error
          ? err.message
          : 'Layanan DompetSadar AI sementara tidak dapat diakses.';
      setLastFailedPrompt(textToSend);
      setMessages([
        ...baseMessagesToShow,
        {
          id: generateId('msg'),
          role: 'model',
          text: `${errText} Silakan coba lagi atau periksa konfigurasi GEMINI_API_KEY di Settings > Secrets.`,
          timestamp: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      sendingRef.current = false;
      setStreamingMsgId(null);
      setLoading(false);
    }
  };

  const sendQuestion = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading || sendingRef.current) return;

    const userMsg: ChatMessage = {
      id: generateId('msg'),
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };

    const historyBeforeSend = [...messages];
    const nextMessages = [...historyBeforeSend, userMsg];
    setMessages(nextMessages);
    setInput('');
    setEditingMessageId(null);

    await executeAiRequest(trimmed, historyBeforeSend, nextMessages);
  };

  const handleRetryFailed = async () => {
    if (!lastFailedPrompt || loading || sendingRef.current) return;
    const lastMsg = messages[messages.length - 1];
    const cleaned = lastMsg?.error ? messages.slice(0, -1) : [...messages];
    const lastUserIdx = cleaned.length - 1;
    const historyBefore = lastUserIdx >= 0 ? cleaned.slice(0, lastUserIdx) : [];
    setMessages(cleaned);
    await executeAiRequest(lastFailedPrompt, historyBefore, cleaned);
  };

  const handleStartEdit = (msg: ChatMessage) => {
    if (loading || sendingRef.current) return;
    setEditingMessageId(msg.id);
    setEditingText(msg.text);
  };

  const handleCancelEdit = () => {
    setEditingMessageId(null);
    setEditingText('');
  };

  const handleSaveEditAndResend = async (msgId: string) => {
    const trimmed = editingText.trim();
    if (!trimmed || loading || sendingRef.current) return;
    const targetIdx = messages.findIndex((m) => m.id === msgId);
    if (targetIdx === -1) return;

    const historyBefore = messages.slice(0, targetIdx);
    const updatedUserMsg: ChatMessage = {
      ...messages[targetIdx],
      text: trimmed,
      edited: true,
      timestamp: new Date().toISOString(),
    };
    const truncatedConversation = [...historyBefore, updatedUserMsg];

    setMessages(truncatedConversation);
    setEditingMessageId(null);
    setEditingText('');

    await executeAiRequest(trimmed, historyBefore, truncatedConversation);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleNewChat = () => {
    abortControllerRef.current?.abort();
    sendingRef.current = false;
    setLoading(false);
    setStreamingMsgId(null);
    setMessages([]);
    setLastFailedPrompt(null);
    setInput('');
    setEditingMessageId(null);
    setEditingText('');
    saveChatHistory(chatScopeId, []);
  };

  return (
    <div className="space-y-5 animate-fade-slide-up">
      {/* Header & Live Calculation Context Strip */}
      <section className="rounded-[2rem] bg-gradient-to-r from-[#F4EEFC] via-[#E9F8F1] to-[#FEF8E2] border border-[#E5DFF2] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <DompetMascot mood={loading ? 'thinking' : 'happy'} size={74} showCoins={false} />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#302B3A]">
                AI Financial Insight &amp; Decision Assistant
              </h1>
              <p className="text-sm text-[#5A5568] mt-0.5">
                Tanyakan apa saja soal keuangan mahasiswa dengan bahasa natural. Jawaban didasarkan
                pada hasil perhitungan aktual DompetSadar.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-[#D8C8F4] hover:bg-[#F4EEFC] text-xs font-extrabold text-[#5C4591] shrink-0 self-start sm:self-center"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Percakapan Baru</span>
          </button>
        </div>

        <div className="mt-4 pt-3 border-t border-[#302B3A]/10 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-bold text-[#5A5568] tabular-nums">
          <span>Saldo: {formatRupiah(snapshot.actualBalance)}</span>
          <span>·</span>
          <span>Safe-to-Spend: {formatRupiah(snapshot.safeToSpend)}</span>
          <span>·</span>
          <span>Kewajiban: {formatRupiah(snapshot.totalUnpaidNeeds)}</span>
          <span>·</span>
          <span>
            Runway: {runway.runwayDays} hari ({runway.status})
          </span>
        </div>
      </section>

      {/* Chat Workspace */}
      <section className="rounded-[2rem] bg-white border border-[#E5DFF2] shadow-xs flex flex-col min-h-[480px] max-h-[68vh]">
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="py-4 space-y-5">
              <div className="text-center max-w-lg mx-auto space-y-2">
                <div className="flex justify-center">
                  <DompetMascot mood="waving" size={90} showCoins />
                </div>
                <h2 className="font-display text-xl font-bold text-[#302B3A]">
                  Hai {state.account.displayName}! Mau diskusi keputusan keuangan apa hari ini?
                </h2>
                <p className="text-xs sm:text-sm text-[#777384]">
                  Kamu bisa ketik pertanyaan bebasmu sendiri di bawah, atau pilih salah satu saran
                  pertanyaan cepat berikut untuk memulai:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl mx-auto">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendQuestion(prompt)}
                    className="text-left px-4 py-3 rounded-2xl bg-[#FAF9F6] hover:bg-[#F4EEFC] border border-[#E5DFF2] text-xs sm:text-sm font-bold text-[#302B3A] transition-colors flex items-start gap-2 disabled:opacity-60"
                  >
                    <Sparkles className="w-4 h-4 text-[#5C4591] shrink-0 mt-0.5" />
                    <span>{prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isEditing = isUser && editingMessageId === msg.id;
              const isActiveStream = !isUser && streamingMsgId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-9 h-9 rounded-2xl bg-[#F4EEFC] border border-[#D8C8F4] flex items-center justify-center shrink-0">
                      <DompetMascot
                        mood={msg.error ? 'warning' : isActiveStream ? 'thinking' : 'happy'}
                        size={32}
                        showCoins={false}
                      />
                    </div>
                  )}

                  {isUser && !isEditing && !loading && (
                    <button
                      type="button"
                      onClick={() => handleStartEdit(msg)}
                      title="Edit pertanyaan & kirim ulang"
                      aria-label="Edit pertanyaan"
                      className="p-2 rounded-full text-[#777384] hover:text-[#5C4591] hover:bg-[#F4EEFC] transition-colors shrink-0"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-3xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? isEditing
                          ? 'w-full sm:w-[460px] bg-[#FAF9F6] border-2 border-[#B9A2E8] text-[#302B3A] rounded-br-md'
                          : 'bg-[#B9A2E8] text-[#302B3A] font-semibold rounded-br-md whitespace-pre-wrap'
                        : msg.error
                        ? 'bg-[#FDECEC] border border-[#ED9D9D] text-[#8F2929] font-semibold rounded-bl-md'
                        : 'bg-[#FAF9F6] border border-[#E5DFF2] text-[#302B3A] rounded-bl-md'
                    }`}
                  >
                    {msg.error && (
                      <div className="flex items-center gap-1.5 font-extrabold mb-1 text-xs">
                        <AlertCircle className="w-4 h-4" />
                        <span>Gagal Terhubung ke Gemini AI</span>
                      </div>
                    )}

                    {isEditing ? (
                      <div className="space-y-2.5">
                        <label className="block text-[11px] font-extrabold text-[#5C4591]">
                          Edit pertanyaan (jawaban setelah pesan ini akan diperbarui):
                        </label>
                        <textarea
                          rows={3}
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              e.preventDefault();
                              handleCancelEdit();
                            } else if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              void handleSaveEditAndResend(msg.id);
                            }
                          }}
                          maxLength={1500}
                          autoFocus
                          className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#DCD5EA] focus:outline-none focus:border-[#B9A2E8] text-sm font-semibold text-[#302B3A] resize-y"
                        />
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={handleCancelEdit}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#E2DCEB] text-xs font-extrabold text-[#5A5568]"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Batal</span>
                          </button>
                          <button
                            type="button"
                            disabled={!editingText.trim() || loading}
                            onClick={() => void handleSaveEditAndResend(msg.id)}
                            className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-[#302B3A] hover:bg-[#463F54] text-white text-xs font-extrabold disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Simpan &amp; Kirim Ulang</span>
                          </button>
                        </div>
                      </div>
                    ) : isUser ? (
                      <div>
                        <span>{msg.text}</span>
                        {msg.edited && (
                          <span className="block text-[10px] opacity-75 font-bold mt-1 text-right">
                            (diedit)
                          </span>
                        )}
                      </div>
                    ) : (
                      <div>
                        {renderFormattedAiMessage(msg.text)}
                        {isActiveStream && (
                          <span className="inline-block mt-1.5 text-[11px] font-bold text-[#5C4591] animate-pulse">
                            Sedang menulis jawaban...
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {loading && !streamingMsgId && (
            <div className="flex items-end gap-2.5 justify-start">
              <div className="w-9 h-9 rounded-2xl bg-[#F4EEFC] border border-[#D8C8F4] flex items-center justify-center shrink-0">
                <DompetMascot mood="thinking" size={32} showCoins={false} />
              </div>
              <div className="rounded-3xl rounded-bl-md bg-[#FAF9F6] border border-[#E5DFF2] px-4 py-3 text-xs font-bold text-[#5C4591]">
                DompetSadar AI sedang menyiapkan jawaban dari data keuanganmu...
              </div>
            </div>
          )}

          {lastFailedPrompt && !loading && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => void handleRetryFailed()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FDECEC] hover:bg-[#FADADA] border border-[#ED9D9D] text-xs font-extrabold text-[#8F2929]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Coba Kirim Ulang</span>
              </button>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-[#EDE8F5] bg-[#FAF9F6] rounded-b-[2rem] flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ketik pertanyaan keuanganmu di sini..."
            maxLength={1500}
            disabled={loading}
            className="flex-1 px-4 py-3 rounded-full bg-white border border-[#DCD5EA] focus:outline-none focus:border-[#B9A2E8] text-sm font-semibold"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#302B3A] hover:bg-[#463F54] text-white text-sm font-extrabold disabled:opacity-50 transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Kirim</span>
          </button>
        </form>
      </section>
    </div>
  );
};
