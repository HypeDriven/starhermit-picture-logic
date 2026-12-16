// Fill forced cells: lineForced is exact; autoForce lights/crosses only what the clues force (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL, STATUS, createState, applyCommand, lineClues, lineForced, validateReplay, createReplayEnvelope, replayRecord } from '../js/rules.js';

test('lineForced matches brute force on random lines', () => {
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let t = 0; t < 1500; t++) {
    const n = 1 + Math.floor(rnd() * 10);
    const sol = Array.from({ length: n }, () => (rnd() < 0.5 ? 1 : 0));
    const clues = lineClues(sol);
    const bits = sol.map((v) => (rnd() < 0.3 ? v : -1));
    const want = [];
    for (let m = 0; m < 1 << n; m++) {
      const l = Array.from({ length: n }, (_, i) => (m >> i) & 1);
      if (JSON.stringify(lineClues(l)) !== JSON.stringify(clues) || l.some((v, i) => bits[i] !== -1 && bits[i] !== v)) continue;
      l.forEach((v, i) => { want[i] = want[i] === undefined ? v : want[i] === v ? v : 2; });
    }
    assert.deepEqual(lineForced(clues, bits), want.slice(0, n));
  }
});

// 5x5 with a full row: row 0 is "5", forced without any fill.
const sol = [1,1,1,1,1, 0,1,0,1,0, 0,0,1,0,0, 0,1,0,1,0, 1,0,0,0,1];
const mk = (autoForce) => createState({ seed: 1, rows: 5, cols: 5, solution: sol, constraints: { autoForce } });

test('autoForce fills forced cells and crosses forced empties after a correct fill', () => {
  const s = mk(true);
  const r = applyCommand(s, { type: 'fill', r: 2, c: 2 });
  assert.ok(r.events.some((e) => e.type === 'autofill'));
  for (let c = 0; c < 5; c++) assert.equal(s.grid[c], CELL.FILLED); // the "5" row
  for (let i = 0; i < 25; i++) if (s.grid[i] === CELL.FILLED) assert.equal(sol[i], 1);
  for (let i = 0; i < 25; i++) if (s.grid[i] === CELL.MARKED) assert.equal(sol[i], 0);
  assert.equal(s.mistakes, 0);
});

test('autoForce off changes nothing; replays stay deterministic with it on', () => {
  const off = mk(false);
  applyCommand(off, { type: 'fill', r: 2, c: 2 });
  assert.equal(off.grid[0], CELL.UNKNOWN);
  const s = mk(true);
  const env = createReplayEnvelope(s, 1, 'x');
  for (const cmd of [{ type: 'fill', r: 2, c: 2 }, { type: 'fill', r: 4, c: 0 }]) replayRecord(env, s, cmd, applyCommand(s, cmd));
  assert.equal(validateReplay(env, sol).valid, true);
});

test('autoForce solves a uniquely forced puzzle from one fill and completes it', () => {
  const s = createState({ seed: 2, rows: 3, cols: 3, solution: [1,1,1, 0,0,0, 1,1,1], constraints: { autoForce: true } });
  applyCommand(s, { type: 'fill', r: 0, c: 0 });
  assert.equal(s.status, STATUS.COMPLETE);
});
