import create from 'zustand';
import { awardFocusSessionCoins } from '../domain/economy/usecases/awardFocusSessionCoins';
import { resolveFeedbackMessage } from '../domain/feedback/catalog';
import type { FeedbackVariant } from '../domain/feedback/types';
import { DEFAULT_POMODORO_SETTINGS } from '../domain/pomodoro/constants/pomodoroSettings';
import { Pomodoro, PomodoroCycleState, PomodoroHistoryItem, StartPomodoroPayload } from '../domain/pomodoro/types';
import {
    getPomodoroInvalidationReasonLabel,
    type PomodoroInvalidationReason
} from '../domain/pomodoro/types/PomodoroInvalidation';
import type { PomodoroSettings } from '../domain/pomodoro/types/PomodoroSettings';
import type { PomodoroCompletionTrigger } from '../domain/pomodoro/usecases/focusSessionCompletion';
import { resolveFocusSessionCompletion } from '../domain/pomodoro/usecases/focusSessionCompletion';
import {
    completeCurrentPhase,
    createIdlePomodoroCycleState,
    getNextModeForActivePhase,
    moveToNextPhase,
    pausePomodoroCycle,
    resetPomodoroCycle,
    resumePomodoroCycle,
    startPomodoroCycle,
} from '../domain/pomodoro/usecases/pomodoroCycleMachine';
import { sanitizePomodoroSettings } from '../domain/pomodoro/validation/pomodoroSettingsValidation';
import {
    createPomodoro as createPomodoroSupabase,
    listPomodoros as listPomodorosSupabase,
    mapPomodoroToRecord,
    mapRecordToPomodoro,
    updatePomodoro as updatePomodoroSupabase,
} from '../lib/supabase/pomodoroService';
import {
    registerFocusSession,
} from '../lib/supabase/pomodoroSessionService';
import {
    getUserPomodoroSettings,
    loadPomodoroSettingsFromLocalStorage,
    savePomodoroSettingsToLocalStorage,
    upsertUserPomodoroSettings,
} from '../lib/supabase/pomodoroSettingsService';
import { awardFocusSessionReward } from '../lib/supabase/walletService';
import { useBadgeStore } from './useBadgeStore';
import { useMotivationalFeedbackStore } from './useMotivationalFeedbackStore';
import { useWalletStore } from './useWalletStore';

import { supabase } from '../lib/supabase/client';

const STORAGE_KEY = 'pomodoro_state_v1';
const LOST_FOCUS_THRESHOLD = 15; // segundos ocultos para invalidar um bloco de foco

type PomodoroCompletionFeedback = {
  severity: 'success' | 'warning' | 'info';
  message: string;
};

type CompletePomodoroOptions = {
  resetToFocus?: boolean;
  autoStartNext?: boolean;
  completionTrigger?: PomodoroCompletionTrigger;
};

type PomodoroStore = {
  pomodoro: Pomodoro | null;
  cycleState: PomodoroCycleState;
  phaseEndsAtEpochMs: number | null;
  history: PomodoroHistoryItem[];
  settings: PomodoroSettings;
  settingsLoading: boolean;
  settingsSaving: boolean;
  settingsError: string | null;
  settingsSuccessMessage: string | null;
  completionFeedback: PomodoroCompletionFeedback | null;
  completedFocusSessionsCount: number;
  totalFocusStudySeconds: number;
  completionInFlightPomodoroId: string | null;
  lastCompletionPomodoroId: string | null;
  startError: string | null;
  schemaVersion: number;
  userId: string | null;
  // ações
  setUserId: (id: string | null) => void;
  startPomodoro: (opts?: StartPomodoroPayload) => Promise<boolean>;
  tickPomodoro: () => void;
  pausePomodoro: () => Promise<void>;
  resumePomodoro: () => Promise<void>;
  completePomodoro: (opts?: CompletePomodoroOptions) => Promise<void>;
  invalidateActivePomodoro: (reason: PomodoroInvalidationReason) => Promise<void>;
  resetPomodoro: () => Promise<void>;
  advanceToNextPhase: () => Promise<boolean>;
  penalizeLostFocus: (seconds: number) => Promise<void>;
  loadFromStorage: () => void;
  loadHistory: () => Promise<void>;
  loadSettings: () => Promise<void>;
  saveSettings: (settings: PomodoroSettings) => Promise<boolean>;
  clearCompletionFeedback: () => void;
  clearSettingsFeedback: () => void;
  clearStartError: () => void;
  clearExpiredSession: () => void;
};

