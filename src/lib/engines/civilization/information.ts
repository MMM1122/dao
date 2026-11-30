/**
 * Narrative & Information — synthetic networks, transparent diffusion, and an
 * agenda-setting experiment. Educational analysis of information STRUCTURE only:
 * nodes are fictional, messages are abstract, and a message's reach says nothing
 * about its accuracy (accuracy is a separate, independently assigned label).
 */
import { mulberry32, deriveSeed, type RNG } from "./random";
import { hhiNormalized, shares } from "./statistics";
import type { InformationNode } from "./types";

export type NetworkType = "star" | "distributed" | "modular" | "random" | "corePeriphery";
export const NETWORK_TYPES: NetworkType[] = ["star", "distributed", "modular", "random", "corePeriphery"];

export interface NetworkParams {
  type: NetworkType;
  n: number; // 6–80
  connectivity: number; // [0,1]
  accessibility: number; // [0,1] mean information access
  channelConcentration: number; // [0,1] concentrates audience reach on high-degree nodes
  attention: number; // [0,1] mean attention capacity
  seed: number;
}

export interface Network {
  nodes: InformationNode[];
  edges: [number, number][];
  adj: number[][];
  community: number[];
  pos: { x: number; y: number }[]; // layout in [0,1]²
}

const c01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

function addEdge(set: Set<string>, edges: [number, number][], a: number, b: number) {
  if (a === b) return;
  const [i, j] = a < b ? [a, b] : [b, a];
  const k = `${i}-${j}`;
  if (!set.has(k)) { set.add(k); edges.push([i, j]); }
}

export function generateNetwork(p: NetworkParams): Network {
  const n = Math.max(3, Math.min(80, Math.round(p.n)));
  const rng = mulberry32(deriveSeed(p.seed, `net-${p.type}`));
  const set = new Set<string>();
  const edges: [number, number][] = [];
  const community = new Array(n).fill(0);
  const pos: { x: number; y: number }[] = [];
  const circle = (i: number, m: number, r: number, cx = 0.5, cy = 0.5, off = 0) => ({ x: cx + r * Math.cos(off + (2 * Math.PI * i) / m), y: cy + r * Math.sin(off + (2 * Math.PI * i) / m) });
  const extra = (prob: number) => { for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rng() < prob) addEdge(set, edges, i, j); };

  switch (p.type) {
    case "star":
      for (let i = 1; i < n; i++) addEdge(set, edges, 0, i);
      extra(0.04 * p.connectivity);
      pos.push({ x: 0.5, y: 0.5 });
      for (let i = 1; i < n; i++) pos.push(circle(i - 1, n - 1, 0.42));
      break;
    case "distributed": {
      const k = Math.max(1, Math.round(1 + 3 * p.connectivity));
      for (let i = 0; i < n; i++) for (let d = 1; d <= k; d++) addEdge(set, edges, i, (i + d) % n);
      extra(0.02);
      for (let i = 0; i < n; i++) pos.push(circle(i, n, 0.42));
      break;
    }
    case "modular": {
      const m = Math.max(2, Math.min(6, Math.round(n / 8)));
      for (let i = 0; i < n; i++) community[i] = i % m;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rng() < (community[i] === community[j] ? 0.25 + 0.5 * p.connectivity : 0.01 + 0.03 * p.connectivity)) addEdge(set, edges, i, j);
      const counts = new Array(m).fill(0);
      for (let i = 0; i < n; i++) {
        const c = circle(community[i], m, 0.3);
        const idx = counts[community[i]]++;
        const size = Math.ceil(n / m);
        pos.push(circle(idx, size, 0.11, c.x, c.y));
      }
      break;
    }
    case "random":
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rng() < 0.02 + 0.18 * p.connectivity) addEdge(set, edges, i, j);
      for (let i = 0; i < n; i++) pos.push(circle(i, n, 0.42));
      break;
    case "corePeriphery": {
      const core = Math.max(2, Math.round(n * 0.15));
      for (let i = 0; i < core; i++) for (let j = i + 1; j < core; j++) addEdge(set, edges, i, j);
      for (let i = core; i < n; i++) {
        const links = 1 + (rng() < p.connectivity ? 1 : 0);
        for (let l = 0; l < links; l++) addEdge(set, edges, i, Math.floor(rng() * core));
        if (rng() < 0.05 * p.connectivity) addEdge(set, edges, i, core + Math.floor(rng() * (n - core)));
      }
      for (let i = 0; i < n; i++) { community[i] = i < core ? 0 : 1; pos.push(i < core ? circle(i, core, 0.12) : circle(i - core, n - core, 0.42)); }
      break;
    }
  }
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) { adj[a].push(b); adj[b].push(a); }
  const deg = adj.map((a) => a.length);
  const reachRaw = deg.map((d) => Math.pow(d + 1, 1 + 3 * p.channelConcentration));
  const reach = shares(reachRaw).s;
  const maxReach = Math.max(...reach);
  const nodes: InformationNode[] = Array.from({ length: n }, (_, i) => ({
    id: `N${String(i).padStart(2, "0")}`,
    informationAccess: c01(p.accessibility + 0.3 * (rng() - 0.5)),
    audienceReach: maxReach > 0 ? reach[i] / maxReach : 0,
    sourceCredibility: rng(),
    attentionCapacity: c01(p.attention + 0.3 * (rng() - 0.5)),
    exposureDiversity: 0,
  }));
  return { nodes, edges, adj, community, pos };
}

