import '@fontsource-variable/sometype-mono/wght.css'
import './style.css'
import { chime, setMuted, unlock } from './audio.ts'
import {
  clampLevel, createRound, MAX_MISSES, MAX_SIZE, MIN_SIZE, multiplier, partnerOf, scoreRound, sizeOf,
  type Mode, type Round,
} from './game.ts'
import { getLang, num, setLang, t, type Key } from './i18n.ts'
import { emptyStats, load, persist, type ModeStats } from './storage.ts'

type Phase = 'idle' | 'show' | 'answer' | 'result'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const board = $('board')
const dialog = $<HTMLDialogElement>('dialog')
const timer = $('timer')

const save = load()
setLang(save.lang)
setMuted(save.muted)

let phase: Phase = 'idle'
let started = false
let round: Round | undefined
let roundNo = 0
let moves = 0
let misses = 0
let streak = 0
let score = 0
/** Consecutive perfect (positive) or failed (negative) rounds towards a level change. */
let trend = 0
const found = new Set<number>()
const wrong = new Set<number>()

let status: { key: Key; vars?: Record<string, number> } = { key: 'introClassic' }
/** Bumped to cancel whatever sequence is running. */
let sequence = 0
let resultAt = 0
let tiles: HTMLButtonElement[] = []
let focusIndex = 0

const level = () => save.levels[save.mode]
const intro = (): Key => (save.mode === 'delta' ? 'introDelta' : 'introClassic')

/* ---------- Board ---------- */

function layBoard(size: number) {
  board.style.setProperty('--n', String(size))
  if (tiles.length !== size * size) {
    const hadFocus = board.contains(document.activeElement)
    tiles = Array.from({ length: size * size }, (_, i) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.dataset.i = String(i)
      return b
    })
    board.replaceChildren(...tiles)
    focusIndex = 0
    if (hadFocus) tiles[0]!.focus({ preventScroll: true })
  }
  tiles.forEach((b, i) => {
    b.className = 'tile'
    b.tabIndex = i === focusIndex ? 0 : -1
  })
  labelTiles()
}

function labelTiles() {
  const size = Math.sqrt(tiles.length)
  tiles.forEach((b, i) =>
    b.setAttribute('aria-label', t('tile', { r: Math.floor(i / size) + 1, c: (i % size) + 1 })),
  )
}

function paint(classOf: (tile: number) => string) {
  tiles.forEach((b, i) => {
    b.className = `tile ${classOf(i)}`
  })
}

/** Mark for a tile the player had to find: lit, or what happened to it in delta mode. */
function targetClass(tile: number): string {
  if (save.mode === 'classic') return 'lit'
  return round!.after.has(tile) ? 'lit added' : 'removed'
}

function paintAnswer() {
  const size = round!.size
  // Partner hints only help in classic mode; in delta mode the broken symmetry is the hint.
  const hinted = new Set<number>()
  if (save.symmetry && save.mode === 'classic') {
    for (const f of found) hinted.add(partnerOf(f, size))
  }
  paint((i) =>
    found.has(i) ? targetClass(i) : wrong.has(i) ? 'wrong' : hinted.has(i) ? 'hint' : '',
  )
}

function paintIdle() {
  layBoard(5)
  const delta = new Set([2, 6, 8, 10, 14, 15, 16, 17, 18, 19])
  paint((i) => (delta.has(i) ? 'emblem' : ''))
}

/* ---------- Rounds ---------- */

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

function runTimer(ms: number) {
  timer.style.animation = 'none'
  void timer.offsetWidth
  timer.style.animation = ms ? `drain ${ms}ms linear forwards` : 'none'
}