function saveToStorage(state: Partial<PomodoroStore>) {
  try {
    let persistedCompletedFocusSessionsCount = 0;
    let persistedTotalFocusStudySeconds = 0;

    try {
      const previousRaw = localStorage.getItem(STORAGE_KEY);
      if (previousRaw) {
        const previousParsed = JSON.parse(previousRaw);
        persistedCompletedFocusSessionsCount = previousParsed.completedFocusSessionsCount ?? 0;
        persistedTotalFocusStudySeconds = previousParsed.totalFocusStudySeconds ?? 0;
      }
    } catch {
      // ignorar
    }

    const payload = JSON.stringify({
      pomodoro: state.pomodoro ?? null,
      cycleState: state.cycleState ?? createIdlePomodoroCycleState(state.settings ?? DEFAULT_POMODORO_SETTINGS),
      phaseEndsAtEpochMs: state.phaseEndsAtEpochMs ?? null,
      history: state.history ?? [],
      settings: state.settings ?? DEFAULT_POMODORO_SETTINGS,
      completedFocusSessionsCount: state.completedFocusSessionsCount ?? persistedCompletedFocusSessionsCount,
      totalFocusStudySeconds: state.totalFocusStudySeconds ?? persistedTotalFocusStudySeconds,
      schemaVersion: 1,
    });
    localStorage.setItem(STORAGE_KEY, payload);
  } catch {
    // ignorar
  }
}

function getSessionTitle(mode: Pomodoro['mode']): string {
  if (mode === 'short_break') return 'Pausa curta';
  if (mode === 'long_break') return 'Pausa longa';
  return 'Foco';
}

function isActiveMode(mode: string): mode is Pomodoro['mode'] {
  return mode === 'focus' || mode === 'short_break' || mode === 'long_break';
}

function getRemainingFromEndsAt(phaseEndsAtEpochMs: number): number {
  const diff = Math.ceil((phaseEndsAtEpochMs - Date.now()) / 1000);
  return Math.max(0, diff);
}

function mapVariantToPomodoroSeverity(variant: FeedbackVariant): PomodoroCompletionFeedback['severity'] {
  if (variant === 'warning') return 'warning';
  if (variant === 'info') return 'info';
  if (variant === 'error') return 'warning';
  return 'success';
}

function extractSupabaseErrorDetail(error: unknown): string | null {
  if (!error || typeof error !== 'object') {
    return null;
  }

  const maybeError = error as {
    code?: string;
    message?: string;
    details?: string;
    hint?: string;
  };

  const code = maybeError.code ?? '';
  if (code === '42703') {
    return 'Estrutura do banco desatualizada: execute as migrations de configuracao Pomodoro no Supabase.';
  }

  if (code === '42501') {
    return 'Permissao negada no banco (RLS). Faca login novamente e tente salvar.';
  }

  if (code === 'PGRST301' || code === '401') {
    return 'Sessao de autenticacao expirada. Faca login novamente.';
  }

  const details = maybeError.details?.trim();
  if (details) {
    return details;
  }

  const hint = maybeError.hint?.trim();
  if (hint) {
    return hint;
  }

  const message = maybeError.message?.trim();
  if (message) {
    return message;
  }

  return null;
}

function hydrateCycleState(parsed: { cycleState?: PomodoroCycleState; pomodoro?: Pomodoro | null }, settings: PomodoroSettings): PomodoroCycleState {
  if (parsed.cycleState) {
    const persisted = parsed.cycleState;
    if (persisted.phase === 'focus' || persisted.phase === 'short_break' || persisted.phase === 'long_break' || persisted.phase === 'paused') {
      const activeMode = persisted.phase === 'paused' ? persisted.activeMode : persisted.phase;
      return {
        ...persisted,
        activeMode,
        nextMode: getNextModeForActivePhase(activeMode, persisted, settings),
      };
    }

    return persisted;
  }

  const fallback = createIdlePomodoroCycleState(settings);
  const persistedPomodoro = parsed.pomodoro;

  if (!persistedPomodoro || !isActiveMode(persistedPomodoro.mode)) {
    return fallback;
  }

  return {
    ...fallback,
    phase: persistedPomodoro.status === 'paused' ? 'paused' : persistedPomodoro.mode,
    activeMode: persistedPomodoro.mode,
    nextMode: getNextModeForActivePhase(persistedPomodoro.mode, fallback, settings),
    phaseDurationSeconds: persistedPomodoro.duration,
    remainingSeconds: persistedPomodoro.remaining,
  };
}

