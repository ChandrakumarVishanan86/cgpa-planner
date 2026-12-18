/*
 * CGPA Planner - pure calculation logic (no DOM), so it can be unit-tested in Node.
 *
 *   CGPA            = sum(SGPA_i * Credits_i) / sum(Credits_i)          (credit-weighted)
 *   Required SGPA   = (Goal * (C + r) - P) / r
 *       C = credits completed, P = sum(SGPA_i * Credits_i) so far, r = remaining credits
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CGPACalc = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';
  const num = (v) => (isBlank(v) ? NaN : Number(v));

  /** Returns { sgpa, credits } for a usable row, or null if the row is blank or invalid. */
  function parseEntry(entry, scale = 10) {
    if (!entry || isBlank(entry.sgpa) || isBlank(entry.credits)) return null;
    const sgpa = Number(entry.sgpa);
    const credits = Number(entry.credits);
    if (!Number.isFinite(sgpa) || !Number.isFinite(credits)) return null;
    if (sgpa < 0 || sgpa > scale || credits <= 0) return null;
    return { sgpa, credits };
  }

  /** Credit-weighted CGPA over all valid rows. */
  function summarize(semesters, scale = 10) {
    let points = 0;
    let credits = 0;
    let counted = 0;
    let skipped = 0;
    for (const entry of semesters || []) {
      const e = parseEntry(entry, scale);
      if (!e) {
        // A row with only one field filled (or a bad value) is flagged; fully blank rows are ignored silently.
        if (entry && (!isBlank(entry.sgpa) || !isBlank(entry.credits))) skipped++;
        continue;
      }
      points += e.sgpa * e.credits;
      credits += e.credits;
      counted++;
    }
    return { points, credits, counted, skipped, cgpa: credits > 0 ? points / credits : null };
  }

  /** Average SGPA needed over the remaining credits so the overall CGPA equals `goal`. */
  function requiredAverage({ points, credits }, goal, remaining) {
    if (!(remaining > 0)) return null;
    return (goal * (credits + remaining) - points) / remaining;
  }

  /**
   * Full plan. status is one of:
   *   idle | bad-goal | bad-remaining | no-remaining | impossible | done | possible
   */
  function plan({ semesters, scale = 10, goal, remaining }) {
    const s = summarize(semesters, scale);
    const g = num(goal);
    const r = num(remaining);
    const result = { ...s, goal: g, remaining: r, required: null, status: 'idle' };

    if (!Number.isFinite(g) || g < 0 || g > scale) {
      result.status = 'bad-goal';
      return result;
    }
    if (!Number.isFinite(r) || r < 0) {
      result.status = 'bad-remaining';
      return result;
    }
    if (r === 0) {
      result.status = 'no-remaining';
      return result;
    }

    const need = requiredAverage(s, g, r);
    result.required = need;
    if (need > scale) result.status = 'impossible';
    else if (need <= 0) result.status = 'done';
    else result.status = 'possible';
    return result;
  }

  return { parseEntry, summarize, requiredAverage, plan };
});
