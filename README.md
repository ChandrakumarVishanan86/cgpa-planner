# CGPA Planner

A free, offline CGPA calculator with a target planner for college students.

## Features

- Add or remove semesters, with an optional name for each one
- Enter SGPA and credits per semester; CGPA is credit-weighted
- 10-point and 4-point grading scales
- Target planner: set a goal CGPA and remaining credits, and see the average SGPA you need
- Clear messages when a goal is already secured or out of reach
- SGPA trend bars
- Input validation, with invalid or incomplete rows ignored
- Data saved in your browser's localStorage. Nothing is uploaded.
- Responsive layout, dark mode, keyboard-friendly (Enter in the credits box adds a row)

## How to run

Open `index.html` in any modern browser. No build step, no server, no internet needed.

## Formulas

```
CGPA            = Σ(SGPA_i × Credits_i) / Σ Credits_i
Required SGPA   = (Goal × (C + r) − P) / r
  C = credits completed, P = Σ(SGPA_i × Credits_i), r = remaining credits
```

## Tests

```
npm test
```

This runs `tests/calc.test.js` with Node.js (no dependencies).

## Project layout

```
index.html        page structure
css/style.css     styles (light and dark)
js/calc.js        pure calculation logic, testable in Node
js/app.js         UI state, rendering and persistence
tests/            unit tests for the calculation logic
```

## Notes

Your university's grading rules may differ, for example in rounding or in how credits are counted. Check your marksheet or regulations for official figures.