export const usePomodoroStore = create<PomodoroStore>((set, get) => ({
  pomodoro: null,
  cycleState: createIdlePomodoroCycleState(DEFAULT_POMODORO_SETTINGS),
  phaseEndsAtEpochMs: null,
  history: [],
  settings: DEFAULT_POMODORO_SETTINGS,
  settingsLoading: false,
  settingsSaving: false,
  settingsError: null,
  settingsSuccessMessage: null,
  completionFeedback: null,
  completedFocusSessionsCount: 0,
  totalFocusStudySeconds: 0,
  completionInFlightPomodoroId: null,
  lastCompletionPomodoroId: null,
  startError: null,
  schemaVersion: 1,
  userId: null,

  setUserId: (id) => {
    // A troca de usuário recarrega dados privados e evita misturar históricos.
    set({ userId: id });
    void get().loadSettings();
    void get().loadHistory();
  },

  startPomodoro: async (opts = {}) => {
    const state = get();
    if (state.pomodoro && state.pomodoro.status !== 'finished') {
      set({ startError: 'Finalize a sessao atual antes de iniciar outra.' });
      return false;
    }

    // A sessão é criada localmente primeiro para a interface responder sem
    // depender da latência do Supabase; depois, o registro é sincronizado.
    const settings = sanitizePomodoroSettings(state.settings);
    const targetMode = opts.mode ?? 'focus';
    const startedCycle = startPomodoroCycle(state.cycleState, settings, targetMode);
    const duration = opts.duration ?? startedCycle.phaseDurationSeconds;

    if (!Number.isFinite(duration) || duration <= 0) {
      set({ startError: 'A configuracao Pomodoro esta invalida. Revise os tempos antes de iniciar.' });
      return false;
    }

    const cycleState: PomodoroCycleState = {
      ...startedCycle,
      phaseDurationSeconds: duration,
      remainingSeconds: duration,
    };
    const phaseEndsAtEpochMs = Date.now() + duration * 1000;

    const initialId = Date.now().toString();
    const p: Pomodoro = {
      pomodoroId: initialId,
      title: getSessionTitle(cycleState.activeMode),
      mode: cycleState.activeMode,
      status: 'running' as const,
      duration,
      remaining: duration,
      isValid: true,
      lostFocusSeconds: 0,
      startedAt: new Date().toISOString(),
      studyGoal: opts.studyActivity?.studyGoal,
      studySubject: opts.studyActivity?.studySubject,
    };

    set({
      pomodoro: p,
      settings,
      cycleState,
      phaseEndsAtEpochMs,
      startError: null,
      completionFeedback: null,
    });

    useMotivationalFeedbackStore.getState().publishEvent(
      'pomodoro_started',
      {},
      { dedupeKey: `pomodoro_started:${p.pomodoroId}` },
    );

    saveToStorage({
      pomodoro: p,
      cycleState,
      phaseEndsAtEpochMs,
      history: get().history,
      settings,
    });

    // Sincroniza com o Supabase se o usuário estiver autenticado
    const { userId } = state;
    if (userId) {
      const record = mapPomodoroToRecord(p, userId);
      const { data, error } = await createPomodoroSupabase(record);
      if (data && !error) {
        // Atualiza o Pomodoro local com o UUID do Supabase
        set((state) => ({
          pomodoro: state.pomodoro ? { ...state.pomodoro, pomodoroId: data.pomodoroId } : null
        }));
      }
    }

    return true;
  },

  tickPomodoro: () => {
    const s = get();
    const p = s.pomodoro;
    if (!p || p.status !== 'running') return;

    // O horário final é a fonte de verdade; o intervalo apenas atualiza a UI.
    const nextRemaining = s.phaseEndsAtEpochMs ? getRemainingFromEndsAt(s.phaseEndsAtEpochMs) : p.remaining - 1;

    if (nextRemaining <= 0) {
      void get().completePomodoro({ autoStartNext: true, completionTrigger: 'timer_elapsed' });
      return;
    }

    const cycleState = {
      ...s.cycleState,
      remainingSeconds: nextRemaining,
    };
    const updated = { ...p, remaining: nextRemaining };
    set({ pomodoro: updated, cycleState });
    saveToStorage({
      pomodoro: updated,
      cycleState,
      phaseEndsAtEpochMs: s.phaseEndsAtEpochMs,
      history: s.history,
      settings: s.settings,
    });
  },

  pausePomodoro: async () => {
    const s = get();
    const p = s.pomodoro;
    if (!p || p.status !== 'running') return;

    const pausedCycle = pausePomodoroCycle({
      ...s.cycleState,
      remainingSeconds: p.remaining,
    });
    const updated: Pomodoro = { ...p, status: 'paused' as const };
    set({ pomodoro: updated, cycleState: pausedCycle, phaseEndsAtEpochMs: null });
    saveToStorage({
      pomodoro: updated,
      cycleState: pausedCycle,
      phaseEndsAtEpochMs: null,
      history: s.history,
      settings: s.settings,
    });

    if (s.userId && p.pomodoroId.length > 20) { // Verifica se é um UUID
      await updatePomodoroSupabase(p.pomodoroId, { isComplete: false });
    }
  },

  resumePomodoro: async () => {
    const s = get();
    const p = s.pomodoro;
    if (!p || p.status !== 'paused') return;

    const resumedCycle = resumePomodoroCycle(s.cycleState);
    const phaseEndsAtEpochMs = Date.now() + p.remaining * 1000;
    const updated: Pomodoro = { ...p, status: 'running' as const };
    set({ pomodoro: updated, cycleState: resumedCycle, phaseEndsAtEpochMs });
    saveToStorage({
      pomodoro: updated,
      cycleState: resumedCycle,
      phaseEndsAtEpochMs,
      history: s.history,
      settings: s.settings,
    });

    if (s.userId && p.pomodoroId.length > 20) {
      await updatePomodoroSupabase(p.pomodoroId, { isComplete: false });
    }
  },

  completePomodoro: async (opts = {}) => {
    const s = get();
    const p = s.pomodoro;
    if (!p || p.status === 'finished') return;

    // A conclusão centraliza histórico, recompensa, feedback e persistência,
    // evitando que cada tela precise repetir essas regras.
    const completionSourceId = p.pomodoroId;
    if (
      s.completionInFlightPomodoroId === completionSourceId
      || s.lastCompletionPomodoroId === completionSourceId
    ) {
      return;
    }

    set({ completionInFlightPomodoroId: completionSourceId });

    try {
      let authenticatedUserId = s.userId;
      if (!authenticatedUserId) {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (!authError) {
          authenticatedUserId = authData.user?.id ?? null;
        }
      }

      const completionTrigger = opts.completionTrigger ?? 'system';
      const settings = sanitizePomodoroSettings(s.settings);
      const endedAt = new Date().toISOString();
      const completionResolution = resolveFocusSessionCompletion({
        mode: p.mode,
        isValid: p.isValid,
        plannedDurationSeconds: p.duration,
        remainingSeconds: p.remaining,
        trigger: completionTrigger,
      });

      const historyItem: PomodoroHistoryItem = {
        pomodoroHistoryItemId: p.pomodoroId,
        mode: p.mode,
        start: p.startedAt ?? endedAt,
        end: endedAt,
        duration: p.duration,
        actualDuration: completionResolution.actualDurationSeconds,
        isValid: p.isValid,
        invalidReason: p.invalidReason,
        studyGoal: p.studyGoal,
        studySubject: p.studySubject,
      };
      const newHistory = [historyItem, ...s.history].slice(0, 200);
      const updatedPomodoro: Pomodoro = { ...p, status: 'finished' as const, endedAt };
      const completion = completeCurrentPhase(
        {
          ...s.cycleState,
          activeMode: p.mode,
          phase: p.mode,
          remainingSeconds: 0,
        },
        settings,
      );

      let completedFocusSessionsCount = s.completedFocusSessionsCount;
      let totalFocusStudySeconds = s.totalFocusStudySeconds;
      let completionFeedback: PomodoroCompletionFeedback | null = null;

      if (p.mode === 'focus') {
        if (completionResolution.shouldCountAsCompletedFocus) {
          completedFocusSessionsCount += 1;
          totalFocusStudySeconds += completionResolution.actualDurationSeconds;
          const motivational = resolveFeedbackMessage('pomodoro_completed', {}, completionSourceId);
          useMotivationalFeedbackStore.getState().publish(motivational, {
            dedupeKey: `pomodoro_completed:${completionSourceId}`,
          });
          completionFeedback = {
            severity: mapVariantToPomodoroSeverity(motivational.variant),
            message: motivational.message,
          };
        } else if (completionResolution.status === 'invalidated') {
          const invalidReasonLabel = getPomodoroInvalidationReasonLabel(p.invalidReason);
          const motivational = resolveFeedbackMessage(
            'pomodoro_invalidated',
            { invalidReasonLabel },
            `${completionSourceId}:${p.invalidReason ?? 'invalidated'}`,
          );
          useMotivationalFeedbackStore.getState().publish(motivational, {
            dedupeKey: `pomodoro_invalidated:${completionSourceId}`,
          });
          completionFeedback = {
            severity: mapVariantToPomodoroSeverity(motivational.variant),
            message: motivational.message,
          };
        } else {
          completionFeedback = {
            severity: 'info',
            message: 'Bloco de foco interrompido; nao contabilizado como sessao concluida.',
          };
        }
      }

      let nextCycle = opts.resetToFocus ? resetPomodoroCycle(settings) : completion.state;
      let nextPomodoro: Pomodoro | null = null;
      let phaseEndsAtEpochMs: number | null = null;

      if (!opts.resetToFocus && opts.autoStartNext) {
        const runningCycle = moveToNextPhase(nextCycle, settings);
        nextCycle = runningCycle;
        const nowIso = new Date().toISOString();
        nextPomodoro = {
          pomodoroId: Date.now().toString(),
          title: getSessionTitle(runningCycle.activeMode),
          mode: runningCycle.activeMode,
          status: 'running',
          duration: runningCycle.phaseDurationSeconds,
          remaining: runningCycle.remainingSeconds,
          isValid: true,
          lostFocusSeconds: 0,
          startedAt: nowIso,
          studyGoal: p.studyGoal,
          studySubject: p.studySubject,
        };
        phaseEndsAtEpochMs = Date.now() + runningCycle.remainingSeconds * 1000;
      }

      set({
        pomodoro: nextPomodoro,
        history: newHistory,
        cycleState: nextCycle,
        phaseEndsAtEpochMs,
        completionFeedback,
        completedFocusSessionsCount,
        totalFocusStudySeconds,
      });

      saveToStorage({
        pomodoro: nextPomodoro,
        cycleState: nextCycle,
        phaseEndsAtEpochMs,
        history: newHistory,
        settings: s.settings,
        completedFocusSessionsCount,
        totalFocusStudySeconds,
      });

      // Sincroniza com o Supabase
      if (authenticatedUserId && p.pomodoroId.length > 20) {
        const recordUpdates = mapPomodoroToRecord(updatedPomodoro, authenticatedUserId);
        await updatePomodoroSupabase(p.pomodoroId, {
          isComplete: completionResolution.status === 'completed',
          endedAt,
          metadata: recordUpdates.metadata,
        });
      }

      if (p.mode === 'focus' && completionResolution.shouldPersist && authenticatedUserId) {
        const focusSequenceIndex = s.cycleState.totalFocusSessionsCompleted + 1;
        const cycleIndex = Math.floor((focusSequenceIndex - 1) / settings.cyclesBeforeLongBreak) + 1;
        const { data: sessionRow, error: sessionError } = await registerFocusSession({
          userId: authenticatedUserId,
          sourcePomodoroId: p.pomodoroId,
          phaseType: p.mode,
          startedAt: p.startedAt ?? endedAt,
          endedAt,
          plannedDurationSeconds: p.duration,
          actualDurationSeconds: completionResolution.actualDurationSeconds,
          status: completionResolution.status,
          focusSequenceIndex,
          cycleIndex,
          trigger: completionTrigger,
          isValid: p.isValid,
          invalidReason: p.invalidReason,
          studyGoal: p.studyGoal,
          studySubject: p.studySubject,
        });

        if (sessionError) {
          set({
            completionFeedback: {
              severity: 'warning',
              message: `Sessao concluida, mas nao foi possivel registrar a recompensa. ${sessionError.message}`,
            },
          });
        } else if (sessionRow) {
          if (completionResolution.status === 'completed') {
            void useBadgeStore.getState().evaluateAndGrantBadges('focus_session_completed');
          }

          const rewardResult = await awardFocusSessionCoins(
            { awardFocusSessionReward },
            {
              userId: authenticatedUserId,
              focusSessionId: sessionRow.sessionId,
              plannedDurationSeconds: p.duration,
              completionStatus: completionResolution.status,
              isSessionValid: p.isValid,
            },
          );

          if (rewardResult.awarded) {
            useWalletStore.getState().setBalance(rewardResult.newBalance);
            await useWalletStore.getState().loadWallet();

            const coinsFeedback = resolveFeedbackMessage(
              'coins_earned',
              { coins: rewardResult.awardedAmount },
              sessionRow.sessionId,
            );
            useMotivationalFeedbackStore.getState().publish(coinsFeedback, {
              dedupeKey: `coins_earned:${sessionRow.sessionId}`,
            });

            set({
              completionFeedback: {
                severity: mapVariantToPomodoroSeverity(coinsFeedback.variant),
                message: coinsFeedback.message,
              },
            });
          } else if (rewardResult.reason === 'integrity_error') {
            set({
              completionFeedback: {
                severity: 'warning',
                message: 'Sessao concluida, mas a recompensa nao foi creditada por erro de integridade.',
              },
            });
          } else if (rewardResult.reason === 'duplicate') {
            set({
              completionFeedback: {
                severity: 'info',
                message: 'Esta sessao ja recebeu a recompensa. O saldo foi mantido sem duplicidade.',
              },
            });
            await useWalletStore.getState().refreshBalance();
          } else if (rewardResult.reason === 'not_eligible') {
            set({
              completionFeedback: {
                severity: 'warning',
                message: 'A sessao foi registrada, mas nao atende aos criterios para receber moedas.',
              },
            });
          }
        } else {
          set({
            completionFeedback: {
              severity: 'warning',
              message: 'Sessao concluida, mas nao foi possivel obter o registro para creditar as moedas.',
            },
          });
        }
      } else if (p.mode === 'focus' && completionResolution.shouldCountAsCompletedFocus) {
        set({
          completionFeedback: {
            severity: 'warning',
            message: 'Sessao concluida localmente, mas e necessario estar autenticado para receber moedas.',
          },
        });
      }

      if (nextPomodoro && s.userId) {
        const record = mapPomodoroToRecord(nextPomodoro, s.userId);
        const { data, error } = await createPomodoroSupabase(record);
        if (data && !error) {
          set((storeState) => ({
            pomodoro: storeState.pomodoro ? { ...storeState.pomodoro, pomodoroId: data.pomodoroId } : null,
          }));
        }
      }
    } finally {
      set({
        completionInFlightPomodoroId: null,
        lastCompletionPomodoroId: completionSourceId,
      });
    }
  },

  invalidateActivePomodoro: async (reason) => {
    const s = get();
    const p = s.pomodoro;
    if (!p || p.status === 'finished') return;

    if (
      s.completionInFlightPomodoroId === p.pomodoroId
      || s.lastCompletionPomodoroId === p.pomodoroId
    ) {
      return;
    }

    // Sessões invalidadas permanecem no histórico para transparência, mas não
    // geram moedas nem contam como foco concluído.
    const updated: Pomodoro = {
      ...p,
      isValid: false,
      invalidReason: reason,
    };

    set({ pomodoro: updated });
    saveToStorage({
      pomodoro: updated,
      cycleState: s.cycleState,
      phaseEndsAtEpochMs: s.phaseEndsAtEpochMs,
      history: s.history,
      settings: s.settings,
    });

    await get().completePomodoro({
      resetToFocus: true,
      autoStartNext: false,
      completionTrigger: reason,
    });
  },

  resetPomodoro: async () => {
    const s = get();
    if (s.pomodoro) {
      await get().invalidateActivePomodoro('manual_cancel');
      return;
    }

    const resetState = resetPomodoroCycle(s.settings);
    set({ cycleState: resetState, phaseEndsAtEpochMs: null, pomodoro: null });
    saveToStorage({
      pomodoro: null,
      cycleState: resetState,
      phaseEndsAtEpochMs: null,
      history: s.history,
      settings: s.settings,
    });
  },

  advanceToNextPhase: async () => {
    const s = get();
    if (s.pomodoro) {
      await get().completePomodoro({ autoStartNext: true, completionTrigger: 'manual_advance' });
      return true;
    }

    const started = await get().startPomodoro({ mode: s.cycleState.nextMode });
    return started;
  },

  penalizeLostFocus: async (seconds: number) => {
    const s = get();
    const p = s.pomodoro;
    if (!p || p.status !== 'running' || p.mode !== 'focus') return;

    const lost = p.lostFocusSeconds + seconds;
    const shouldInvalidate = lost > LOST_FOCUS_THRESHOLD;
    const updated: Pomodoro = {
      ...p,
      lostFocusSeconds: lost,
      isValid: !shouldInvalidate,
      invalidReason: shouldInvalidate ? 'tab_hidden_timeout' : p.invalidReason,
    };

    set({ pomodoro: updated });
    saveToStorage({
      pomodoro: updated,
      cycleState: s.cycleState,
      phaseEndsAtEpochMs: s.phaseEndsAtEpochMs,
      history: s.history,
      settings: s.settings,
    });

    if (s.userId && p.pomodoroId.length > 20) {
      const recordUpdates = mapPomodoroToRecord(updated, s.userId);
      await updatePomodoroSupabase(p.pomodoroId, {
        metadata: recordUpdates.metadata
      });
    }

    if (shouldInvalidate) {
      await get().invalidateActivePomodoro('tab_hidden_timeout');
    }
  },

  loadFromStorage: () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      // Reidrata também estados antigos que ainda não possuíam cycleState.
      const normalizedSettings = sanitizePomodoroSettings(parsed.settings);
      const hydratedCycleState = hydrateCycleState(parsed, normalizedSettings);
      set({
        pomodoro: parsed.pomodoro ?? null,
        cycleState: hydratedCycleState,
        phaseEndsAtEpochMs: parsed.phaseEndsAtEpochMs ?? null,
        history: parsed.history ?? [],
        settings: normalizedSettings,
        completedFocusSessionsCount: parsed.completedFocusSessionsCount ?? 0,
        totalFocusStudySeconds: parsed.totalFocusStudySeconds ?? 0,
        schemaVersion: parsed.schemaVersion ?? 1,
      });
    } catch {
      // ignorar
    }
  },

  loadHistory: async () => {
    const { userId } = get();
    if (!userId) return;

    const { data, error } = await listPomodorosSupabase(userId);
    if (!error && data) {
      // Converte os registros em itens do histórico
      const historyItems: PomodoroHistoryItem[] = data
        .filter(r => r.isComplete)
        .map(r => {
          const p = mapRecordToPomodoro(r);
          return {
            pomodoroHistoryItemId: p.pomodoroId,
            mode: p.mode,
            start: p.startedAt!,
            end: p.endedAt!,
            duration: p.duration,
            actualDuration: p.duration, // Simplificado
            isValid: p.isValid,
            invalidReason: p.invalidReason,
            studyGoal: p.studyGoal,
            studySubject: p.studySubject,
          };
        });

      set({ history: historyItems });
      saveToStorage({
        pomodoro: get().pomodoro,
        cycleState: get().cycleState,
        phaseEndsAtEpochMs: get().phaseEndsAtEpochMs,
        history: historyItems,
        settings: get().settings,
      });
    }
  },

  loadSettings: async () => {
    const { userId } = get();
    set({ settingsLoading: true, settingsError: null, settingsSuccessMessage: null });

    if (!userId) {
      const state = get();
      const localSettings = loadPomodoroSettingsFromLocalStorage();
      const normalized = sanitizePomodoroSettings(localSettings);
      const cycleState: PomodoroCycleState = !state.pomodoro && (state.cycleState.phase === 'idle' || state.cycleState.phase === 'completed')
        ? {
          ...state.cycleState,
          nextMode: 'focus' as const,
          phaseDurationSeconds: normalized.focusDurationMinutes * 60,
          remainingSeconds: normalized.focusDurationMinutes * 60,
        }
        : state.cycleState;

      set({ settings: normalized, settingsLoading: false, cycleState });
      saveToStorage({
        pomodoro: get().pomodoro,
        cycleState,
        phaseEndsAtEpochMs: get().phaseEndsAtEpochMs,
        history: get().history,
        settings: normalized,
      });
      return;
    }

    // Preferimos a configuração do servidor e usamos o padrão local quando
    // ainda não existe uma configuração persistida para o usuário.
    const { data, error } = await getUserPomodoroSettings(userId);

    if (error) {
      const localSettings = loadPomodoroSettingsFromLocalStorage();
      const normalized = sanitizePomodoroSettings(localSettings);
      const detail = extractSupabaseErrorDetail(error.originalError);
      set({
        settings: normalized,
        settingsLoading: false,
        settingsError: detail
          ? `Nao foi possivel carregar do servidor. Usando configuracao local. Motivo: ${detail}`
          : 'Nao foi possivel carregar do servidor. Usando configuracao local.',
      });
      savePomodoroSettingsToLocalStorage(normalized);
      return;
    }

    if (!data) {
      const fallback = sanitizePomodoroSettings(loadPomodoroSettingsFromLocalStorage());
      set({ settings: fallback, settingsLoading: false });
      savePomodoroSettingsToLocalStorage(fallback);
      await upsertUserPomodoroSettings(userId, fallback);
      return;
    }

    const normalized = sanitizePomodoroSettings(data);
    const state = get();
    const cycleState: PomodoroCycleState = !state.pomodoro && (state.cycleState.phase === 'idle' || state.cycleState.phase === 'completed')
      ? {
        ...state.cycleState,
        nextMode: 'focus' as const,
        phaseDurationSeconds: normalized.focusDurationMinutes * 60,
        remainingSeconds: normalized.focusDurationMinutes * 60,
      }
      : state.cycleState;

    set({ settings: normalized, settingsLoading: false, cycleState });
    savePomodoroSettingsToLocalStorage(normalized);
  },

  saveSettings: async (settings) => {
    const normalized = sanitizePomodoroSettings(settings);
    // Sanitiza antes de salvar para impedir durações inválidas no próximo ciclo.
    const s = get();
    const shouldRefreshCyclePreview = !s.pomodoro && (s.cycleState.phase === 'idle' || s.cycleState.phase === 'completed');
    const adjustedCycleState: PomodoroCycleState = shouldRefreshCyclePreview
      ? {
        ...s.cycleState,
        phaseDurationSeconds: normalized.focusDurationMinutes * 60,
        remainingSeconds: normalized.focusDurationMinutes * 60,
        nextMode: 'focus' as const,
      }
      : s.cycleState;

    set({
      settingsSaving: true,
      settingsError: null,
      settingsSuccessMessage: null,
      settings: normalized,
      cycleState: adjustedCycleState,
    });
    savePomodoroSettingsToLocalStorage(normalized);
    saveToStorage({
      pomodoro: s.pomodoro,
      cycleState: adjustedCycleState,
      phaseEndsAtEpochMs: s.phaseEndsAtEpochMs,
      history: s.history,
      settings: normalized,
    });

    if (!s.userId) {
      set({
        settingsSaving: false,
        settingsSuccessMessage:
          s.pomodoro && s.pomodoro.status !== 'finished'
            ? 'Configuração salva. A sessão atual foi mantida e as novas durações valem para as próximas sessões.'
            : 'Configuração salva com sucesso.',
      });
      return true;
    }

    const { data, error } = await upsertUserPomodoroSettings(s.userId, normalized);

    if (error || !data) {
      const detail = extractSupabaseErrorDetail(error?.originalError);
      set({
        settingsSaving: false,
        settingsError: detail
          ? `Nao foi possivel salvar no servidor. Motivo: ${detail}`
          : 'Nao foi possivel salvar no servidor. Tente novamente.',
      });
      return false;
    }

    const persisted = sanitizePomodoroSettings(data);
    set({
      settings: persisted,
      settingsSaving: false,
      settingsSuccessMessage:
        s.pomodoro && s.pomodoro.status !== 'finished'
          ? 'Configuracao salva. A sessao atual foi mantida e as novas duracoes valem para as proximas sessoes.'
          : 'Configuração salva com sucesso.',
    });

    savePomodoroSettingsToLocalStorage(persisted);
    return true;
  },

  clearSettingsFeedback: () => {
    set({ settingsError: null, settingsSuccessMessage: null });
  },

  clearCompletionFeedback: () => {
    set({ completionFeedback: null });
  },

  clearStartError: () => {
    set({ startError: null });
  },

  clearExpiredSession: () => {
    const s = get();
    const p = s.pomodoro;
    if (!p || !p.startedAt) return;
    const started = new Date(p.startedAt).getTime();
    const now = Date.now();
    const maxResumeMs = 1000 * 60 * 60 * 24; // 24h
    if (now - started > maxResumeMs) {
      const resetState = resetPomodoroCycle(s.settings);
      set({ pomodoro: null, cycleState: resetState, phaseEndsAtEpochMs: null });
      saveToStorage({
        pomodoro: null,
        cycleState: resetState,
        phaseEndsAtEpochMs: null,
        history: s.history,
        settings: s.settings,
      });
    }
  },
}));

// Escuta as alterações de autenticação
supabase.auth.onAuthStateChange((_event, session) => {
  usePomodoroStore.getState().setUserId(session?.user?.id ?? null);
});

void supabase.auth.getSession().then(({ data }) => {
  usePomodoroStore.getState().setUserId(data.session?.user?.id ?? null);
});

// Tenta inicializar a partir do armazenamento
try {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    const parsed = JSON.parse(raw);
    const normalizedSettings = sanitizePomodoroSettings(parsed.settings);
    const hydratedCycleState = hydrateCycleState(parsed, normalizedSettings);
    usePomodoroStore.setState({
      pomodoro: parsed.pomodoro ?? null,
      cycleState: hydratedCycleState,
      phaseEndsAtEpochMs: parsed.phaseEndsAtEpochMs ?? null,
      history: parsed.history ?? [],
      settings: normalizedSettings,
      completedFocusSessionsCount: parsed.completedFocusSessionsCount ?? 0,
      totalFocusStudySeconds: parsed.totalFocusStudySeconds ?? 0,
      schemaVersion: parsed.schemaVersion ?? 1,
    });
  }
} catch {
  // ignorar
}