async function startRound() {
  const id = ++sequence
  const live = () => id === sequence
  started = true
  phase = 'show'
  roundNo++
  moves = 0
  misses = 0
  found.clear()
  wrong.clear()
  const r = (round = createRound(save.mode, level(), save.symmetry))
  layBoard(r.size)
  runTimer(0)
  say('ready')
  render()

  const flash = async (pattern: Set<number>, key: Key, sound: () => void) => {
    paint((i) => (pattern.has(i) ? 'lit' : ''))
    say(key)
    sound()
    runTimer(save.revealMs)
    await wait(save.revealMs)
    if (live()) {
      paint(() => '')
      runTimer(0)
    }
  }

  await wait(450)
  if (!live()) return
  await flash(r.before, 'watch', chime.reveal)
  if (!live()) return
  if (save.mode === 'delta') {
    say('hold')
    // The blank gap stops the change from popping out as motion.
    await wait(600)
    if (!live()) return
    await flash(r.after, 'update', chime.update)
    if (!live()) return
  }
  phase = 'answer'
  sayProgress()
  render()
}

function sayProgress() {
  say(save.mode === 'delta' ? 'spot' : 'recall', { n: found.size, total: round!.targets.size })
}

function pick(tile: number) {
  if (phase !== 'answer' || !round || found.has(tile) || wrong.has(tile)) return
  moves++
  const hit = round.targets.has(tile)
  if (hit) found.add(tile)
  else {
    wrong.add(tile)
    misses++
  }
  if (!save.symmetry) {
    const s = save.stats[save.mode]
    s.taps++
    if (hit) s.hits++
  }
  paintAnswer()

  if (found.size === round.targets.size) finish(true)
  else if (misses >= MAX_MISSES) finish(false)
  else {
    if (hit) chime.hit(found.size)
    else chime.miss()
    sayProgress()
    render()
  }
  persist(save)
}

function finish(solved: boolean) {
  const r = round!
  const id = ++sequence
  const perfect = solved && misses === 0
  const played = level()
  phase = 'result'
  resultAt = performance.now()
  streak = perfect ? streak + 1 : 0

  const points = solved && !save.symmetry ? scoreRound(r.size, r.targets.size, streak, misses) : 0
  score += points

  if (perfect) trend = Math.max(0, trend) + 1
  else trend = solved ? 0 : Math.min(0, trend) - 1
  if (Math.abs(trend) >= 2) {
    save.levels[save.mode] = clampLevel(played + Math.sign(trend), save.grid)
    trend = 0
  }

  if (!save.symmetry) {
    const s = save.stats[save.mode]
    s.rounds++
    s.bestStreak = Math.max(s.bestStreak, streak)
    s.bestScore = Math.max(s.bestScore, score)
    if (perfect) s.bestLevel = Math.max(s.bestLevel, played)
  }

  if (solved) {
    chime.win()
    if (save.symmetry) say(perfect ? 'perfectPractice' : 'clearedPractice')
    else say(perfect ? 'perfect' : 'cleared', { points })
  } else {
    chime.fail()
    say('failed')
    paint((i) => {
      if (found.has(i)) return targetClass(i)
      if (r.targets.has(i)) return `${targetClass(i)} missed`
      if (wrong.has(i)) return 'wrong'
      return save.mode === 'delta' && r.after.has(i) ? 'context' : ''
    })
  }
  render()
  const pause = solved ? 800 : 2400
  if (!solved) runTimer(pause)
  void wait(pause).then(() => {
    if (id === sequence) void startRound()
  })
}

/** Stops the current round and returns to the start screen. */
function toIdle(key: Key) {
  sequence++
  phase = 'idle'
  round = undefined
  runTimer(0)
  paintIdle()
  say(key)
  render()
}

/** Start button, or skipping the pause between rounds. */
function advance() {
  // Ignore the tail of a fast tap sequence so the result is not skipped by accident.
  if (phase === 'idle' || (phase === 'result' && performance.now() - resultAt > 350)) {
    void startRound()
  }
}

/* ---------- Text and HUD ---------- */

function say(key: Key, vars?: Record<string, number>) {
  status = { key, vars }
  $('status').textContent = t(key, vars)
}

