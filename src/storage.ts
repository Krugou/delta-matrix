import { clampLevel, MAX_LEVEL, MAX_SIZE, MIN_SIZE, type Mode } from './game.ts'
import { detectLang, type Lang } from './i18n.ts'

export interface ModeStats {
  /** Highest level index solved without a miss, -1 when none. */
  bestLevel: number
  hits: number
  taps: number
  rounds: number
  bestStreak: number
  bestScore: number
}

export interface Save {
  lang: Lang
  muted: boolean
  mode: Mode
  /** Fixed grid size, or 0 for automatic. */
  grid: number
  revealMs: number
  symmetry: boolean
  levels: Record<Mode, number>
  stats: Record<Mode, ModeStats>
}

export const REVEAL_MIN = 300
export const REVEAL_MAX = 3000
const KEY = 'delta-matrix:v1'

export const emptyStats = (): ModeStats => ({
  bestLevel: -1,
  hits: 0,
  taps: 0,
  rounds: 0,
  bestStreak: 0,
  bestScore: 0,
})

const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})
const int = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fallback

function readStats(v: unknown): ModeStats {
  const s = obj(v)
  const count = (x: unknown) => int(x, 0, Number.MAX_SAFE_INTEGER, 0)
  const taps = count(s.taps)
  return {
    bestLevel: int(s.bestLevel, -1, MAX_LEVEL, -1),
    hits: Math.min(taps, count(s.hits)),
    taps,
    rounds: count(s.rounds),
    bestStreak: count(s.bestStreak),
    bestScore: count(s.bestScore),
  }
}

/** Every field is validated, so damaged or older data can never break the game. */
export function load(): Save {
  let raw: Record<string, unknown> = {}
  try {
    raw = obj(JSON.parse(localStorage.getItem(KEY) ?? '{}'))
  } catch {
    // Storage blocked or corrupt: play with defaults.
  }
  const grid = raw.grid ? int(raw.grid, MIN_SIZE, MAX_SIZE, 0) : 0
  const levels = obj(raw.levels)
  const stats = obj(raw.stats)
  const level = (v: unknown) => clampLevel(int(v, 0, MAX_LEVEL, 0), grid)
  return {
    lang: raw.lang === 'fi' || raw.lang === 'en' ? raw.lang : detectLang(),
    muted: raw.muted === true,
    mode: raw.mode === 'delta' ? 'delta' : 'classic',
    grid,
    revealMs: int(raw.revealMs, REVEAL_MIN, REVEAL_MAX, 1000),
    symmetry: raw.symmetry === true,
    levels: { classic: level(levels.classic), delta: level(levels.delta) },
    stats: { classic: readStats(stats.classic), delta: readStats(stats.delta) },
  }
}

export function persist(save: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save))
  } catch {
    // Private mode or full storage: the session still works.
  }
}
