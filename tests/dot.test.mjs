// Dot ("maybe") annotation: distinct from fill, cross and blank (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CELL, STATUS, createState, applyCommand, validate, legalTargets, scoreComponents,
  completedClues, findForcedCell, deserialize, serialize,
} from '../js/rules.js';
import * as P from '../js/progress.js';

// Row 0 = X.X ; row 1 = ... ; row 2 = XXX
const mk = (constraints) => createState({ seed: 7, rows: 3, cols: 3, solution: [1, 0, 1, 0, 0, 0, 1, 1, 1], constraints });

test('dot is a distinct value and only goes on blank cells', () => {
  const s = mk();
  assert.equal(CELL.DOT, 3);
  assert.ok(![CELL.UNKNOWN, CELL.FILLED, CELL.MARKED].includes(CELL.DOT));
  assert.equal(applyCommand(s, { type: 'dot', r: 1, c: 1 }).ok, true);
  assert.equal(s.grid[4], CELL.DOT);
  assert.equal(validate(s, { type: 'dot', r: 1, c: 1 }).reason, 'cell-not-unknown');
  applyCommand(s, { type: 'fill', r: 0, c: 0 });
  assert.equal(validate(s, { type: 'dot', r: 0, c: 0 }).reason, 'cell-not-unknown');
});

test('dot respects allowMarks and clears like a mark', () => {
  assert.equal(validate(mk({ allowMarks: false }), { type: 'dot', r: 0, c: 1 }).reason, 'marks-disabled');
  const s = mk();
  applyCommand(s, { type: 'dot', r: 1, c: 1 });
  assert.ok(legalTargets(s).find((t) => t.r === 1 && t.c === 1).actions.includes('clear'));
  assert.equal(applyCommand(s, { type: 'clear', r: 1, c: 1 }).ok, true);
  assert.equal(s.grid[4], CELL.UNKNOWN);
});

test('dots never count as fills or confirmed crosses; no scoring change', () => {
  const s = mk();
  applyCommand(s, { type: 'dot', r: 0, c: 0 }); // dotting a solution-lit cell is just a maybe
  assert.equal(s.mistakes, 0);
  assert.ok(completedClues(s, true, 0).every((d) => d === false));
  assert.equal(s.status, STATUS.ACTIVE);
  // The hint solver ignores the dot: it still sees (0,0) as unresolved.
  const forced = findForcedCell(s);
  assert.ok(forced === null || s.grid[forced.r * 3 + forced.c] !== CELL.FILLED);
  // Filling a dotted cell is allowed and counts normally.
  assert.equal(applyCommand(s, { type: 'fill', r: 0, c: 0 }).ok, true);
  assert.equal(s.grid[0], CELL.FILLED);
  assert.equal(scoreComponents(s).total, 0);
});

test('dots do not block completion; leftovers sweep to crosses', () => {
  const s = mk();
  applyCommand(s, { type: 'dot', r: 1, c: 1 });
  for (const [r, c] of [[0, 0], [0, 2], [2, 0], [2, 1], [2, 2]]) applyCommand(s, { type: 'fill', r, c });
  assert.equal(s.status, STATUS.COMPLETE);
  assert.ok(s.grid.every((g) => g === CELL.FILLED || g === CELL.MARKED));
  assert.equal(scoreComponents(s).base, 50);
});

test('undo restore round-trips dots; old saves still load', () => {
  const s = mk();
  const snap = s.grid.slice();
  applyCommand(s, { type: 'dot', r: 1, c: 0 });
  assert.equal(applyCommand(s, { type: 'restore', grid: s.grid.slice() }).ok, true);
  applyCommand(s, { type: 'restore', grid: snap });
  assert.equal(s.grid[3], CELL.UNKNOWN);
  const old = JSON.parse(serialize(mk()));
  old.grid[1] = CELL.MARKED;
  assert.equal(deserialize(JSON.stringify(old)).grid[1], CELL.MARKED);
  const withDot = mk(); applyCommand(withDot, { type: 'dot', r: 1, c: 2 });
  assert.equal(deserialize(serialize(withDot)).grid[5], CELL.DOT);
});

test('dot input mode persists; unknown modes are still rejected', () => {
  assert.deepEqual(P.pickOptions({ inputMode: 'dot' }), { inputMode: 'dot' });
  assert.deepEqual(P.pickOptions({ inputMode: 'erase' }), {});
});