/** Degree centrality (deg / (n−1)) and Brandes betweenness (normalized by (n−1)(n−2)/2). */
export function centrality(net: Network): { degree: number[]; betweenness: number[] } {
  const n = net.adj.length;
  const degree = net.adj.map((a) => (n > 1 ? a.length / (n - 1) : 0));
  const CB = new Array(n).fill(0);
  for (let s = 0; s < n; s++) {
    const stack: number[] = [];
    const P: number[][] = Array.from({ length: n }, () => []);
    const sigma = new Array(n).fill(0); sigma[s] = 1;
    const d = new Array(n).fill(-1); d[s] = 0;
    const q = [s];
    while (q.length) {
      const v = q.shift() as number; stack.push(v);
      for (const w of net.adj[v]) {
        if (d[w] < 0) { q.push(w); d[w] = d[v] + 1; }
        if (d[w] === d[v] + 1) { sigma[w] += sigma[v]; P[w].push(v); }
      }
    }
    const delta = new Array(n).fill(0);
    while (stack.length) {
      const w = stack.pop() as number;
      for (const v of P[w]) delta[v] += (sigma[v] / sigma[w]) * (1 + delta[w]);
      if (w !== s) CB[w] += delta[w];
    }
  }
  const norm = n > 2 ? ((n - 1) * (n - 2)) : 1; // undirected: each pair counted twice above
  return { degree, betweenness: CB.map((v) => v / norm) };
}

export interface DiffusionParams {
  sources: number[]; // independent sources (node indices)
  rounds: number;
  repetition: number; // rounds an informed node keeps transmitting (1–5)
  verificationCost: number; // [0,1] lowers onward transmission
  seed: number;
}

export interface DiffusionResult {
  informedAt: (number | null)[]; // first round reached (any source), null = unreached
  sourcesReached: number[][]; // per node: which sources reached it
  reachBySource: number[]; // nodes reached per source
  coverageByRound: number[]; // share of nodes informed after each round
  exposureDiversity: number[]; // per node: distinct sources / total sources
  informationConcentration: number; // normalized HHI of reach shares across sources
  unreached: number[];
  messageAccuracy: number[]; // independent label per source — NOT affected by reach
}

/**
 * Independent-cascade style diffusion, one message per source.
 * P(i → j) = audienceReach_i · informationAccess_j · attentionCapacity_j · (1 − 0.6·verificationCost).
 * A node transmits for `repetition` consecutive rounds after first receiving a message.
 * Deterministic given the seed (draws are taken in a fixed order).
 */
export function diffuse(net: Network, p: DiffusionParams): DiffusionResult {
  const n = net.nodes.length;
  const rng: RNG = mulberry32(deriveSeed(p.seed, "diffusion"));
  const srcs = p.sources.filter((s) => s >= 0 && s < n);
  const firstAt: (number | null)[] = new Array(n).fill(null);
  const reached: Set<number>[] = Array.from({ length: n }, () => new Set<number>());
  const coverage: number[] = [];
  const recv: (number | null)[][] = srcs.map(() => new Array(n).fill(null));
  srcs.forEach((s, k) => { recv[k][s] = 0; reached[s].add(k); firstAt[s] = 0; });
  const rep = Math.max(1, Math.min(5, Math.round(p.repetition)));
  for (let r = 1; r <= p.rounds; r++) {
    srcs.forEach((_, k) => {
      const newly: number[] = [];
      for (let i = 0; i < n; i++) {
        const at = recv[k][i];
        if (at === null || r - at > rep) continue;
        for (const j of net.adj[i]) {
          const u = rng(); // drawn for every (round, source, sender, neighbour) → fixed draw order
          if (recv[k][j] !== null) continue;
          const pij = net.nodes[i].audienceReach * net.nodes[j].informationAccess * net.nodes[j].attentionCapacity * (1 - 0.6 * p.verificationCost);
          if (u < pij) newly.push(j);
        }
      }
      for (const j of newly) if (recv[k][j] === null) { recv[k][j] = r; reached[j].add(k); if (firstAt[j] === null) firstAt[j] = r; }
    });
    coverage.push(firstAt.filter((x) => x !== null).length / n);
  }
  const reachBySource = srcs.map((_, k) => recv[k].filter((x) => x !== null).length);
  const acc = mulberry32(deriveSeed(p.seed, "accuracy"));
  return {
    informedAt: firstAt,
    sourcesReached: reached.map((s) => [...s].map((k) => srcs[k])),
    reachBySource,
    coverageByRound: coverage,
    exposureDiversity: reached.map((s) => (srcs.length ? s.size / srcs.length : 0)),
    informationConcentration: srcs.length > 1 ? hhiNormalized(shares(reachBySource).s) : 1,
    unreached: firstAt.map((x, i) => (x === null ? i : -1)).filter((i) => i >= 0),
    messageAccuracy: srcs.map(() => acc()),
  };
}

