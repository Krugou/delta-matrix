/** Pure game rules: no DOM, no timers. Tiles are indices 0..size²-1, row by row. */

export type Mode = 'classic' | 'delta'
export type Rng = () => number

export const MIN_SIZE = 3
export const MAX_SIZE = 7
export const STAGES = 3
export const MAX_LEVEL = (MAX_SIZE - MIN_SIZE + 1) * STAGES - 1
export const MAX_MISSES = 3
export const MAX_MULTIPLIER = 5

/** Lit tiles for each stage of each grid size. */
const TILE_COUNTS: Record<number, readonly [number, number, number]> = {
  3: [3, 4, 5],
  4: [5, 6, 7],
  5: [7, 8, 10],
  6: [10, 12, 14],
  7: [13, 16, 19],
}

export interface Round {
  size: number
  /** Pattern shown first. */
  before: Set<number>
  /** Pattern after mutation (same as `before` in classic mode). */
  after: Set<number>
  /** Tiles the player has to find. */
  targets: Set<number>
}

export const sizeOf = (level: number) => MIN_SIZE + Math.floor(level / STAGES)
export const firstLevelOf = (size: number) => (size - MIN_SIZE) * STAGES

/** 180° rotation partner of a tile. */
export const partnerOf = (tile: number, size: number) => size * size - 1 - tile

/** `grid` is a fixed size, or 0 for automatic progression through all sizes. */
export function clampLevel(level: number, grid: number): number {
  const lo = grid ? firstLevelOf(grid) : 0
  const hi = grid ? lo + STAGES - 1 : MAX_LEVEL
  return Math.min(hi, Math.max(lo, level))
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[items[i], items[j]] = [items[j]!, items[i]!]
  }
  return items
}

const allTiles = (size: number) => Array.from({ length: size * size }, (_, i) => i)

function randomPattern(size: number, count: number, rng: Rng): Set<number> {
  return new Set(shuffle(allTiles(size), rng).slice(0, count))
}

function symmetricPattern(size: number, count: number, rng: Rng): Set<number> {
  const pattern = new Set<number>()
  // Only odd grids have a centre tile, so an odd count on an even grid rounds up.
  if (count % 2 && size % 2) pattern.add((size * size - 1) / 2)
  const half = allTiles(size).filter((t) => t < partnerOf(t, size))
  for (const t of shuffle(half, rng)) {
    if (pattern.size >= count) break
    pattern.add(t).add(partnerOf(t, size))
  }
  return pattern
}

export function createRound(mode: Mode, level: number, symmetric: boolean, rng: Rng = Math.random): Round {
  const size = sizeOf(level)
  const stage = level % STAGES
  const count = TILE_COUNTS[size]![stage]!
  const before = (symmetric ? symmetricPattern : randomPattern)(size, count, rng)
  if (mode === 'classic') return { size, before, after: before, targets: new Set(before) }

  const after = new Set(before)
  const targets = new Set<number>()
  const pool = shuffle(allTiles(size), rng)
  while (targets.size <= stage) {
    const remove = rng() < 0.5
    const free = (t: number) =>
      !targets.has(t) &&
      // Changing the centre or both partners would keep the symmetry and defeat the hint.
      !(symmetric && (partnerOf(t, size) === t || targets.has(partnerOf(t, size))))
    const tile = pool.find((t) => free(t) && before.has(t) === remove) ?? pool.find(free)!
    targets.add(tile)
    if (before.has(tile)) after.delete(tile)
    else after.add(tile)
  }
  return { size, before, after, targets }
}

export const multiplier = (streak: number) => Math.min(MAX_MULTIPLIER, 1 + Math.floor(streak / 2))

/** `streak` includes the round being scored. Rounds with a miss earn half and no multiplier. */
export function scoreRound(size: number, targets: number, streak: number, misses: number): number {
  const base = size * 10 + targets * 10
  return misses ? base / 2 : base * multiplier(streak)
}
