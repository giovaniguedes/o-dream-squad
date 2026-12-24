// Modo Replay 2026: temporada de teste completa e separada da oficial.
// O estado do replay vive SÓ no localStorage (chave própria) e nunca é
// sincronizado com o servidor — quem chama garante que, com o replay
// ligado, nenhum PUT /api/game acontece (ver routes/index.tsx).

import { createInitialState, DEFAULT_SHIELD, type GameState } from "./br05";

export const REPLAY_KEY = "br05-replay2026-v1";

/** Estado inicial do replay: temporada 2026, rodada 1, caixa cheia. */
export function createReplayState(): GameState {
  return createInitialState();
}

export function loadReplayState(): GameState {
  try {
    const raw = window.localStorage.getItem(REPLAY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GameState;
      if (parsed && Array.isArray(parsed.lineup) && typeof parsed.round === "number") {
        if (!parsed.drafts) parsed.drafts = {};
        if (!parsed.tag) parsed.tag = "";
        if (!parsed.shield) parsed.shield = { ...DEFAULT_SHIELD };
        return parsed;
      }
    }
  } catch {
    /* estado salvo inválido: começa do zero */
  }
  return createReplayState();
}

export function saveReplayState(g: GameState): void {
  try {
    window.localStorage.setItem(REPLAY_KEY, JSON.stringify(g));
  } catch {
    /* armazenamento cheio/indisponível: segue sem salvar */
  }
}
