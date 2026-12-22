// Regras do BR05: funções puras. A tela só chama estas funções.
// Elencos reais em players-data.ts; notas reais chegam de /notas.json (coletor Sofascore).

import { CLUBS_REAL, PLAYERS_REAL } from "./players-data";

export type Pos = "GOL" | "DEF" | "MEI" | "ATA";
export const POSITIONS: Pos[] = ["GOL", "DEF", "MEI", "ATA"];

export const FORMATIONS = {
  "4-3-3": { GOL: 1, DEF: 4, MEI: 3, ATA: 3 },
  "4-4-2": { GOL: 1, DEF: 4, MEI: 4, ATA: 2 },
  "5-3-2": { GOL: 1, DEF: 5, MEI: 3, ATA: 2 },
  "3-4-3": { GOL: 1, DEF: 3, MEI: 4, ATA: 3 },
} as const satisfies Record<string, Record<Pos, number>>;
export type FormationKey = keyof typeof FORMATIONS;
export const FORMATION_KEYS = Object.keys(FORMATIONS) as FormationKey[];

export const START_CASH = 50;
export const TOTAL_ROUNDS = 38;
export const TEAM_SIZE = 11;

export interface Player {
  id: string;
  name: string;
  club: string;
  pos: Pos;
  /** Preço inicial, usado enquanto o jogador ainda não pontuou. */
  base: number;
}

export interface RoundRow {
  id: string;
  note: number | null;
  before: number;
  after: number;
}
export interface RoundResult {
  round: number;
  formation: FormationKey;
  points: number;
  rows: RoundRow[];
}
export interface Friend {
  name: string;
  tag: string;
  rounds: number[];
}
/** Escalação antecipada de uma rodada futura: nasce copiando a rodada anterior
 *  e só vira compra na abertura da rodada, pelos preços vigentes. */
export interface Draft {
  formation: FormationKey;
  lineup: (string | null)[];
  buy: Record<string, number>;
  /** true enquanto o usuário não editou: acompanha a rodada de origem. */
  pristine: boolean;
}
/** Escudo do time, igual ao da versão 1. */
export interface ShieldCfg {
  shape: "classico" | "redondo" | "quadrado" | "losango";
  pattern: "listras" | "faixas" | "metade" | "diagonal" | "liso";
  c1: string;
  c2: string;
  symbol: "iniciais" | "estrela" | "bola" | "raio" | "coroa";
}

export const DEFAULT_SHIELD: ShieldCfg = {
  shape: "classico",
  pattern: "listras",
  c1: "#167a3a",
  c2: "#ffffff",
  symbol: "iniciais",
};

export interface GameState {
  round: number;
  teamName: string;
  /** Sigla de até 3 letras exibida no escudo. */
  tag: string;
  shield: ShieldCfg;
  formation: FormationKey;
  lineup: (string | null)[];
  cash: number;
  buy: Record<string, number>;
  notes: Record<string, number[]>;
  history: RoundResult[];
  friends: Friend[];
  drafts: Record<number, Draft>;
  /** true quando a última abertura deixou vaga por falta de caixa. */
  ajuste?: boolean;
}

export const r1 = (n: number) => Math.round(n * 10) / 10;
export const r2 = (n: number) => Math.round(n * 100) / 100;

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CLUBS: string[] = CLUBS_REAL;

export const PLAYERS: Player[] = PLAYERS_REAL;
const BY_ID = new Map(PLAYERS.map((p) => [p.id, p]));
export const getPlayer = (id: string) => BY_ID.get(id);

export function slotPositions(f: FormationKey): Pos[] {
  const c = FORMATIONS[f];
  return POSITIONS.flatMap((pos) => Array.from({ length: c[pos] }, () => pos));
}

