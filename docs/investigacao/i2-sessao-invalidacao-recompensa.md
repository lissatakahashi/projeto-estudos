# Investigação Técnica: Máquina de Estados da Sessão Pomodoro, Medição de Tempo e Recompensa de Moedas

## 1. Escopo e Visão Geral

O repositório contém duas implementações distintas de Pomodoro:

1. **Aplicação principal (`tcc-prototype-web/`)**: SPA em React, TypeScript, Zustand e Supabase, contendo máquina de estados de ciclo, regras de conclusão/invalidação, persistência em `localStorage`, persistência remota e migrações SQL. É o foco principal deste relatório.
2. **Protótipo estático legado na raiz (`pomodoro.html` e `script.js`)**: implementação anterior sem backend ou migrações, documentada na Seção 9 para completude da revisão.

Nenhuma suposição foi feita sobre comportamentos não presentes no código ou nas migrações. Itens ausentes no repositório estão explicitamente marcados como **"não encontrado"**.

---

## 2. Arquitetura da Máquina de Estados (`tcc-prototype-web`)

A sessão Pomodoro não é controlada por um único enum isolado, mas por **três camadas de estado acopladas**:

### 2.1 Estado do objeto de sessão ativa (`Pomodoro`)
Definido em `tcc-prototype-web/src/domain/pomodoro/types/Pomodoro.ts:30-43` e `tcc-prototype-web/src/domain/pomodoro/types/enums/PomodoroStatus.ts:12`:

- `PomodoroMode`: `'focus' | 'short_break' | 'long_break'` (`tcc-prototype-web/src/domain/pomodoro/types/enums/PomodoroMode.ts:11`).
- `PomodoroStatus`: `'idle' | 'running' | 'paused' | 'finished'` (`tcc-prototype-web/src/domain/pomodoro/types/enums/PomodoroStatus.ts:12`).
- Campos de controle de validade e tempo: `duration`, `remaining`, `isValid`, `lostFocusSeconds`, `invalidReason`, `startedAt`, `endedAt` (`tcc-prototype-web/src/domain/pomodoro/types/Pomodoro.ts:35-40`).
- **Observação factual de runtime**: na store (`tcc-prototype-web/src/state/usePomodoroStore.ts:231, 510, 727, 1001`), quando não há sessão ativa o campo `pomodoro` é `null`. Atribuição de `status: 'idle'` em um objeto `Pomodoro` em runtime: **não encontrado**. Quando iniciada, a sessão entra diretamente em `status: 'running'` (`tcc-prototype-web/src/state/usePomodoroStore.ts:287, 521`), pode alternar para `'paused'` (`tcc-prototype-web/src/state/usePomodoroStore.ts:373`) e retornar a `'running'` (`tcc-prototype-web/src/state/usePomodoroStore.ts:395`). O valor `status: 'finished'` é criado em um objeto temporário `updatedPomodoro` para persistência em `public.pomodoros` (`tcc-prototype-web/src/state/usePomodoroStore.ts:460, 555`), enquanto `state.pomodoro` na store passa imediatamente para `null` ou para o novo objeto `'running'` da próxima fase (`tcc-prototype-web/src/state/usePomodoroStore.ts:510-535`).

### 2.2 Estado da máquina de ciclo (`PomodoroCycleState`)
Definido em `tcc-prototype-web/src/domain/pomodoro/types/PomodoroCycle.ts:4-14` e operado por funções puras em `tcc-prototype-web/src/domain/pomodoro/usecases/pomodoroCycleMachine.ts:1-154`:

- `PomodoroCyclePhase`: `'idle' | 'focus' | 'short_break' | 'long_break' | 'paused' | 'completed'` (`tcc-prototype-web/src/domain/pomodoro/types/PomodoroCycle.ts:4`).
- Transições puras:
  - `createIdlePomodoroCycleState(settings)` (`pomodoroCycleMachine.ts:39-51`): `phase: 'idle'`, `activeMode: 'focus'`, `nextMode: 'focus'`, `focusSessionsCompletedInCycle: 0`, `totalFocusSessionsCompleted: 0`.
  - `startPomodoroCycle(currentState, settings, mode)` (`pomodoroCycleMachine.ts:77-84`): `phase: mode`, `activeMode: mode`, calcula `phaseDurationSeconds` e `nextMode`.
  - `pausePomodoroCycle(currentState)` (`pomodoroCycleMachine.ts:86-99`): aceita apenas `phase` em `'focus' | 'short_break' | 'long_break'`; move `phase` para `'paused'` preservando `activeMode`.
  - `resumePomodoroCycle(currentState)` (`pomodoroCycleMachine.ts:101-114`): aceita apenas `phase === 'paused'`; restaura `phase` para `currentState.activeMode`.
  - `completeCurrentPhase(currentState, settings)` (`pomodoroCycleMachine.ts:120-139`): define `phase: 'completed'`, `remainingSeconds: 0`, e chama `getNextPhaseAfterCompletion` (`pomodoroCycleMachine.ts:53-75`):
    - Se `completedMode === 'focus'`: soma `+1` em `focusSessionsCompletedInCycle` e `totalFocusSessionsCompleted`; se `updatedFocusInCycle >= settings.cyclesBeforeLongBreak` (padrão `4` em `tcc-prototype-web/src/domain/pomodoro/constants/pomodoroSettings.ts:8`), define `nextMode: 'long_break'` e zera `focusSessionsCompletedInCycle` para `0`; caso contrário define `nextMode: 'short_break'`.
    - Se `completedMode` for `'short_break'` ou `'long_break'`: define `nextMode: 'focus'` e mantém os contadores.
  - `moveToNextPhase(currentState, settings)` (`pomodoroCycleMachine.ts:141-145`): inicia `currentState.nextMode` em execução (`phase: targetMode`).
  - `resetPomodoroCycle(settings)` (`pomodoroCycleMachine.ts:116-118`): retorna ao estado `idle` (zerando `focusSessionsCompletedInCycle` e `totalFocusSessionsCompleted` de `cycleState`).
- **Comportamento efetivo na store (`usePomodoroStore.ts`)**:
  - No término natural por tempo esgotado (`tickPomodoro` em `usePomodoroStore.ts:344-346`), chama-se `completePomodoro({ autoStartNext: true, completionTrigger: 'timer_elapsed' })`. Assim, `phase: 'completed'` é um **estado transitório dentro da mesma execução**: `completeCurrentPhase` gera `phase: 'completed'` (`usePomodoroStore.ts:461-469`) e logo em seguida `moveToNextPhase` inicia automaticamente a próxima fase (`usePomodoroStore.ts:513-531`).
  - Na invalidação (`invalidateActivePomodoro` em `usePomodoroStore.ts:712-716`), chama-se `completePomodoro({ resetToFocus: true, autoStartNext: false, completionTrigger: reason })`, levando diretamente a `phase: 'idle'` e `pomodoro: null` (`usePomodoroStore.ts:509-535`).
  - Pela UI (`PomodoroPage.tsx:185-205, 402-412`), iniciar manualmente uma sessão exige preenchimento válido de `studyGoal` (mínimo 3 caracteres, `tcc-prototype-web/src/domain/pomodoro/types/PomodoroStudyActivity.ts:2-4`) e chama `start({ studyActivity })` sem informar `mode`, o que usa o padrão `opts.mode ?? 'focus'` (`usePomodoroStore.ts:266`). Pausas só são iniciadas automaticamente via `autoStartNext: true`.
  - A edição de configurações é bloqueada enquanto `activePomodoro && activePomodoro.status !== 'finished'` ou `cyclePhase` está em `'focus' | 'short_break' | 'long_break' | 'paused'` (`tcc-prototype-web/src/domain/pomodoro/usecases/pomodoroSettingsLock.ts:4-23`; `tcc-prototype-web/src/pages/Pomodoro/PomodoroPage.tsx:231-234, 344`).

