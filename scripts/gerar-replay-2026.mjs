// Gera os dados do Modo Replay 2026 a partir das fontes capturadas do
// Sofascore que ficam fora do repo (~/workspace/br05-sofascore/):
//   players.js      → src/lib/players-2026.ts (id do jogo = sofa_id)
//   notas-br26.json → public/notas-2026.json (mesmo formato do /notas.json)
// Uso: node scripts/gerar-replay-2026.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const fontes = resolve(repo, "..", "br05-sofascore");

// players.js é um arquivo JS com `const PLAYERS = [...]` — avalia num
// contexto isolado só pra extrair o array.
const src = readFileSync(resolve(fontes, "players.js"), "utf8");
const ctx = {};
vm.createContext(ctx);
vm.runInContext(`${src}\n;this.__players = PLAYERS;`, ctx);
const bruto = ctx.__players;
if (!Array.isArray(bruto) || bruto.length === 0) {
  throw new Error("players.js não rendeu um array de jogadores");
}

// O BR05 não tem técnico: a fonte traz 1 "TEC" por clube, fora do elenco.
const POSICOES = new Set(["GOL", "DEF", "MEI", "ATA"]);
const players = bruto
  .filter((p) => POSICOES.has(p.pos))
  .map((p) => ({
    id: String(p.sofa),
    name: p.name,
    club: p.club,
    pos: p.pos,
    base: p.basePrice,
  }))
  .sort(
    (a, b) =>
      a.club.localeCompare(b.club) ||
      a.pos.localeCompare(b.pos) ||
      a.name.localeCompare(b.name),
  );
const clubs = [...new Set(players.map((p) => p.club))].sort();

const out = `// Elencos reais do Brasileirão 2026 (Sofascore) — gerado por
// scripts/gerar-replay-2026.mjs a partir de br05-sofascore/players.js.
// O id do jogador é o sofa_id (é a chave das notas em notas-2026.json);
// preço inicial (base) = média do BR25. Usado só pelo Modo Replay 2026.
import type { Player } from "./br05";

export const CLUBS_2026: string[] = ${JSON.stringify(clubs)};

export const PLAYERS_2026: Player[] = ${JSON.stringify(players)};
`;
writeFileSync(resolve(repo, "src/lib/players-2026.ts"), out);

// Notas: mesmo formato que o app consome de /notas.json
// ({ "<rodada>": { "<sofa_id>": nota } }) — só re-serializa conferindo a forma.
const notas = JSON.parse(readFileSync(resolve(fontes, "notas-br26.json"), "utf8"));
const rodadas = Object.keys(notas);
if (rodadas.length !== 38) throw new Error(`notas-br26.json: esperava 38 rodadas, veio ${rodadas.length}`);
for (const r of rodadas) {
  for (const [id, n] of Object.entries(notas[r])) {
    if (typeof n !== "number") throw new Error(`nota inválida: rodada ${r}, jogador ${id}`);
  }
}
writeFileSync(resolve(repo, "public/notas-2026.json"), JSON.stringify(notas));

console.log(`players-2026.ts: ${players.length} jogadores, ${clubs.length} clubes`);
console.log(`notas-2026.json: ${rodadas.length} rodadas`);
