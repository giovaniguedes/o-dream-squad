// Regras do BR05: funções puras, sem backend. A tela só chama estas funções.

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
export interface GameState {
  round: number;
  teamName: string;
  formation: FormationKey;
  lineup: (string | null)[];
  cash: number;
  buy: Record<string, number>;
  notes: Record<string, number[]>;
  history: RoundResult[];
  friends: Friend[];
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

export const CLUBS = [
  "BAH", "BOT", "CAM", "CAP", "CEA", "COR", "CRU", "FLA", "FLU", "FOR",
  "GRE", "INT", "JUV", "PAL", "RBB", "SAN", "SAO", "SPT", "VAS", "VIT",
];

const FIRST = [
  "Alan", "Bruno", "Caio", "Danilo", "Edu", "Fábio", "Gabriel", "Hugo", "Igor", "João",
  "Kauã", "Léo", "Marcos", "Natan", "Otávio", "Pedro", "Rafael", "Samuel", "Thiago", "Vítor",
  "Wesley", "Yuri", "Zé", "André", "Breno", "Cauã", "Diego", "Erick", "Felipe", "Guilherme",
  "Henrique", "Jean", "Lucas", "Matheus", "Nino", "Pablo", "Renan", "Tiago", "Vini", "Wallace",
];
const LAST = [
  "Almeida", "Barros", "Cardoso", "Dias", "Esteves", "Farias", "Gomes", "Honorato", "Inácio", "Jardim",
  "Lima", "Moura", "Nunes", "Oliveira", "Paiva", "Queiroz", "Ramos", "Sales", "Teixeira", "Uchoa",
  "Viana", "Xavier", "Zanetti", "Araújo", "Borges", "Campos", "Duarte", "Freitas", "Guedes", "Leite",
  "Macedo", "Neves", "Pires", "Rocha", "Santana", "Tavares", "Vieira", "Batista", "Coelho", "Mendes",
];
const SQUAD: Record<Pos, number> = { GOL: 2, DEF: 5, MEI: 5, ATA: 4 };

function buildPlayers(): Player[] {
  const rnd = mulberry32(2005);
  const taken = new Set<string>();
  const out: Player[] = [];
  for (const club of CLUBS) {
    for (const pos of POSITIONS) {
      for (let i = 0; i < SQUAD[pos]; i++) {
        let name = "";
        do {
          const f = FIRST[Math.floor(rnd() * FIRST.length)] ?? "Zé";
          const l = LAST[Math.floor(rnd() * LAST.length)] ?? "Silva";
          name = `${f} ${l}`;
        } while (taken.has(name));
        taken.add(name);
        out.push({
          id: `${club}-${pos}-${i}`,
          name,
          club,
          pos,
          base: r2(2 + Math.pow(rnd(), 1.6) * 6.5),
        });
      }
    }
  }
  return out;
}

export const PLAYERS: Player[] = buildPlayers();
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
  return { ...g, lineup, buy, cash: r2(g.cash + priceOf(cur, g.notes)) };
}

export function buy(g: GameState, slot: number, id: string): GameState {
  const p = getPlayer(id);
  if (!p || slotPositions(g.formation)[slot] !== p.pos) return g;
  if (g.lineup.includes(id)) return g;
  const price = priceOf(id, g.notes);
  if (price > slotBudget(g, slot) + 1e-9) return g;
  const s = sell(g, slot);
  const lineup = [...s.lineup];
  lineup[slot] = id;
  return { ...s, lineup, buy: { ...s.buy, [id]: price }, cash: r2(s.cash - price) };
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
  return { ...g, formation: f, lineup, buy: buyMap, cash: r2(cash) };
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
    let best: Player | undefined;
    let bestPrice = -1;
    for (const p of PLAYERS) {
      if (p.pos !== slots[slot] || used.has(p.id)) continue;
      const price = priceOf(p.id, g.notes);
      if (price <= share + 1e-9 && price > bestPrice) {
        best = p;
        bestPrice = price;
      }
    }
    if (!best) return;
    lineup[slot] = best.id;
    buyMap[best.id] = bestPrice;
    used.add(best.id);
    cash -= bestPrice;
  });
  return { ...g, lineup, buy: buyMap, cash: r2(cash) };
}

function gauss(rnd: () => number) {
  return (rnd() + rnd() + rnd() + rnd() - 2) * 1.2;
}

/** Notas simuladas (0 a 10) no lugar das notas reais; null = não jogou. */
export function simulateNotes(rnd: () => number): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const p of PLAYERS) {
    out[p.id] = rnd() < 0.72 ? r1(Math.min(10, Math.max(0, p.base + 0.3 + gauss(rnd) * 1.5))) : null;
  }
  return out;
}

/** Fecha a rodada: pontos = soma das notas do time; preços viram a média das notas. */
export function closeRound(
  g: GameState,
  roundNotes: Record<string, number | null>,
  rnd: () => number,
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
  return {
    ...g,
    round: g.round + 1,
    notes,
    history: [...g.history, { round: g.round, formation: g.formation, points, rows }],
    friends: g.friends.map((f) => ({ ...f, rounds: [...f.rounds, r1(24 + rnd() * 26)] })),
  };
}

export function createInitialState(): GameState {
  const rnd = mulberry32(1905);
  const empty: GameState = {
    round: 1,
    teamName: "Brasa FC",
    formation: "4-3-3",
    lineup: Array.from({ length: TEAM_SIZE }, () => null),
    cash: START_CASH,
    buy: {},
    notes: {},
    history: [],
    friends: [
      { name: "Várzea United", tag: "VAR", rounds: [] },
      { name: "Só Canelas", tag: "SCN", rounds: [] },
      { name: "Bola Murcha FC", tag: "BMF", rounds: [] },
      { name: "Unidos do Bar", tag: "UDB", rounds: [] },
      { name: "Real Matismo", tag: "RMT", rounds: [] },
    ],
  };
  return closeRound(autoFill(empty), simulateNotes(rnd), rnd);
}

export const fmt = (n: number, d = 2) => n.toFixed(d).replace(".", ",");
export const signed = (n: number, d = 2) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmt(Math.abs(n), d)}`;