### 2.3 Estado persistido no banco de dados (Supabase)
Existem duas tabelas de Pomodoro nas migrações:

1. **`public."pomodoroSessions"`** (`tcc-prototype-web/supabase/sql/pomodoro/create_pomodoro_sessions.sql:2-20`):
   - `"phaseType" TEXT NOT NULL CHECK ("phaseType" IN ('focus', 'short_break', 'long_break'))` (L5).
   - `"status" TEXT NOT NULL CHECK ("status" IN ('completed', 'invalidated', 'interrupted'))` (L10).
   - `"completedAt" TIMESTAMPTZ` (L11) — gravado com `endedAt` apenas quando `status === 'completed'`; `null` nos demais casos (`tcc-prototype-web/src/lib/supabase/pomodoroSessionService.ts:37`).
   - `"sourcePomodoroId" TEXT NOT NULL UNIQUE` (L16).
   - Colunas `"studyGoal"` e `"studySubject"` adicionadas/confirmadas em `tcc-prototype-web/supabase/sql/pomodoro/alter_pomodoro_sessions_add_study_activity.sql:1-3` e `create_pomodoro_sessions.sql:14-15`.
2. **`public.pomodoros`** (`tcc-prototype-web/supabase/sql/pomodoro/create_pomodoros.sql:2-13`):
   - Possui apenas `"isComplete" BOOLEAN DEFAULT FALSE` (L9), `"startedAt"` (L7), `"endedAt"` (L8) e `"metadata" JSONB` (L10), onde `mapPomodoroToRecord` grava `mode`, `isValid`, `invalidReason`, `lostFocusSeconds`, `studyGoal` e `studySubject` (`tcc-prototype-web/src/lib/supabase/pomodoroService.ts:207-223`).
   - No encerramento, `isComplete` é atualizado com `completionResolution.status === 'completed'` (`usePomodoroStore.ts:556-560`).

---

## 3. Diagrama de Estados (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> Idle: Inicialização padrão ou localStorage vazio

    state "Idle (pomodoro = null, phase = 'idle')" as Idle
    state "FocusRunning (mode = 'focus', status = 'running')" as FocusRunning
    state "FocusPaused (mode = 'focus', status = 'paused')" as FocusPaused
    state "ShortBreakRunning (mode = 'short_break', status = 'running')" as ShortBreakRunning
    state "LongBreakRunning (mode = 'long_break', status = 'running')" as LongBreakRunning
    state "BreakPaused (mode = 'short_break' | 'long_break', status = 'paused')" as BreakPaused
    state "CompletedFocus [transitório] (status = 'completed', +5 moedas se autenticado)" as CompletedFocus
    state "Invalidated [transitório] (status = 'invalidated' se foco, 0 moedas)" as Invalidated
    state "Interrupted [sem botão na UI] (status = 'interrupted' se foco, 0 moedas)" as Interrupted
    state "Expired24h [descarte local silencioso]" as Expired24h

    Idle --> FocusRunning: startPomodoro() [studyGoal válido]

    FocusRunning --> FocusPaused: pausePomodoro() [phaseEndsAtEpochMs = null]
    FocusPaused --> FocusRunning: resumePomodoro() [recalcula phaseEndsAtEpochMs]

    FocusRunning --> FocusRunning: tickPomodoro() [nextRemaining > 0]
    FocusRunning --> FocusRunning: visibilitychange visible [opção ligada OU acumulado <= 15s]
    FocusRunning --> FocusRunning: reload / reabrir navegador [<= 24h e phaseEndsAtEpochMs > now]

    FocusRunning --> CompletedFocus: tickPomodoro() [nextRemaining <= 0, trigger = 'timer_elapsed', isValid = true]
    CompletedFocus --> ShortBreakRunning: autoStartNext [focosNoCiclo < cyclesBeforeLongBreak]
    CompletedFocus --> LongBreakRunning: autoStartNext [focosNoCiclo >= cyclesBeforeLongBreak]

    FocusRunning --> Invalidated: Botão Cancelar [resetPomodoro -> 'manual_cancel']
    FocusPaused --> Invalidated: Botão Cancelar [resetPomodoro -> 'manual_cancel']
    FocusRunning --> Invalidated: Rota != /pomodoro + confirm() ['route_change']
    FocusPaused --> Invalidated: Rota != /pomodoro + confirm() ['route_change']
    FocusRunning --> Invalidated: visibilitychange visible [opção desligada E lostFocusSeconds + diffSec > 15 -> 'tab_hidden_timeout']

    FocusRunning --> Interrupted: advanceToNextPhase() ['manual_advance', sem controle na UI]
    FocusPaused --> Interrupted: advanceToNextPhase() ['manual_advance', sem controle na UI]
    Interrupted --> ShortBreakRunning: autoStartNext [focosNoCiclo < cyclesBeforeLongBreak]
    Interrupted --> LongBreakRunning: autoStartNext [focosNoCiclo >= cyclesBeforeLongBreak]

    ShortBreakRunning --> BreakPaused: pausePomodoro()
    LongBreakRunning --> BreakPaused: pausePomodoro()
    BreakPaused --> ShortBreakRunning: resumePomodoro() [activeMode = 'short_break']
    BreakPaused --> LongBreakRunning: resumePomodoro() [activeMode = 'long_break']

    ShortBreakRunning --> FocusRunning: tickPomodoro() [nextRemaining <= 0, autoStartNext = true, não persiste em pomodoroSessions]
    LongBreakRunning --> FocusRunning: tickPomodoro() [nextRemaining <= 0, autoStartNext = true, não persiste em pomodoroSessions]

    ShortBreakRunning --> Invalidated: Cancelar ('manual_cancel') ou Rota confirmada ('route_change') [não persiste em pomodoroSessions]
    LongBreakRunning --> Invalidated: Cancelar ('manual_cancel') ou Rota confirmada ('route_change') [não persiste em pomodoroSessions]
    BreakPaused --> Invalidated: Cancelar ('manual_cancel') ou Rota confirmada ('route_change') [não persiste em pomodoroSessions]

    Invalidated --> Idle: resetPomodoroCycle() [pomodoro = null]

    FocusRunning --> Expired24h: mount /pomodoro com now - startedAt > 24h [clearExpiredSession()]
    FocusPaused --> Expired24h: mount /pomodoro com now - startedAt > 24h [clearExpiredSession()]
    ShortBreakRunning --> Expired24h: mount /pomodoro com now - startedAt > 24h [clearExpiredSession()]
    LongBreakRunning --> Expired24h: mount /pomodoro com now - startedAt > 24h [clearExpiredSession()]
    BreakPaused --> Expired24h: mount /pomodoro com now - startedAt > 24h [clearExpiredSession()]
    Expired24h --> Idle: limpeza local [sem gravar em history nem pomodoroSessions]
