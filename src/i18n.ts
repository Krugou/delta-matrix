const en = {
  classic: 'Classic',
  delta: 'Delta',
  mode: 'Game mode',
  round: 'Round',
  level: 'Level',
  moves: 'Moves',
  streak: 'Streak',
  score: 'Score',
  start: 'Start',
  resume: 'Continue',
  board: 'Tile grid',
  tile: 'Row {r}, column {c}',
  introClassic: 'Memorise the lit tiles, then rebuild them.',
  introDelta: 'Two flashes. Mark only the tiles that changed.',
  paused: 'Paused. A new pattern is ready.',
  ready: 'Get ready',
  watch: 'Memorise the pattern',
  update: 'Now it has changed',
  hold: 'Hold it in mind',
  recall: 'Rebuild the pattern: {n}/{total}',
  spot: 'Mark what changed: {n}/{total}',
  perfect: 'Perfect! +{points}',
  perfectPractice: 'Perfect!',
  cleared: 'Solved with misses. +{points}',
  clearedPractice: 'Solved with misses.',
  failed: 'Not this time. Here is the answer.',
  missesLeft: 'Misses left: {n}',
  settings: 'Settings',
  close: 'Close',
  grid: 'Grid',
  auto: 'Auto',
  gridHelp: 'Auto grows the grid as you improve.',
  reveal: 'Reveal time',
  seconds: '{n} s',
  symmetry: 'Rotational symmetry hint',
  symmetryHelp:
    'Practice: patterns look the same turned upside down. Rounds do not count towards score or stats.',
  practice: 'Practice',
  stats: 'Stats',
  bestGrid: 'Best grid',
  gridLevel: '{n}×{n}\nlevel {level}',
  accuracy: 'Accuracy',
  rounds: 'Rounds',
  bestStreak: 'Best streak',
  bestScore: 'Best score',
  reset: 'Reset stats',
  resetConfirm: 'Tap again to reset',
  mute: 'Mute sound',
  unmute: 'Turn sound on',
  switchLang: 'Vaihda kieleksi suomi',
  description: 'A minimalist visual memory game about patterns and what changed in them.',
}

export type Key = keyof typeof en
export type Lang = 'en' | 'fi'

const fi: Record<Key, string> = {
  classic: 'Klassinen',
  delta: 'Delta',
  mode: 'Pelitila',
  round: 'Kierros',
  level: 'Taso',
  moves: 'Siirrot',
  streak: 'Putki',
  score: 'Pisteet',
  start: 'Aloita',
  resume: 'Jatka',
  board: 'Ruudukko',
  tile: 'Rivi {r}, sarake {c}',
  introClassic: 'Paina valaistut ruudut mieleesi ja toista kuvio.',
  introDelta: 'Kaksi välähdystä. Merkitse vain muuttuneet ruudut.',
  paused: 'Tauko. Uusi kuvio odottaa.',
  ready: 'Valmistaudu',
  watch: 'Paina kuvio mieleesi',
  update: 'Nyt kuvio on muuttunut',
  hold: 'Pidä kuvio mielessäsi',
  recall: 'Toista kuvio: {n}/{total}',
  spot: 'Merkitse muutokset: {n}/{total}',
  perfect: 'Täydellistä! +{points}',
  perfectPractice: 'Täydellistä!',
  cleared: 'Ratkaistu, mutta ei virheittä. +{points}',
  clearedPractice: 'Ratkaistu, mutta ei virheittä.',
  failed: 'Ei tällä kertaa. Tässä oikea vastaus.',
  missesLeft: 'Virheitä jäljellä: {n}',
  settings: 'Asetukset',
  close: 'Sulje',
  grid: 'Ruudukko',
  auto: 'Auto',
  gridHelp: 'Auto kasvattaa ruudukkoa taitojesi mukaan.',
  reveal: 'Näyttöaika',
  seconds: '{n} s',
  symmetry: 'Kiertosymmetriavihje',
  symmetryHelp:
    'Harjoittelu: kuvio näyttää samalta ylösalaisin käännettynä. Kierrokset eivät kerrytä pisteitä tai tilastoja.',
  practice: 'Harjoittelu',
  stats: 'Tilastot',
  bestGrid: 'Paras ruudukko',
  gridLevel: '{n}×{n}\ntaso {level}',
  accuracy: 'Tarkkuus',
  rounds: 'Kierroksia',
  bestStreak: 'Pisin putki',
  bestScore: 'Paras tulos',
  reset: 'Nollaa tilastot',
  resetConfirm: 'Vahvista napauttamalla uudelleen',
  mute: 'Mykistä äänet',
  unmute: 'Laita äänet päälle',
  switchLang: 'Switch to English',
  description: 'Minimalistinen muistipeli kuvioista ja niiden muutoksista.',
}

const dictionaries = { en, fi }
let current: Lang = 'en'

export const detectLang = (): Lang =>
  (navigator.languages ?? [navigator.language]).map((l) => l.slice(0, 2).toLowerCase())
    .find((l): l is Lang => l === 'fi' || l === 'en') ?? 'en'

export const getLang = () => current
export function setLang(lang: Lang) {
  current = lang
}

export function t(key: Key, vars: Record<string, string | number> = {}): string {
  return dictionaries[current][key].replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = vars[name]
    return typeof v === 'number' ? num(v) : (v ?? '')
  })
}

/** Locale-aware number: 1.2 in English, 1,2 in Finnish. */
export const num = (n: number, options?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(current, options).format(n)
