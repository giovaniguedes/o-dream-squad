import { useId } from "react";
import type { ShieldCfg } from "../lib/br05";

export const SHAPES: [ShieldCfg["shape"], string][] = [
  ["classico", "Clássico"],
  ["redondo", "Redondo"],
  ["quadrado", "Quadrado"],
  ["losango", "Losango"],
];
export const PATTERNS: [ShieldCfg["pattern"], string][] = [
  ["listras", "Listras"],
  ["faixas", "Faixas"],
  ["metade", "Metade"],
  ["diagonal", "Diagonal"],
  ["liso", "Liso"],
];
export const SYMBOLS: [ShieldCfg["symbol"], string][] = [
  ["iniciais", "Iniciais"],
  ["estrela", "Estrela"],
  ["bola", "Bola"],
  ["raio", "Raio"],
  ["coroa", "Coroa"],
];
export const COLORS: [string, string][] = [
  ["Verde", "#167a3a"],
  ["Verde-escuro", "#14532d"],
  ["Azul", "#1d4ed8"],
  ["Azul-claro", "#38bdf8"],
  ["Vermelho", "#dc2626"],
  ["Vinho", "#7f1d2d"],
  ["Laranja", "#f97316"],
  ["Amarelo", "#f5b301"],
  ["Roxo", "#7c3aed"],
  ["Rosa", "#ec4899"],
  ["Preto", "#111827"],
  ["Branco", "#ffffff"],
];
export const TEAM_NAMES = [
  "Pé na Jaca FC",
  "Unidos do Sofá",
  "Galáticos do Bairro",
  "Só Canelada EC",
  "Mitos da Firma",
  "Real Madruga",
  "Atlético do Churrasco",
  "Pé de Rato FC",
  "Os Inimigos do Fim",
  "Tropa do BR05",
  "Fome de Bola EC",
  "Zé Ninguém FC",
];

const SHAPE_PATH: Record<ShieldCfg["shape"], string> = {
  classico: "M50 4 L92 14 V48 C92 74 72 88 50 97 C28 88 8 74 8 48 V14 Z",
  redondo: "M50 4 a46 46 0 1 0 .001 0 Z",
  quadrado: "M14 6 H86 a8 8 0 0 1 8 8 V86 a8 8 0 0 1 -8 8 H14 a8 8 0 0 1 -8 -8 V14 a8 8 0 0 1 8 -8 Z",
  losango: "M50 3 L95 50 L50 97 L5 50 Z",
};

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/** Escudo desenhado em SVG, igual ao da versão 1: formato, padrão, duas cores e símbolo. */
export function ShieldSVG({
  cfg,
  initials,
  size = 40,
}: {
  cfg: ShieldCfg;
  initials: string;
  size?: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { shape, pattern, c1, c2, symbol } = cfg;
  const shapePath = SHAPE_PATH[shape];
  const dark = luminance(c1) <= luminance(c2) ? c1 : c2;

  const pat: React.ReactNode[] = [];
  if (pattern === "listras") {
    for (let i = 0; i < 6; i++)
      pat.push(<rect key={i} x={i * 17} y={0} width={17} height={100} fill={i % 2 ? c2 : c1} />);
  } else if (pattern === "faixas") {
    for (let i = 0; i < 6; i++)
      pat.push(<rect key={i} x={0} y={i * 17} width={100} height={17} fill={i % 2 ? c2 : c1} />);
  } else if (pattern === "metade") {
    pat.push(<rect key="a" x={0} y={0} width={50} height={100} fill={c1} />);
    pat.push(<rect key="b" x={50} y={0} width={50} height={100} fill={c2} />);
  } else if (pattern === "diagonal") {
    pat.push(<rect key="a" x={0} y={0} width={100} height={100} fill={c1} />);
    pat.push(<polygon key="b" points="0,100 100,0 100,100" fill={c2} />);
  } else {
    pat.push(<rect key="a" x={0} y={0} width={100} height={100} fill={c1} />);
  }

  let sym: React.ReactNode = null;
  if (symbol === "iniciais") {
    sym = (
      <text
        x="50"
        y="58"
        textAnchor="middle"
        fontFamily="Archivo, system-ui, sans-serif"
        fontWeight={900}
        fontSize={24}
        fill={dark}
      >
        {initials}
      </text>
    );
  } else if (symbol === "estrela") {
    sym = <path d="M50 32 L55.5 44.5 L69 46 L59 55.5 L62 69 L50 62 L38 69 L41 55.5 L31 46 L44.5 44.5 Z" fill={dark} />;
  } else if (symbol === "bola") {
    sym = (
      <g>
        <circle cx="50" cy="50" r="17" fill="none" stroke={dark} strokeWidth={3} />
        <polygon points="50,42 57.6,47.5 54.7,56.5 45.3,56.5 42.4,47.5" fill={dark} />
        <path
          d="M50 42 V34 M57.6 47.5 L65 45 M54.7 56.5 L59 63 M45.3 56.5 L41 63 M42.4 47.5 L35 45"
          stroke={dark}
          strokeWidth={2.5}
        />
      </g>
    );
  } else if (symbol === "raio") {
    sym = <polygon points="56,30 38,54 48,54 43,72 64,46 53,46" fill={dark} />;
  } else if (symbol === "coroa") {
    sym = (
      <g>
        <path d="M34 64 L31 42 L43 52 L50 36 L57 52 L69 42 L66 64 Z" fill={dark} />
        <rect x="34" y="67" width="32" height="4" rx="2" fill={dark} />
      </g>
    );
  }

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label="Escudo do time"
      style={{ flex: `0 0 ${size}px` }}
    >
      <defs>
        <clipPath id={uid}>
          <path d={shapePath} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid})`}>{pat}</g>
      <path d={shapePath} fill="none" stroke="rgba(0,0,0,.25)" strokeWidth={2.5} />
      <circle cx="50" cy="50" r="25" fill="#ffffff" stroke="rgba(0,0,0,.18)" strokeWidth={1.5} />
      {sym}
    </svg>
  );
}