/** Preço = média das notas; sem nota ainda, vale o preço inicial. */
export function priceOf(id: string, notes: Record<string, number[]>): number {
  const n = notes[id];
  if (n && n.length > 0) return r2(n.reduce((a, b) => a + b, 0) / n.length);
  return getPlayer(id)?.base ?? 0;
}
export function lastNote(id: string, notes: Record<string, number[]>): number | null {
  const n = notes[id];
  return n && n.length > 0 ? (n[n.length - 1] ?? null) : null;
}

/** Cópia viva: rascunho pristine da próxima rodada acompanha o time atual. */
export function syncPristineDraft(g: GameState): GameState {
  const d = g.drafts[g.round + 1];
  if (!d || !d.pristine) return g;
  return {
    ...g,
    drafts: {
      ...g.drafts,
      [g.round + 1]: { formation: g.formation, lineup: [...g.lineup], buy: { ...g.buy }, pristine: true },
    },
  };
}

export const teamValue = (g: GameState) =>
  r2(g.lineup.reduce((s, id) => s + (id ? priceOf(id, g.notes) : 0), 0));
export const filled = (g: GameState) => g.lineup.filter(Boolean).length;
export const seasonPoints = (g: GameState) => r1(g.history.reduce((s, h) => s + h.points, 0));

/** Quanto dá para gastar numa vaga: caixa + valor de quem já está nela. */
export function slotBudget(g: GameState, slot: number): number {
  const cur = g.lineup[slot];
  return r2(g.cash + (cur ? priceOf(cur, g.notes) : 0));
}

export function sell(g: GameState, slot: number): GameState {
  const cur = g.lineup[slot];
  if (!cur) return g;
  const lineup = [...g.lineup];
  lineup[slot] = null;
  const buy = { ...g.buy };
  delete buy[cur];
  return syncPristineDraft({ ...g, lineup, buy, cash: r2(g.cash + priceOf(cur, g.notes)) });
}

export function buy(g: GameState, slot: number, id: string): GameState {
  const p = getPlayer(id);
  if (!p || slotPositions(g.formation)[slot] !== p.pos) return g;
  if (g.lineup.includes(id)) return g;
  const price = priceOf(id, g.notes);
  if (price > 0 && price > slotBudget(g, slot) + 1e-9) return g;
  const s = sell(g, slot);
  const lineup = [...s.lineup];
  lineup[slot] = id;
  return syncPristineDraft({ ...s, lineup, buy: { ...s.buy, [id]: price }, cash: r2(s.cash - price) });
}

export function clearTeam(g: GameState): GameState {
  let s = g;
  g.lineup.forEach((_, i) => {
    s = sell(s, i);
  });
  return s;
}

/** Troca a formação mantendo quem couber; quem sobra é vendido pelo preço atual. */
export function setFormation(g: GameState, f: FormationKey): GameState {
  if (f === g.formation) return g;
  const pool: Record<Pos, string[]> = { GOL: [], DEF: [], MEI: [], ATA: [] };
  for (const id of g.lineup) {
    const p = id ? getPlayer(id) : undefined;
    if (p) pool[p.pos].push(p.id);
  }
  const lineup = slotPositions(f).map((pos) => pool[pos].shift() ?? null);
  const buyMap = { ...g.buy };
  let cash = g.cash;
  for (const pos of POSITIONS) {
    for (const id of pool[pos]) {
      cash += priceOf(id, g.notes);
      delete buyMap[id];
    }
  }
  return syncPristineDraft({ ...g, formation: f, lineup, buy: buyMap, cash: r2(cash) });
}

/** Preenche as vagas livres dividindo o caixa igualmente entre elas. */
export function autoFill(g: GameState): GameState {
  const slots = slotPositions(g.formation);
  const lineup = [...g.lineup];
  const buyMap = { ...g.buy };
  const used = new Set(lineup.filter((x): x is string => !!x));
  let cash = g.cash;
  const empties = lineup.flatMap((id, i) => (id ? [] : [i]));
  empties.forEach((slot, k) => {
    const share = cash / (empties.length - k);
    const pool: { p: Player; price: number }[] = [];
    for (const p of PLAYERS) {
      if (p.pos !== slots[slot] || used.has(p.id)) continue;
      const price = priceOf(p.id, g.notes);
      if (price <= share + 1e-9) pool.push({ p, price });
    }
    if (pool.length === 0) return;
    const { p: best, price: bestPrice } = pool[Math.floor(Math.random() * pool.length)]!;
    lineup[slot] = best.id;
    buyMap[best.id] = bestPrice;
    used.add(best.id);
    cash -= bestPrice;
  });
  return syncPristineDraft({ ...g, lineup, buy: buyMap, cash: r2(cash) });
}

