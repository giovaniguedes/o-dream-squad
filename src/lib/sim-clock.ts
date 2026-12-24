// Relógio simulado (modo de teste): quando ativo, now() devolve o instante
// escolhido no popup "Simular data" em vez do relógio real. Serve pra testar
// regras que dependem do tempo (ex.: a futura trava por jogo) usando uma
// temporada como bancada, sem esperar as datas reais chegarem.
// Desligado (padrão), now() é exatamente o relógio real: nada muda.
// O instante simulado fica congelado no valor escolhido (não avança sozinho)
// e persiste em localStorage pra sobreviver ao reload durante o teste.

import { useSyncExternalStore } from "react";

export const SIM_CLOCK_KEY = "br05-sim-now";

let simMs: number | null = readStored();
const listeners = new Set<() => void>();

function readStored(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SIM_CLOCK_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function emit() {
  for (const l of listeners) l();
}

/** Instante "agora" do jogo: o simulado quando ativo, senão o real.
 *  Todo código que depender de "agora" (status de rodada, travas) lê daqui. */
export function now(): Date {
  return simMs === null ? new Date() : new Date(simMs);
}

export function isSimActive(): boolean {
  return simMs !== null;
}

export function setSimulatedNow(d: Date): void {
  simMs = d.getTime();
  try {
    window.localStorage.setItem(SIM_CLOCK_KEY, String(simMs));
  } catch {
    /* armazenamento indisponível: a simulação vale só nesta sessão */
  }
  emit();
}

export function clearSimulatedNow(): void {
  simMs = null;
  try {
    window.localStorage.removeItem(SIM_CLOCK_KEY);
  } catch {
    /* idem */
  }
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const getSnapshot = () => simMs;
const getServerSnapshot = () => null;

/** Estado reativo do relógio simulado, pra componentes. */
export function useSimClock(): { active: boolean; date: Date | null } {
  const ms = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { active: ms !== null, date: ms === null ? null : new Date(ms) };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "23/12/2026 20:15" — formato da faixa de modo teste e do popup. */
export function formatSimDate(d: Date): string {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
