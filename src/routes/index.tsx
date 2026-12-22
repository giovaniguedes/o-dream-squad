import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ChevronLeft, ChevronRight, Moon, Search, Shield, Sun } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  CLUBS,
  FORMATION_KEYS,
  PLAYERS,
  POSITIONS,
  TEAM_SIZE,
  TOTAL_ROUNDS,
  autoFill,
  buy,
  clearTeam,
  closeRound,
  createInitialState,
  filled,
  fmt,
  getPlayer,
  lastNote,
  mulberry32,
  priceOf,
  r1,
  r2,
  seasonPoints,
  sell,
  setFormation,
  signed,
  simulateNotes,
  slotBudget,
  slotPositions,
  teamValue,
  type FormationKey,
  type GameState,
  type Pos,
} from "@/lib/br05";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BR05 — fantasy de futebol brasileiro" },
      {
        name: "description",
        content:
          "Monte seu time de 11 com 50 brasas. Pontos são as notas dos jogadores; o preço é a média delas.",
      },
      { property: "og:title", content: "BR05 — fantasy de futebol brasileiro" },
      {
        property: "og:description",
        content: "Monte seu time de 11 com 50 brasas. Simples como em 2005.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const PANEL_TITLE = "text-xs font-extrabold uppercase tracking-wider text-muted-foreground";
const BTN =
  "inline-flex h-9 items-center justify-center rounded-md border bg-secondary px-3 text-sm font-bold text-secondary-foreground transition-colors hover:bg-accent disabled:opacity-40 disabled:pointer-events-none";
const tone = (n: number) => (n > 0 ? "text-up" : n < 0 ? "text-down" : "opacity-60");
const toneOnCard = (n: number) =>
  n > 0 ? "text-primary" : n < 0 ? "text-destructive" : "text-muted-foreground";
const tagOf = (name: string) =>
  name
    .replace(/[^A-Za-zÀ-ÿ]/g, "")
    .slice(0, 3)
    .toUpperCase();

interface SlotView {
  pos: Pos;
  id: string | null;
  price: number;
  note: number | null;
  diff: number | null;
}

function Index() {
  const [g, setG] = useState<GameState>(createInitialState);
  const [view, setView] = useState(g.round);
  const [sel, setSel] = useState(0);
  const [tab, setTab] = useState<Pos>("GOL");
  const [sheet, setSheet] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    if (window.localStorage.getItem("br05-tema") === "light") setTheme("light");
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem("br05-tema", next);
  };

  const live = view === g.round;
  const past = live ? undefined : g.history[view - 1];
  const slots = slotPositions(past ? past.formation : g.formation);
  const count = filled(g);
  const value = teamValue(g);
  const last = g.history[g.history.length - 1];

  const slotViews: SlotView[] = slots.map((pos, i) => {
    if (past) {
      const row = past.rows[i];
      return row
        ? { pos, id: row.id, price: row.after, note: row.note, diff: r2(row.after - row.before) }
        : { pos, id: null, price: 0, note: null, diff: null };
    }
    const id = g.lineup[i] ?? null;
    if (!id) return { pos, id: null, price: 0, note: null, diff: null };
    const price = priceOf(id, g.notes);
    return { pos, id, price, note: lastNote(id, g.notes), diff: r2(price - (g.buy[id] ?? price)) };
  });

  const isNarrow = () => window.matchMedia("(max-width: 1079px)").matches;
  const openSlot = (i: number) => {
    const pos = slots[i];
    if (!pos) return;
    setSel(i);
    setTab(pos);
    if (isNarrow()) setSheet(true);
  };
  const pickTab = (pos: Pos) => {
    setTab(pos);
    const all = slotPositions(g.formation);
    const empty = all.findIndex((p, i) => p === pos && !g.lineup[i]);
    setSel(empty >= 0 ? empty : all.indexOf(pos));
  };
  const editTeam = () => {
    setView(g.round);
    const empty = g.lineup.findIndex((id) => !id);
    const i = empty >= 0 ? empty : sel;
    const pos = slotPositions(g.formation)[i] ?? "GOL";
    setSel(i);
    setTab(pos);
    if (isNarrow()) setSheet(true);
    else document.getElementById("mercado")?.scrollIntoView({ block: "nearest" });
  };
  const pick = (id: string) => {
    const next = buy(g, sel, id);
    if (next === g) return;
    setG(next);
    const empty = next.lineup.findIndex((x) => !x);
    if (empty >= 0) {
      setSel(empty);
      setTab(slotPositions(next.formation)[empty] ?? tab);
    }
    setSheet(false);
  };
  const changeFormation = (f: FormationKey) => {
    const next = setFormation(g, f);
    setG(next);
    const all = slotPositions(f);
    const i = all.indexOf(tab);
    setSel(i >= 0 ? i : 0);
  };
  const close = () => {
    const rnd = mulberry32(Date.now());
    const next = closeRound(g, simulateNotes(rnd), rnd);
    setG(next);
    setView(next.round);
  };

  const market = (
    <Market
      g={g}
      sel={sel}
      tab={tab}
      locked={!live}
      onTab={pickTab}
      onPick={pick}
      onRemove={() => setG(sell(g, sel))}
      onBack={() => setView(g.round)}
    />
  );

  const panels: ReactNode[] = [];
  if (last) panels.push(<RoundPanel key="rodada" g={g} />);
  panels.push(<LeaguePanel key="liga" g={g} />);
  if (last) panels.push(<HistoryPanel key="hist" g={g} />);
  panels.push(<RulesPanel key="regras" />);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1052px] items-center justify-between gap-2 px-3 pt-2 min-[1080px]:px-4">
          <div className="flex min-w-0 items-center gap-1">
            <button
              type="button"
              aria-label="Rodada anterior"
              className={cn(BTN, "size-8 shrink-0 px-0 sm:size-9")}
              disabled={view <= 1}
              onClick={() => setView(view - 1)}
            >
              <ChevronLeft className="size-5" />
            </button>
            <div className="min-w-0 px-1.5 leading-tight sm:flex sm:items-baseline sm:gap-1.5">
              <div className="whitespace-nowrap text-sm font-black sm:text-base">
                Rodada {Math.min(view, TOTAL_ROUNDS)} de {TOTAL_ROUNDS}
              </div>
              <div className="whitespace-nowrap text-xs font-semibold text-muted-foreground sm:text-sm">
                <span className="hidden sm:inline">· </span>
                {past ? `encerrada · ${fmt(past.points, 1)} pts` : `${count}/${TEAM_SIZE} escalados`}
              </div>
            </div>
            <button
              type="button"
              aria-label="Próxima rodada"
              className={cn(BTN, "size-8 shrink-0 px-0 sm:size-9")}
              disabled={view >= g.round}
              onClick={() => setView(view + 1)}
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"}
              className={cn(BTN, "size-8 px-0 sm:size-9")}
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <button
              type="button"
              className={cn(BTN, "h-8 border-primary bg-primary px-2.5 text-primary-foreground hover:bg-primary/90 sm:h-9 sm:px-3")}
              onClick={editTeam}
            >
              Editar time
            </button>
          </div>
        </div>
        <div className="mx-auto grid max-w-[1052px] grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 min-[1080px]:px-4">
          <div className="min-w-0 text-[10.5px] leading-snug tracking-tight text-muted-foreground tabular-nums sm:text-[13px] sm:tracking-normal min-[1080px]:flex min-[1080px]:gap-1.5">
            <div className="whitespace-nowrap">
              Patrimônio <b className="text-foreground">Br$ {fmt(g.cash + value)}</b> · time vale{" "}
              <b className="text-foreground">Br$ {fmt(value)}</b>
            </div>
            <div className="whitespace-nowrap">
              <span className="hidden min-[1080px]:inline">· </span>Temporada{" "}
              <b className="text-foreground">{fmt(seasonPoints(g), 1)} pts</b>
              {last && (
                <>
                  {" "}
                  · Rodada {last.round}: <b className="text-foreground">{fmt(last.points, 1)} pts</b>
                </>
              )}
            </div>
          </div>
          <div className="shrink-0 rounded-full bg-gold px-2.5 py-1 text-[11px] font-black text-gold-foreground tabular-nums sm:text-sm">
            CAIXA Br$ {fmt(g.cash)}
          </div>
        </div>
        <div
          className="h-1 bg-muted"
          role="progressbar"
          aria-label="Jogadores escalados"
          aria-valuemin={0}
          aria-valuemax={TEAM_SIZE}
          aria-valuenow={count}
        >
          <div
            className="h-full bg-primary transition-[width]"
            style={{ width: `${(count / TEAM_SIZE) * 100}%` }}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[632px] px-3 pb-10 pt-5 min-[1080px]:max-w-[1052px] min-[1080px]:px-4">
        <div className="grid grid-cols-1 gap-x-5 gap-y-3 min-[1080px]:grid-cols-[600px_400px] min-[1080px]:grid-rows-[auto_1fr_auto]">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="relative grid size-10 shrink-0 place-items-center text-primary">
                <Shield className="size-10 fill-current" strokeWidth={1.5} />
                <span className="absolute text-[10px] font-black text-primary-foreground">
                  {tagOf(g.teamName)}
                </span>
              </span>
              <h1 className="truncate text-xl font-black tracking-tight sm:text-2xl">{g.teamName}</h1>
            </div>
            <Select
              value={past ? past.formation : g.formation}
              onValueChange={(v) => changeFormation(v as FormationKey)}
              disabled={!live}
            >
              <SelectTrigger aria-label="Formação" className="h-9 w-[104px] bg-card font-bold tabular-nums">
                <SelectValue>{past ? past.formation : g.formation}</SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                {FORMATION_KEYS.map((f) => (
                  <SelectItem key={f} value={f} className="font-bold tabular-nums">
                    {f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <aside
            id="mercado"
            className="hidden min-h-0 flex-col rounded-xl border bg-card min-[1080px]:col-start-2 min-[1080px]:row-span-2 min-[1080px]:row-start-1 min-[1080px]:flex"
          >
            {market}
          </aside>

          <Pitch slots={slotViews} sel={live ? sel : -1} past={!!past} onSlot={live ? openSlot : undefined} />

          <div className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2">
            <div className="min-w-0">
              <div className={PANEL_TITLE}>Sua escalação</div>
              <div className="text-sm font-bold tabular-nums">
                {count}/{TEAM_SIZE} · {g.formation}
              </div>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button type="button" className={BTN} disabled={!live || count === TEAM_SIZE} onClick={() => setG(autoFill(g))}>
                Automático
              </button>
              <button type="button" className={BTN} disabled={!live || count === 0} onClick={() => setG(clearTeam(g))}>
                Limpar
              </button>
            </div>
          </div>
          <button
            type="button"
            className="min-h-12 rounded-xl bg-primary px-4 py-2 text-[15px] font-black leading-tight text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-40"
            disabled={count < TEAM_SIZE || g.round > TOTAL_ROUNDS}
            onClick={close}
          >
            {g.round > TOTAL_ROUNDS
              ? "Temporada encerrada"
              : `Fechar rodada ${g.round} com as notas do Sofascore`}
          </button>
        </div>

        <div className={cn("mt-5 grid grid-cols-1 gap-5", panels.length > 2 && "min-[1080px]:grid-cols-2")}>
          {panels}
        </div>
      </main>

      <Sheet open={sheet} onOpenChange={setSheet}>
        <SheetContent
          side="bottom"
          className="flex max-h-[88dvh] flex-col gap-0 rounded-t-2xl p-0 min-[1080px]:hidden"
        >
          <SheetTitle className="sr-only">Escolha um jogador</SheetTitle>
          <SheetDescription className="sr-only">Mercado de jogadores</SheetDescription>
          {market}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Pitch({
  slots,
  sel,
  past,
  onSlot,
}: {
  slots: SlotView[];
  sel: number;
  past: boolean;
  onSlot: ((i: number) => void) | undefined;
}) {
  const rowTop: Record<Pos, number> = { ATA: 14, MEI: 38, DEF: 62, GOL: 85.5 };
  const total: Record<Pos, number> = { GOL: 0, DEF: 0, MEI: 0, ATA: 0 };
  slots.forEach((s) => (total[s.pos] += 1));
  const seen: Record<Pos, number> = { GOL: 0, DEF: 0, MEI: 0, ATA: 0 };

  return (
    <div
      data-testid="campo"
      className="pitch-stripes relative h-[560px] overflow-hidden rounded-2xl border-4 border-pitch-line shadow-pitch sm:h-[700px] min-[1080px]:h-auto min-[1080px]:min-h-[680px]"
    >
      <div className="pointer-events-none absolute inset-2.5 rounded-sm border-2 border-pitch-line sm:inset-4">
        <div className="absolute inset-x-0 top-1/2 border-t-2 border-pitch-line" />
        <div className="absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pitch-line sm:size-32" />
        <div className="absolute left-1/2 top-0 h-[14%] w-[48%] -translate-x-1/2 border-2 border-t-0 border-pitch-line" />
        <div className="absolute left-1/2 top-0 h-[5.5%] w-[22%] -translate-x-1/2 border-2 border-t-0 border-pitch-line" />
        <div className="absolute bottom-0 left-1/2 h-[14%] w-[48%] -translate-x-1/2 border-2 border-b-0 border-pitch-line" />
        <div className="absolute bottom-0 left-1/2 h-[5.5%] w-[22%] -translate-x-1/2 border-2 border-b-0 border-pitch-line" />
      </div>
      {slots.map((s, i) => {
        const k = seen[s.pos]++;
        const left = ((k + 0.5) / total[s.pos]) * 100;
        const p = s.id ? getPlayer(s.id) : undefined;
        const active = i === sel;
        return (
          <button
            key={i}
            type="button"
            disabled={!onSlot}
            onClick={() => onSlot?.(i)}
            aria-label={p ? `${s.pos}: ${p.name} (${p.club})` : `${s.pos}: vaga livre`}
            className="absolute w-[62px] -translate-x-1/2 -translate-y-1/2 text-center outline-hidden transition-transform enabled:hover:scale-105 focus-visible:scale-105 sm:w-[104px]"
            style={{ left: `${left}%`, top: `${rowTop[s.pos]}%` }}
          >
            <span
              className={cn(
                "mx-auto flex size-10 flex-col items-center justify-center rounded-full shadow-md sm:size-12",
                p
                  ? "bg-chip text-chip-foreground"
                  : "border-2 border-dashed border-pitch-line text-nameband-foreground",
                active && "ring-3 ring-gold",
              )}
            >
              <span className="text-[11px] font-black leading-none sm:text-[13px]">{p ? p.club : "+"}</span>
              <span className="mt-0.5 text-[8px] font-bold leading-none opacity-65 sm:text-[9px]">{s.pos}</span>
            </span>
            {p ? (
              <>
                <span className="mt-1 block truncate rounded-t-sm bg-nameband px-1 py-0.5 text-[10px] font-bold text-nameband-foreground sm:text-xs">
                  <span className="sm:hidden">{p.name.split(" ").slice(-1)[0]}</span>
                  <span className="hidden sm:inline">{p.name}</span>
                </span>
                <span className="block rounded-b-sm bg-chip px-0.5 py-0.5 leading-tight text-chip-foreground tabular-nums">
                  <span className="block text-[10px] font-bold sm:text-[11px]">
                    <span className="hidden sm:inline">Br$ </span>
                    {fmt(s.price)} · {s.note === null ? "–" : fmt(s.note, 1)}
                  </span>
                  {s.diff !== null && (
                    <span className={cn("block text-[9px] font-bold sm:text-[10px]", tone(s.diff))}>
                      {signed(s.diff)}
                      <span className="hidden sm:inline">{past ? " na rodada" : " da compra"}</span>
                    </span>
                  )}
                </span>
              </>
            ) : (
              <span className="mt-1 block rounded-sm bg-nameband/70 px-1 py-0.5 text-[10px] font-bold text-nameband-foreground sm:text-xs">
                Escalar
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function Market({
  g,
  sel,
  tab,
  locked,
  onTab,
  onPick,
  onRemove,
  onBack,
}: {
  g: GameState;
  sel: number;
  tab: Pos;
  locked: boolean;
  onTab: (p: Pos) => void;
  onPick: (id: string) => void;
  onRemove: () => void;
  onBack: () => void;
}) {
  const [q, setQ] = useState("");
  const [club, setClub] = useState("todos");
  const [sort, setSort] = useState<"preco" | "media">("preco");

  const curId = g.lineup[sel] ?? null;
  const cur = curId ? getPlayer(curId) : undefined;
  const budget = slotBudget(g, sel);
  const inTeam = useMemo(() => new Set(g.lineup), [g.lineup]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return PLAYERS.filter(
      (p) =>
        p.pos === tab &&
        (club === "todos" || p.club === club) &&
        (!term || p.name.toLowerCase().includes(term) || p.club.toLowerCase().includes(term)),
    )
      .map((p) => {
        const n = g.notes[p.id] ?? [];
        return { p, price: priceOf(p.id, g.notes), games: n.length, last: lastNote(p.id, g.notes) };
      })
      .sort((a, b) =>
        sort === "preco"
          ? b.price - a.price
          : (b.games ? b.price : -1) - (a.games ? a.price : -1) || b.price - a.price,
      );
  }, [q, club, sort, tab, g.notes]);

  if (locked) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <div className={PANEL_TITLE}>Rodada encerrada</div>
        <p className="text-sm text-muted-foreground">
          Este é o time que jogou. Para trocar jogadores, volte à rodada atual.
        </p>
        <button type="button" className={BTN} onClick={onBack}>
          Voltar para a rodada {Math.min(g.round, TOTAL_ROUNDS)}
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-2.5 p-3 pb-2.5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pr-8 min-[1080px]:pr-0">
          <div className="min-w-0">
            <div className={PANEL_TITLE}>Escolha um jogador</div>
            <div className="truncate text-base font-black">
              {tab} · {cur ? `${cur.name} (${cur.club})` : "vaga livre"}
            </div>
          </div>
          <button type="button" className={cn(BTN, "h-8")} disabled={!cur} onClick={onRemove}>
            Remover
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1" role="tablist" aria-label="Posição">
          {POSITIONS.map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={p === tab}
              onClick={() => onTab(p)}
              className={cn(
                "h-8 rounded-md text-sm font-black transition-colors",
                p === tab ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="text-xs text-muted-foreground tabular-nums">
          Disponível para este slot <b className="text-money">Br$ {fmt(budget)}</b> · Patrimônio{" "}
          <b className="text-foreground">Br$ {fmt(g.cash + teamValue(g))}</b>
        </div>
        <label className="relative block">
          <span className="sr-only">Buscar por nome ou sigla</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome ou sigla"
            className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 text-sm outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Select value={club} onValueChange={setClub}>
            <SelectTrigger aria-label="Filtrar por clube" className="h-9 bg-background font-semibold">
              <SelectValue>{club === "todos" ? "Todos os clubes" : club}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os clubes</SelectItem>
              {CLUBS.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex rounded-md border border-input bg-background p-0.5" role="group" aria-label="Ordenar">
            {(["preco", "media"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={sort === s}
                onClick={() => setSort(s)}
                className={cn(
                  "rounded-sm px-2.5 text-xs font-bold",
                  sort === s ? "bg-secondary text-foreground" : "text-muted-foreground",
                )}
              >
                {s === "preco" ? "Preço" : "Média"}
              </button>
            ))}
          </div>
        </div>
      </div>
      <ul
        data-testid="lista-mercado"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t min-[1080px]:h-[520px] min-[1080px]:flex-none"
      >
        {rows.length === 0 && (
          <li className="p-6 text-center text-sm text-muted-foreground">Nenhum jogador encontrado.</li>
        )}
        {rows.map(({ p, price, games, last }) => {
          const mine = inTeam.has(p.id);
          const over = !mine && price > budget + 1e-9;
          const status = mine
            ? "no seu time"
            : over
              ? "acima do orçamento"
              : games === 0
                ? "ainda não pontuou"
                : `última nota ${fmt(last ?? 0, 1)}`;
          return (
            <li
              key={p.id}
              className="grid h-[52px] grid-cols-[40px_minmax(0,1fr)_auto_auto] items-center gap-2.5 border-b px-3 last:border-b-0"
            >
              <span className="rounded bg-muted py-1 text-center text-[11px] font-black">{p.club}</span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-bold">{p.name}</span>
                <span className={cn("block truncate text-[11px]", over ? "text-destructive" : "text-muted-foreground")}>
                  {status}
                </span>
              </span>
              <span className="text-sm font-black text-money tabular-nums">{fmt(price)}</span>
              <button
                type="button"
                disabled={mine || over}
                onClick={() => onPick(p.id)}
                aria-label={`Escalar ${p.name}`}
                className="h-8 rounded-md bg-primary px-2.5 text-xs font-black text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground"
              >
                Escalar
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Panel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className={PANEL_TITLE}>{title}</h2>
        {aside && <span className="text-xs text-muted-foreground tabular-nums">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function RoundPanel({ g }: { g: GameState }) {
  const last = g.history[g.history.length - 1];
  if (!last) return null;
  return (
    <Panel title={`Rodada ${last.round}`} aside="nota · variação de preço">
      <ul className="divide-y text-sm">
        {last.rows.map((r) => {
          const p = getPlayer(r.id);
          const d = r2(r.after - r.before);
          return (
            <li key={r.id} className="grid grid-cols-[40px_minmax(0,1fr)_auto_64px] items-center gap-2.5 py-1.5">
              <span className="rounded bg-muted py-0.5 text-center text-[11px] font-black">{p?.club}</span>
              <span className="truncate font-semibold">
                {p?.name} <span className="text-xs font-normal text-muted-foreground">{p?.pos}</span>
              </span>
              <span className="font-black tabular-nums">{r.note === null ? "não jogou" : fmt(r.note, 1)}</span>
              <span className={cn("text-right text-xs font-bold tabular-nums", toneOnCard(d))}>{signed(d)}</span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function LeaguePanel({ g }: { g: GameState }) {
  const table = [
    { name: g.teamName, tag: tagOf(g.teamName), rounds: g.history.map((h) => h.points), me: true },
    ...g.friends.map((f) => ({ ...f, me: false })),
  ]
    .map((t) => ({ ...t, total: r1(t.rounds.reduce((a, b) => a + b, 0)), last: t.rounds[t.rounds.length - 1] }))
    .sort((a, b) => b.total - a.total);
  return (
    <Panel title="Liga dos amigos" aside="última · total">
      <ol className="divide-y text-sm">
        {table.map((t, i) => (
          <li
            key={t.tag}
            className={cn(
              "grid grid-cols-[20px_40px_minmax(0,1fr)_48px_56px] items-center gap-2.5 py-1.5",
              t.me && "font-black text-primary",
            )}
          >
            <span className="text-center text-xs font-bold text-muted-foreground tabular-nums">{i + 1}</span>
            <span className="rounded bg-muted py-0.5 text-center text-[11px] font-black text-foreground">{t.tag}</span>
            <span className="truncate font-semibold">{t.name}</span>
            <span className="text-right text-muted-foreground tabular-nums">
              {t.last === undefined ? "–" : fmt(t.last, 1)}
            </span>
            <span className="text-right font-black tabular-nums">{fmt(t.total, 1)}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function HistoryPanel({ g }: { g: GameState }) {
  const pts = g.history.map((h) => h.points);
  const best = g.history.reduce((a, b) => (b.points > a.points ? b : a));
  const avg = pts.reduce((a, b) => a + b, 0) / pts.length;
  return (
    <Panel title="Histórico">
      <div className="flex flex-wrap gap-1.5">
        {g.history.map((h) => (
          <span
            key={h.round}
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs font-bold tabular-nums",
              h.round === best.round ? "border-primary text-primary" : "bg-muted",
            )}
          >
            R{h.round} · {fmt(h.points, 1)}
          </span>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted-foreground tabular-nums">
        Média <b className="text-foreground">{fmt(avg, 1)} pts</b> · Melhor rodada{" "}
        <b className="text-foreground">
          R{best.round} ({fmt(best.points, 1)} pts)
        </b>
      </p>
    </Panel>
  );
}

function RulesPanel() {
  return (
    <section className="rounded-xl border bg-card p-4">
      <Collapsible>
        <CollapsibleTrigger className="group flex w-full items-center justify-between gap-3 text-left">
          <h2 className={PANEL_TITLE}>Como pontua</h2>
          <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>Você começa com 50 brasas (Br$) e escala 11 jogadores.</li>
            <li>Os pontos de cada jogador são a nota dele na partida, de 0 a 10.</li>
            <li>Os pontos da rodada são a soma das notas do seu time. Quem não joga não pontua.</li>
            <li>O preço de cada jogador é a média das notas dele.</li>
            <li>Sem capitão, sem banco e sem técnico. Formações: 4-3-3, 4-4-2, 5-3-2 e 3-4-3.</li>
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
