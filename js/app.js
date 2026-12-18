(function () {
  'use strict';

  const C = window.CGPACalc;
  const KEY = 'cgpa-planner-v1';

  const $ = (id) => document.getElementById(id);
  const els = {
    body: $('sem-body'),
    empty: $('sem-empty'),
    addBtn: $('add-sem'),
    resetBtn: $('reset'),
    scale: $('scale'),
    goal: $('goal'),
    remaining: $('remaining'),
    total: $('total-credits'),
    cgpa: $('cgpa-value'),
    cgpaSub: $('cgpa-sub'),
    fill: $('cgpa-fill'),
    reqBox: $('req-box'),
    reqValue: $('req-value'),
    reqMsg: $('req-msg'),
    trend: $('trend'),
    notice: $('notice'),
  };

  let seq = 0;
  const newId = () => 's' + Date.now().toString(36) + (seq++).toString(36);
  const blankSemester = () => ({ id: newId(), name: '', sgpa: '', credits: '' });
  const defaults = () => ({ scale: 10, goal: '9', remaining: '40', semesters: [blankSemester()] });

  const round2 = (n) => Math.round(n * 100) / 100;
  const f2 = (n) => (n === null || n === undefined || !Number.isFinite(n) ? '—' : n.toFixed(2));
  const isBad = (v, check) => String(v).trim() !== '' && !check(Number(v));

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      const d = JSON.parse(raw);
      const base = defaults();
      const semesters = Array.isArray(d.semesters)
        ? d.semesters.map((s) => ({
            id: String(s.id || newId()),
            name: String(s.name ?? ''),
            sgpa: String(s.sgpa ?? ''),
            credits: String(s.credits ?? ''),
          }))
        : [];
      return {
        scale: Number(d.scale) === 4 ? 4 : 10,
        goal: typeof d.goal === 'string' ? d.goal : base.goal,
        remaining: typeof d.remaining === 'string' ? d.remaining : base.remaining,
        semesters: semesters.length ? semesters : base.semesters,
      };
    } catch (e) {
      return defaults();
    }
  }

  let state = load();

  function showNotice(msg) {
    els.notice.textContent = msg;
    els.notice.hidden = !msg;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      showNotice('');
    } catch (e) {
      showNotice('Could not save in this browser (storage may be disabled). Data will be lost on refresh.');
    }
  }

  function input(opts) {
    const i = document.createElement('input');
    i.type = opts.type;
    i.value = opts.value;
    i.setAttribute('aria-label', opts.label);
    if (opts.placeholder) i.placeholder = opts.placeholder;
    Object.entries(opts.attrs || {}).forEach(([k, v]) => i.setAttribute(k, v));
    i.addEventListener('input', () => opts.onInput(i));
    if (opts.onKey) i.addEventListener('keydown', opts.onKey);
    return i;
  }

  function cell(node) {
    const td = document.createElement('td');
    td.appendChild(node);
    return td;
  }

  function buildRow(s, idx) {
    const label = s.name.trim() || `Semester ${idx + 1}`;
    const tr = document.createElement('tr');

    const nameIn = input({
      type: 'text',
      value: s.name,
      label: `Name of semester ${idx + 1}`,
      placeholder: `Semester ${idx + 1}`,
      onInput: (i) => {
        s.name = i.value;
        save();
        renderTrend();
      },
    });

    const sgpaIn = input({
      type: 'number',
      value: s.sgpa,
      label: `SGPA for ${label}`,
      placeholder: '0.00',
      attrs: { min: '0', max: String(state.scale), step: '0.01', inputmode: 'decimal' },
      onInput: (i) => {
        s.sgpa = i.value;
        i.classList.toggle('invalid', isBad(i.value, (v) => v >= 0 && v <= state.scale));
        save();
        update();
      },
    });

    const creditsIn = input({
      type: 'number',
      value: s.credits,
      label: `Credits for ${label}`,
      placeholder: '0',
      attrs: { min: '0', step: 'any', inputmode: 'decimal' },
      onInput: (i) => {
        s.credits = i.value;
        i.classList.toggle('invalid', isBad(i.value, (v) => v > 0));
        save();
        update();
      },
      onKey: (e) => {
        if (e.key === 'Enter' && idx === state.semesters.length - 1) {
          e.preventDefault();
          addSemester();
        }
      },
    });

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn icon';
    del.textContent = '✕';
    del.setAttribute('aria-label', `Remove ${label}`);
    del.addEventListener('click', () => {
      state.semesters = state.semesters.filter((x) => x.id !== s.id);
      save();
      renderRows();
    });

    tr.append(cell(nameIn), cell(sgpaIn), cell(creditsIn));
    const last = document.createElement('td');
    last.className = 'narrow';
    last.appendChild(del);
    tr.appendChild(last);
    return tr;
  }

  function renderRows() {
    els.body.textContent = '';
    state.semesters.forEach((s, idx) => els.body.appendChild(buildRow(s, idx)));
    els.empty.hidden = state.semesters.length > 0;
    update();
  }

  function addSemester() {
    state.semesters.push(blankSemester());
    save();
    renderRows();
    const inputs = els.body.querySelectorAll('tr:last-child input[type="number"]');
    if (inputs.length) inputs[0].focus();
  }

  function renderPlan(p) {
    const messages = {
      idle: '',
      'bad-goal': `Enter a goal between 0 and ${state.scale}.`,
      'bad-remaining': 'Enter remaining credits (0 or more).',
      'no-remaining':
        p.cgpa === null
          ? 'Enter remaining credits to plan.'
          : `No credits left to plan. Final CGPA: ${f2(p.cgpa)}.`,
      impossible: `Not reachable: you would need ${f2(p.required)}, above the ${state.scale} maximum.`,
      done: 'Goal is already secured, even with a zero average.',
      possible: `Average ${f2(p.required)} across your remaining ${round2(p.remaining)} credits to reach ${f2(p.goal)}.`,
    };
    els.reqValue.textContent = p.required === null ? '—' : f2(Math.max(0, p.required));
    els.reqBox.dataset.status = p.status;
    els.reqMsg.textContent = messages[p.status] || '';
  }

  function renderTrend() {
    els.trend.textContent = '';
    state.semesters.forEach((s, idx) => {
      const e = C.parseEntry(s, state.scale);
      if (!e) return;
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = s.name.trim() || `Semester ${idx + 1}`;
      const bar = document.createElement('div');
      bar.className = 'bar';
      const fill = document.createElement('i');
      fill.style.width = `${Math.min(100, (e.sgpa / state.scale) * 100)}%`;
      bar.appendChild(fill);
      const val = document.createElement('span');
      val.textContent = e.sgpa.toFixed(2);
      li.append(name, bar, val);
      els.trend.appendChild(li);
    });
  }

  function update() {
    const p = C.plan({
      semesters: state.semesters,
      scale: state.scale,
      goal: state.goal,
      remaining: state.remaining,
    });

    els.total.textContent = round2(p.credits);
    els.cgpa.textContent = f2(p.cgpa);
    els.fill.style.width =
      p.cgpa === null ? '0%' : `${Math.min(100, (p.cgpa / state.scale) * 100).toFixed(1)}%`;

    let sub = p.counted
      ? `Based on ${p.counted} semester${p.counted === 1 ? '' : 's'} · ${round2(p.credits)} credits`
      : 'Add at least one complete semester (SGPA + credits).';
    if (p.skipped) sub += ` · ${p.skipped} incomplete row${p.skipped === 1 ? '' : 's'} ignored`;
    els.cgpaSub.textContent = sub;

    renderPlan(p);
    renderTrend();
  }

  function syncInputs() {
    els.scale.value = String(state.scale);
    els.goal.value = state.goal;
    els.remaining.value = state.remaining;
  }

  els.addBtn.addEventListener('click', addSemester);

  els.resetBtn.addEventListener('click', () => {
    if (!confirm('Clear all semesters and planner values?')) return;
    state = defaults();
    save();
    syncInputs();
    renderRows();
  });

  els.scale.addEventListener('change', () => {
    state.scale = Number(els.scale.value) === 4 ? 4 : 10;
    save();
    renderRows();
  });

  els.goal.addEventListener('input', () => {
    state.goal = els.goal.value;
    save();
    update();
  });

  els.remaining.addEventListener('input', () => {
    state.remaining = els.remaining.value;
    save();
    update();
  });

  syncInputs();
  renderRows();
})();
