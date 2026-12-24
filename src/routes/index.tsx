import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lock,
  Moon,
  Search,
  Shield,
  Sun,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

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
  FORMATION_KEYS,
  POSITIONS,
  TEAM_SIZE,
  TOTAL_ROUNDS,
  autoFill,
  buy,
  clearTeam,
  closeEndedRounds,
  closeRound,
  createInitialState,
  draftAutoFill,
  draftBuy,
  draftClear,
  draftSell,
  draftSetFormation,
  ensureDraft,
  filled,
  fmt,
  getActiveClubs,
  getActivePlayers,
  getPlayer,
  lastNote,
  lockedTeams,
  FIXTURES_2027_TIMED,
  priceOf,
  r1,
  r2,
  seasonPoints,
  sell,
  setActiveDataset,
  setFormation,
  signed,
  slotBudget,
  slotPositions,
  teamValue,
  DEFAULT_SHIELD,
  type FormationKey,
  type GameState,
  type RoundResult,
  type Pos,
  type ShieldCfg,
} from "@/lib/br05";
import { ShieldSVG, SHAPES, PATTERNS, SYMBOLS, COLORS, TEAM_NAMES } from "@/components/shield";
import { TestBanner, TestModal } from "@/components/sim-clock";
import { TutorialBalloon } from "@/components/tutorial";
import {
  TUTORIAL_TOTAL_STEPS,
  hasTeamChanged,
  resetTutorialProgress,
  setTutorialProgress,
  setTutorialStep,
  tutorialStepDate,
  tutorialStepGoal,
  useTutorialProgress,
  useTutorialStep,
} from "@/lib/tutorial";
import { FIXTURES_2026 } from "@/lib/fixtures-2026";
import { CLUBS_2026, PLAYERS_2026 } from "@/lib/players-2026";
import { loadReplayState, saveReplayState } from "@/lib/replay";
import {
  clearSimulatedNow,
  formatSimDate,
  isSimActive,
  setSimulatedNow,
  useSimClock,
} from "@/lib/sim-clock";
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
  /** Trava por jogo: o time do jogador já apitou nesta rodada. */
  locked?: boolean;
}

const SAVE_KEY = "br05-ds-v1";

function loadSaved(): GameState {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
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
  return createInitialState();
}