```

---

## 4. Condições para Concluída, Cancelada, Invalidada e Interrompida

A classificação final de qualquer encerramento passa por `resolveFocusSessionCompletion` (`tcc-prototype-web/src/domain/pomodoro/usecases/focusSessionCompletion.ts:39-87`):

### 4.1 Concluída (`status: 'completed'`)
Todas as condições abaixo precisam ser verdadeiras simultaneamente (`focusSessionCompletion.ts:46-80`):
1. `mode === 'focus'` (L46);
2. `isValid === true` (L55);
3. `trigger` não está em `INVALIDATING_TRIGGERS` (`manual_cancel`, `route_change`, `page_unload`, `component_unmount`, `tab_hidden_timeout`) (L27-33, L64);
4. `trigger === 'timer_elapsed'` (L73).

**Único caminho de disparo em runtime**: `tickPomodoro()` em `usePomodoroStore.ts:344-346` quando `p.status === 'running'` e `nextRemaining <= 0`.

**Efeitos**:
- `shouldPersist: true`, `shouldCountAsCompletedFocus: true`, `actualDurationSeconds: planned` (`focusSessionCompletion.ts:74-79`);
- Incrementa `completedFocusSessionsCount` e `totalFocusStudySeconds` locais (`usePomodoroStore.ts:477-478`);
- Persiste em `public.pomodoros` com `isComplete: true` se autenticado e `p.pomodoroId.length > 20` (`usePomodoroStore.ts:554-561`);
- Persiste em `public."pomodoroSessions"` via `upsert(..., { onConflict: 'sourcePomodoroId' })` com `status: 'completed'` e `completedAt: endedAt` se autenticado (`usePomodoroStore.ts:563-582`; `pomodoroSessionService.ts:37, 74`);
- Avalia conquistas/badges (`usePomodoroStore.ts:592-594`);
- Executa `awardFocusSessionCoins` → RPC `award_focus_session_coins` (`usePomodoroStore.ts:596-605`);
- Como `autoStartNext: true`, inicia automaticamente `short_break` ou `long_break` (`usePomodoroStore.ts:513-531`).

### 4.2 Cancelada (Cancelamento Manual)
**Não existe** um status literal `'cancelled'`/`'canceled'` no domínio (`PomodoroStatus.ts:12`, `focusSessionCompletion.ts:10`) nem nas migrações SQL (`create_pomodoro_sessions.sql:10`).

- Clicar em **"Cancelar sessão"** (`PomodoroPage.tsx:426-435, 451-460`) executa `handleCancel` (`PomodoroPage.tsx:227-229`) → `resetPomodoro()` (`usePomodoroStore.ts:719-724`) → `invalidateActivePomodoro('manual_cancel')` (`usePomodoroStore.ts:722`).
- Portanto, toda sessão ativa cancelada manualmente é classificada e persistida (quando `mode === 'focus'`) como **`status: 'invalidated'`** com `invalidReason: 'manual_cancel'`, `trigger: 'manual_cancel'` e `completedAt: null`, sem moedas, e o ciclo é resetado para `'idle'` (`usePomodoroStore.ts:683-717`; `focusSessionCompletion.ts:55-71`).
- Quando `resetPomodoro()` é chamado com `pomodoro === null`, apenas reseta `cycleState` para `'idle'` (`usePomodoroStore.ts:726-734`).

### 4.3 Invalidada (`status: 'invalidated'`)
Ocorre em `resolveFocusSessionCompletion` (`focusSessionCompletion.ts:55-71`) quando `mode === 'focus'` **e** (`!isValid` **ou** `trigger` está em `INVALIDATING_TRIGGERS`).

Os 5 motivos definidos em `POMODORO_INVALIDATION_REASONS` (`tcc-prototype-web/src/domain/pomodoro/types/PomodoroInvalidation.ts:1-7`) têm o seguinte status no código de produção:

| Motivo (`PomodoroInvalidationReason`) | Condição de disparo em produção | Evidência (arquivo:linha) |
|---|---|---|
| `'manual_cancel'` | **Ativo**: clique no botão "Cancelar sessão" (em `running` ou `paused`). | `PomodoroPage.tsx:227-229, 426-435, 451-460`; `usePomodoroStore.ts:719-724` |
| `'route_change'` | **Ativo**: sair da rota `/pomodoro` para outra rota com sessão ativa (`status !== 'finished'`) e confirmar `window.confirm`. | `router.tsx:24-48`; `pomodoroExitProtection.ts:6-8` |
| `'tab_hidden_timeout'` | **Ativo**: voltar à aba (`visibilitychange` com `!document.hidden`) com `keepSessionRunningOnHiddenTab === false`, `mode === 'focus'`, `status === 'running'` e `lostFocusSeconds + diffSec > 15`. | `PomodoroPage.tsx:115-127`; `usePomodoroStore.ts:47, 748-781` |
| `'page_unload'` | **Caller em produção não encontrado.** Existe apenas no tipo, no label, no resolver e em teste unitário. | `PomodoroInvalidation.ts:4`; `focusSessionCompletion.ts:30`; `focusSessionCompletion.test.ts:91-99` |
| `'component_unmount'` | **Caller em produção não encontrado.** Existe apenas no tipo, no label e no resolver; o cleanup de `PomodoroPage` apenas remove listeners. | `PomodoroInvalidation.ts:5`; `focusSessionCompletion.ts:31`; `PomodoroPage.tsx:142-145` |

**Efeito colateral observado na UI ao invalidar (usuário autenticado)**: em `usePomodoroStore.ts:563-648`, `awardFocusSessionCoins` é chamado também quando `completionResolution.status === 'invalidated'`. O usecase rejeita no cliente retornando `reason: 'not_eligible'` (`awardFocusSessionCoins.ts:28-35`), o que faz `usePomodoroStore.ts:641-648` sobrescrever `completionFeedback` (anteriormente preenchido com o motivo da invalidação em `usePomodoroStore.ts:487-500`) pela mensagem genérica `'A sessao foi registrada, mas nao atende aos criterios para receber moedas.'`.

### 4.4 Interrompida (`status: 'interrupted'`) e Fases de Pausa
- **Para `mode === 'focus'`**: ocorre em `resolveFocusSessionCompletion` (`focusSessionCompletion.ts:82-87`) quando `isValid === true` e `trigger` é `'manual_advance'`, `'reset'` ou `'system'`.
  - `advanceToNextPhase()` usa `trigger: 'manual_advance'` (`usePomodoroStore.ts:737-746`), mas **não possui nenhum botão ou chamada na UI** (caller de UI: **não encontrado**).
  - `trigger: 'reset'` não possui caller em produção (**não encontrado** — `resetPomodoro` usa `'manual_cancel'`).
  - `trigger: 'system'` é o default de `completePomodoro()` sem opções (`usePomodoroStore.ts:436`); caller direto sem `completionTrigger` na UI: **não encontrado**.
- **Para `mode === 'short_break'` ou `'long_break'`**: `resolveFocusSessionCompletion` sempre retorna `{ shouldPersist: false, shouldCountAsCompletedFocus: false, status: 'interrupted' }` (`focusSessionCompletion.ts:46-53`). Pausas não são gravadas em `public."pomodoroSessions"` (`usePomodoroStore.ts:563`), não geram moedas, e ao atualizar `public.pomodoros` ficam com `isComplete: false` (`usePomodoroStore.ts:557`).

---

## 5. Comportamento Detalhado por Cenário

### 5.1 Troca de guia com a opção desligada (`false`) e ligada (`true`)

A opção é `settings.keepSessionRunningOnHiddenTab` (padrão `false`, `pomodoroSettings.ts:9`; coluna SQL `"keepSessionRunningOnHiddenTab" BOOLEAN NOT NULL DEFAULT FALSE` em `create_user_pomodoro_settings.sql:7` e `alter_user_pomodoro_settings_keep_session_hidden.sql:1-2`; switch na UI em `PomodoroPage.tsx:575-588`).

#### Com a opção DESLIGADA (`keepSessionRunningOnHiddenTab === false`)
1. Ao alternar para outra guia (`document.hidden === true`), `onVisibility` (`PomodoroPage.tsx:115-117`) apenas registra `hiddenAtRef.current = Date.now()`. **Nenhum temporizador de invalidação é agendado enquanto a guia permanece oculta.**
2. Ao retornar para a guia (`document.hidden === false`), `onVisibility` calcula `diffSec = Math.round((Date.now() - hiddenAtRef.current) / 1000)` (`PomodoroPage.tsx:119-121`) e, se `diffSec > 0`, chama `penalizeLostFocus(diffSec)` (`PomodoroPage.tsx:122-123`).
3. Em `penalizeLostFocus` (`usePomodoroStore.ts:748-781`):
   - **Só atua se `p.status === 'running' && p.mode === 'focus'`** (L751). Em `paused`, `short_break` ou `long_break`, trocar de guia não penaliza nem invalida.
   - **É cumulativo na mesma sessão de foco**: `lost = p.lostFocusSeconds + seconds` (L753).
   - **Limiar**: `LOST_FOCUS_THRESHOLD = 15` (`usePomodoroStore.ts:47`), com comparação estrita `lost > LOST_FOCUS_THRESHOLD` (L754).
     - Se `lost <= 15`: sessão continua válida (`isValid: true`), salvando o acumulado em `localStorage` e em `pomodoros.metadata` (L755-776).
     - Se `lost > 15` (≥ 16 segundos inteiros acumulados): define `isValid: false`, `invalidReason: 'tab_hidden_timeout'` e chama `invalidateActivePomodoro('tab_hidden_timeout')` (L754-780) → `status: 'invalidated'`, 0 moedas, volta a `idle`.
4. **Falha/brecha encontrada no código (conclusão enquanto a guia permanece oculta)**:
   - O `setInterval` de `PomodoroPage.tsx:148-159` permanece ativo enquanto a guia está oculta, e `tickPomodoro()` (`usePomodoroStore.ts:336-362`) **não verifica `document.hidden` nem `hiddenAtRef`**.
   - Se a guia ficar oculta até ultrapassar `phaseEndsAtEpochMs` e o navegador executar um único tick do `setInterval` enquanto a guia ainda estiver oculta, `nextRemaining <= 0` dispara `completePomodoro({ autoStartNext: true, completionTrigger: 'timer_elapsed' })` **com `isValid: true`** (`usePomodoroStore.ts:342-346`), concluindo a sessão como `'completed'` válida e creditando 5 moedas antes de `visibilitychange` (retorno à guia) jamais ocorrer.
   - Se o usuário retornar à guia **antes** de `tickPomodoro` concluir e o tempo oculto acumulado superar 15s, `onVisibility` invalida primeiro com `'tab_hidden_timeout'`.
5. **Hook não utilizado**: existe `tcc-prototype-web/src/hooks/usePageVisibility.ts:1-24`, que apenas executa `console.log('Page was hidden > 15s')`, mas **não é importado nem chamado** em nenhum ponto do projeto.

#### Com a opção LIGADA (`keepSessionRunningOnHiddenTab === true`)
1. Ao sair da guia, `hiddenAtRef.current = Date.now()` é gravado (`PomodoroPage.tsx:116-117`).
2. Ao voltar à guia, `shouldPenalizeOnHiddenTab = !usePomodoroStore.getState().settings.keepSessionRunningOnHiddenTab` resulta em `false` (`PomodoroPage.tsx:122`), logo `penalize(diffSec)` não é chamado (L123).
3. `lostFocusSeconds` não aumenta e a sessão **não é invalidada**. O tempo continua correndo em relação a `phaseEndsAtEpochMs` e conclui normalmente como `'completed'` quando `nextRemaining <= 0`.

### 5.2 Recarregar a página
1. **Confirmação de saída**: se `isPomodoroProgressAtRisk(state.pomodoro)` (`pomodoro !== null && pomodoro.status !== 'finished'`, `pomodoroExitProtection.ts:6-8`), o listener `beforeunload` (`PomodoroPage.tsx:129-140`) chama `event.preventDefault(); event.returnValue = ''`, exibindo o prompt nativo do navegador. Se cancelado, nada muda.
2. **Se o reload for confirmado**: **não há invalidação**. Nenhum listener de `unload` ou `pagehide` existe (**não encontrado**), e `'page_unload'` não tem caller em produção.
3. **Reidratação após o reload**:
   - O estado já foi gravado em `localStorage['pomodoro_state_v1']` (`usePomodoroStore.ts:46, 113-124, 312-318, 355-361, 375-381, 397-403`).
   - Ao recarregar o módulo (`usePomodoroStore.ts:1023-1041`) e ao montar `PomodoroPage` (`load(); clearExpiredSession();` em `PomodoroPage.tsx:111-112`):
     - Se `now - startedAt <= 24h`: a sessão é **restaurada no mesmo estado** (`'running'` ou `'paused'`). Se estava `'running'` e `phaseEndsAtEpochMs > now`, o `setInterval` retoma a contagem normalmente; se `phaseEndsAtEpochMs <= now`, o primeiro tick de `tickPomodoro` (1s depois) calcula `nextRemaining = 0` e **conclui como `'completed'` válida (creditando moedas se autenticado)** (`usePomodoroStore.ts:342-346`).
     - Se `now - startedAt > 24h`: `clearExpiredSession()` (`usePomodoroStore.ts:992-1010`) descarta a sessão silenciosamente (`pomodoro: null`, `cycleState: idle`), **sem** gravar item no histórico local nem registro `'invalidated'` no Supabase.
4. **Divergência com texto da UI**: o rodapé de `PomodoroPage.tsx:492` afirma que recarregamento invalida a sessão (`"...recarregamento, fechamento..."`), mas o código implementado **restaura e mantém a sessão válida**.
5. **Efeito colateral no 1º segundo após `startPomodoro`**: `startPomodoro` grava `initialId = Date.now().toString()` no `localStorage` (`usePomodoroStore.ts:282, 312-318`) e, quando `createPomodoroSupabase` retorna o UUID do banco, atualiza apenas o estado em memória sem chamar `saveToStorage` imediatamente (`usePomodoroStore.ts:324-330`). Um reload antes do próximo tick que chame `saveToStorage` restaura o `initialId` numérico em vez do UUID; ao concluir, `p.pomodoroId.length > 20` será `false` (`usePomodoroStore.ts:554`), deixando `public.pomodoros.isComplete = false`, embora `pomodoroSessions` seja salvo com `sourcePomodoroId = initialId`.

### 5.3 Fechar o navegador (ou fechar a guia)
1. **Ao fechar**: se `isPomodoroProgressAtRisk(state.pomodoro)` for verdadeiro, `beforeunload` exibe confirmação nativa (`PomodoroPage.tsx:129-140`). Se confirmado, **nenhuma invalidação é executada** (listeners `unload`/`pagehide` e `navigator.sendBeacon`: **não encontrado**).
2. **Com o navegador fechado**: o estado permanece em `localStorage['pomodoro_state_v1']` com `phaseEndsAtEpochMs`. No banco, `public.pomodoros` permanece com `isComplete: false` e `endedAt: null`, e nenhum registro existe em `public."pomodoroSessions"`. Job/cron/trigger de expiração no servidor ou Service Worker: **não encontrado**.
3. **Ao reabrir o navegador e acessar `/pomodoro`**:
   - **Passaram-se > 24h desde `startedAt`**: `clearExpiredSession()` limpa localmente para `idle` sem gravar `invalidated` (`usePomodoroStore.ts:992-1010`).
   - **Passaram-se ≤ 24h e `Date.now() >= phaseEndsAtEpochMs` (sessão estava `'running'`)**: no primeiro tick (1s após montar `/pomodoro`), `getRemainingFromEndsAt` retorna `0` (`usePomodoroStore.ts:138-141, 342-345`) e `completePomodoro` **conclui a sessão de foco como `'completed'` válida e credita 5 moedas** (se autenticado), mesmo tendo o navegador ficado fechado durante toda a duração!
   - **Passaram-se ≤ 24h e ainda resta tempo**: continua contando de `phaseEndsAtEpochMs - Date.now()`.
   - **Sessão estava `'paused'` e ≤ 24h**: reabre pausada com o mesmo `remaining`.
   - **Ao reabrir em outra rota (não `/pomodoro`)**: `usePomodoroStore.ts:1023-1041` reidrata o estado na store, mas sem montar `PomodoroPage` nem `clearExpiredSession` nem `setInterval` executam.

### 5.4 Navegar para outra rota
Controlado por `PomodoroAbandonmentRouteGuard` em `tcc-prototype-web/src/app/router.tsx:24-48`:

1. Monitora transições de `previousPathnameRef.current === '/pomodoro'` para `location.pathname !== '/pomodoro'` (`router.tsx:31`).
2. Se `isPomodoroProgressAtRisk(state.pomodoro)` (`pomodoro !== null && pomodoro.status !== 'finished'`, tanto `running` quanto `paused`, em qualquer `mode`), exibe `window.confirm(POMODORO_EXIT_CONFIRMATION_MESSAGE)` (`router.tsx:34-35`; `pomodoroExitProtection.ts:3-8`).
3. **Se o usuário cancelar o `confirm`**: executa `navigate('/pomodoro', { replace: true })` e mantém a sessão ativa (`router.tsx:36-40`). Como o guard roda em `useEffect` pós-navegação, `PomodoroPage` chega a desmontar e remontar, reidratando do `localStorage` sem invalidar (mas zerando `hiddenAtRef` e reiniciando o `setInterval`).
4. **Se o usuário confirmar o `confirm`**: executa `void state.invalidateActivePomodoro('route_change')` (`router.tsx:42`):
   - Em `mode === 'focus'`: persiste `status: 'invalidated'` com `invalidReason: 'route_change'` em `history` local e em `public."pomodoroSessions"` (se autenticado), sem moedas, e reseta para `idle`.
   - Em `short_break` / `long_break`: registra apenas no `history` local com `isValid: false, invalidReason: 'route_change'`, não persiste em `pomodoroSessions` e reseta para `idle`.
5. **Caso especial — Logout na `Navbar` estando em `/pomodoro`**: `Navbar.tsx:37-40` chama `await supabase.auth.signOut()` antes de `navigate('/')`. O `signOut` limpa `userId` para `null` via `onAuthStateChange` (`usePomodoroStore.ts:1014-1016`); depois, ao confirmar saída no guard, `invalidateActivePomodoro('route_change')` encontra `authenticatedUserId = null` e só invalida localmente, sem gravar `invalidated` no Supabase.

### 5.5 Suspender o computador
- **Detecção de suspensão do SO, salto de relógio, drift de timer ou `WakeLock`**: **não encontrado**.
- **Comportamento determinado pelo código**:
  - Como `tickPomodoro` mede o tempo restante via `Math.ceil((phaseEndsAtEpochMs - Date.now()) / 1000)` (`usePomodoroStore.ts:138-141, 342`), todo o tempo em que o computador ficou suspenso é contabilizado como tempo decorrido assim que o relógio do sistema avança.
  - Se a sessão estava `'paused'`: `phaseEndsAtEpochMs` é `null` (`usePomodoroStore.ts:374`) e `penalizeLostFocus` ignora `status !== 'running'` (`usePomodoroStore.ts:751`), logo suspender não altera o tempo restante nem invalida.
  - Se a sessão estava `'running'`:
    - Se `keepSessionRunningOnHiddenTab === true` (ou se o navegador/SO não disparar `visibilitychange` durante a suspensão — comportamento externo ao código, não determinável apenas pelo repositório): ao retomar, o cronômetro salta para o novo `remaining`; se `Date.now() >= phaseEndsAtEpochMs`, o próximo tick conclui a sessão como **`'completed'` válida e credita 5 moedas** (se autenticado).
    - Se `keepSessionRunningOnHiddenTab === false`, `mode === 'focus'`, e o navegador/SO disparar `visibilitychange` (`hidden` → `visible`) antes do `tickPomodoro` concluir: se o tempo suspenso acumulado superar 15s, `penalizeLostFocus` invalida a sessão com `'tab_hidden_timeout'` (`PomodoroPage.tsx:115-126`; `usePomodoroStore.ts:748-781`). Caso `tickPomodoro` execute antes do retorno de visibilidade com `Date.now() >= phaseEndsAtEpochMs`, conclui como `'completed'` válida.

### 5.6 Perder a conexão
- **Listeners `online`/`offline`, `navigator.onLine`, Service Worker ou fila de retry/sincronização offline**: **não encontrado**.
- **Comportamento no código por etapa**:
  1. **Início (`startPomodoro`)**: cria a sessão localmente e salva em `localStorage` antes da rede (`usePomodoroStore.ts:297-318`). Se `createPomodoroSupabase` falhar, o erro é ignorado (`usePomodoroStore.ts:324-331`) e `pomodoroId` permanece como o timestamp `Date.now().toString()` (`length <= 20`).
  2. **Execução (`tickPomodoro`, `pausePomodoro`, `resumePomodoro`, `penalizeLostFocus`)**: o cronômetro continua funcionando 100% localmente; falhas em `updatePomodoroSupabase` não interrompem o fluxo nem são enfileiradas (`usePomodoroStore.ts:383-385, 405-407, 771-776`).
  3. **Conclusão/Invalidação (`completePomodoro`)**:
     - Primeiro atualiza o estado local, o `history`, os contadores locais, grava em `localStorage` e já inicia a próxima fase se `autoStartNext: true` (`usePomodoroStore.ts:513-551`).
     - Depois tenta `registerFocusSession` (`usePomodoroStore.ts:566-582`). Se falhar por falta de conexão, entra em `if (sessionError)` (`usePomodoroStore.ts:584-590`), exibe o alerta `"Sessao concluida, mas nao foi possivel registrar a recompensa. ..."`, **não chama `awardFocusSessionCoins`** e, no bloco `finally`, grava `lastCompletionPomodoroId = completionSourceId` (`usePomodoroStore.ts:675-680`). **Não existe reenvio quando a rede retornar: a sessão fica sem registro em `pomodoroSessions` e as 5 moedas são perdidas definitivamente.**
     - Se `registerFocusSession` suceder mas `awardFocusSessionCoins` falhar por rede, `awardFocusSessionCoins` retorna `reason: 'integrity_error'` (`awardFocusSessionCoins.ts:53-60`) e exibe alerta em `usePomodoroStore.ts:626-632`, igualmente sem mecanismo de retry.
  4. **Configurações**: `loadSettings` faz fallback para `localStorage` com mensagem de aviso (`usePomodoroStore.ts:873-886`); `saveSettings` grava em `localStorage` e retorna `false` com erro na UI se o upsert no Supabase falhar (`usePomodoroStore.ts:939-962`).

### 5.7 Abrir duas guias
- **Sincronização entre guias**:
  - `window.addEventListener('storage', ...)`: **não encontrado**.
  - `BroadcastChannel` / `SharedWorker` / Web Locks: **não encontrado**.
  - `usePomodoroRealtime` existe em `tcc-prototype-web/src/lib/supabase/hooks.ts:40-61`, porém **não é chamado em nenhum lugar** do código.
- **Mecanismo compartilhado existente**: apenas `localStorage['pomodoro_state_v1']`, lido na carga do módulo (`usePomodoroStore.ts:1023-1041`) e no mount de `PomodoroPage` (`PomodoroPage.tsx:111`), e sobrescrito a cada segundo em `tickPomodoro` (`usePomodoroStore.ts:355-361`).
- **Efeitos concretos em 3 cenários**:
  1. **Ambas abertas em `/pomodoro` no estado `idle`, iniciando sessões independentes**: como o estado em memória de cada guia é independente, o usuário consegue clicar "Iniciar sessão" na Guia A e na Guia B, criando **dois `pomodoroId` / UUIDs distintos** rodando simultaneamente (a guarda `state.pomodoro && state.pomodoro.status !== 'finished'` em `usePomodoroStore.ts:258` só checa a memória local da guia). Ambas sobrescrevem `localStorage` alternadamente a cada tick e, ao concluir (com `keepSessionRunningOnHiddenTab: true`, ou janelas visíveis lado a lado, ou pela brecha da Seção 5.1), **ambas creditam 5 moedas cada (+10 moedas no total)**.
  2. **Guia B aberta logo após Guia A iniciar a sessão (janela de corrida do `pomodoroId`)**: Guia A salva `initialId = Date.now().toString()` em `localStorage` (`usePomodoroStore.ts:282, 312-318`), depois atualiza apenas sua memória com o UUID retornado pelo Supabase (`usePomodoroStore.ts:324-330`) sem chamar `saveToStorage`. Se Guia B montar nessa janela (antes do próximo tick de Guia A persistir o UUID), Guia A fica com `pomodoroId = <UUID>` e Guia B com `pomodoroId = <timestamp>`. Ao terminar, **cada guia envia um `sourcePomodoroId` diferente** para `pomodoroSessions`, criando **2 linhas e 2 créditos (+10 moedas) pela mesma sessão**.
  3. **Guia B aberta depois de Guia A já ter persistido o UUID em `localStorage` (mesmo `pomodoroId`)**:
     - Ambas rodam `setInterval` independentes para o mesmo `phaseEndsAtEpochMs`.
     - Se ambas concluírem normalmente com o mesmo `sourcePomodoroId`, o `upsert` com `onConflict: 'sourcePomodoroId'` (`pomodoroSessionService.ts:74`) converge para o mesmo `sessionId`, e a RPC `award_focus_session_coins` bloqueia o segundo crédito via `wallet_transactions_reference_unique` (retornando `reason: 'duplicate'`, `usePomodoroStore.ts:633-640`).
     - **Porém, se `keepSessionRunningOnHiddenTab === false`**, caso Guia A conclua (`status: 'completed'`, +5 moedas) e o usuário volte posteriormente à Guia B (que ficou oculta > 15s e ainda mantinha a sessão antiga em memória), Guia B dispara `invalidateActivePomodoro('tab_hidden_timeout')` → `registerFocusSession` faz `upsert` no mesmo `sourcePomodoroId` (`pomodoroSessionService.ts:74`) e **sobrescreve a linha no banco de `status: 'completed'` para `status: 'invalidated'` e `completedAt: null`**, mantendo as 5 moedas já creditadas na carteira!

---

## 6. Como o Tempo é Medido

Na aplicação principal (`tcc-prototype-web`), o tempo usa um **modelo híbrido centrado em timestamps (`Date.now()`)**, com `setInterval` atuando como agendador de atualização e com fallback de decremento:

1. **Fonte de verdade principal — Timestamp de término (`phaseEndsAtEpochMs`)**:
   - No início: `phaseEndsAtEpochMs = Date.now() + duration * 1000` (`usePomodoroStore.ts:280`).
   - Ao retomar da pausa: `phaseEndsAtEpochMs = Date.now() + p.remaining * 1000` (`usePomodoroStore.ts:394`).
   - Ao auto-iniciar próxima fase: `phaseEndsAtEpochMs = Date.now() + runningCycle.remainingSeconds * 1000` (`usePomodoroStore.ts:530`).
   - Cálculo de segundos restantes (`usePomodoroStore.ts:138-141`):
     ```ts
     function getRemainingFromEndsAt(phaseEndsAtEpochMs: number): number {
       const diff = Math.ceil((phaseEndsAtEpochMs - Date.now()) / 1000);
       return Math.max(0, diff);
     }
     ```
2. **Disparo periódico (`setInterval`) e fallback por contagem**:
   - `PomodoroPage.tsx:148-159` agenda `window.setInterval(() => { tick(); }, 1000)` enquanto `pomodoro && pomodoro.status === 'running'`.
   - Em `tickPomodoro()` (`usePomodoroStore.ts:342`):
     ```ts
     const nextRemaining = s.phaseEndsAtEpochMs ? getRemainingFromEndsAt(s.phaseEndsAtEpochMs) : p.remaining - 1;
     ```
     Ou seja: usa timestamp quando `phaseEndsAtEpochMs` existe, e **faz fallback para contagem regressiva `p.remaining - 1` por tick do `setInterval`** caso `phaseEndsAtEpochMs` seja `null`/falsy (ex.: estado legado hidratado sem esse campo).
   - **Detalhe de implementação no `useEffect`**: a lista de dependências é `[pomodoro, tick]` (`PomodoroPage.tsx:159`). Como `tickPomodoro()` cria um novo objeto `updated = { ...p, remaining: nextRemaining }` a cada tick (`usePomodoroStore.ts:353`), o React limpa e recria o `setInterval` a cada segundo. Isso não gera drift acumulado no tempo restante graças ao uso de `phaseEndsAtEpochMs`.
3. **Outras medições temporais no código**:
   - **Pausa (`pausePomodoro`)**: grava `remainingSeconds: p.remaining` e limpa `phaseEndsAtEpochMs: null` (`usePomodoroStore.ts:369-374`) sem recalcular `getRemainingFromEndsAt(s.phaseEndsAtEpochMs)` no instante exato do clique (descarta frações de sub-segundo desde o último tick).
   - **Tempo oculto da guia**: timestamps `Date.now()` em `hiddenAtRef.current` com arredondamento `Math.round((Date.now() - hiddenAtRef.current) / 1000)` (`PomodoroPage.tsx:117-121`).
   - **Expiração de 24h**: `Date.now() - new Date(p.startedAt).getTime() > 1000 * 60 * 60 * 24` (`usePomodoroStore.ts:996-999`).
   - **Duração efetiva persistida (`actualDurationSeconds`)**: para `'completed'`, grava `plannedDurationSeconds` exato (`focusSessionCompletion.ts:78`); para `'invalidated'`/`'interrupted'`, grava `clamp(planned - remaining, 0, planned)` (`focusSessionCompletion.ts:44, 60, 69, 86`).
   - **Relógio monotônico (`performance.now()`)**: **não encontrado** — toda medição usa `Date.now()` / `new Date()`, portanto depende do relógio de parede do sistema operacional.

---

## 7. Fórmula Exata das Moedas e Exemplos

### 7.1 Fórmula no domínio (TypeScript)
Em `tcc-prototype-web/src/domain/economy/usecases/calculateFocusReward.ts:5-10`:

```ts
export const COINS_PER_COMPLETED_SESSION = 5;

