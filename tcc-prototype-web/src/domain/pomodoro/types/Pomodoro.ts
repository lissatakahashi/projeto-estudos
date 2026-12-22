import { PomodoroMode } from './enums/PomodoroMode';
import { PomodoroStatus } from './enums/PomodoroStatus';
import type { PomodoroInvalidationReason } from './PomodoroInvalidation';
import type { PomodoroStudyActivityMetadata } from './PomodoroStudyActivity';

/**
 * PomodoroId
 *
 * Alias de tipo identificador para sessões Pomodoro.
 */
export type PomodoroId = string;

/**
 * Pomodoro
 *
 * Representa uma única sessão Pomodoro no domínio da aplicação.
 * Os campos foram definidos para dar suporte à persistência do estado,
 * às verificações contra trapaças e à apresentação na interface.
 *
 * Campos:
 * - `pomodoroId`: identificador único da instância da sessão
 * - `mode`: modo atual da sessão (`focus` / `short_break` / `long_break`)
 * - `status`: estado do ciclo de vida (`idle` / `running` / `paused` / `finished`)
 * - `duration`: duração planejada em segundos (por exemplo, 25 * 60)
 * - `remaining`: segundos restantes até o fim da sessão (diminui durante a execução)
 * - `isValid`: indica se esta sessão é considerada válida para recompensas
 * - `lostFocusSeconds`: segundos acumulados enquanto a página ficou sem visibilidade
 * - `invalidReason`: texto opcional que explica por que a sessão foi invalidada
 * - `startedAt` / `endedAt`: registros de data e hora ISO do início/fim (opcionais)
 */
export type Pomodoro = {
  pomodoroId: PomodoroId;
  title: string;
  mode: PomodoroMode;
  status: PomodoroStatus;
  duration: number; // duração planejada em segundos
  remaining: number; // segundos restantes
  isValid: boolean;
  lostFocusSeconds: number;
  invalidReason?: PomodoroInvalidationReason;
  startedAt?: string; // ISO
  endedAt?: string; // ISO
  studyGoal?: string;
  studySubject?: string;
};

export type StartPomodoroPayload = {
  duration?: number;
  mode?: Pomodoro['mode'];
  studyActivity?: PomodoroStudyActivityMetadata;
};