function Index() {
  // Estado oficial (2027) e estado do Replay 2026 vivem separados: a tela
  // mostra um ou outro conforme o modo, cada um persiste na sua chave e o
  // do replay nunca é sincronizado com o servidor (ver pushState).
  const [gOff, setGOff] = useState<GameState>(createInitialState);
  const [gRep, setGRep] = useState<GameState>(createInitialState);
  const [replay, setReplay] = useState(false);
  const replayRef = useRef(false);
  const g = replay ? gRep : gOff;
  const setG = (next: GameState) => {
    if (replayRef.current) setGRep(next);
    else setGOff(next);
  };
  const [notas, setNotas] = useState<Record<string, Record<string, number>> | null>(null);
  const [notas2026, setNotas2026] = useState<Record<string, Record<string, number>> | null>(null);
  const [view, setView] = useState(1);

  useEffect(() => {
    const saved = loadSaved();
    setGOff(saved);
    setView(saved.round);
  }, []);
  const hydrated = useRef(false);
  useEffect(() => {
    if (!hydrated.current) {
      hydrated.current = true;
      return;
    }
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(gOff));
    } catch {
      /* armazenamento cheio/indisponível: segue sem salvar */
    }
  }, [gOff]);
  useEffect(() => {
    const rep = loadReplayState();
    setGRep(rep);
    // Teste já em andamento (data simulada salva): religa o Replay 2026
    // junto, pra faixa e jogo voltarem como estavam antes do reload.
    if (isSimActive()) {
      setActiveDataset(PLAYERS_2026, CLUBS_2026);
      replayRef.current = true;
      setReplay(true);
      setView(rep.round);
    }
  }, []);
  const repHydrated = useRef(false);
  useEffect(() => {
    if (!repHydrated.current) {
      repHydrated.current = true;
      return;
    }
    saveReplayState(gRep);
  }, [gRep]);
  useEffect(() => {
    fetch("/notas.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setNotas(j))
      .catch(() => setNotas(null));
  }, []);

  const enterReplay = () => {
    setActiveDataset(PLAYERS_2026, CLUBS_2026);
    replayRef.current = true;
    setReplay(true);
    setView(gRep.round);
  };
  const exitReplay = () => {
    setActiveDataset(null);
    replayRef.current = false;
    setReplay(false);
    setView(gOff.round);
  };
  // Teste 2026 é uma coisa só: relógio simulado + Replay 2026 juntos.
  // Começar liga os dois; sair desliga os dois e volta ao jogo oficial.
  const startTest = (date: Date) => {
    setSimulatedNow(date);
    if (!replayRef.current) enterReplay();
  };
  const exitTest = () => {
    setTutorialStep(null);
    resetTutorialProgress();
    if (replayRef.current) exitReplay();
    clearSimulatedNow();
  };
  // Mini tutorial: guia passo a passo dentro do teste. Começar (ou
  // refazer) zera o estado do replay — temporada de teste nova, limpa —
  // e cada passo só move a data simulada; o fechamento automático e a
  // trava, que já existem, fazem o resto. Cada passo tem um objetivo e
  // o "Próximo" do balão só libera quando ele é cumprido; as flags de
  // objetivo vivem no progresso (lib/tutorial) e resetam a cada troca
  // de passo.
  const tutorialStep = useTutorialStep();
  const tutorialProgress = useTutorialProgress();
  const startTutorial = () => {
    resetTutorialProgress();
    setGRep(createInitialState());
    if (!replayRef.current) enterReplay();
    setSimulatedNow(tutorialStepDate(1));
    setTutorialStep(1);
    setView(1);
  };
  const goTutorialStep = (next: number) => {
    resetTutorialProgress();
    setSimulatedNow(tutorialStepDate(next));
    setTutorialStep(next);
  };
  /** Sai do guia (pular/continuar livre): continua no teste, sem tutorial. */
  const endTutorial = () => {
    setTutorialStep(null);
    resetTutorialProgress();
  };
  const [sel, setSel] = useState(0);
  const [tab, setTab] = useState<Pos>("GOL");
  const [sheet, setSheet] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [league, setLeague] = useState<LeagueTeam[] | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [leagueTick, setLeagueTick] = useState(0);
  const versionRef = useRef(0);
  const syncReady = useRef(false);
  const applyingRemote = useRef(false);
  const gRef = useRef(g);
  gRef.current = g;

  const isNewShape = (s: unknown): s is GameState =>
    !!s &&
    typeof s === "object" &&
    typeof (s as GameState).cash === "number" &&
    Array.isArray((s as GameState).lineup) &&
    !!(s as GameState).notes &&
    typeof (s as GameState).notes === "object";

  const adoptRemote = (s: GameState, v: number) => {
    applyingRemote.current = true;
    const st: GameState = { ...createInitialState(), ...s, drafts: s.drafts ?? {} };
    versionRef.current = v;
    // O estado do servidor é sempre o oficial — nunca cai no replay.
    setGOff(st);
    if (!replayRef.current) setView(st.round);
  };

  const pushState = async (state: GameState) => {
    // Replay 2026 é uma bancada local: o estado dele nunca vai pro servidor.
    if (replayRef.current) return;
    try {
      const r = await fetch("/api/game", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state, baseVersion: versionRef.current }),
      });
      if (r.ok) {
        const j = await r.json();
        versionRef.current = j.version;
        setLeagueTick((t) => t + 1);
      } else if (r.status === 409) {
        const j = await r.json().catch(() => null);
        if (j && isNewShape(j.state)) adoptRemote(j.state, j.version);
      }
    } catch {
      /* sem rede: segue só no aparelho */
    }
  };

  const syncFromServer = async () => {
    const gr = await fetch("/api/game")
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (gr && isNewShape(gr.state)) {
      adoptRemote(gr.state, gr.version);
    } else if (gr) {
      versionRef.current = gr.version ?? 0;
      void pushState(gRef.current);
    }
    syncReady.current = true;
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.user) {
          setUser(j.user);
          void syncFromServer();
        } else {
          syncReady.current = true;
        }
      })
      .catch(() => {
        syncReady.current = true;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user || !syncReady.current) return;
    if (applyingRemote.current) {
      applyingRemote.current = false;
      return;
    }
    const t = setTimeout(() => {
      void pushState(g);
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g, user]);

  useEffect(() => {
    // No Replay 2026 a liga é a do próprio replay: nada de buscar a do servidor.
    if (!user || replay) {
      setLeague(null);
      return;
    }
    let alive = true;
    fetch("/api/league")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (alive && j?.ok && Array.isArray(j.teams)) setLeague(j.teams as LeagueTeam[]);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user, leagueTick, replay]);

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

  const seasonOver = g.round > TOTAL_ROUNDS;
  const vRound = seasonOver ? Math.min(view, TOTAL_ROUNDS) : view;
  const live = vRound === g.round && !seasonOver;
  const draft = !live && vRound === g.round + 1 ? g.drafts[vRound] : undefined;
  const past = live || draft ? undefined : g.history[vRound - 1];
  const effLineup = draft ? draft.lineup : g.lineup;
  const effFormation = past ? past.formation : draft ? draft.formation : g.formation;
  const slots = slotPositions(effFormation);
  const count = filled(g);
  const draftCount = draft ? draft.lineup.filter(Boolean).length : 0;
  const value = teamValue(g);
  const last = g.history[g.history.length - 1];

  // Trava por jogo na rodada em edição (atual ou rascunho): quem é de time
  // que já apitou nela, segundo o relógio (sim-clock), não entra nem sai.
  // Com o relógio real, os jogos de 2027 estão no futuro e nada trava.
  const sim = useSimClock();
  const lockedNow = useMemo(
    () => lockedTeams(replay ? FIXTURES_2026 : FIXTURES_2027_TIMED, vRound, sim.date ?? new Date()),
    [vRound, sim, replay],
  );

  // Replay 2026: as notas reais do BR26 carregam na primeira entrada.
  useEffect(() => {
    if (!replay || notas2026) return;
    let alive = true;
    fetch("/notas-2026.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (alive && j) setNotas2026(j);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [replay, notas2026]);

  // Replay 2026: fechamento automático — quando o instante simulado passa
  // do fim de uma rodada (último apito + 2h), as rodadas encerradas e ainda
  // não pontuadas fecham em ordem, com as notas reais.
  const simMs = sim.date?.getTime() ?? null;
  useEffect(() => {
    if (!replay || !notas2026 || simMs === null) return;
    setGRep((prev) => closeEndedRounds(prev, FIXTURES_2026, new Date(simMs), notas2026));
  }, [replay, notas2026, simMs]);

  // Replay em modo livre: quando o fechamento automático avança a rodada
  // (salto de data), a visão vai junto pra rodada vigente — é dela que
  // saem o "Rodada X de 38" e a trava por jogo. (No tutorial, quem faz
  // isso é o efeito próprio dele, mais abaixo.)
  useEffect(() => {
    if (replay && tutorialStep === null) setView(gRep.round);
  }, [replay, tutorialStep, gRep.round]);

  // O replay só existe com o relógio simulado ligado: voltou ao tempo real,
  // volta também ao jogo oficial.
  useEffect(() => {
    if (replay && !sim.active) exitReplay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replay, sim.active]);

  // O tutorial só existe dentro do teste: se o relógio desligar por
  // qualquer caminho, o tutorial encerra junto.
  useEffect(() => {
    if (tutorialStep !== null && !sim.active) {
      setTutorialStep(null);
      resetTutorialProgress();
    }
  }, [tutorialStep, sim.active]);

  // Durante o tutorial, a tela acompanha a rodada vigente do replay:
  // quando o fechamento automático pontua e a rodada vira, a visão vai
  // junto pra rodada nova (o balão da etapa seguinte fala dela).
  useEffect(() => {
    if (tutorialStep !== null && replay) setView(gRep.round);
  }, [tutorialStep, replay, gRep.round]);

  // Passo 4 do tutorial: tira a "foto" da escalação quando o passo
  // começa, pra detectar se o usuário fez alguma troca. Sem foto (ex.:
  // progresso perdido num reload), tira na hora — ninguém fica preso.
  useEffect(() => {
    if (tutorialStep === 4 && tutorialProgress.step4Base === null) {
      setTutorialProgress({
        step4Base: [...gRep.lineup],
        step4Formation: gRep.formation,
      });
    }
  }, [tutorialStep, tutorialProgress.step4Base, gRep.lineup, gRep.formation]);

  // Objetivo do passo atual do tutorial: o "Próximo" do balão só
  // libera com ele cumprido. Fora do tutorial, done = true (não vale).
  const tutorialTeamChanged = hasTeamChanged(
    tutorialProgress.step4Base,
    tutorialProgress.step4Formation,
    gRep.lineup,
    gRep.formation,
  );
  const tutorialGoal =
    tutorialStep !== null
      ? tutorialStepGoal(tutorialStep, {
          filledCount: filled(gRep),
          sawLock: tutorialProgress.sawLock,
          sawPoints: tutorialProgress.sawPoints,
          teamChanged: tutorialTeamChanged,
          keptTeam: tutorialProgress.keptTeam,
        })
      : { done: true, missing: null };

  /** Passo 3: leva o usuário até o resultado da rodada e marca visto. */
  const seeTutorialPoints = () => {
    setTutorialProgress({ sawPoints: true });
    const el =
      document.getElementById("detalhe-rodada") ?? document.getElementById("historico");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const isLockedId = (id: string | null | undefined): boolean => {
    if (!id || (!live && !draft)) return false;
    const p = getPlayer(id);
    return !!p && lockedNow.has(p.club);
  };
  /** Aplica uma edição da escalação recusando qualquer transição que tire
   *  ou ponha um jogador travado. Devolve se a edição foi aplicada. */
  const applyEdit = (next: GameState): boolean => {
    if (next === g) return false;
    const before = draft ? draft.lineup : g.lineup;
    const after = draft ? (next.drafts[view]?.lineup ?? []) : next.lineup;
    for (const id of before) if (id && !after.includes(id) && isLockedId(id)) return false;
    for (const id of after) if (id && !before.includes(id) && isLockedId(id)) return false;
    setG(next);
    return true;
  };

  const slotViews: SlotView[] = slots.map((pos, i) => {
    if (past) {
      const row = past.rows[i];
      return row
        ? { pos, id: row.id, price: row.after, note: row.note, diff: r2(row.after - row.before) }
        : { pos, id: null, price: 0, note: null, diff: null };
    }
    const id = effLineup[i] ?? null;
    if (!id) return { pos, id: null, price: 0, note: null, diff: null };
    const price = priceOf(id, g.notes);
    const bought = draft ? draft.buy[id] : g.buy[id];
    return {
      pos,
      id,
      price,
      note: lastNote(id, g.notes),
      diff: r2(price - (bought ?? price)),
      locked: isLockedId(id),
    };
  });

  const isNarrow = () => window.matchMedia("(max-width: 1079px)").matches;
  const openSlot = (i: number) => {
    const pos = slots[i];
    if (!pos) return;
    // Tutorial, passo 2: tocar num jogador travado no campo (e ver o
    // cadeado / o Remover apagado no mercado) cumpre o objetivo.
    if (tutorialStep === 2 && slotViews[i]?.locked) {
      setTutorialProgress({ sawLock: true });
    }
    setSel(i);
    setTab(pos);
    if (isNarrow()) setSheet(true);
  };
  const pickTab = (pos: Pos) => {
    setTab(pos);
    const all = slotPositions(effFormation);
    const empty = all.findIndex((p, i) => p === pos && !effLineup[i]);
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
    const next = draft ? draftBuy(g, view, sel, id) : buy(g, sel, id);
    if (next === g || !applyEdit(next)) return;
    const nl = draft ? next.drafts[view]!.lineup : next.lineup;
    const nf = draft ? next.drafts[view]!.formation : next.formation;
    const empty = nl.findIndex((x) => !x);
    if (empty >= 0) {
      setSel(empty);
      setTab(slotPositions(nf)[empty] ?? tab);
    }
    setSheet(false);
  };
  const changeFormation = (f: FormationKey) => {
    const next = draft ? draftSetFormation(g, view, f) : setFormation(g, f);
    if (!applyEdit(next)) return;
    const all = slotPositions(f);
    const i = all.indexOf(tab);
    setSel(i >= 0 ? i : 0);
  };
  const activeNotas = replay ? notas2026 : notas;
  const close = () => {
    if (!activeNotas) return;
    const next = closeRound(g, activeNotas[String(g.round)] ?? {});
    setG(next);
    setView(next.round);
  };

  const goNext = () => {
    const target = view + 1;
    if (target === g.round + 1) setG(ensureDraft(g, target));
    setView(target);
  };

  const market = (
    <Market
      key={replay ? "replay2026" : "oficial"}
      g={draft ? { ...g, lineup: draft.lineup, formation: draft.formation, buy: draft.buy } : g}
      sel={sel}
      tab={tab}
      locked={!!past}
      pastEntry={past}
      draftMode={!!draft}
      lockedClubs={lockedNow}
      onTab={pickTab}
      onPick={pick}
      onRemove={() => applyEdit(draft ? draftSell(g, view, sel) : sell(g, sel))}
      onRemovePlayer={(id) => {
        const lineup = draft ? draft.lineup : g.lineup;
        const i = lineup.indexOf(id);
        if (i >= 0) applyEdit(draft ? draftSell(g, view, i) : sell(g, i));
      }}
      onLockedTap={
        tutorialStep === 2 ? () => setTutorialProgress({ sawLock: true }) : undefined
      }
      onBack={() => setView(g.round)}
    />
  );

  const panels: ReactNode[] = [];
  const roundEntry = past ?? last;
  if (roundEntry) panels.push(<RoundPanel key="rodada" entry={roundEntry} />);
  panels.push(<LeaguePanel key="liga" g={g} league={league} replay={replay} />);
  if (last)
    panels.push(
      <HistoryPanel
        key="hist"
        g={g}
        view={vRound}
        onPeek={tutorialStep === 3 ? () => setTutorialProgress({ sawPoints: true }) : undefined}
      />,
    );
  panels.push(<RulesPanel key="regras" />);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
        <TestBanner onAdjust={() => setTestOpen(true)} onExit={exitTest} />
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
                {past
                  ? `encerrada · ${fmt(past.points, 1)} pts`
                  : draft
                    ? `rascunho · ${draftCount}/${TEAM_SIZE} · compra na abertura`
                    : `${count}/${TEAM_SIZE} escalados`}
              </div>
            </div>
            <button
              type="button"
              aria-label="Próxima rodada"
              className={cn(BTN, "size-8 shrink-0 px-0 sm:size-9")}
              disabled={view >= Math.min(g.round + 1, TOTAL_ROUNDS)}
              onClick={goNext}
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              className={cn(BTN, "h-8 max-w-[130px] px-2.5 sm:h-9")}
              onClick={() => setAccountOpen(true)}
            >
              <span className="truncate">{user ? user.name.split(" ")[0] : "Entrar"}</span>
            </button>
            <Link
              to="/tabela"
              aria-label="Tabela de confrontos"
              title="Tabela de confrontos"
              className={cn(BTN, "size-8 shrink-0 px-0 sm:size-9")}
            >
              <CalendarDays className="size-4" />
            </Link>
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
              Mercado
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
            <button
              type="button"
              className="flex min-w-0 items-center gap-2.5 rounded-lg text-left transition-opacity hover:opacity-80"
              onClick={() => setTeamOpen(true)}
              aria-label="Editar nome e sigla do time"
              title="Editar nome e sigla do time"
            >
              <ShieldSVG cfg={g.shield ?? DEFAULT_SHIELD} initials={g.tag || tagOf(g.teamName)} size={40} />
              <h1 className="truncate text-xl font-black tracking-tight sm:text-2xl">{g.teamName}</h1>
            </button>
            <Select
              value={effFormation}
              onValueChange={(v) => changeFormation(v as FormationKey)}
              disabled={!!past}
            >
              <SelectTrigger aria-label="Formação" className="h-9 w-[104px] bg-card font-bold tabular-nums">
                <SelectValue>{effFormation}</SelectValue>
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

          <Pitch slots={slotViews} sel={live || draft ? sel : -1} past={!!past} onSlot={live || draft ? openSlot : undefined} />

          <div className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2">
            <div className="min-w-0">
              <div className={PANEL_TITLE}>{draft ? `Rascunho da rodada ${view}` : "Sua escalação"}</div>
              <div className="text-sm font-bold tabular-nums">
                {draft ? `${draftCount}/${TEAM_SIZE} · ${draft.formation}` : `${count}/${TEAM_SIZE} · ${g.formation}`}
              </div>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                className={BTN}
                disabled={draft ? draftCount === TEAM_SIZE : !live || count === TEAM_SIZE}
                onClick={() => applyEdit(draft ? draftAutoFill(g, view, lockedNow) : autoFill(g, lockedNow))}
              >
                Automático
              </button>
              <button
                type="button"
                className={BTN}
                disabled={draft ? draftCount === 0 : !live || count === 0}
                onClick={() => applyEdit(draft ? draftClear(g, view) : clearTeam(g))}
              >
                Limpar
              </button>
            </div>
          </div>
          {draft ? (
            <div className="flex min-h-12 items-center justify-center rounded-xl border border-dashed px-4 py-2 text-center text-[13px] font-semibold text-muted-foreground">
              Rascunho: a compra acontece na abertura da rodada {view}, pelos preços vigentes.
            </div>
          ) : (
            <button
              type="button"
              className="min-h-12 rounded-xl bg-primary px-4 py-2 text-[15px] font-black leading-tight text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-40"
              disabled={count < TEAM_SIZE || g.round > TOTAL_ROUNDS || !activeNotas || tutorialStep !== null}
              onClick={() => setConfirmClose(true)}
            >
              {g.round > TOTAL_ROUNDS
                ? "Temporada encerrada"
                : !activeNotas
                  ? "Carregando notas…"
                  : `Fechar rodada ${g.round} com as notas do Sofascore`}
            </button>
          )}
        </div>

        {live && g.ajuste && (
          <div className="rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-2 text-[13px] font-semibold text-destructive">
            Na abertura da rodada, parte do rascunho não coube no caixa e ficou de fora. Preencha as vagas com quem ainda não jogou.
          </div>
        )}

        <div className={cn("mt-5 grid grid-cols-1 gap-5", panels.length > 2 && "min-[1080px]:grid-cols-2")}>
          {panels}
        </div>
        {/* respiro pro balão fixo do tutorial não cobrir os painéis */}
        {tutorialStep !== null && <div className="h-48" aria-hidden />}
      </main>

      {tutorialStep !== null && replay && (
        <TutorialBalloon
          filledCount={count}
          goalDone={tutorialGoal.done}
          missing={tutorialGoal.missing}
          onNext={() => goTutorialStep(Math.min(tutorialStep + 1, TUTORIAL_TOTAL_STEPS))}
          onBack={() => goTutorialStep(Math.max(tutorialStep - 1, 1))}
          onSkip={endTutorial}
          onSeePoints={seeTutorialPoints}
          onKeepTeam={() => setTutorialProgress({ keptTeam: true })}
          onContinueFree={endTutorial}
          onExit={exitTest}
        />
      )}

      {confirmClose && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true">
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-card p-5 shadow-xl sm:rounded-2xl">
            <h2 className="text-lg font-black">Fechar a rodada {g.round}?</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              As notas do Sofascore entram, os pontos são somados e os preços de todo mundo são atualizados. Depois de fechar, não dá pra desfazer.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                className="min-h-11 rounded-lg border font-bold"
                onClick={() => setConfirmClose(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="min-h-11 rounded-lg bg-primary font-black text-primary-foreground"
                onClick={() => {
                  close();
                  setConfirmClose(false);
                }}
              >
                Fechar rodada
              </button>
            </div>
          </div>
        </div>
      )}

      {teamOpen && (
        <TeamModal
          name={g.teamName}
          tag={g.tag || tagOf(g.teamName)}
          shield={g.shield ?? DEFAULT_SHIELD}
          onClose={() => setTeamOpen(false)}
          onSave={(teamName, tag, shield) => {
            setG({ ...g, teamName, tag, shield });
            setTeamOpen(false);
          }}
          onReset={() => {
            setG(createInitialState());
            setView(1);
            setSel(0);
            setTeamOpen(false);
          }}
        />
      )}

      {testOpen && (
        <TestModal
          onClose={() => setTestOpen(false)}
          onStart={(date) => {
            startTest(date);
            setTestOpen(false);
          }}
          onStartTutorial={() => {
            startTutorial();
            setTestOpen(false);
          }}
          onExit={() => {
            exitTest();
            setTestOpen(false);
          }}
        />
      )}

      {accountOpen && (
        <AccountModal
          user={user}
          onClose={() => setAccountOpen(false)}
          onTest={() => {
            setAccountOpen(false);
            setTestOpen(true);
          }}
          onTutorial={() => {
            setAccountOpen(false);
            startTutorial();
          }}
          onLogin={async (email, password) => {
            const r = await fetch("/api/auth/login", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email, password }),
            });
            const j = await r.json().catch(() => null);
            if (!r.ok || !j?.user) throw new Error(j?.message ?? "E-mail ou senha incorretos.");
            setUser(j.user);
            syncReady.current = false;
            await syncFromServer();
          }}
          onRegister={async (name, email, password) => {
            const r = await fetch("/api/auth/register", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name, email, password }),
            });
            const j = await r.json().catch(() => null);
            if (!r.ok) throw new Error(j?.message ?? "Não foi possível cadastrar.");
          }}
          onLogout={async () => {
            await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
            setUser(null);
            versionRef.current = 0;
          }}
        />
      )}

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
            aria-label={p ? `${s.pos}: ${p.name} (${p.club})${s.locked ? " — travado" : ""}` : `${s.pos}: vaga livre`}
            className="absolute w-[62px] -translate-x-1/2 -translate-y-1/2 text-center outline-hidden transition-transform enabled:hover:scale-105 focus-visible:scale-105 sm:w-[104px]"
            style={{ left: `${left}%`, top: `${rowTop[s.pos]}%` }}
          >
            {p && s.locked && (
              <span
                className="absolute right-0 top-0 z-10 flex size-5 items-center justify-center rounded-full bg-destructive text-white shadow sm:right-3"
                title="Travado: o time dele já joga nesta rodada"
              >
                <Lock className="size-3" />
              </span>
            )}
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