/* ================= Rascunho da próxima rodada ================= */

/** Garante o rascunho da rodada: nasce copiando a escalação da rodada anterior. */
export function ensureDraft(g: GameState, round: number): GameState {
  if (round <= g.round || round > TOTAL_ROUNDS || g.drafts[round]) return g;
  const prev = round - 1 === g.round ? null : g.drafts[round - 1];
  const src = prev ?? { formation: g.formation, lineup: g.lineup, buy: g.buy };
  return {
    ...g,
    drafts: {
      ...g.drafts,
      [round]: { formation: src.formation, lineup: [...src.lineup], buy: { ...src.buy }, pristine: true },
    },
  };
}

function withDraft(g: GameState, round: number, d: Draft): GameState {
  return { ...g, drafts: { ...g.drafts, [round]: d } };
}

export function draftBuy(g: GameState, round: number, slot: number, id: string): GameState {
  const d = g.drafts[round];
  const p = getPlayer(id);
  if (!d || !p || slotPositions(d.formation)[slot] !== p.pos) return g;
  if (d.lineup.includes(id)) return g;
  const lineup = [...d.lineup];
  lineup[slot] = id;
  return withDraft(g, round, { ...d, lineup, buy: { ...d.buy, [id]: priceOf(id, g.notes) }, pristine: false });
}

export function draftSell(g: GameState, round: number, slot: number): GameState {
  const d = g.drafts[round];
  const cur = d?.lineup[slot];
  if (!d || !cur) return g;
  const lineup = [...d.lineup];
  lineup[slot] = null;
  const buy = { ...d.buy };
  delete buy[cur];
  return withDraft(g, round, { ...d, lineup, buy, pristine: false });
}

export function draftSetFormation(g: GameState, round: number, f: FormationKey): GameState {
  const d = g.drafts[round];
  if (!d || f === d.formation) return g;
  const pool: Record<Pos, string[]> = { GOL: [], DEF: [], MEI: [], ATA: [] };
  for (const id of d.lineup) {
    const p = id ? getPlayer(id) : undefined;
    if (p) pool[p.pos].push(p.id);
  }
  const lineup = slotPositions(f).map((pos) => pool[pos].shift() ?? null);
  const keep = new Set(lineup.filter(Boolean));
  const buy: Record<string, number> = {};
  for (const [id, v] of Object.entries(d.buy)) if (keep.has(id)) buy[id] = v;
  return withDraft(g, round, { formation: f, lineup, buy, pristine: false });
}

export function draftAutoFill(g: GameState, round: number): GameState {
  const d = g.drafts[round];
  if (!d) return g;
  const slots = slotPositions(d.formation);
  const lineup = [...d.lineup];
  const buy = { ...d.buy };
  const used = new Set(lineup.filter((x): x is string => !!x));
  // Na abertura, o time anterior é vendido: o teto do rascunho é o patrimônio.
  let remaining = r2(g.cash + teamValue(g) - lineup.reduce((a, id) => a + (id ? priceOf(id, g.notes) : 0), 0));
  const empties = lineup.flatMap((id, i) => (id ? [] : [i]));
  empties.forEach((slot, k) => {
    const share = remaining / (empties.length - k);
    const pool: { p: Player; price: number }[] = [];
    for (const p of PLAYERS) {
      if (p.pos !== slots[slot] || used.has(p.id)) continue;
      const price = priceOf(p.id, g.notes);
      if (price <= share + 1e-9) pool.push({ p, price });
    }
    if (pool.length === 0) return;
    const { p: best, price: bestPrice } = pool[Math.floor(Math.random() * pool.length)]!;
    lineup[slot] = best.id;
    buy[best.id] = bestPrice;
    used.add(best.id);
    remaining = r2(remaining - bestPrice);
  });
  return withDraft(g, round, { ...d, lineup, buy, pristine: false });
}

