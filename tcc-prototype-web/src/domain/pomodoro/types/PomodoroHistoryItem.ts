import { PomodoroMode } from './enums/PomodoroMode';
import type { PomodoroInvalidationReason } from './PomodoroInvalidation';

/**
 * PomodoroHistoryItemId
 *
 * Alias de tipo identificador para itens do histórico.
 */
export type PomodoroHistoryItemId = string;

/**
 * PomodoroHistoryItem
 *
 * Registro resumido armazenado quando uma sessão Pomodoro termina ou é invalidada.
 * Este tipo é otimizado para listagem do histórico e análises (sequências, minutos).
 *
 * Campos:
 * - `pomodoroHistoryItemId`: identificador único desta entrada do histórico
 * - `mode`: modo da sessão (focus / short_break / long_break)
 * - `start` / `end`: registros de data e hora ISO do período da sessão
 * - `duration`: duração planejada em segundos
 * - `actualDuration`: segundos transcorridos durante a sessão
 * - `isValid`: indica se a sessão foi contabilizada como válida
 * - `invalidReason`: motivo opcional quando inválida (por exemplo, 'lost_focus')
 * - `studyGoal` / `studySubject`: contexto registrado antes do início da sessão
 */
export type PomodoroHistoryItem = {
  pomodoroHistoryItemId: PomodoroHistoryItemId;
  mode: PomodoroMode;
  start: string; // ISO
  end: string; // ISO
  duration: number; // segundos planejados
  actualDuration: number; // segundos transcorridos
  isValid: boolean;
  invalidReason?: PomodoroInvalidationReason;
  studyGoal?: string;
  studySubject?: string;
};