function render() {
  document.body.dataset.phase = phase
  document.body.dataset.gameMode = save.mode
  board.classList.toggle('pivot', save.symmetry && phase !== 'idle')
  $('round').textContent = num(roundNo)
  $('level').textContent = num(level() + 1)
  $('moves').textContent = num(moves)
  $('streak').textContent = num(streak)
  $('mult').textContent = `×${multiplier(streak)}`
  $('score').textContent = num(score)
  $('practice').hidden = !save.symmetry
  $('start').textContent = t(started ? 'resume' : 'start')
  const left = MAX_MISSES - misses
  const pips = $('misses')
  pips.setAttribute('aria-label', t('missesLeft', { n: left }))
  ;[...pips.children].forEach((p, i) => p.classList.toggle('used', i >= left))
  for (const b of document.querySelectorAll<HTMLElement>('[data-mode]')) {
    b.setAttribute('aria-pressed', String(b.dataset.mode === save.mode))
  }
  const mute = $('mute')
  mute.classList.toggle('muted', save.muted)
  mute.setAttribute('aria-label', t(save.muted ? 'unmute' : 'mute'))
  mute.title = t(save.muted ? 'unmute' : 'mute')
}

function translate() {
  document.documentElement.lang = getLang()
  document.querySelector('meta[name=description]')!.setAttribute('content', t('description'))
  for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = t(el.dataset.t as Key)
  for (const el of document.querySelectorAll<HTMLElement>('[data-label]')) {
    el.setAttribute('aria-label', t(el.dataset.label as Key))
  }
  const lang = $('lang')
  const other = getLang() === 'en' ? 'fi' : 'en'
  lang.textContent = other.toUpperCase()
  lang.lang = other
  lang.title = t('switchLang')
  lang.setAttribute('aria-label', t('switchLang'))
  labelTiles()
  say(status.key, status.vars)
  renderSettings()
  render()
}

/* ---------- Settings ---------- */

let resetArmed = false
let dirty = false

function renderSettings() {
  $('grid').replaceChildren(
    ...[0, ...Array.from({ length: MAX_SIZE - MIN_SIZE + 1 }, (_, i) => MIN_SIZE + i)].map((n) => {
      const label = document.createElement('label')
      const input = document.createElement('input')
      input.type = 'radio'
      input.name = 'grid'
      input.value = String(n)
      input.checked = n === save.grid
      const text = document.createElement('span')
      text.textContent = n ? `${n}×${n}` : t('auto')
      label.append(input, text)
      return label
    }),
  )
  $<HTMLInputElement>('reveal').value = String(save.revealMs)
  renderReveal()
  $<HTMLInputElement>('symmetry').checked = save.symmetry
  renderStats()
}

function renderReveal() {
  const text = t('seconds', { n: num(save.revealMs / 1000, { minimumFractionDigits: 1 }) })
  $('reveal-out').textContent = text
  $('reveal').setAttribute('aria-valuetext', text)
}

function renderStats() {
  const rows: [Key, (s: ModeStats) => string][] = [
    ['bestGrid', (s) =>
      s.bestLevel < 0 ? '–' : t('gridLevel', { n: sizeOf(s.bestLevel), level: s.bestLevel + 1 })],
    ['accuracy', (s) =>
      s.taps ? num(s.hits / s.taps, { style: 'percent', maximumFractionDigits: 0 }) : '–'],
    ['rounds', (s) => num(s.rounds)],
    ['bestStreak', (s) => num(s.bestStreak)],
    ['bestScore', (s) => num(s.bestScore)],
  ]
  $('stats').replaceChildren(
    ...rows.map(([key, value]) => {
      const tr = document.createElement('tr')
      const th = document.createElement('th')
      th.scope = 'row'
      th.textContent = t(key)
      tr.append(th)
      for (const mode of ['classic', 'delta'] as const) {
        const td = document.createElement('td')
        td.textContent = value(save.stats[mode])
        tr.append(td)
      }
      return tr
    }),
  )
  $('reset').textContent = t(resetArmed ? 'resetConfirm' : 'reset')
}

