import type { AppTheme, ChatMessage, FinancialState, OnboardingDraft } from '../types/finance';

const ONBOARDING_DRAFT_KEY = 'dompetsadar_onboarding_draft_v1';
const DEMO_STATE_KEY = 'dompetsadar_demo_sasa_v1';
const THEME_STORAGE_KEY = 'dompetsadar_theme_v1';
const CHAT_HISTORY_PREFIX = 'dompetsadar_ai_chat_v1_';

export function saveOnboardingDraft(draft: OnboardingDraft): void {
  try {
    localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadOnboardingDraft(): OnboardingDraft | null {
  try {
    const raw = localStorage.getItem(ONBOARDING_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OnboardingDraft;
  } catch {
    return null;
  }
}

export function clearOnboardingDraft(): void {
  try {
    localStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

export function saveDemoState(state: FinancialState): void {
  try {
    localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore
  }
}

export function loadDemoState(): FinancialState | null {
  try {
    const raw = localStorage.getItem(DEMO_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as FinancialState;
  } catch {
    return null;
  }
}

export function clearDemoState(): void {
  try {
    localStorage.removeItem(DEMO_STATE_KEY);
  } catch {
    // Ignore
  }
}

export function saveThemePreference(theme: AppTheme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore
  }
}

export function loadThemePreference(): AppTheme {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'pastel' || raw === 'midnight' || raw === 'ocean') {
      return raw;
    }
    return 'pastel';
  } catch {
    return 'pastel';
  }
}

export function saveChatHistory(scopeId: string, messages: ChatMessage[]): void {
  try {
    localStorage.setItem(`${CHAT_HISTORY_PREFIX}${scopeId}`, JSON.stringify(messages.slice(-40)));
  } catch {
    // Ignore
  }
}

export function loadChatHistory(scopeId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(`${CHAT_HISTORY_PREFIX}${scopeId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatMessage[]) : [];
  } catch {
    return [];
  }
}