/* ───────── Agenda-setting experiment ───────── */
export const TOPICS = [
  { id: "education", zh: "教育", en: "Education" },
  { id: "infrastructure", zh: "基础设施", en: "Infrastructure" },
  { id: "technology", zh: "技术投资", en: "Technology investment" },
  { id: "services", zh: "公共服务", en: "Public services" },
  { id: "environment", zh: "环境管理", en: "Environmental management" },
  { id: "culture", zh: "文化发展", en: "Cultural development" },
] as const;

export interface AgendaActor { id: string; name: string; populationShare: number; agendaPower: number; preferences: number[] }
export type VisibilityRule = "agendaPower" | "equalAccess" | "population";
export type VoteRule = "equalPerGroup" | "population";

export interface AgendaResult {
  support: number[]; // stage 1: population-weighted preference support
  visibility: number[]; // stage 2 score
  visible: boolean[];
  decision: boolean[]; // stage 3
  tally: number[]; // stage 4 votes
  selected: number;
  mostSupported: number;
  actorTopReachedDecision: boolean[];
  actorSatisfaction: number[]; // pref(selected)/max pref
  agendaInfluence: number[]; // visibility-weight share per actor
}

const argmax = (xs: number[], mask?: boolean[]) => { let b = -1; xs.forEach((v, i) => { if ((!mask || mask[i]) && (b < 0 || v > xs[b])) b = i; }); return b; };

export function runAgenda(actors: AgendaActor[], rule: VisibilityRule, visibleCount: number, decisionCount: number, vote: VoteRule): AgendaResult {
  const K = TOPICS.length;
  const pop = shares(actors.map((a) => a.populationShare)).s;
  const prefs = actors.map((a) => shares(a.preferences).s);
  const support = Array.from({ length: K }, (_, k) => prefs.reduce((s, row, i) => s + pop[i] * row[k], 0));
  const vw = rule === "agendaPower" ? shares(actors.map((a) => a.agendaPower)).s : rule === "population" ? pop : actors.map(() => 1 / Math.max(actors.length, 1));
  const visibility = Array.from({ length: K }, (_, k) => prefs.reduce((s, row, i) => s + vw[i] * row[k], 0));
  const order = visibility.map((v, k) => [v, k] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[1]);
  const vc = Math.max(1, Math.min(K, Math.round(visibleCount)));
  const dc = Math.max(1, Math.min(vc, Math.round(decisionCount)));
  const visible = new Array(K).fill(false); order.slice(0, vc).forEach((k) => (visible[k] = true));
  const decision = new Array(K).fill(false); order.slice(0, dc).forEach((k) => (decision[k] = true));
  const voteW = vote === "population" ? pop : actors.map(() => 1 / Math.max(actors.length, 1));
  const tally = new Array(K).fill(0);
  prefs.forEach((row, i) => { const b = argmax(row, decision); if (b >= 0) tally[b] += voteW[i]; });
  const selected = argmax(tally, decision);
  return {
    support, visibility, visible, decision, tally, selected, mostSupported: argmax(support),
    actorTopReachedDecision: prefs.map((row) => decision[argmax(row)]),
    actorSatisfaction: prefs.map((row) => (Math.max(...row) > 0 && selected >= 0 ? row[selected] / Math.max(...row) : 0)),
    agendaInfluence: vw,
  };
}

export const DEFAULT_AGENDA_ACTORS: AgendaActor[] = [
  { id: "a", name: "Group A", populationShare: 0.6, agendaPower: 0.05, preferences: [4, 2, 1, 4, 2, 1] },
  { id: "b", name: "Group B", populationShare: 0.25, agendaPower: 0.15, preferences: [2, 3, 1, 2, 4, 2] },
  { id: "c", name: "Group C", populationShare: 0.1, agendaPower: 0.4, preferences: [1, 3, 5, 1, 1, 1] },
  { id: "d", name: "Group D", populationShare: 0.05, agendaPower: 0.4, preferences: [1, 4, 3, 1, 1, 3] },
];