function TeamModal({
  name,
  tag,
  shield,
  onClose,
  onSave,
  onReset,
}: {
  name: string;
  tag: string;
  shield: ShieldCfg;
  onClose: () => void;
  onSave: (name: string, tag: string, shield: ShieldCfg) => void;
  onReset?: () => void;
}) {
  const [n, setN] = useState(name);
  const [t, setT] = useState(tag);
  const [sh, setSh] = useState<ShieldCfg>({ ...shield });
  const [confirmReset, setConfirmReset] = useState(false);
  // Durante o tutorial, salvar o time ou recomeçar a temporada tiraria
  // o usuário do roteiro do guia: os dois ficam apagados até ele acabar.
  const inTutorial = useTutorialStep() !== null;
  const inputCls =
    "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";
  const sigla = t.replace(/[^A-Za-zÀ-ÿ]/g, "").slice(0, 3).toUpperCase() || tagOf(n || "BR05");
  const save = () => {
    const nome = n.trim().replace(/\s+/g, " ");
    if (nome.length < 2) return;
    onSave(nome, sigla, sh);
  };
  const sortearNome = () => {
    let novo = n;
    while (novo === n) novo = TEAM_NAMES[Math.floor(Math.random() * TEAM_NAMES.length)];
    setN(novo);
  };
  const sortearEscudo = () => {
    const pick = <T,>(a: readonly (readonly [T, string])[]): T => a[Math.floor(Math.random() * a.length)][0];
    let c1 = sh.c1;
    let c2 = sh.c2;
    while (c1 === c2) {
      c1 = COLORS[Math.floor(Math.random() * COLORS.length)][1];
      c2 = COLORS[Math.floor(Math.random() * COLORS.length)][1];
    }
    setSh({ shape: pick(SHAPES), pattern: pick(PATTERNS), symbol: pick(SYMBOLS), c1, c2 });
  };
  const optBtn = (selected: boolean, onClick: () => void, cfg: ShieldCfg, label: string) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 rounded-xl border bg-background px-1 py-2 text-[11px] font-bold transition-colors",
        selected ? "border-primary ring-2 ring-primary/40" : "hover:bg-accent",
      )}
    >
      <ShieldSVG cfg={cfg} initials={sigla} size={34} />
      {label}
    </button>
  );
  const groupTitle = "mb-1.5 mt-4 text-xs font-extrabold uppercase tracking-wider text-muted-foreground";

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Editar time">
      <div className="mx-auto my-4 w-full max-w-md rounded-2xl border bg-card p-5 shadow-xl">
        <div className="flex flex-col items-center">
          <ShieldSVG cfg={sh} initials={sigla} size={92} />
          <div className="mt-2 text-lg font-black">{n || "Seu Time"}</div>
          <div className="text-xs font-semibold text-muted-foreground">Edite nome e escudo do seu time</div>
        </div>

        <div className={groupTitle}>Nome do time</div>
        <div className="flex gap-2">
          <input value={n} onChange={(e) => setN(e.target.value)} maxLength={30} className={inputCls} autoFocus />
          <button type="button" className={cn(BTN, "shrink-0")} onClick={sortearNome}>
            🎲 Sortear
          </button>
        </div>
        <div className={groupTitle}>Sigla (até 3 letras)</div>
        <input value={t} onChange={(e) => setT(e.target.value)} maxLength={3} className={cn(inputCls, "uppercase")} />

        <div className={groupTitle}>Formato do escudo</div>
        <div className="grid grid-cols-4 gap-1.5">
          {SHAPES.map(([v, l]) => optBtn(sh.shape === v, () => setSh({ ...sh, shape: v }), { ...sh, shape: v }, l))}
        </div>
        <div className={groupTitle}>Padrão</div>
        <div className="grid grid-cols-5 gap-1.5">
          {PATTERNS.map(([v, l]) => optBtn(sh.pattern === v, () => setSh({ ...sh, pattern: v }), { ...sh, pattern: v }, l))}
        </div>
        <div className={groupTitle}>Cor principal</div>
        <div className="flex flex-wrap gap-1.5">
          {COLORS.map(([l, c]) => (
            <button
              key={`c1-${c}`}
              type="button"
              title={l}
              aria-label={l}
              onClick={() => setSh({ ...sh, c1: c })}
              className={cn("size-8 rounded-full border", sh.c1 === c && "ring-2 ring-primary ring-offset-2 ring-offset-card")}
              style={{ background: c }}
            />
          ))}
        </div>
        <div className={groupTitle}>Cor secundária</div>
        <div className="flex flex-wrap gap-1.5">
          {COLORS.map(([l, c]) => (
            <button
              key={`c2-${c}`}
              type="button"
              title={l}
              aria-label={l}
              onClick={() => setSh({ ...sh, c2: c })}
              className={cn("size-8 rounded-full border", sh.c2 === c && "ring-2 ring-primary ring-offset-2 ring-offset-card")}
              style={{ background: c }}
            />
          ))}
        </div>
        <div className={groupTitle}>Símbolo</div>
        <div className="grid grid-cols-5 gap-1.5">
          {SYMBOLS.map(([v, l]) => optBtn(sh.symbol === v, () => setSh({ ...sh, symbol: v }), { ...sh, symbol: v }, l))}
        </div>

        <button type="button" className={cn(BTN, "mt-5 w-full")} onClick={sortearEscudo}>
          🎲 Sortear escudo
        </button>
        <div className="mt-2 flex gap-2">
          <button type="button" className={BTN} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className={cn(BTN, "flex-1 border-primary bg-primary text-primary-foreground hover:bg-primary/90")}
            disabled={inTutorial}
            onClick={save}
          >
            Salvar alterações
          </button>
        </div>
        <p className="mt-3 text-center text-xs text-muted-foreground">
          O escudo é desenhado aqui, do seu jeito — nenhum escudo de clube de verdade, como manda o BR05.
        </p>
        {onReset &&
          (confirmReset ? (
            <div className="mt-4 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-center">
              <p className="text-[13px] font-semibold text-destructive">
                Apaga time, pontos e histórico salvos neste aparelho — e na conta, se você estiver logado. Não tem volta.
              </p>
              <div className="mt-2 flex gap-2">
                <button type="button" className={cn(BTN, "flex-1")} onClick={() => setConfirmReset(false)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="min-h-10 flex-1 rounded-lg bg-destructive px-3 text-sm font-bold text-white transition-colors hover:bg-destructive/90 disabled:opacity-40 disabled:pointer-events-none"
                  disabled={inTutorial}
                  onClick={onReset}
                >
                  Recomeçar do zero
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="mt-4 w-full text-center text-[13px] font-bold text-destructive hover:underline disabled:opacity-40 disabled:pointer-events-none"
              disabled={inTutorial}
              onClick={() => setConfirmReset(true)}
            >
              Recomeçar a temporada do zero
            </button>
          ))}
      </div>
    </div>
  );
}