$('open').addEventListener('click', () => {
  // A reveal must not play behind the dialog; an answer in progress can simply wait.
  if (phase === 'show' || phase === 'result') toIdle('paused')
  dirty = false
  resetArmed = false
  renderSettings()
  dialog.showModal()
})
$('close').addEventListener('click', () => dialog.close())
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close()
})
dialog.addEventListener('close', () => {
  if (phase !== 'idle' && dirty) toIdle('paused')
})

$('grid').addEventListener('change', (e) => {
  save.grid = Number((e.target as HTMLInputElement).value)
  save.levels.classic = clampLevel(save.levels.classic, save.grid)
  save.levels.delta = clampLevel(save.levels.delta, save.grid)
  trend = 0
  dirty = true
  persist(save)
  render()
})
$('reveal').addEventListener('input', (e) => {
  save.revealMs = Number((e.target as HTMLInputElement).value)
  renderReveal()
  persist(save)
})
$('symmetry').addEventListener('change', (e) => {
  save.symmetry = (e.target as HTMLInputElement).checked
  // Practice streaks must not carry a multiplier into scored rounds.
  streak = 0
  trend = 0
  dirty = true
  persist(save)
  render()
})
$('reset').addEventListener('click', () => {
  if (resetArmed) {
    save.stats = { classic: emptyStats(), delta: emptyStats() }
    persist(save)
  }
  resetArmed = !resetArmed
  renderStats()
})

/* ---------- Input ---------- */

board.addEventListener('click', (e) => {
  const tile = (e.target as HTMLElement).closest<HTMLElement>('.tile')
  if (phase === 'answer') {
    if (tile) pick(Number(tile.dataset.i))
  } else advance()
})

board.addEventListener('focusin', (e) => {
  const i = Number((e.target as HTMLElement).dataset.i)
  if (Number.isNaN(i)) return
  if (tiles[focusIndex]) tiles[focusIndex]!.tabIndex = -1
  focusIndex = i
  tiles[i]!.tabIndex = 0
})

board.addEventListener('keydown', (e) => {
  const n = Math.sqrt(tiles.length)
  const col = focusIndex % n
  const row = Math.floor(focusIndex / n)
  const next: Record<string, number | false> = {
    ArrowLeft: col > 0 && focusIndex - 1,
    ArrowRight: col < n - 1 && focusIndex + 1,
    ArrowUp: row > 0 && focusIndex - n,
    ArrowDown: row < n - 1 && focusIndex + n,
  }
  if (!(e.key in next)) return
  e.preventDefault()
  const to = next[e.key]
  if (typeof to === 'number') tiles[to]!.focus()
})

$('start').addEventListener('click', () => {
  advance()
  // The button is about to hide: hand keyboard focus to the board.
  tiles[focusIndex]?.focus({ preventScroll: true })
})

for (const b of document.querySelectorAll<HTMLElement>('[data-mode]')) {
  b.addEventListener('click', () => {
    const mode = b.dataset.mode as Mode
    if (mode === save.mode) return
    save.mode = mode
    streak = score = roundNo = moves = misses = trend = 0
    started = false
    persist(save)
    toIdle(intro())
  })
}

$('mute').addEventListener('click', () => {
  save.muted = !save.muted
  setMuted(save.muted)
  unlock()
  persist(save)
  render()
})

$('lang').addEventListener('click', () => {
  save.lang = getLang() === 'en' ? 'fi' : 'en'
  setLang(save.lang)
  persist(save)
  translate()
})

for (const type of ['pointerup', 'keydown']) document.addEventListener(type, unlock, { capture: true })

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !dialog.open && (phase === 'show' || phase === 'result')) toIdle('paused')
})

/* ---------- Boot ---------- */

status = { key: intro() }
paintIdle()
translate()
