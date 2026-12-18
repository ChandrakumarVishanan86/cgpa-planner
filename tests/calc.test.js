'use strict';
// Run with: npm test   (or: node tests/calc.test.js)
const assert = require('node:assert/strict');
const C = require('../js/calc.js');

const near = (actual, expected, eps = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);

const sample = [
  { sgpa: '8.20', credits: '20' },
  { sgpa: '8.60', credits: '20' },
  { sgpa: '8.40', credits: '22' },
  { sgpa: '9.00', credits: '20' },
];

// 1. Credit-weighted CGPA: (164 + 172 + 184.8 + 180) / 82
const s = C.summarize(sample, 10);
near(s.cgpa, 700.8 / 82);
assert.equal(s.credits, 82);
assert.equal(s.counted, 4);

// 2. Required average for goal 9.0 with 40 credits left: (9 * 122 - 700.8) / 40 = 9.93
const p = C.plan({ semesters: sample, scale: 10, goal: '9', remaining: '40' });
near(p.required, (9 * 122 - 700.8) / 40);
assert.equal(p.status, 'possible');

// 3. Goal of 10 would need ~12.98 per SGPA -> impossible on a 10-point scale
assert.equal(C.plan({ semesters: sample, scale: 10, goal: '10', remaining: '40' }).status, 'impossible');

// 4. No remaining credits -> nothing to plan
assert.equal(C.plan({ semesters: sample, scale: 10, goal: '9', remaining: '0' }).status, 'no-remaining');

// 5. Goal above the scale maximum is rejected
assert.equal(C.plan({ semesters: sample, scale: 10, goal: '11', remaining: '40' }).status, 'bad-goal');

// 6. Goal of 0 is already secured
assert.equal(C.plan({ semesters: sample, scale: 10, goal: '0', remaining: '40' }).status, 'done');

// 7. Empty input gives no CGPA
assert.equal(C.summarize([], 10).cgpa, null);

// 8. Incomplete and out-of-range rows are skipped, blank rows are not counted as skipped
const messy = [
  { sgpa: '', credits: '' },
  { sgpa: '8', credits: '' },
  { sgpa: '11', credits: '20' },
  { sgpa: '7', credits: '20' },
];
const m = C.summarize(messy, 10);
assert.equal(m.counted, 1);
assert.equal(m.skipped, 2);
near(m.cgpa, 7);

// 9. 4-point scale: need (3.6 * 60 - 130) / 20 = 4.3 -> impossible; goal 3.2 -> 3.1 possible
const four = [
  { sgpa: '3.5', credits: '20' },
  { sgpa: '3.0', credits: '20' },
];
assert.equal(C.plan({ semesters: four, scale: 4, goal: '3.6', remaining: '20' }).status, 'impossible');
const ok4 = C.plan({ semesters: four, scale: 4, goal: '3.2', remaining: '20' });
assert.equal(ok4.status, 'possible');
near(ok4.required, 3.1);

console.log('All CGPA calculation tests passed.');