function AccountModal({
  user,
  onClose,
  onTest,
  onTutorial,
  onLogin,
  onRegister,
  onLogout,
}: {
  user: { name: string; email: string } | null;
  onClose: () => void;
  onTest: () => void;
  onTutorial: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string) => Promise<void>;
  onLogout: () => Promise<void>;
}) {
  const sim = useSimClock();
  // Durante o tutorial, as saídas do roteiro pelo modal da conta
  // (mudar a data, refazer o tutorial, sair da conta) ficam apagadas:
  // quem anda com o guia é o balão.
  const inTutorial = useTutorialStep() !== null;
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setMsg(null);
    try {
      if (mode === "login") {
        await onLogin(email, password);
        onClose();
      } else {
        await onRegister(name, email, password);
        setMsg("Cadastro feito. Entre com seu e-mail e senha.");
        setMode("login");
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Conta">
      <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border bg-card p-5 shadow-xl">
        <div className="mb-1 text-lg font-black">{user ? "Sua conta" : mode === "login" ? "Entrar" : "Criar conta"}</div>
        {user ? (
          <>
            <p className="text-sm text-muted-foreground">
              {user.name} · {user.email}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Seu time está salvo na conta e acompanha você em qualquer aparelho.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className={BTN}
                disabled={inTutorial}
                onClick={async () => {
                  await onLogout();
                  onClose();
                }}
              >
                Sair
              </button>
              <button type="button" className={cn(BTN, "border-primary bg-primary text-primary-foreground hover:bg-primary/90")} onClick={onClose}>
                Voltar ao jogo
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              Com conta, seu time fica salvo no servidor e abre igual no celular e no PC.
            </p>
            <div className="space-y-2">
              {mode === "register" && (
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" className={inputCls} autoComplete="name" />
              )}
              <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" type="email" className={inputCls} autoComplete="email" />
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "register" ? "Senha (mínimo 10 caracteres)" : "Senha"}
                type="password"
                className={inputCls}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void submit();
                }}
              />
            </div>
            {msg && <p className="mt-2 text-sm font-semibold text-destructive">{msg}</p>}
            <button
              type="button"
              disabled={busy}
              onClick={() => void submit()}
              className="mt-4 min-h-11 w-full rounded-xl bg-primary px-4 text-[15px] font-black text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40"
            >
              {busy ? "Um momento…" : mode === "login" ? "Entrar" : "Criar conta"}
            </button>
            <div className="mt-3 flex items-center justify-between text-sm">
              <button type="button" className="font-bold text-muted-foreground hover:text-foreground" onClick={() => setMode(mode === "login" ? "register" : "login")}>
                {mode === "login" ? "Não tenho conta" : "Já tenho conta"}
              </button>
              <button type="button" className="font-bold text-muted-foreground hover:text-foreground" onClick={onClose}>
                Jogar sem conta
              </button>
            </div>
          </>
        )}
        <div className="mt-4 border-t pt-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
            Modo de teste
          </div>
          {sim.active && sim.date ? (
            <>
              <p className="mt-1 text-sm text-muted-foreground">
                Teste de 2026 ativo — data simulada:{" "}
                <b className="text-foreground">{formatSimDate(sim.date)}</b>.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={BTN} disabled={inTutorial} onClick={onTest}>
                  Mudar data
                </button>
                <button type="button" className={BTN} disabled={inTutorial} onClick={onTutorial}>
                  Refazer tutorial
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted-foreground">
                Jogue a temporada de 2026 com as notas reais, movida por uma data simulada.
                Seu jogo oficial não muda.
              </p>
              <button type="button" className={cn(BTN, "mt-2")} onClick={onTest}>
                Testar 2026
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Market({
  g,
  sel,
  tab,
  locked,
  pastEntry,
  draftMode,
  lockedClubs,
  onTab,
  onPick,
  onRemove,
  onRemovePlayer,
  onLockedTap,
  onBack,
}: {
  g: GameState;
  sel: number;
  tab: Pos;
  locked: boolean;
  pastEntry?: RoundResult | undefined;
  draftMode?: boolean;
  /** Trava por jogo: clubes que já apitaram na rodada em edição. */
  lockedClubs: ReadonlySet<string>;
  onTab: (p: Pos) => void;
  onPick: (id: string) => void;
  onRemove: () => void;
  onRemovePlayer: (id: string) => void;
  /** Tutorial: o usuário tocou numa linha de jogador travado. */
  onLockedTap?: (() => void) | undefined;
  onBack: () => void;
}) {
  const [q, setQ] = useState("");
  const [club, setClub] = useState("todos");
  const [sort, setSort] = useState<"preco" | "media">("preco");
  const [lsort, setLsort] = useState<"nota" | "preco" | "media">("nota");

  const curId = g.lineup[sel] ?? null;
  const cur = curId ? getPlayer(curId) : undefined;
  const budget = draftMode ? Number.POSITIVE_INFINITY : slotBudget(g, sel);
  const inTeam = useMemo(() => new Set(g.lineup), [g.lineup]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return getActivePlayers().filter(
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
    const roundNotes = new Map((pastEntry?.rows ?? []).map((r) => [r.id, r.note]));
    const term = q.trim().toLowerCase();
    const lrows = getActivePlayers().filter(
      (p) =>
        p.pos === tab &&
        (club === "todos" || p.club === club) &&
        (!term || p.name.toLowerCase().includes(term) || p.club.toLowerCase().includes(term)),
    )
      .map((p) => {
        const n = g.notes[p.id] ?? [];
        const total = r1(n.reduce((a, b) => a + b, 0));
        return {
          p,
          price: priceOf(p.id, g.notes),
          games: n.length,
          avg: n.length ? total / n.length : null,
          roundNote: roundNotes.has(p.id) ? (roundNotes.get(p.id) ?? null) : undefined,
        };
      })
      .sort((a, b) => {
        if (lsort === "nota") return (b.roundNote ?? -1) - (a.roundNote ?? -1) || b.price - a.price;
        if (lsort === "preco") return b.price - a.price;
        return (b.avg ?? -1) - (a.avg ?? -1) || b.price - a.price;
      });
    return (
      <>
        <div className="space-y-2.5 p-3 pb-2.5">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pr-8 min-[1080px]:pr-0">
            <div className="min-w-0">
              <div className={PANEL_TITLE}>Estatísticas da rodada {pastEntry?.round ?? ""}</div>
              <div className="truncate text-base font-black">{tab} · nota de cada jogador</div>
            </div>
            <button type="button" className={cn(BTN, "h-8")} onClick={onBack}>
              Rodada atual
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
            Rodada encerrada · <b className="text-foreground">{pastEntry ? fmt(pastEntry.points, 1) : "–"} pts</b> no total ·
            só leitura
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
                {getActiveClubs().map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex rounded-md border border-input bg-background p-0.5" role="group" aria-label="Ordenar">
              {(
                [
                  ["nota", "Nota"],
                  ["preco", "Preço"],
                  ["media", "Média"],
                ] as const
              ).map(([s, label]) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={lsort === s}
                  onClick={() => setLsort(s)}
                  className={cn(
                    "rounded-sm px-2.5 text-xs font-bold",
                    lsort === s ? "bg-secondary text-foreground" : "text-muted-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-2 min-[1080px]:h-[520px] min-[1080px]:flex-none">
          {lrows.map(({ p, price, games, avg, roundNote }) => (
            <li
              key={p.id}
              className="grid h-[52px] grid-cols-[40px_minmax(0,1fr)_auto_auto] items-center gap-2.5 border-b px-1.5 last:border-b-0"
            >
              <span className="rounded bg-muted py-1 text-center text-[11px] font-black">{p.club}</span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-bold">{p.name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {roundNote === undefined
                    ? "não jogou nesta rodada"
                    : roundNote === null
                      ? "jogou · sem nota"
                      : `jogou · ${games} ${games === 1 ? "jogo" : "jogos"} · média ${avg === null ? "–" : fmt(avg, 2)}`}
                </span>
              </span>
              <span className="text-xs font-bold text-money tabular-nums">{fmt(price)}</span>
              <span
                className={cn(
                  "w-11 text-right text-base font-black tabular-nums",
                  roundNote == null ? "text-muted-foreground" : "text-primary",
                )}
              >
                {roundNote == null ? "–" : fmt(roundNote, 1)}
              </span>
            </li>
          ))}
          {lrows.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">Nenhum jogador encontrado.</li>
          )}
        </ul>
      </>
    );
  }

  return (
    <>
      <div className="space-y-2.5 p-3 pb-2.5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pr-8 min-[1080px]:pr-0">
          <div className="min-w-0">
            {cur ? (
              <>
                <div className={PANEL_TITLE}>
                  {tab} · {cur.club}
                </div>
                <div className="truncate text-base font-black">
                  {cur.name} · {lockedClubs.has(cur.club) ? "travado" : "no time"}
                </div>
              </>
            ) : (
              <>
                <div className={PANEL_TITLE}>Escalar jogador</div>
                <div className="truncate text-base font-black">{tab} · vaga livre</div>
              </>
            )}
          </div>
          <button
            type="button"
            className={cn(BTN, "h-8")}
            disabled={!cur || lockedClubs.has(cur.club)}
            title={cur && lockedClubs.has(cur.club) ? "Travado: o time dele já joga nesta rodada" : undefined}
            onClick={onRemove}
          >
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
          {draftMode ? (
            <>Rascunho: a compra acontece na abertura, pelos preços vigentes</>
          ) : (
            <>
              Disponível para este slot <b className="text-money">Br$ {fmt(budget)}</b> · Patrimônio{" "}
              <b className="text-foreground">Br$ {fmt(g.cash + teamValue(g))}</b>
            </>
          )}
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
              {getActiveClubs().map((c) => (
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
          const plocked = lockedClubs.has(p.club);
          const over = !mine && !plocked && price > budget + 1e-9;
          const status = plocked
            ? "travado · o time já joga"
            : mine
              ? "no seu time"
              : over
                ? "acima do orçamento"
                : games === 0
                  ? "ainda não pontuou"
                  : `última nota ${fmt(last ?? 0, 1)}`;
          return (
            <li
              key={p.id}
              onClick={plocked && onLockedTap ? onLockedTap : undefined}
              className={cn(
                "grid h-[52px] grid-cols-[40px_minmax(0,1fr)_auto_auto] items-center gap-2.5 border-b px-3 last:border-b-0",
                plocked && onLockedTap && "cursor-pointer",
              )}
            >
              <span className="rounded bg-muted py-1 text-center text-[11px] font-black">{p.club}</span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-bold">{p.name}</span>
                <span className={cn("block truncate text-[11px]", over ? "text-destructive" : "text-muted-foreground")}>
                  {status}
                </span>
              </span>
              <span className="text-sm font-black text-money tabular-nums">{fmt(price)}</span>
              {plocked ? (
                <span
                  className="inline-flex h-8 items-center gap-1 rounded-md bg-muted px-2.5 text-xs font-black text-muted-foreground"
                  title="Travado: o time dele já joga nesta rodada"
                >
                  <Lock className="size-3.5" />
                  Travado
                </span>
              ) : mine ? (
                <button
                  type="button"
                  onClick={() => onRemovePlayer(p.id)}
                  aria-label={`Remover ${p.name}`}
                  className="h-8 rounded-md bg-destructive px-2.5 text-xs font-black text-white transition-colors hover:bg-destructive/90"
                >
                  Remover
                </button>
              ) : (
                <button
                  type="button"
                  disabled={over}
                  onClick={() => onPick(p.id)}
                  aria-label={`Escalar ${p.name}`}
                  className="h-8 rounded-md bg-primary px-2.5 text-xs font-black text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground"
                >
                  Escalar
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Panel({
  title,
  aside,
  id,
  children,
}: {
  title: string;
  aside?: ReactNode;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn("rounded-xl border bg-card p-4", id && "scroll-mt-44")}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className={PANEL_TITLE}>{title}</h2>
        {aside && <span className="text-xs text-muted-foreground tabular-nums">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function RoundPanel({ entry }: { entry: RoundResult }) {
  return (
    <Panel id="detalhe-rodada" title={`Rodada ${entry.round}`} aside={`${fmt(entry.points, 1)} pts · nota · variação de preço`}>
      <ul className="divide-y text-sm">
        {entry.rows.map((r) => {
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

type LeagueTeam = {
  userId: number;
  me: boolean;
  teamName: string;
  tag: string;
  shield?: ShieldCfg;
  points: number;
  last: number | null;
  rounds: number;
  patrimony?: number;
  scores?: number[];
  lastRows?: { id: string; note: number | null }[];
  roundsDetail?: { points: number | null; formation?: string; rows: { id: string; note: number | null }[] }[];
};

function LeaguePanel({
  g,
  league,
  replay,
}: {
  g: GameState;
  league?: LeagueTeam[] | null;
  replay?: boolean;
}) {
  const [sel, setSel] = useState<LeagueTeam | null>(null);
  const [selRound, setSelRound] = useState<number | null>(null);
  if (replay) {
    // Liga do Replay 2026: só o time do replay, com os pontos e o
    // patrimônio reais dele. A liga do servidor não entra neste modo.
    const total = seasonPoints(g);
    const lastEntry = g.history[g.history.length - 1];
    const patrimony = r2(g.cash + teamValue(g));
    return (
      <Panel title="Liga do Replay 2026" aside="última · total">
        <ol className="divide-y text-sm">
          <li className="grid grid-cols-[20px_40px_minmax(0,1fr)_48px_56px] items-center gap-2.5 py-1.5 font-black text-primary">
            <span className="text-center text-xs font-bold text-muted-foreground tabular-nums">1</span>
            <span className="flex justify-center">
              <ShieldSVG cfg={g.shield ?? DEFAULT_SHIELD} initials={g.tag || tagOf(g.teamName)} size={30} />
            </span>
            <span className="truncate font-semibold">{g.teamName}</span>
            <span className="text-right text-muted-foreground tabular-nums">
              {lastEntry ? fmt(lastEntry.points, 1) : "–"}
            </span>
            <span className="text-right font-black tabular-nums">{fmt(total, 1)}</span>
          </li>
        </ol>
        <p className="mt-2 text-xs text-muted-foreground tabular-nums">
          {g.history.length} {g.history.length === 1 ? "rodada pontuada" : "rodadas pontuadas"} ·
          patrimônio <b className="text-foreground">Br$ {fmt(patrimony)}</b> (caixa + time) ·
          temporada de teste com as notas reais do BR26 — não vale pra liga oficial.
        </p>
      </Panel>
    );
  }
  if (league && league.length > 0) {
    const best = sel?.scores && sel.scores.length ? Math.max(...sel.scores) : null;
    const detail = sel && selRound !== null ? sel.roundsDetail?.[selRound] : undefined;
    return (
      <Panel title="Liga dos amigos" aside="toque num time pra ver os pontos">
        <ol className="divide-y text-sm">
          {league.map((t, i) => (
            <li key={t.userId}>
              <button
                type="button"
                onClick={() => { setSel(t); setSelRound(null); }}
                className={cn(
                  "grid w-full grid-cols-[20px_40px_minmax(0,1fr)_48px_56px] items-center gap-2.5 py-1.5 text-left",
                  t.me && "font-black text-primary",
                )}
              >
                <span className="text-center text-xs font-bold text-muted-foreground tabular-nums">{i + 1}</span>
                <span className="flex justify-center">
                  <ShieldSVG cfg={t.shield ?? DEFAULT_SHIELD} initials={t.tag || tagOf(t.teamName)} size={30} />
                </span>
                <span className="truncate font-semibold">{t.teamName}</span>
                <span className="text-right text-muted-foreground tabular-nums">
                  {t.last === null ? "–" : fmt(t.last, 1)}
                </span>
                <span className="text-right font-black tabular-nums">{fmt(t.points, 1)}</span>
              </button>
            </li>
          ))}
        </ol>
        {sel && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4" role="dialog" aria-modal="true">
            <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-card p-5 shadow-xl sm:rounded-2xl">
              <div className="flex items-center gap-3">
                <ShieldSVG cfg={sel.shield ?? DEFAULT_SHIELD} initials={sel.tag || tagOf(sel.teamName)} size={44} />
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-black">{sel.teamName}</h2>
                  <p className="text-sm text-muted-foreground">
                    Total {fmt(sel.points, 1)} pts · {sel.rounds} rodadas
                    {best !== null && <> · melhor rodada {fmt(best, 1)}</>}
                    {typeof sel.patrimony === "number" && (
                      <> · patrimônio Br$ {fmt(sel.patrimony)} (desempate)</>
                    )}
                  </p>
                </div>
              </div>
              {detail ? (
                <>
                  <h3 className="mt-4 text-sm font-black">
                    Rodada {(selRound ?? 0) + 1} — {fmt(detail.points ?? 0, 1)} pts
                    {detail.formation && <span className="font-semibold text-muted-foreground"> · {detail.formation}</span>}
                  </h3>
                  <ol className="mt-1 divide-y text-sm">
                    {detail.rows.map((r) => {
                      const p = getPlayer(r.id);
                      return (
                        <li key={r.id} className="flex items-center justify-between gap-2 py-1">
                          <span className="truncate">
                            <span className="font-semibold">{p?.name ?? r.id}</span>{" "}
                            <span className="text-xs text-muted-foreground">{p?.club}</span>
                          </span>
                          <span className={cn("font-black tabular-nums", r.note === null && "font-semibold text-muted-foreground")}>
                            {r.note === null ? "não jogou" : fmt(r.note, 1)}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                  <button
                    type="button"
                    className="mt-4 min-h-11 w-full rounded-lg border font-bold"
                    onClick={() => setSelRound(null)}
                  >
                    ‹ Voltar às rodadas
                  </button>
                </>
              ) : (
                <>
                  <h3 className="mt-4 text-sm font-black">Rodada a rodada</h3>
                  <p className="text-xs text-muted-foreground">Toque numa rodada pra ver a escalação dele nela.</p>
                  <ol className="mt-1 grid grid-cols-2 gap-x-4 text-sm">
                    {(sel.roundsDetail ?? []).map((d, i) => (
                      <li key={i}>
                        <button
                          type="button"
                          onClick={() => setSelRound(i)}
                          className="flex w-full items-center justify-between border-b py-1.5 text-left"
                        >
                          <span className="text-muted-foreground">Rodada {i + 1}</span>
                          <span className={cn("font-bold tabular-nums", d.points === best && "text-primary")}>
                            {fmt(d.points ?? 0, 1)} ›
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <button
                type="button"
                className="mt-4 min-h-11 w-full rounded-lg border font-bold"
                onClick={() => { setSel(null); setSelRound(null); }}
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </Panel>
    );
  }
  const table = [
    { name: g.teamName, tag: g.tag || tagOf(g.teamName), rounds: g.history.map((h) => h.points), me: true },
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
            {t.me ? (
              <span className="flex justify-center">
                <ShieldSVG cfg={g.shield ?? DEFAULT_SHIELD} initials={t.tag} size={30} />
              </span>
            ) : (
              <span className="rounded bg-muted py-0.5 text-center text-[11px] font-black text-foreground">{t.tag}</span>
            )}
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

function HistoryPanel({
  g,
  view,
  onPeek,
}: {
  g: GameState;
  view: number;
  /** Tutorial: o usuário olhou os pontos de uma rodada no gráfico. */
  onPeek?: (() => void) | undefined;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const pts = g.history.map((h) => h.points);
  const best = g.history.reduce((a, b) => (b.points > a.points ? b : a));
  const avg = pts.reduce((a, b) => a + b, 0) / pts.length;
  const max = Math.max(...pts, 1);
  const active = hover !== null ? g.history.find((h) => h.round === hover) : undefined;
  return (
    <Panel id="historico" title="Histórico">
      <div className="mb-1 flex h-5 items-center text-xs font-bold tabular-nums" aria-live="polite">
        {active ? (
          <span>
            Rodada {active.round} · <span className="text-primary">{fmt(active.points, 1)} pts</span>
          </span>
        ) : (
          <span className="font-semibold text-muted-foreground">Passe o mouse numa barra pra ver os pontos</span>
        )}
      </div>
      <div className="mb-1 flex items-end gap-1" role="img" aria-label="Gráfico de barras dos pontos por rodada">
        {g.history.map((h) => {
          const lit = hover === h.round || view === h.round;
          return (
            <div
              key={h.round}
              className="flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-1"
              title={`Rodada ${h.round}: ${fmt(h.points, 1)} pts`}
              onMouseEnter={() => {
                setHover(h.round);
                onPeek?.();
              }}
              onMouseLeave={() => setHover(null)}
              onClick={() => {
                setHover(hover === h.round ? null : h.round);
                onPeek?.();
              }}
            >
              <div
                className={cn(
                  "w-full rounded-t transition-colors",
                  lit ? "bg-primary" : h.round === best.round ? "bg-primary/60" : "bg-primary/35",
                )}
                style={{ height: `${Math.max(6, (h.points / max) * 72)}px` }}
              />
              <span className={cn("text-[10px] font-semibold tabular-nums", lit ? "text-primary" : "text-muted-foreground")}>
                {h.round}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm bg-primary" /> Rodada em exibição
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm bg-primary/60" /> Melhor rodada
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm bg-primary/35" /> Demais rodadas
        </span>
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