export function calculateFocusReward(input: CalculateFocusRewardInput): number {
  const safeDuration = Math.max(0, Math.floor(input.plannedDurationSeconds));
  return safeDuration > 0 ? COINS_PER_COMPLETED_SESSION : 0;
}
```

Portanto, a fórmula exata é uma **recompensa fixa (não proporcional à duração)**:

$$\text{moedas}(d) = \begin{cases} 5, & \text{se } \lfloor d \rfloor > 0 \text{ e sessão de foco concluída válida} \\ 0, & \text{caso contrário} \end{cases}$$

Onde $d = \text{plannedDurationSeconds}$.

Elegibilidade adicional no cliente (`tcc-prototype-web/src/domain/economy/usecases/awardFocusSessionCoins.ts:28-46` e `usePomodoroStore.ts:563`):
- `mode === 'focus'`, `completionStatus === 'completed'`, `isSessionValid === true`, usuário autenticado (`authenticatedUserId !== null`), e `calculateFocusReward(...) > 0`.

### 7.2 Fórmula no banco de dados (Migrações SQL)
Tanto na migração original (`tcc-prototype-web/supabase/sql/economy/create_wallet_economy.sql:73-112`) quanto na migração posterior (`tcc-prototype-web/supabase/sql/economy/alter_focus_session_reward_fixed_amount.sql:1-79`):

- A RPC `public.award_focus_session_coins(p_focus_session_id UUID, p_planned_duration_seconds INTEGER)` define:
  - `create_wallet_economy.sql:90, 111`: `v_coins_per_completed_session CONSTANT INTEGER := 5; v_reward := v_coins_per_completed_session;`
  - `alter_focus_session_reward_fixed_amount.sql:17, 53`: `v_reward CONSTANT INTEGER := 5;`
- O parâmetro `p_planned_duration_seconds` é recebido pela função, mas **não é utilizado no cálculo** da recompensa.
- A RPC exige usuário autenticado (`auth.uid() IS NOT NULL`) e existência de registro em `public."pomodoroSessions"` com `"sessionId" = p_focus_session_id`, `"status" = 'completed'` e `"userId" = auth.uid()` (`alter_focus_session_reward_fixed_amount.sql:22-36`).
- Os limites válidos configuráveis de foco são `5` a `120` minutos (`pomodoroSettings.ts:13`; `create_user_pomodoro_settings.sql:3`), e a tabela `pomodoroSessions` exige `"plannedDurationSeconds" > 0` (`create_pomodoro_sessions.sql:8`).

### 7.3 Exemplos para 5, 25 e 50 minutos

Assumindo sessão de `mode = 'focus'`, `status = 'completed'`, `isValid = true` e usuário autenticado:

| Duração planejada | `plannedDurationSeconds` | `calculateFocusReward` (cliente) | RPC `award_focus_session_coins` (banco) | Moedas creditadas |
|---:|---:|---:|---:|---:|
| **5 minutos** (mínimo permitido) | `300` | `Math.floor(300) > 0` → `5` | `v_reward = 5` | **5 moedas** |
| **25 minutos** (padrão) | `1500` | `Math.floor(1500) > 0` → `5` | `v_reward = 5` | **5 moedas** |
| **50 minutos** | `3000` | `Math.floor(3000) > 0` → `5` | `v_reward = 5` | **5 moedas** |

*(Referência adicional em teste unitário: `tcc-prototype-web/src/domain/economy/usecases/calculateFocusReward.test.ts:5-19` valida explicitamente que 1s, 300s e 7200s retornam sempre `5`, e `0` retorna `0`.)*

Para sessões invalidadas, interrompidas, pausas (`short_break`/`long_break`) ou usuários não autenticados: **0 moedas**.

---

## 8. Há Risco de Recompensa Dupla?

**Sim — há risco real de recompensa dupla (e múltipla).**

### 8.1 O que ESTÁ protegido (quando o mesmo `sessionId` / `sourcePomodoroId` é reutilizado)
1. **Trava em memória na store**: `completionInFlightPomodoroId` e `lastCompletionPomodoroId` impedem chamadas reentrantes/duplicadas na mesma aba para o mesmo `pomodoroId` (`usePomodoroStore.ts:417-425, 675-680, 688-693`).
2. **Unicidade por `sourcePomodoroId`**: `public."pomodoroSessions"` possui `"sourcePomodoroId" TEXT NOT NULL UNIQUE` (`create_pomodoro_sessions.sql:16`) e `registerFocusSession` usa `upsert(..., { onConflict: 'sourcePomodoroId' })` (`pomodoroSessionService.ts:74`), impedindo dois `sessionId` para o mesmo `sourcePomodoroId` enquanto a linha não for deletada.
3. **Idempotência transacional na RPC**: `public."walletTransactions"` possui `CONSTRAINT wallet_transactions_reference_unique UNIQUE ("userId", "referenceType", "referenceId", "transactionType", "reason")` (`create_wallet_economy.sql:19`). Na RPC `award_focus_session_coins` (`alter_focus_session_reward_fixed_amount.sql:42-73`), o `INSERT ... ON CONFLICT ON CONSTRAINT wallet_transactions_reference_unique DO NOTHING RETURNING "transactionId"` garante atomicamente que o `UPDATE public.wallets SET "balance" = "balance" + v_reward` só ocorra uma única vez para um mesmo `p_focus_session_id`.

### 8.2 Vetores concretos de recompensa dupla/múltipla encontrados no código e migrações

1. **Vetor 1 — Corrida de `pomodoroId` entre duas guias na MESMA sessão (bug de código sem ação maliciosa)**:
   - Em `usePomodoroStore.ts:282, 312-318`, `startPomodoro` grava `initialId = Date.now().toString()` no `localStorage`. Ao receber o UUID de `createPomodoroSupabase` (`usePomodoroStore.ts:324-330`), atualiza apenas o estado em memória da Guia A **sem chamar `saveToStorage` imediatamente**.
   - O mesmo padrão ocorre no auto-início da próxima fase em `completePomodoro` (`usePomodoroStore.ts:518, 543-551, 666-674`), agravado por múltiplos `await` de rede entre o `saveToStorage` (com `Date.now().toString()`) e o `createPomodoroSupabase` (que retorna o UUID).
   - Se a Guia B carregar `localStorage` nessa janela, Guia A conclui com `sourcePomodoroId = <UUID>` e Guia B conclui com `sourcePomodoroId = <timestamp>`. Por serem chaves distintas, o `UNIQUE("sourcePomodoroId")` não colide, gerando **2 `sessionId` distintos** em `pomodoroSessions` e **2 créditos de 5 moedas (+10 moedas) pela mesma sessão**.

2. **Vetor 2 — Sessões paralelas em duas (ou mais) guias**:
   - Sem sincronização entre guias (`storage` event / `BroadcastChannel`: **não encontrado**) e sem restrição no banco contra sessões simultâneas/sobrepostas por usuário em `create_pomodoros.sql` ou `create_pomodoro_sessions.sql`, abrir N guias em `/pomodoro` permite iniciar N sessões paralelas (especialmente com `keepSessionRunningOnHiddenTab: true`, janelas lado a lado visíveis, ou via conclusão em guia oculta da Seção 5.1). Cada guia gera seu próprio `sourcePomodoroId` e credita `+5` moedas (total `5 × N` moedas no mesmo intervalo de tempo).

3. **Vetor 3 — Políticas RLS permissivas e ausência de validação server-side nas tabelas financeiras/de sessão**:
   - `create_pomodoro_sessions.sql:34-49` concede diretamente ao usuário autenticado `INSERT`, `UPDATE` e `DELETE` em `public."pomodoroSessions"` apenas checando `auth.uid() = "userId"`:
     - Um cliente pode inserir linhas arbitrárias com `status = 'completed'` e qualquer `sourcePomodoroId` (não há FK para `pomodoros`, nem validação no banco de tempo real decorrido entre `startedAt` e `endedAt`, nem validação de `phaseType = 'focus'` na RPC `award_focus_session_coins` — `alter_focus_session_reward_fixed_amount.sql:26-31`), chamando `award_focus_session_coins` repetidamente.
     - Como há política `FOR DELETE` em `pomodoroSessions` (`create_pomodoro_sessions.sql:47-49`), deletar a linha e reinseri-la gera um novo `sessionId` (`DEFAULT gen_random_uuid()`, L3), contornando `wallet_transactions_reference_unique` (que referencia `sessionId`, não `sourcePomodoroId`).
   - `create_wallet_economy.sql:48-71` concede `INSERT` e `UPDATE` diretos em `public.wallets` e `INSERT` direto em `public."walletTransactions"` com `auth.uid() = "userId"`, permitindo alteração direta de saldo sem sequer passar pela RPC.

4. **Vetor 4 — Manipulação de `localStorage` antes da conclusão**:
   - Como `pomodoro.pomodoroId` e `phaseEndsAtEpochMs` ficam sem assinatura em `localStorage['pomodoro_state_v1']` (`usePomodoroStore.ts:113-124`), alterar `pomodoroId` (ou recriar o registro em outra aba com outro `pomodoroId`) gera novo `sourcePomodoroId` e novo crédito na conclusão.

---

## 9. Protótipo Legado na Raiz (`pomodoro.html` e `script.js`)

Para cobertura integral do repositório, registra-se o comportamento do protótipo estático localizado na raiz:

- **Estados**: controlados apenas pela variável `timer` (`null` = parado/pausado; handle de `setInterval` = rodando) em `script.js:11, 40-67`. Não há máquina de ciclo de pausas nem estados de invalidação (`invalidated`/`interrupted`: **não encontrado**).
- **Medição de tempo**: puramente por contagem regressiva em `setInterval(..., 1000)` com `timeLeft--` (`script.js:40-56`). A duração está hardcoded em `let duration = 2; // segundos para teste` (`script.js:9`), divergindo do texto inicial `25:00` no HTML (`pomodoro.html:21`).
- **Fórmula de moedas**: constante fixa `moedas += 5` salva em `localStorage.setItem("moedas", moedas)` ao final de cada ciclo (`script.js:75-77`), independente de duração.
- **Cenários (troca de guia, reload, fechamento, suspensão, offline, duas guias)**:
  - Listener de `visibilitychange`, `beforeunload`, roteamento, rede ou sincronização cross-tab: **não encontrado**.
  - Recarregar ou fechar a página perde o progresso em andamento (apenas `sessions` e `moedas` concluídos ficam em `localStorage`, `script.js:16-18`).
  - Duas guias operam timers independentes em memória; ao concluir, ambas incrementam sua própria cópia de `moedas` e sobrescrevem `localStorage` (sem trava, sujeito a recompensa múltipla e *lost update*).

