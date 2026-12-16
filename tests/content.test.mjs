// The precomputed Journey table (js/puzzles.js) still equals the generator's
// output, and the board overlay geometry (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { JOURNEY_STAGES, buildPuzzle } from '../js/content.js';
import { journeyPuzzle, JOURNEY_TABLE } from '../js/puzzles.js';

test('the Journey table holds all 40 stages and equals buildPuzzle', () => {
  assert.equal(Object.keys(JOURNEY_TABLE).length, JOURNEY_STAGES.length);
  for (const s of JOURNEY_STAGES) {
    const a = journeyPuzzle(s), b = buildPuzzle(s);
    for (const k of ['id', 'seed', 'rows', 'cols', 'parMs', 'name', 'theme', 'ranked']) assert.deepEqual(a[k], b[k], `${s.id} ${k}`);
    assert.deepEqual(a.solution, b.solution, s.id);
    assert.deepEqual(a.constraints, b.constraints, s.id);
  }
});

test('boards outside the table are not taken from it', () => {
  assert.equal(journeyPuzzle({ id: 'daily-2026-10-28', rows: 10, cols: 10 }), null);
  assert.equal(journeyPuzzle({ ...JOURNEY_STAGES[0], rows: 6 }), null);
});

import { POSTCARDS } from '../js/postcards.js';
import { computeClues, solvePuzzle } from '../js/rules.js';
test('every postcard is a well-formed picture with exactly one solution', () => {
  assert.equal(POSTCARDS.length, 6);
  for (const p of POSTCARDS) {
    assert.equal(p.solution.length, p.rows * p.cols, p.id);
    assert.ok(p.art.every((r) => r.length === p.cols), p.id);
    const { rowClues, colClues } = computeClues(p.solution, p.rows, p.cols);
    assert.equal(solvePuzzle(p.rows, p.cols, rowClues, colClues, 200000).solutions, 1, p.id);
  }
});

test('colored postcards: touching cells share a color, so line logic proves them unique', () => {
  const col = POSTCARDS.filter((p) => p.colors);
  assert.equal(col.length, 2);
  for (const p of col) for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) {
    const v = p.colors[r * p.cols + c];
    if (!v) continue;
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const w = r + dr < p.rows && c + dc < p.cols ? p.colors[(r + dr) * p.cols + c + dc] : 0;
      assert.ok(!w || w === v, `${p.id} ${r},${c}`);
    }
  }
});
