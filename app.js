'use strict';

(() => {
  const el = id => document.getElementById(id);
  const STORAGE_KEY = 'chord-guitar.state.v1';
  const LANG_KEY = 'chord-guitar.language';

  const DEFAULT_STATE = {
    schemaVersion: 1,
    root: 0,           // C
    quality: 'maj',    // Major
    pos: 0,            // First (Open C)
    leftHanded: false,
    dotMode: 'fingers', // 'fingers' | 'intervals' | 'notes'
    accidental: 'auto', // 'auto' | 'sharp' | 'flat'
    volume: 80,
    saved: [
      { root: 0, quality: 'maj', pos: 0 },
      { root: 7, quality: 'maj', pos: 0 },
      { root: 9, quality: 'm', pos: 0 },
      { root: 5, quality: 'maj', pos: 0 }
    ]
  };

  function safeLoadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_STATE, saved: DEFAULT_STATE.saved.map(x => ({ ...x })) };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STATE, saved: DEFAULT_STATE.saved.map(x => ({ ...x })) };
      const root = Number.isInteger(parsed.root) && parsed.root >= 0 && parsed.root <= 11 ? parsed.root : 0;
      const quality = ChordEngine.QUALITIES.some(q => q.id === parsed.quality) ? parsed.quality : 'maj';
      const pos = Number.isInteger(parsed.pos) && parsed.pos >= 0 ? parsed.pos : 0;
      const leftHanded = Boolean(parsed.leftHanded);
      const dotMode = ['fingers', 'intervals', 'notes'].includes(parsed.dotMode) ? parsed.dotMode : 'fingers';
      const accidental = ['auto', 'sharp', 'flat'].includes(parsed.accidental) ? parsed.accidental : 'auto';
      const volume = Number.isFinite(Number(parsed.volume)) ? Math.max(0, Math.min(100, Number(parsed.volume))) : 80;
      const saved = Array.isArray(parsed.saved)
        ? parsed.saved
            .filter(item => item && Number.isInteger(item.root) && item.root >= 0 && item.root <= 11 &&
              ChordEngine.QUALITIES.some(q => q.id === item.quality))
            .slice(0, 48)
            .map(item => ({
              root: item.root,
              quality: item.quality,
              pos: Number.isInteger(item.pos) && item.pos >= 0 ? item.pos : 0
            }))
        : DEFAULT_STATE.saved.map(x => ({ ...x }));
      return { schemaVersion: 1, root, quality, pos, leftHanded, dotMode, accidental, volume, saved };
    } catch {
      return { ...DEFAULT_STATE, saved: DEFAULT_STATE.saved.map(x => ({ ...x })) };
    }
  }

  function safeSaveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch { /* Private mode or quota full — continue in memory. */ }
  }

  let state = safeLoadState();
  let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { langChoice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

  let lastRemoved = null;
  let toastTimer = 0;
  let pluckedTimer = 0;
  let activeStringHighlight = null;

  function applyHashParams() {
    if (!location.hash || location.hash.length < 2) return;
    try {
      const p = new URLSearchParams(location.hash.slice(1));
      const rootParam = p.get('root');
      if (rootParam !== null) {
        const idx = parseRootParam(rootParam);
        if (idx !== null) state.root = idx;
      }
      const qParam = p.get('q') || p.get('quality');
      if (qParam && ChordEngine.QUALITIES.some(q => q.id === qParam)) {
        state.quality = qParam;
      }
      const posParam = p.get('pos');
      if (posParam !== null && /^\d+$/.test(posParam)) {
        state.pos = Number(posParam);
      }
      if (p.has('lh')) {
        state.leftHanded = p.get('lh') === '1' || p.get('lh') === 'true';
      }
    } catch { /* Ignore malformed hashes safely. */ }
  }

  function parseRootParam(raw) {
    const clean = String(raw || '').trim();
    if (/^\d+$/.test(clean)) {
      const n = Number(clean);
      return n >= 0 && n <= 11 ? n : null;
    }
    const map = {
      c: 0, 'c#': 1, db: 1, d: 2, 'd#': 3, eb: 3, e: 4, f: 5,
      'f#': 6, gb: 6, g: 7, 'g#': 8, ab: 8, a: 9, 'a#': 10, bb: 10, b: 11
    };
    const key = clean.toLowerCase();
    return Object.hasOwn(map, key) ? map[key] : null;
  }

  function currentLang() {
    return langChoice || detectLanguage(navigator.languages, navigator.language);
  }

  function t(key) {
    const lang = currentLang();
    return messages[lang]?.[key] ?? messages.en[key] ?? key;
  }

  function qualityLabel(q) {
    const lang = currentLang();
    if (lang === 'zh-TW' || lang === 'zh-CN') return q.label['zh-TW'] || q.label.en;
    return q.label.en;
  }

  function showToast(message, opts = {}) {
    const toast = el('toast');
    const text = el('toastText');
    const undoBtn = el('toastUndo');
    if (!toast || !text) return;
    clearTimeout(toastTimer);
    text.textContent = String(message ?? '');
    if (undoBtn) {
      undoBtn.hidden = !opts.onUndo;
      undoBtn.onclick = opts.onUndo ? () => {
        clearTimeout(toastTimer);
        hideToast();
        opts.onUndo();
      } : null;
    }
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(hideToast, opts.durationMs || (opts.onUndo ? 4200 : 1900));
  }

  function hideToast() {
    const toast = el('toast');
    if (!toast) return;
    toast.classList.remove('show');
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }

  function syncUrlHash() {
    if (location.protocol === 'file:') return;
    try {
      const p = new URLSearchParams();
      p.set('root', ChordEngine.noteName(state.root, state.accidental));
      p.set('q', state.quality);
      if (state.pos > 0) p.set('pos', String(state.pos));
      if (state.leftHanded) p.set('lh', '1');
      history.replaceState(null, '', '#' + p.toString());
    } catch {}
  }

  function currentVoicings() {
    const vs = ChordEngine.getVoicings(state.root, state.quality);
    if (state.pos >= vs.length) state.pos = Math.max(0, vs.length - 1);
    return vs;
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  }

  function highlightStringTemporarily(stringIndex, midi) {
    activeStringHighlight = stringIndex;
    const svg = el('chordSvg');
    if (svg) {
      svg.querySelectorAll('.string-line').forEach(line => {
        line.classList.toggle('active', Number(line.dataset.s) === stringIndex);
      });
      svg.querySelectorAll('.dot-circle').forEach(circle => {
        circle.classList.toggle('active', Number(circle.dataset.s) === stringIndex);
      });
    }
    if (midi !== null && Number.isFinite(midi)) {
      const readout = el('pluckedReadout');
      const vs = currentVoicings();
      const v = vs[state.pos];
      const iv = v ? v.intervals[stringIndex] : '';
      if (readout) {
        readout.textContent = `${ChordEngine.STRING_NAMES[stringIndex]} · ${ChordEngine.midiToNote(midi, state.accidental)}${iv ? ' (' + iv + ')' : ''}`;
      }
    }
    clearTimeout(pluckedTimer);
    pluckedTimer = setTimeout(() => {
      activeStringHighlight = null;
      const curSvg = el('chordSvg');
      if (curSvg) {
        curSvg.querySelectorAll('.active').forEach(n => n.classList.remove('active'));
      }
    }, 360);
  }

  function renderDiagram(voicing) {
    const svg = el('chordSvg');
    if (!svg || !voicing) return;
    svg.replaceChildren();

    const W = 260, H = 278;
    const left = 46, right = 226;
    const top = 56, fretCount = voicing.windowFrets;
    const gridH = 178;
    const fretStep = gridH / fretCount;
    const colStep = (right - left) / 5;
    const lh = state.leftHanded;

    // Map musical string index (0 = low E .. 5 = high e) to horizontal SVG x
    const xOf = s => lh ? (right - s * colStep) : (left + s * colStep);
    const baseFret = voicing.baseFret;
    const isNut = baseFret === 1;

    // Title accessibility
    const sym = ChordEngine.getChordSymbol(state.root, state.quality, state.accidental);
    svg.setAttribute('aria-label', `${sym} ${voicing.form}-${t('formSuffix')} ${baseFret}${t('fretAbbr')}`);

    // Top nut or position marker
    if (isNut) {
      svg.append(svgEl('rect', {
        x: left - 1, y: top - 5, width: right - left + 2, height: 7, rx: 2, fill: '#26231f'
      }));
    } else {
      svg.append(svgEl('line', {
        x1: left, y1: top, x2: right, y2: top, stroke: '#8c8273', 'stroke-width': 1.8
      }));
      const fretLabel = svgEl('text', {
        x: lh ? (right + 12) : (left - 12),
        y: top + fretStep * 0.55,
        'text-anchor': lh ? 'start' : 'end',
        'dominant-baseline': 'middle',
        fill: '#5f584e',
        'font-size': '15',
        'font-weight': '700',
        'font-variant-numeric': 'tabular-nums'
      });
      fretLabel.textContent = baseFret + t('fretAbbr');
      svg.append(fretLabel);
    }

    // Horizontal fret lines
    for (let f = 1; f <= fretCount; f++) {
      const y = top + f * fretStep;
      svg.append(svgEl('line', {
        x1: left, y1: y, x2: right, y2: y,
        stroke: '#bfb6a6', 'stroke-width': 1.5
      }));
    }

    // Vertical strings (wound strings slightly thicker visually)
    for (let s = 0; s < 6; s++) {
      const x = xOf(s);
      const thickness = 2.6 - s * 0.25;
      const line = svgEl('line', {
        x1: x, y1: top, x2: x, y2: top + gridH,
        stroke: '#564e44', 'stroke-width': thickness.toFixed(2),
        class: 'string-line' + (activeStringHighlight === s ? ' active' : ''),
        'data-s': s
      });
      svg.append(line);
    }

    // Subtle acoustic fret markers (3, 5, 7, 9, 12, 15) along side margin
    const markerFrets = [3, 5, 7, 9, 12, 15];
    for (let row = 0; row < fretCount; row++) {
      const actualFret = baseFret + row;
      if (!markerFrets.includes(actualFret)) continue;
      const cy = top + (row + 0.5) * fretStep;
      const mx = lh ? (left - 18) : (right + 18);
      if (actualFret === 12) {
        svg.append(svgEl('circle', { cx: mx, cy: cy - 4, r: 2.5, fill: '#c4bcae' }));
        svg.append(svgEl('circle', { cx: mx, cy: cy + 4, r: 2.5, fill: '#c4bcae' }));
      } else {
        svg.append(svgEl('circle', { cx: mx, cy, r: 3, fill: '#c4bcae' }));
      }
    }

    // Barre rounded bar (if applicable)
    if (voicing.barre) {
      const row = voicing.barre.fret - baseFret;
      if (row >= 0 && row < fretCount) {
        const x1 = xOf(voicing.barre.from);
        const x2 = xOf(voicing.barre.to);
        const bx = Math.min(x1, x2) - 12;
        const bw = Math.abs(x2 - x1) + 24;
        const cy = top + (row + 0.5) * fretStep;
        svg.append(svgEl('rect', {
          x: bx, y: cy - 11.5, width: bw, height: 23, rx: 11.5,
          fill: '#2e5344', opacity: '0.94'
        }));
      }
    }

    // Open/Muted markers above nut + interactive hit zones for plucking individual strings
    for (let s = 0; s < 6; s++) {
      const f = voicing.frets[s];
      const x = xOf(s);

      if (f < 0) {
        const ty = top - 23;
        const g = svgEl('g', { stroke: '#8f8679', 'stroke-width': 2, 'stroke-linecap': 'round' });
        g.append(svgEl('line', { x1: x - 5.5, y1: ty - 5.5, x2: x + 5.5, y2: ty + 5.5 }));
        g.append(svgEl('line', { x1: x + 5.5, y1: ty - 5.5, x2: x - 5.5, y2: ty + 5.5 }));
        svg.append(g);
      } else if (f === 0) {
        svg.append(svgEl('circle', {
          cx: x, cy: top - 23, r: 6.5,
          fill: voicing.isRoot[s] ? '#9c4a2d' : 'none',
          stroke: voicing.isRoot[s] ? '#9c4a2d' : '#2e5344',
          'stroke-width': 2.2
        }));
      }

      // Fretted finger dots
      if (f > 0) {
        const row = f - baseFret;
        if (row >= 0 && row < fretCount) {
          const cy = top + (row + 0.5) * fretStep;
          const isRoot = voicing.isRoot[s];
          const dotColor = isRoot ? '#9c4a2d' : '#2e5344';
          const circle = svgEl('circle', {
            cx: x, cy, r: 12.5,
            fill: dotColor,
            stroke: '#fffdf8',
            'stroke-width': isRoot ? 1.8 : 0.8,
            class: 'dot-circle' + (activeStringHighlight === s ? ' active' : ''),
            'data-s': s
          });
          svg.append(circle);

          let label = '';
          if (state.dotMode === 'fingers') {
            label = voicing.fingers[s] > 0 ? String(voicing.fingers[s]) : '';
          } else if (state.dotMode === 'intervals') {
            label = voicing.intervals[s] || '';
          } else {
            label = ChordEngine.noteName(voicing.midis[s] % 12, state.accidental);
          }

          if (label) {
            const txt = svgEl('text', {
              x, y: cy + 0.5,
              'text-anchor': 'middle',
              'dominant-baseline': 'middle',
              fill: '#fffdf8',
              'font-size': label.length > 2 ? '9.5' : '12',
              'font-weight': '700'
            });
            txt.textContent = label;
            svg.append(txt);
          }
        }
      }

      // Bottom string name label (E A D G B e)
      const sLabel = svgEl('text', {
        x, y: H - 20,
        'text-anchor': 'middle',
        fill: f < 0 ? '#a1988a' : '#5f584e',
        'font-size': '13',
        'font-weight': '700'
      });
      sLabel.textContent = ChordEngine.STRING_NAMES[s];
      svg.append(sLabel);

      // Transparent clickable column to audition single string
      if (voicing.midis[s] !== null) {
        const hit = svgEl('rect', {
          x: x - colStep / 2, y: top - 34, width: colStep, height: gridH + 54,
          fill: 'transparent',
          class: 'string-hit'
        });
        hit.setAttribute('aria-label', `${ChordEngine.STRING_NAMES[s]} ${ChordEngine.midiToNote(voicing.midis[s], state.accidental)}`);
        hit.addEventListener('click', () => {
          GuitarAudio.pluckMidi(voicing.midis[s], { gain: 0.72, stringIndex: s });
          highlightStringTemporarily(s, voicing.midis[s]);
        });
        svg.append(hit);
      }
    }
  }

  function renderNeckMap(voicings) {
    const svg = el('neckSvg');
    if (!svg) return;
    svg.replaceChildren();

    const W = 760, H = 112;
    const left = 28, right = 738;
    const top = 22, bottom = 84;
    const frets = 15;
    const fretW = (right - left) / frets;
    const rowH = (bottom - top) / 5;
    const lh = state.leftHanded;

    // Fret coordinate helper: fret 0 = nut edge, fret f = end of fret f
    const xLine = f => lh ? (right - f * fretW) : (left + f * fretW);

    // Subtle wooden neck background
    svg.append(svgEl('rect', {
      x: left, y: top, width: right - left, height: bottom - top,
      rx: 4, fill: '#f3eee4', stroke: '#d6cebf', 'stroke-width': 1
    }));

    // Fret marker inlays
    for (const mf of [3, 5, 7, 9, 12, 15]) {
      const cx = (xLine(mf - 1) + xLine(mf)) / 2;
      if (mf === 12) {
        svg.append(svgEl('circle', { cx, cy: top + (bottom - top) * 0.34, r: 3.5, fill: '#d1c8b8' }));
        svg.append(svgEl('circle', { cx, cy: top + (bottom - top) * 0.66, r: 3.5, fill: '#d1c8b8' }));
      } else {
        svg.append(svgEl('circle', { cx, cy: (top + bottom) / 2, r: 3.5, fill: '#d1c8b8' }));
      }
      const num = svgEl('text', {
        x: cx, y: H - 10,
        'text-anchor': 'middle',
        fill: '#756c60',
        'font-size': '11',
        'font-weight': '600',
        'font-variant-numeric': 'tabular-nums'
      });
      num.textContent = String(mf);
      svg.append(num);
    }

    // Fret lines + nut
    for (let f = 0; f <= frets; f++) {
      const x = xLine(f);
      svg.append(svgEl('line', {
        x1: x, y1: top, x2: x, y2: bottom,
        stroke: f === 0 ? '#26231f' : '#c6beae',
        'stroke-width': f === 0 ? 4 : 1.2
      }));
    }

    // 6 strings (high e at top visually like horizontal tab)
    for (let s = 0; s < 6; s++) {
      const y = top + (5 - s) * rowH;
      svg.append(svgEl('line', {
        x1: left, y1: y, x2: right, y2: y,
        stroke: '#8b8173', 'stroke-width': (0.9 + (5 - s) * 0.16).toFixed(2)
      }));
    }

    // Draw inactive CAGED boxes first, then active box on top
    voicings.forEach((v, idx) => {
      if (idx === state.pos) return;
      drawNeckBox(svg, v, idx, false, xLine, top, bottom, fretW);
    });
    if (voicings[state.pos]) {
      drawNeckBox(svg, voicings[state.pos], state.pos, true, xLine, top, bottom, fretW);
    }
  }

  function drawNeckBox(svg, v, idx, isActive, xLine, top, bottom, fretW) {
    const startF = Math.max(0, v.minFret - (v.isOpen ? 1 : 1));
    const endF = Math.min(15, v.maxFret);
    const x1 = xLine(startF);
    const x2 = xLine(endF);
    const bx = Math.min(x1, x2) + 1;
    const bw = Math.max(fretW * 0.75, Math.abs(x2 - x1) - 2);
    const g = svgEl('g', { class: 'neck-box' });
    g.append(svgEl('rect', {
      x: bx, y: top - 2, width: bw, height: bottom - top + 4, rx: 5,
      fill: isActive ? '#2e534433' : '#9c4a2d12',
      stroke: isActive ? '#2e5344' : '#9c4a2d',
      'stroke-width': isActive ? 2.2 : 1.1,
      'stroke-opacity': isActive ? 1 : 0.45
    }));
    const badge = svgEl('text', {
      x: bx + bw / 2, y: top - 8,
      'text-anchor': 'middle',
      fill: isActive ? '#2e5344' : '#756c60',
      'font-size': isActive ? '11.5' : '10.5',
      'font-weight': '700'
    });
    badge.textContent = v.form;
    g.append(badge);

    if (isActive) {
      const rowH = (bottom - top) / 5;
      for (let s = 0; s < 6; s++) {
        const f = v.frets[s];
        if (f < 0) continue;
        const cx = f === 0 ? xLine(0) : (xLine(f - 1) + xLine(f)) / 2;
        const cy = top + (5 - s) * rowH;
        g.append(svgEl('circle', {
          cx, cy, r: f === 0 ? 4 : 4.8,
          fill: v.isRoot[s] ? '#9c4a2d' : '#2e5344',
          stroke: '#fffdf8', 'stroke-width': 1
        }));
      }
    }

    g.addEventListener('click', () => {
      state.pos = idx;
      safeSaveState();
      render();
    });
    svg.append(g);
  }

  function renderSelectors() {
    const rootGrid = el('rootGrid');
    if (rootGrid) {
      rootGrid.replaceChildren();
      for (let r = 0; r < 12; r++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'root-btn';
        btn.textContent = ChordEngine.noteName(r, state.accidental);
        btn.setAttribute('aria-pressed', String(state.root === r));
        btn.onclick = () => {
          state.root = r;
          state.pos = 0;
          safeSaveState();
          render();
        };
        rootGrid.append(btn);
      }
    }

    const qualityGrid = el('qualityGrid');
    if (qualityGrid) {
      qualityGrid.replaceChildren();
      for (const q of ChordEngine.QUALITIES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'quality-btn';
        btn.textContent = q.symbol || 'Maj';
        btn.title = qualityLabel(q);
        btn.setAttribute('aria-pressed', String(state.quality === q.id));
        btn.onclick = () => {
          state.quality = q.id;
          state.pos = 0;
          safeSaveState();
          render();
        };
        qualityGrid.append(btn);
      }
    }
  }

  function renderPositions(voicings) {
    const bar = el('posPills');
    if (!bar) return;
    bar.replaceChildren();
    voicings.forEach((v, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pos-pill';
      const label = v.isOpen
        ? `${t('openPos')} · ${v.form}`
        : `${v.form} · ${v.baseFret}${t('fretAbbr')}`;
      btn.textContent = label;
      btn.setAttribute('aria-pressed', String(idx === state.pos));
      btn.onclick = () => {
        state.pos = idx;
        safeSaveState();
        render();
      };
      bar.append(btn);
    });
    const prevBtn = el('prevPos');
    const nextBtn = el('nextPos');
    if (prevBtn) prevBtn.disabled = voicings.length <= 1;
    if (nextBtn) nextBtn.disabled = voicings.length <= 1;
  }

  function isCurrentSaved() {
    return state.saved.some(item =>
      item.root === state.root && item.quality === state.quality && item.pos === state.pos
    );
  }

  function renderSaved() {
    const list = el('savedList');
    const empty = el('savedEmpty');
    if (!list || !empty) return;
    list.replaceChildren();
    empty.hidden = state.saved.length > 0;
    state.saved.forEach((item, idx) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'saved-chip';
      const sym = ChordEngine.getChordSymbol(item.root, item.quality, state.accidental);
      const vs = ChordEngine.getVoicings(item.root, item.quality);
      const v = vs[Math.min(item.pos, vs.length - 1)];
      chip.textContent = sym + ' ';
      if (v) {
        const meta = document.createElement('small');
        meta.textContent = v.isOpen ? t('openPos') : `${v.form} ${v.baseFret}${t('fretAbbr')}`;
        chip.append(meta);
      }
      chip.setAttribute('aria-label', `${sym} ${v ? (v.isOpen ? t('openPos') : v.baseFret + t('fretAbbr')) : ''}`);
      chip.onclick = () => {
        state.root = item.root;
        state.quality = item.quality;
        state.pos = item.pos;
        safeSaveState();
        render();
      };
      // Right-click or Shift+Click not required; clicking star unpins with Undo toast!
      chip.dataset.idx = String(idx);
      list.append(chip);
    });
  }

  function translateUI() {
    const code = currentLang();
    const dict = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = dict.appTitle || 'Guitar Chords';

    const langSelect = el('language');
    if (langSelect && langSelect.options.length > 0) {
      langSelect.options[0].textContent = dict.auto;
      langSelect.value = langChoice || 'auto';
    }
    for (const id of ['language', 'help', 'close', 'prevPos', 'nextPos']) {
      const node = el(id);
      if (node && dict[id]) node.setAttribute('aria-label', dict[id]);
    }
    for (const node of document.querySelectorAll('[data-text]')) {
      const k = node.dataset.text;
      if (dict[k]) node.textContent = dict[k];
    }

    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : 'v001';
      const params = new URLSearchParams({ app: 'chord-guitar', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
  }

  function render() {
    translateUI();
    const q = ChordEngine.getQuality(state.quality);
    const voicings = currentVoicings();
    const active = voicings[state.pos];
    const sym = ChordEngine.getChordSymbol(state.root, state.quality, state.accidental);

    if (el('chordSymbol')) el('chordSymbol').textContent = sym;
    if (el('chordQuality')) el('chordQuality').textContent = qualityLabel(q);
    if (el('chordNotes')) el('chordNotes').textContent = ChordEngine.getChordNotes(state.root, state.quality, state.accidental).join(' · ');
    if (el('chordFormula')) el('chordFormula').textContent = q.formula;
    if (el('posSummary') && active) {
      const posTxt = active.isOpen
        ? `${t('openPos')} · ${active.form}-${t('formSuffix')}`
        : `${active.form}-${t('formSuffix')} · ${active.baseFret}${t('fretAbbr')}`;
      el('posSummary').textContent = `${state.pos + 1}/${voicings.length} · ${posTxt}`;
    }

    // Left-handed toggle
    const leftBtn = el('leftToggle');
    if (leftBtn) leftBtn.setAttribute('aria-pressed', String(state.leftHanded));

    // Dot mode buttons
    document.querySelectorAll('[data-dot-mode]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.dotMode === state.dotMode));
    });

    // Save star state
    const saveBtn = el('saveChord');
    if (saveBtn) {
      const saved = isCurrentSaved();
      saveBtn.setAttribute('aria-pressed', String(saved));
      saveBtn.setAttribute('aria-label', saved ? t('saved') : t('save'));
    }

    // Share aria label
    const shareBtn = el('shareChord');
    if (shareBtn) shareBtn.setAttribute('aria-label', t('share'));

    // Preferences sync
    if (el('accidental')) el('accidental').value = state.accidental;
    if (el('volume')) el('volume').value = String(state.volume);
    if (el('volumeValue')) el('volumeValue').textContent = `${state.volume}%`;
    GuitarAudio.setVolume(state.volume / 100);

    renderPositions(voicings);
    renderDiagram(active);
    renderNeckMap(voicings);
    renderSelectors();
    renderSaved();
    syncUrlHash();
  }

  function buildSharePayload() {
    const q = ChordEngine.getQuality(state.quality);
    const voicings = currentVoicings();
    const active = voicings[state.pos];
    const sym = ChordEngine.getChordSymbol(state.root, state.quality, state.accidental);
    const posDesc = active
      ? (active.isOpen ? `${t('openPos')} ${active.form}` : `${active.form} ${active.baseFret}${t('fretAbbr')}`)
      : '';
    const lhDesc = state.leftHanded ? ` · ${t('leftHanded')}` : '';
    const base = location.protocol === 'file:'
      ? 'https://peterkuo.github.io/chord-guitar/'
      : location.origin + location.pathname;
    const params = new URLSearchParams({
      root: ChordEngine.noteName(state.root, state.accidental),
      q: state.quality
    });
    if (state.pos > 0) params.set('pos', String(state.pos));
    if (state.leftHanded) params.set('lh', '1');
    const url = `${base}#${params.toString()}`;
    const text = `${sym} (${qualityLabel(q)}) · ${posDesc}${lhDesc}\n${url}`;
    return { title: `${sym} — ${t('appTitle')}`, text, url };
  }

  async function handleShare() {
    const payload = buildSharePayload();
    if (navigator.share) {
      try {
        await navigator.share({ title: payload.title, text: payload.text });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(payload.text);
      showToast(t('copiedShare'));
    } catch {
      // Safe fallback when clipboard API is blocked
      const area = document.createElement('textarea');
      area.value = payload.text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      try { document.execCommand('copy'); } catch {}
      area.remove();
      showToast(t('copiedShare'));
    }
  }

  function toggleSaveChord() {
    const idx = state.saved.findIndex(item =>
      item.root === state.root && item.quality === state.quality && item.pos === state.pos
    );
    if (idx >= 0) {
      lastRemoved = { item: state.saved[idx], idx };
      state.saved.splice(idx, 1);
      safeSaveState();
      render();
      showToast(t('removedSaved'), {
        durationMs: 4200,
        onUndo: () => {
          if (!lastRemoved) return;
          state.saved.splice(Math.min(lastRemoved.idx, state.saved.length), 0, lastRemoved.item);
          lastRemoved = null;
          safeSaveState();
          render();
        }
      });
    } else {
      state.saved.unshift({ root: state.root, quality: state.quality, pos: state.pos });
      if (state.saved.length > 48) state.saved.pop();
      safeSaveState();
      render();
      showToast(t('savedNotice'));
    }
  }

  function playCurrent(mode) {
    const vs = currentVoicings();
    const v = vs[state.pos];
    if (!v) return;
    GuitarAudio.playChord(v.midis, mode, (s, midi) => {
      if (mode === 'arpeggio') highlightStringTemporarily(s, midi);
    });
    if (mode !== 'arpeggio') {
      const readout = el('pluckedReadout');
      if (readout) {
        readout.textContent = v.midis
          .map((m, s) => (m === null ? '×' : ChordEngine.noteName(m % 12, state.accidental)))
          .join(' ');
      }
    }
  }

  function exportJsonBackup() {
    try {
      const payload = {
        app: 'chord-guitar',
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        data: state
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.setAttribute('href', url);
      a.download = 'chord-guitar-backup.json';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(t('backupExported'));
    } catch {
      showToast(t('backupInvalid'));
    }
  }

  function importJsonBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const data = parsed?.data || parsed;
        if (!data || !Array.isArray(data.saved)) throw Error('bad');
        const cleaned = data.saved
          .filter(x => x && Number.isInteger(x.root) && x.root >= 0 && x.root <= 11 &&
            ChordEngine.QUALITIES.some(q => q.id === x.quality))
          .slice(0, 48)
          .map(x => ({
            root: x.root,
            quality: x.quality,
            pos: Number.isInteger(x.pos) && x.pos >= 0 ? x.pos : 0
          }));
        state.saved = cleaned;
        if (['auto', 'sharp', 'flat'].includes(data.accidental)) state.accidental = data.accidental;
        if (typeof data.leftHanded === 'boolean') state.leftHanded = data.leftHanded;
        if (Number.isFinite(Number(data.volume))) state.volume = Math.max(0, Math.min(100, Number(data.volume)));
        safeSaveState();
        render();
        showToast(t('backupImported'));
      } catch {
        showToast(t('backupInvalid'));
      }
    };
    reader.readAsText(file);
  }

  // Wire controls
  const langSelect = el('language');
  if (langSelect) {
    langSelect.add(new Option('', 'auto'));
    for (const [code, text] of Object.entries(messages)) {
      langSelect.add(new Option(text.name, code));
    }
    langSelect.onchange = () => {
      langChoice = matchLanguage(langSelect.value);
      try {
        if (langChoice) localStorage.setItem(LANG_KEY, langChoice);
        else localStorage.removeItem(LANG_KEY);
      } catch {}
      if (location.protocol !== 'file:') {
        const url = new URL(location.href);
        url.searchParams.delete('lang');
        history.replaceState(null, '', url);
      }
      render();
    };
  }

  window.addEventListener('languagechange', () => {
    if (!langChoice) render();
  });

  if (el('version')) el('version').textContent = typeof RELEASE === 'string' ? RELEASE : 'v001';

  const dialog = el('helpDialog');
  el('help').onclick = () => dialog?.showModal();
  el('prevPos').onclick = () => {
    const vs = currentVoicings();
    if (!vs.length) return;
    state.pos = (state.pos - 1 + vs.length) % vs.length;
    safeSaveState();
    render();
  };
  el('nextPos').onclick = () => {
    const vs = currentVoicings();
    if (!vs.length) return;
    state.pos = (state.pos + 1) % vs.length;
    safeSaveState();
    render();
  };

  el('strumDown').onclick = () => playCurrent('down');
  el('strumUp').onclick = () => playCurrent('up');
  el('arpeggio').onclick = () => playCurrent('arpeggio');
  el('leftToggle').onclick = () => {
    state.leftHanded = !state.leftHanded;
    safeSaveState();
    render();
  };
  el('saveChord').onclick = toggleSaveChord;
  el('shareChord').onclick = handleShare;

  for (const id of ['modeFingers', 'modeIntervals', 'modeNotes']) {
    const btn = el(id);
    if (!btn) continue;
    btn.onclick = () => {
      state.dotMode = btn.dataset.dotMode;
      safeSaveState();
      render();
    };
  }

  el('accidental').onchange = e => {
    state.accidental = e.target.value;
    safeSaveState();
    render();
  };
  el('volume').oninput = e => {
    state.volume = Number(e.target.value);
    if (el('volumeValue')) el('volumeValue').textContent = `${state.volume}%`;
    GuitarAudio.setVolume(state.volume / 100);
    safeSaveState();
  };

  el('exportBackup').onclick = exportJsonBackup;
  el('importBackup').onclick = () => el('importFile')?.click();
  el('importFile').onchange = e => {
    const f = e.target.files?.[0];
    if (f) importJsonBackup(f);
    e.target.value = '';
  };

  // Safe desktop shortcuts (never hijack Ctrl/Cmd+S or input typing)
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.key === '?' && dialog && !dialog.open) {
      e.preventDefault();
      dialog.showModal();
      return;
    }
    if (dialog?.open) return;
    if (e.key === ' ') {
      e.preventDefault();
      playCurrent('down');
    } else if (e.key === 'u' || e.key === 'U') {
      playCurrent('up');
    } else if (e.key === 'a' || e.key === 'A') {
      playCurrent('arpeggio');
    } else if (e.key === 'l' || e.key === 'L') {
      state.leftHanded = !state.leftHanded;
      safeSaveState();
      render();
    } else if (e.key === 'ArrowLeft') {
      const vs = currentVoicings();
      if (vs.length > 1) {
        state.pos = (state.pos - 1 + vs.length) % vs.length;
        safeSaveState();
        render();
      }
    } else if (e.key === 'ArrowRight') {
      const vs = currentVoicings();
      if (vs.length > 1) {
        state.pos = (state.pos + 1) % vs.length;
        safeSaveState();
        render();
      }
    } else if (/^[1-6]$/.test(e.key)) {
      const sIdx = Number(e.key) - 1;
      const vs = currentVoicings();
      const v = vs[state.pos];
      if (v && v.midis[sIdx] !== null) {
        GuitarAudio.pluckMidi(v.midis[sIdx], { gain: 0.72, stringIndex: sIdx });
        highlightStringTemporarily(sIdx, v.midis[sIdx]);
      }
    }
  });

  // Global error escape hatch (never leave user on a silent broken screen)
  window.addEventListener('error', () => {
    showToast(t('errorRecover'), {
      durationMs: 6000,
      onUndo: () => {
        state = { ...DEFAULT_STATE, saved: DEFAULT_STATE.saved.map(x => ({ ...x })) };
        render();
      }
    });
  });
  window.addEventListener('unhandledrejection', () => {
    showToast(t('errorRecover'), { durationMs: 5000 });
  });

  applyHashParams();
  render();
})();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