export function draftClear(g: GameState, round: number): GameState {
  const d = g.drafts[round];
  if (!d) return g;
  return withDraft(g, round, {
    ...d,
    lineup: Array.from({ length: TEAM_SIZE }, () => null),
    buy: {},
    pristine: false,
  });
}

/** Abertura da rodada: vende o time anterior e compra o rascunho pelos preços
 *  vigentes, do mais barato pro mais caro (desempate alfabético); quem não
 *  couber no caixa fica de fora e a vaga pode ser preenchida na rodada. */
function promoteDraft(
  base: GameState,
  notes: Record<string, number[]>,
): GameState {
  const d = base.drafts[base.round];
  if (!d) return base;
  let funds = r2(base.cash + base.lineup.reduce((s, id) => s + (id ? priceOf(id, notes) : 0), 0));
  const order = d.lineup
    .map((id, slot) => ({ id, slot }))
    .filter((x): x is { id: string; slot: number } => !!x.id)
    .sort((a, b) => {
      const pa = priceOf(a.id, notes);
      const pb = priceOf(b.id, notes);
      return pa - pb || (getPlayer(a.id)?.name ?? "").localeCompare(getPlayer(b.id)?.name ?? "");
    });
  const lineup: (string | null)[] = Array.from({ length: TEAM_SIZE }, () => null);
  const buy: Record<string, number> = {};
  let ajuste = false;
  for (const { id, slot } of order) {
    const price = priceOf(id, notes);
    if (price <= 0 || price <= funds + 1e-9) {
      lineup[slot] = id;
      buy[id] = price;
      funds = r2(funds - price);
    } else {
      ajuste = true;
    }
  }
  const drafts = { ...base.drafts };
  delete drafts[base.round];
  return { ...base, formation: d.formation, lineup, buy, cash: funds, drafts, ajuste };
}

/** Fecha a rodada com as notas reais da rodada (id → nota; quem não jogou fica fora do mapa).
 *  Pontos = soma das notas do time; preços viram a média de todas as notas. */
export function closeRound(
  g: GameState,
  roundNotes: Record<string, number | null>,
): GameState {
  if (filled(g) < TEAM_SIZE || g.round > TOTAL_ROUNDS) return g;
  const notes: Record<string, number[]> = { ...g.notes };
  for (const [id, n] of Object.entries(roundNotes)) {
    if (n !== null) notes[id] = [...(notes[id] ?? []), n];
  }
  const rows: RoundRow[] = g.lineup.flatMap((id) =>
    id
      ? [{ id, note: roundNotes[id] ?? null, before: priceOf(id, g.notes), after: priceOf(id, notes) }]
      : [],
  );
  const points = r1(rows.reduce((s, r) => s + (r.note ?? 0), 0));
  const closed: GameState = {
    ...g,
    round: g.round + 1,
    notes,
    history: [...g.history, { round: g.round, formation: g.formation, points, rows }],
    ajuste: false,
  };
  return promoteDraft(closed, notes);
}

export function createInitialState(): GameState {
  return {
    round: 1,
    teamName: "Brasa FC",
    tag: "BRA",
    shield: { ...DEFAULT_SHIELD },
    formation: "4-3-3",
    lineup: Array.from({ length: TEAM_SIZE }, () => null),
    cash: START_CASH,
    buy: {},
    notes: {},
    history: [],
    friends: [],
    drafts: {},
  };
}

export const fmt = (n: number, d = 2) => n.toFixed(d).replace(".", ",");
export const signed = (n: number, d = 2) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmt(Math.abs(n), d)}`;
