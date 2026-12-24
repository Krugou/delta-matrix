import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  clampLevel, createRound, firstLevelOf, MAX_LEVEL, multiplier, partnerOf, scoreRound, sizeOf, STAGES,
} from '../src/game.ts'

const levels = Array.from({ length: MAX_LEVEL + 1 }, (_, i) => i)
const each = (fn: (level: number, symmetric: boolean) => void) => {
  for (const level of levels) for (const s of [true, false]) for (let i = 0; i < 200; i++) fn(level, s)
}

test('levels span 3x3 to 7x7', () => {
  assert.equal(sizeOf(0), 3)
  assert.equal(sizeOf(MAX_LEVEL), 7)
  assert.equal(clampLevel(0, 5), firstLevelOf(5))
  assert.equal(clampLevel(99, 5), firstLevelOf(5) + STAGES - 1)
  assert.equal(clampLevel(99, 0), MAX_LEVEL)
})

test('classic targets are the whole pattern', () =>
  each((level, s) => {
    const r = createRound('classic', level, s)
    assert.deepEqual(r.targets, r.before)
    assert.ok(r.before.size >= 3 && r.before.size < r.size ** 2)
  }))

test('delta targets are exactly the 1-3 changed tiles', () =>
  each((level, s) => {
    const r = createRound('delta', level, s)
    assert.equal(r.targets.size, (level % STAGES) + 1)
    assert.ok(r.after.size > 0)
    for (let i = 0; i < r.size ** 2; i++) {
      assert.equal(r.before.has(i) !== r.after.has(i), r.targets.has(i))
    }
  }))

test('symmetry hint patterns are rotationally symmetric, and every delta breaks that', () =>
  each((level) => {
    const r = createRound('delta', level, true)
    for (const i of r.before) assert.ok(r.before.has(partnerOf(i, r.size)))
    for (const i of r.targets) assert.notEqual(r.after.has(i), r.after.has(partnerOf(i, r.size)))
  }))

test('streak multiplier and score', () => {
  assert.deepEqual([0, 1, 2, 4, 8, 50].map(multiplier), [1, 1, 2, 3, 5, 5])
  assert.equal(scoreRound(3, 3, 1, 0), 60)
  assert.equal(scoreRound(3, 3, 2, 0), 120)
  assert.equal(scoreRound(3, 3, 4, 1), 30)
})