---

## 10. Resumo de Itens "não encontrado"

| Item investigado | Resultado no repositório |
|---|---|
| Status literal `'cancelled'` / `'canceled'` | **não encontrado** (cancelamento manual produz `'invalidated'` com `invalidReason: 'manual_cancel'`) |
| Atribuição de `Pomodoro.status = 'idle'` em runtime | **não encontrado** (ausência de sessão usa `pomodoro: null`) |
| Caller em produção de `'page_unload'` | **não encontrado** |
| Caller em produção de `'component_unmount'` | **não encontrado** |
| Caller na UI para `advanceToNextPhase` (`'manual_advance'`) | **não encontrado** |
| Caller em produção de `trigger: 'reset'` | **não encontrado** |
| Listeners `unload`, `pagehide` ou `navigator.sendBeacon` | **não encontrado** |
| Detecção de suspensão do SO, salto de relógio ou `WakeLock` | **não encontrado** |
| Uso de `performance.now()` (relógio monotônico) | **não encontrado** |
| Listeners `online`/`offline`, `navigator.onLine`, Service Worker ou fila de retry offline | **não encontrado** |
| Sincronização entre guias (`storage` event, `BroadcastChannel`, `SharedWorker`, Web Locks) | **não encontrado** (`usePomodoroRealtime` existe em `hooks.ts:40`, mas sem chamadas no código) |
| Uso do hook `usePageVisibility` (`src/hooks/usePageVisibility.ts`) | **não encontrado** (arquivo órfão) |
| Restrição no banco contra sessões simultâneas/sobrepostas do mesmo usuário | **não encontrado** |
| Validação no banco de duração real decorrida (`endedAt - startedAt`) ou `phaseType = 'focus'` na RPC `award_focus_session_coins` | **não encontrado** |
