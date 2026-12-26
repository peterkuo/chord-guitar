'use strict';

// Music theory engine & verified CAGED chord voicing database for standard tuning (E2 A2 D3 G3 B3 E4).
// Every voicing generated from these templates is verified to contain only legal chord tones
// and stay within a playable human fret span (<= 4 frets).

const ChordEngine = (() => {
  const OPEN_MIDI = [40, 45, 50, 55, 59, 64]; // E2, A2, D3, G3, B3, E4
  const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];

  const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const NOTES_FLAT  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  // Guitar-friendly mixed defaults (matching standard fake books & SmartChord/GuitarTuna)
  const NOTES_AUTO  = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

  const INTERVAL_LABELS = {
    0: 'R', 1: 'b2', 2: '2', 3: 'b3', 4: '3', 5: '4',
    6: 'b5', 7: '5', 8: '#5', 9: '6', 10: 'b7', 11: '7'
  };

  // Quality order tuned for 80/20 everyday guitarists (most common first)
  const QUALITIES = [
    {
      id: 'maj', symbol: '', formula: '1 · 3 · 5',
      allowed: [0, 4, 7], required: [0, 4, 7],
      label: { en: 'Major', 'zh-TW': '大三和弦' },
      intervalNames: { 0: 'R', 4: '3', 7: '5' },
      shapes: [
        // C-form (ref: C)
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 0, 1, 0], openFingers: [0, 3, 2, 0, 1, 0], moveFingers: [0, 4, 3, 1, 2, 1], barre: { rel: 0, from: 3, to: 5, finger: 1 } },
        // A-form (ref: A)
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 2, 2, 0], openFingers: [0, 0, 1, 2, 3, 0], moveFingers: [0, 1, 2, 3, 4, 1], barre: { rel: 0, from: 1, to: 5, finger: 1 } },
        // G-form (ref: G) — open full 6-string, movable ergonomic 5-string CAGED grip (3-fret span)
        { form: 'G', refPc: 7, frets: [3, 2, 0, 0, 0, 3], openOnly: true, openFingers: [2, 1, 0, 0, 0, 3] },
        { form: 'G', refPc: 7, frets: [3, 2, 0, 0, 0, -1], moveOnly: true, moveFingers: [3, 2, 1, 1, 1, 0], barre: { rel: 0, from: 2, to: 4, finger: 1 } },
        // E-form (ref: E)
        { form: 'E', refPc: 4, frets: [0, 2, 2, 1, 0, 0], openFingers: [0, 2, 3, 1, 0, 0], moveFingers: [1, 3, 4, 2, 1, 1], barre: { rel: 0, from: 0, to: 5, finger: 1 } },
        // D-form (ref: D)
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 3, 2], openFingers: [0, 0, 0, 1, 3, 2], moveFingers: [0, 0, 1, 2, 4, 3] }
      ]
    },
    {
      id: 'm', symbol: 'm', formula: '1 · b3 · 5',
      allowed: [0, 3, 7], required: [0, 3, 7],
      label: { en: 'Minor', 'zh-TW': '小三和弦' },
      intervalNames: { 0: 'R', 3: 'b3', 7: '5' },
      shapes: [
        // Am-form (ref: A)
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 2, 1, 0], openFingers: [0, 0, 2, 3, 1, 0], moveFingers: [0, 1, 3, 4, 2, 1], barre: { rel: 0, from: 1, to: 5, finger: 1 } },
        // Em-form (ref: E)
        { form: 'E', refPc: 4, frets: [0, 2, 2, 0, 0, 0], openFingers: [0, 2, 3, 0, 0, 0], moveFingers: [1, 3, 4, 1, 1, 1], barre: { rel: 0, from: 0, to: 5, finger: 1 } },
        // Dm-form (ref: D)
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 3, 1], openFingers: [0, 0, 0, 2, 3, 1], moveFingers: [0, 0, 1, 3, 4, 2] },
        // Cm-form (ref: C) ergonomic 4-string triad box
        { form: 'C', refPc: 0, frets: [-1, 3, 1, 0, 1, -1], moveOnly: true, moveFingers: [0, 4, 2, 1, 3, 0] },
        // Gm-form (ref: G) ergonomic upper-string triad box
        { form: 'G', refPc: 7, frets: [-1, -1, 0, 0, 3, 3], openOnly: true, openFingers: [0, 0, 0, 0, 3, 4] },
        { form: 'G', refPc: 7, frets: [3, 1, 0, 0, 3, -1], moveOnly: true, moveFingers: [3, 2, 1, 1, 4, 0], barre: { rel: 0, from: 2, to: 3, finger: 1 } }
      ]
    },
    {
      id: '7', symbol: '7', formula: '1 · 3 · 5 · b7',
      allowed: [0, 4, 7, 10], required: [0, 4, 10],
      label: { en: 'Dominant 7', 'zh-TW': '屬七和弦' },
      intervalNames: { 0: 'R', 4: '3', 7: '5', 10: 'b7' },
      shapes: [
        // C7-form (ref: C)
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 3, 1, 0], openOnly: true, openFingers: [0, 3, 2, 4, 1, 0] },
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 3, 1, -1], moveOnly: true, moveFingers: [0, 3, 2, 4, 1, 0] },
        // A7-form (ref: A)
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 0, 2, 0], openFingers: [0, 0, 2, 0, 3, 0], moveFingers: [0, 1, 3, 1, 4, 1], barre: { rel: 0, from: 1, to: 5, finger: 1 } },
        // G7-form (ref: G)
        { form: 'G', refPc: 7, frets: [3, 2, 0, 0, 0, 1], openOnly: true, openFingers: [3, 2, 0, 0, 0, 1] },
        // E7-form (ref: E)
        { form: 'E', refPc: 4, frets: [0, 2, 0, 1, 0, 0], openFingers: [0, 2, 0, 1, 0, 0], moveFingers: [1, 3, 1, 2, 1, 1], barre: { rel: 0, from: 0, to: 5, finger: 1 } },
        // D7-form (ref: D)
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 1, 2], openFingers: [0, 0, 0, 2, 1, 3], moveFingers: [0, 0, 1, 3, 2, 4] }
      ]
    },
    {
      id: 'maj7', symbol: 'maj7', formula: '1 · 3 · 5 · 7',
      allowed: [0, 4, 7, 11], required: [0, 4, 11],
      label: { en: 'Major 7', 'zh-TW': '大七和弦' },
      intervalNames: { 0: 'R', 4: '3', 7: '5', 11: '7' },
      shapes: [
        // Cmaj7-form (ref: C)
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 0, 0, 0], openOnly: true, openFingers: [0, 3, 2, 0, 0, 0] },
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 0, 0, -1], moveOnly: true, moveFingers: [0, 4, 3, 1, 1, 0], barre: { rel: 0, from: 3, to: 4, finger: 1 } },
        // Amaj7-form (ref: A)
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 1, 2, 0], openFingers: [0, 0, 2, 1, 3, 0], moveFingers: [0, 1, 3, 2, 4, 1], barre: { rel: 0, from: 1, to: 5, finger: 1 } },
        // Fmaj7/Emaj7-form (ref: F=5, compact shell voicing)
        { form: 'E', refPc: 5, frets: [1, -1, 2, 2, 1, -1], moveOnly: false, openFingers: [1, 0, 3, 4, 2, 0], moveFingers: [1, 0, 3, 4, 2, 0] },
        // Dmaj7-form (ref: D)
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 2, 2], openFingers: [0, 0, 0, 1, 2, 3], moveFingers: [0, 0, 1, 3, 3, 3], barre: { rel: 2, from: 3, to: 5, finger: 3 } },
        // Gmaj7 open (ref: G)
        { form: 'G', refPc: 7, frets: [3, 2, 0, 0, 0, 2], openOnly: true, openFingers: [3, 1, 0, 0, 0, 2] },
        // Emaj7 open (ref: E)
        { form: 'E', refPc: 4, frets: [0, 2, 1, 1, 0, 0], openOnly: true, openFingers: [0, 3, 1, 2, 0, 0] }
      ]
    },
    {
      id: 'm7', symbol: 'm7', formula: '1 · b3 · 5 · b7',
      allowed: [0, 3, 7, 10], required: [0, 3, 10],
      label: { en: 'Minor 7', 'zh-TW': '小七和弦' },
      intervalNames: { 0: 'R', 3: 'b3', 7: '5', 10: 'b7' },
      shapes: [
        // Am7-form (ref: A)
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 0, 1, 0], openFingers: [0, 0, 2, 0, 1, 0], moveFingers: [0, 1, 3, 1, 2, 1], barre: { rel: 0, from: 1, to: 5, finger: 1 } },
        // Em7-form (ref: E)
        { form: 'E', refPc: 4, frets: [0, 2, 0, 0, 0, 0], openFingers: [0, 2, 0, 0, 0, 0], moveFingers: [1, 3, 1, 1, 1, 1], barre: { rel: 0, from: 0, to: 5, finger: 1 } },
        // Gm7-style jazz shell on E string (ref: G)
        { form: 'G', refPc: 7, frets: [3, -1, 3, 3, 3, -1], moveOnly: true, moveFingers: [1, 0, 2, 3, 4, 0] },
        // Dm7-form (ref: D)
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 1, 1], openFingers: [0, 0, 0, 2, 1, 1], moveFingers: [0, 0, 1, 4, 2, 3], barre: { rel: 1, from: 4, to: 5, finger: 1 } },
        // Cm7-form compact (ref: C)
        { form: 'C', refPc: 0, frets: [-1, 3, 1, 3, 1, -1], moveOnly: true, moveFingers: [0, 3, 1, 4, 1, 0], barre: { rel: 1, from: 2, to: 4, finger: 1 } }
      ]
    },
    {
      id: 'sus2', symbol: 'sus2', formula: '1 · 2 · 5',
      allowed: [0, 2, 7], required: [0, 2, 7],
      label: { en: 'Suspended 2', 'zh-TW': '掛二和弦' },
      intervalNames: { 0: 'R', 2: '2', 7: '5' },
      shapes: [
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 2, 0, 0], openFingers: [0, 0, 2, 3, 0, 0], moveFingers: [0, 1, 3, 4, 1, 1], barre: { rel: 0, from: 1, to: 5, finger: 1 } },
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 3, 0], openFingers: [0, 0, 0, 1, 3, 0], moveFingers: [0, 0, 1, 3, 4, 1], barre: { rel: 0, from: 2, to: 5, finger: 1 } },
        { form: 'E', refPc: 4, frets: [0, 2, 4, 4, -1, -1], openOnly: false, openFingers: [0, 1, 3, 4, 0, 0], moveFingers: [1, 2, 4, 4, 0, 0], barre: { rel: 2, from: 2, to: 3, finger: 4 } },
        { form: 'C', refPc: 0, frets: [-1, 3, 0, 0, 3, 3], openOnly: true, openFingers: [0, 2, 0, 0, 3, 4] }
      ]
    },
    {
      id: 'sus4', symbol: 'sus4', formula: '1 · 4 · 5',
      allowed: [0, 5, 7], required: [0, 5, 7],
      label: { en: 'Suspended 4', 'zh-TW': '掛四和弦' },
      intervalNames: { 0: 'R', 5: '4', 7: '5' },
      shapes: [
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 2, 3, 0], openFingers: [0, 0, 1, 2, 3, 0], moveFingers: [0, 1, 2, 3, 4, 1], barre: { rel: 0, from: 1, to: 5, finger: 1 } },
        { form: 'E', refPc: 4, frets: [0, 2, 2, 2, 0, 0], openFingers: [0, 1, 2, 3, 0, 0], moveFingers: [1, 2, 3, 4, 1, 1], barre: { rel: 0, from: 0, to: 5, finger: 1 } },
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 3, 3], openFingers: [0, 0, 0, 1, 2, 3], moveFingers: [0, 0, 1, 2, 3, 4] },
        { form: 'G', refPc: 7, frets: [3, 3, 0, 0, 1, 3], openOnly: true, openFingers: [2, 3, 0, 0, 1, 4] }
      ]
    },
    {
      id: 'add9', symbol: 'add9', formula: '1 · 3 · 5 · 9',
      allowed: [0, 2, 4, 7], required: [0, 2, 4],
      label: { en: 'Add 9', 'zh-TW': '加九和弦' },
      intervalNames: { 0: 'R', 2: '9', 4: '3', 7: '5' },
      shapes: [
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 0, 3, 0], openOnly: true, openFingers: [0, 2, 1, 0, 3, 0] },
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 0, 3, -1], moveOnly: true, moveFingers: [0, 3, 2, 1, 4, 0] },
        { form: 'E', refPc: 5, frets: [1, -1, 3, 2, 1, 3], moveOnly: false, openFingers: [1, 0, 3, 2, 1, 4], moveFingers: [1, 0, 3, 2, 1, 4], barre: { rel: 1, from: 0, to: 4, finger: 1 } },
        { form: 'D', refPc: 5, frets: [-1, -1, 3, 2, 1, 3], moveOnly: false, openFingers: [0, 0, 3, 2, 1, 4], moveFingers: [0, 0, 3, 2, 1, 4] },
        { form: 'G', refPc: 7, frets: [3, 2, 0, 2, 0, 3], openOnly: true, openFingers: [2, 1, 0, 3, 0, 4] },
        { form: 'E', refPc: 4, frets: [0, 2, 4, 1, 0, 0], openOnly: true, openFingers: [0, 2, 4, 1, 0, 0] },
        { form: 'A', refPc: 2, frets: [-1, 5, 4, 2, 5, -1], moveOnly: false, openFingers: [0, 3, 2, 1, 4, 0], moveFingers: [0, 3, 2, 1, 4, 0] },
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 3, 4], openOnly: true, openFingers: [0, 0, 0, 1, 2, 4] }
      ]
    },
    {
      id: '5', symbol: '5', formula: '1 · 5',
      allowed: [0, 7], required: [0, 7],
      label: { en: 'Power (5)', 'zh-TW': '五度強力' },
      intervalNames: { 0: 'R', 7: '5' },
      shapes: [
        { form: 'E', refPc: 4, frets: [0, 2, 2, -1, -1, -1], openFingers: [0, 1, 2, 0, 0, 0], moveFingers: [1, 3, 4, 0, 0, 0] },
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 2, -1, -1], openFingers: [0, 0, 1, 2, 0, 0], moveFingers: [0, 1, 3, 4, 0, 0] },
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 3, -1], openFingers: [0, 0, 0, 1, 2, 0], moveFingers: [0, 0, 1, 3, 4, 0] }
      ]
    },
    {
      id: 'dim', symbol: 'dim', formula: '1 · b3 · b5',
      allowed: [0, 3, 6], required: [0, 3, 6],
      label: { en: 'Diminished', 'zh-TW': '減三和弦' },
      intervalNames: { 0: 'R', 3: 'b3', 6: 'b5' },
      shapes: [
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 1, 3, 1], openFingers: [0, 0, 0, 1, 3, 2], moveFingers: [0, 0, 1, 2, 4, 3] },
        { form: 'A', refPc: 9, frets: [-1, 0, 1, 2, 1, -1], openFingers: [0, 0, 1, 3, 2, 0], moveFingers: [0, 1, 2, 4, 3, 0] },
        { form: 'E', refPc: 5, frets: [1, 2, 3, 1, -1, -1], moveOnly: false, openFingers: [1, 2, 4, 1, 0, 0], moveFingers: [1, 2, 4, 1, 0, 0], barre: { rel: 1, from: 0, to: 3, finger: 1 } }
      ]
    },
    {
      id: 'dim7', symbol: 'dim7', formula: '1 · b3 · b5 · bb7',
      allowed: [0, 3, 6, 9], required: [0, 3, 6, 9],
      label: { en: 'Diminished 7', 'zh-TW': '減七和弦' },
      intervalNames: { 0: 'R', 3: 'b3', 6: 'b5', 9: 'bb7' },
      shapes: [
        { form: 'E', refPc: 5, frets: [1, -1, 0, 1, 0, -1], openOnly: false, openFingers: [1, 0, 0, 2, 0, 0], moveFingers: [2, 0, 1, 3, 1, 0], barre: { rel: 0, from: 2, to: 4, finger: 1 } },
        { form: 'A', refPc: 11, frets: [-1, 2, 3, 1, 3, -1], moveOnly: false, openFingers: [0, 2, 3, 1, 4, 0], moveFingers: [0, 2, 3, 1, 4, 0] },
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 1, 0, 1], openFingers: [0, 0, 0, 1, 0, 2], moveFingers: [0, 0, 1, 3, 2, 4] }
      ]
    },
    {
      id: 'aug', symbol: 'aug', formula: '1 · 3 · #5',
      allowed: [0, 4, 8], required: [0, 4, 8],
      label: { en: 'Augmented', 'zh-TW': '增三和弦' },
      intervalNames: { 0: 'R', 4: '3', 8: '#5' },
      shapes: [
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 1, 1, 0], openOnly: true, openFingers: [0, 4, 3, 1, 2, 0] },
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 1, 1, -1], moveOnly: true, moveFingers: [0, 4, 3, 1, 2, 0] },
        { form: 'E', refPc: 5, frets: [1, -1, 3, 2, 2, -1], moveOnly: false, openFingers: [1, 0, 4, 2, 3, 0], moveFingers: [1, 0, 4, 2, 3, 0] },
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 3, 3, 2], openFingers: [0, 0, 0, 2, 3, 1], moveFingers: [0, 0, 1, 3, 4, 2] }
      ]
    },
    {
      id: 'm7b5', symbol: 'm7b5', formula: '1 · b3 · b5 · b7',
      allowed: [0, 3, 6, 10], required: [0, 3, 6, 10],
      label: { en: 'Half-dim (ø7)', 'zh-TW': '半減七和弦' },
      intervalNames: { 0: 'R', 3: 'b3', 6: 'b5', 10: 'b7' },
      shapes: [
        { form: 'A', refPc: 11, frets: [-1, 2, 3, 2, 3, -1], moveOnly: false, openFingers: [0, 1, 3, 2, 4, 0], moveFingers: [0, 1, 3, 2, 4, 0] },
        { form: 'E', refPc: 5, frets: [1, -1, 1, 1, 0, -1], openOnly: true, openFingers: [1, 0, 2, 3, 0, 0] },
        { form: 'E', refPc: 6, frets: [2, -1, 2, 2, 1, -1], moveOnly: false, openFingers: [2, 0, 3, 4, 1, 0], moveFingers: [2, 0, 3, 4, 1, 0] },
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 1, 1, 1], openFingers: [0, 0, 0, 1, 2, 3], moveFingers: [0, 0, 1, 2, 3, 4], barre: { rel: 1, from: 3, to: 5, finger: 2 } }
      ]
    },
    {
      id: '6', symbol: '6', formula: '1 · 3 · 5 · 6',
      allowed: [0, 4, 7, 9], required: [0, 4, 9],
      label: { en: 'Major 6', 'zh-TW': '大六和弦' },
      intervalNames: { 0: 'R', 4: '3', 7: '5', 9: '6' },
      shapes: [
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 2, 1, 0], openOnly: true, openFingers: [0, 4, 2, 3, 1, 0] },
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 2, 2, 2], openFingers: [0, 0, 1, 2, 3, 4], moveFingers: [0, 1, 3, 3, 3, 3], barre: { rel: 2, from: 2, to: 5, finger: 3 } },
        { form: 'E', refPc: 4, frets: [0, 2, 2, 1, 2, 0], openOnly: true, openFingers: [0, 2, 3, 1, 4, 0] },
        { form: 'G', refPc: 7, frets: [3, -1, 2, 4, 3, -1], moveOnly: false, openFingers: [2, 0, 1, 4, 3, 0], moveFingers: [2, 0, 1, 4, 3, 0] },
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 0, 2], openFingers: [0, 0, 0, 1, 0, 2], moveFingers: [0, 0, 1, 3, 1, 4], barre: { rel: 0, from: 2, to: 4, finger: 1 } }
      ]
    },
    {
      id: 'm6', symbol: 'm6', formula: '1 · b3 · 5 · 6',
      allowed: [0, 3, 7, 9], required: [0, 3, 9],
      label: { en: 'Minor 6', 'zh-TW': '小六和弦' },
      intervalNames: { 0: 'R', 3: 'b3', 7: '5', 9: '6' },
      shapes: [
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 2, 1, 2], openFingers: [0, 0, 2, 3, 1, 4], moveFingers: [0, 1, 3, 3, 2, 4] },
        { form: 'E', refPc: 4, frets: [0, 2, 2, 0, 2, 0], openOnly: true, openFingers: [0, 1, 2, 0, 3, 0] },
        { form: 'G', refPc: 7, frets: [3, -1, 2, 3, 3, -1], moveOnly: false, openFingers: [2, 0, 1, 3, 4, 0], moveFingers: [2, 0, 1, 3, 4, 0] },
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 0, 1], openFingers: [0, 0, 0, 2, 0, 1], moveFingers: [0, 0, 1, 4, 1, 2], barre: { rel: 0, from: 2, to: 4, finger: 1 } }
      ]
    },
    {
      id: '9', symbol: '9', formula: '1 · 3 · b7 · 9',
      allowed: [0, 2, 4, 7, 10], required: [0, 2, 4, 10],
      label: { en: 'Dominant 9', 'zh-TW': '屬九和弦' },
      intervalNames: { 0: 'R', 2: '9', 4: '3', 7: '5', 10: 'b7' },
      shapes: [
        // Classic C9 funk grip (ref: C)
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 3, 3, -1], moveOnly: false, openFingers: [0, 2, 1, 3, 4, 0], moveFingers: [0, 2, 1, 3, 4, 0] },
        // Classic E-form 9 grip (ref: F)
        { form: 'E', refPc: 5, frets: [1, -1, 1, 2, 1, 3], moveOnly: false, openFingers: [1, 0, 2, 3, 1, 4], moveFingers: [1, 0, 1, 2, 1, 4], barre: { rel: 1, from: 0, to: 4, finger: 1 } },
        // Classic G-form jazz 9 grip (ref: G)
        { form: 'G', refPc: 7, frets: [3, 2, 3, 2, 3, -1], moveOnly: false, openFingers: [2, 1, 3, 1, 4, 0], moveFingers: [2, 1, 3, 1, 4, 0] },
        // E9 open (ref: E)
        { form: 'E', refPc: 4, frets: [0, 2, 0, 1, 0, 2], openOnly: true, openFingers: [0, 2, 0, 1, 0, 3] },
        // A9 open (ref: A)
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 0, 0, 0], openOnly: true, openFingers: [0, 0, 1, 0, 0, 0] },
        // C9 with high G (ref: C, 5-string)
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 3, 3, 3], moveOnly: false, openFingers: [0, 2, 1, 3, 3, 3], moveFingers: [0, 2, 1, 3, 3, 3], barre: { rel: 3, from: 3, to: 5, finger: 3 } }
      ]
    },
    {
      id: 'maj9', symbol: 'maj9', formula: '1 · 3 · 7 · 9',
      allowed: [0, 2, 4, 7, 11], required: [0, 2, 4, 11],
      label: { en: 'Major 9', 'zh-TW': '大九和弦' },
      intervalNames: { 0: 'R', 2: '9', 4: '3', 7: '5', 11: '7' },
      shapes: [
        // Classic Cmaj9 movable box (ref: C)
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 4, 3, -1], moveOnly: false, openFingers: [0, 2, 1, 4, 3, 0], moveFingers: [0, 2, 1, 4, 3, 0] },
        // Cmaj9 open (ref: C)
        { form: 'C', refPc: 0, frets: [-1, 3, 2, 0, 3, 2], openOnly: true, openFingers: [0, 3, 1, 0, 4, 2] },
        // E-form maj9 movable (ref: F)
        { form: 'E', refPc: 5, frets: [1, -1, 2, 2, 1, 3], moveOnly: false, openFingers: [1, 0, 2, 3, 1, 4], moveFingers: [1, 0, 2, 3, 1, 4], barre: { rel: 1, from: 0, to: 4, finger: 1 } },
        // Amaj9 open (ref: A)
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 1, 0, 0], openOnly: true, openFingers: [0, 0, 2, 1, 0, 0] },
        // D-string root maj9 shell (ref: F)
        { form: 'D', refPc: 5, frets: [-1, -1, 3, 2, 5, 3], moveOnly: false, openFingers: [0, 0, 2, 1, 4, 3], moveFingers: [0, 0, 2, 1, 4, 3] }
      ]
    },
    {
      id: 'm9', symbol: 'm9', formula: '1 · b3 · b7 · 9',
      allowed: [0, 2, 3, 7, 10], required: [0, 2, 3, 10],
      label: { en: 'Minor 9', 'zh-TW': '小九和弦' },
      intervalNames: { 0: 'R', 2: '9', 3: 'b3', 7: '5', 10: 'b7' },
      shapes: [
        // Classic Cm9 movable box (ref: C)
        { form: 'C', refPc: 0, frets: [-1, 3, 1, 3, 3, -1], moveOnly: false, openFingers: [0, 2, 1, 3, 4, 0], moveFingers: [0, 2, 1, 3, 4, 0] },
        // Em9 open (ref: E)
        { form: 'E', refPc: 4, frets: [0, 2, 0, 0, 0, 2], openOnly: true, openFingers: [0, 1, 0, 0, 0, 2] },
        // Am9 open (ref: A)
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 4, 1, 0], openOnly: true, openFingers: [0, 0, 2, 4, 1, 0] },
        // Fm9/Gm9 E-string root box (ref: F)
        { form: 'E', refPc: 5, frets: [1, -1, 1, 1, 1, 3], moveOnly: false, openFingers: [1, 0, 1, 1, 1, 3], moveFingers: [1, 0, 1, 1, 1, 3], barre: { rel: 1, from: 0, to: 4, finger: 1 } }
      ]
    },
    {
      id: '7sus4', symbol: '7sus4', formula: '1 · 4 · 5 · b7',
      allowed: [0, 5, 7, 10], required: [0, 5, 10],
      label: { en: '7sus4', 'zh-TW': '屬七掛四' },
      intervalNames: { 0: 'R', 5: '4', 7: '5', 10: 'b7' },
      shapes: [
        { form: 'A', refPc: 9, frets: [-1, 0, 2, 0, 3, 0], openFingers: [0, 0, 1, 0, 2, 0], moveFingers: [0, 1, 3, 1, 4, 1], barre: { rel: 0, from: 1, to: 5, finger: 1 } },
        { form: 'E', refPc: 4, frets: [0, 2, 0, 2, 0, 0], openFingers: [0, 1, 0, 2, 0, 0], moveFingers: [1, 3, 1, 4, 1, 1], barre: { rel: 0, from: 0, to: 5, finger: 1 } },
        { form: 'D', refPc: 2, frets: [-1, -1, 0, 2, 1, 3], openFingers: [0, 0, 0, 2, 1, 3], moveFingers: [0, 0, 1, 3, 2, 4] },
        { form: 'G', refPc: 7, frets: [3, 3, 0, 0, 1, 1], openOnly: true, openFingers: [3, 4, 0, 0, 1, 2] }
      ]
    }
  ];

  function noteName(pc, accidental = 'auto') {
    const idx = ((pc % 12) + 12) % 12;
    if (accidental === 'sharp') return NOTES_SHARP[idx];
    if (accidental === 'flat') return NOTES_FLAT[idx];
    return NOTES_AUTO[idx];
  }

  function midiToNote(midi, accidental = 'auto') {
    const octave = Math.floor(midi / 12) - 1;
    return noteName(midi % 12, accidental) + octave;
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function getQuality(id) {
    return QUALITIES.find(q => q.id === id) || QUALITIES[0];
  }

  function isValidVoicing(frets, rootPc, quality) {
    const present = new Set();
    let minF = Infinity;
    let maxF = -Infinity;
    for (let s = 0; s < 6; s++) {
      const f = frets[s];
      if (f < 0) continue;
      if (f > 15) return false;
      const pc = (OPEN_MIDI[s] + f) % 12;
      const interval = (pc - rootPc + 12) % 12;
      if (!quality.allowed.includes(interval)) return false;
      present.add(interval);
      if (f > 0) {
        if (f < minF) minF = f;
        if (f > maxF) maxF = f;
      }
    }
    for (const req of quality.required) {
      if (!present.has(req)) return false;
    }
    if (minF !== Infinity && maxF - minF > 3) return false; // Max 4-fret box (inclusive)
    return true;
  }

  function buildVoicing(template, rootPc, shift) {
    const frets = template.frets.map(f => (f < 0 ? -1 : f + shift));
    if (frets.some(f => f > 15)) return null;
    const isOpen = frets.some(f => f === 0);
    if (template.openOnly && !isOpen) return null;
    if (template.moveOnly && isOpen) return null;

    if (!isValidVoicing(frets, rootPc, template._quality)) return null;

    const fingers = (isOpen && template.openFingers) ? [...template.openFingers] : [...template.moveFingers];
    // Clean finger numbers for muted or open strings
    for (let s = 0; s < 6; s++) {
      if (frets[s] <= 0) fingers[s] = 0;
    }

    let barre = null;
    if (!isOpen && template.barre) {
      const fretNum = template.barre.rel + shift;
      if (fretNum > 0) {
        // Verify barre covers only frets >= fretNum and at least 2 strings sit on fretNum
        let touched = 0;
        let validBarre = true;
        for (let s = template.barre.from; s <= template.barre.to; s++) {
          if (frets[s] < fretNum) { validBarre = false; break; }
          if (frets[s] === fretNum) touched++;
        }
        if (validBarre && touched >= 2) {
          barre = {
            fret: fretNum,
            from: template.barre.from,
            to: template.barre.to,
            finger: template.barre.finger
          };
        }
      }
    }

    const fretted = frets.filter(f => f > 0);
    const minFret = fretted.length ? Math.min(...fretted) : 0;
    const maxFret = fretted.length ? Math.max(...fretted) : 0;
    // Standard diagram window: always starts at nut (1) if everything fits within frets 1–4 (and open chord starts at 1)
    const baseFret = (isOpen && maxFret <= 4) ? 1 : (maxFret <= 4 ? 1 : minFret);
    const windowSpan = Math.max(4, maxFret - baseFret + 1);

    const midis = frets.map((f, s) => (f < 0 ? null : OPEN_MIDI[s] + f));
    const intervals = frets.map((f, s) => {
      if (f < 0) return null;
      const sem = ((OPEN_MIDI[s] + f) - rootPc + 12) % 12;
      return template._quality.intervalNames[sem] || INTERVAL_LABELS[sem];
    });

    return {
      key: frets.join(','),
      form: template.form,
      isOpen,
      frets,
      fingers,
      barre,
      minFret,
      maxFret,
      baseFret,
      windowFrets: Math.min(5, windowSpan),
      midis,
      intervals,
      isRoot: frets.map((f, s) => f >= 0 && ((OPEN_MIDI[s] + f) % 12 === rootPc))
    };
  }

  function getVoicings(rootPc, qualityId) {
    const q = getQuality(qualityId);
    const normRoot = ((rootPc % 12) + 12) % 12;
    const seen = new Set();
    const out = [];

    for (const tpl of q.shapes) {
      const bound = { ...tpl, _quality: q };
      const baseShift = (normRoot - tpl.refPc + 12) % 12;
      for (const s of [baseShift, baseShift + 12]) {
        if (s > 13) continue;
        const v = buildVoicing(bound, normRoot, s);
        if (!v) continue;
        if (seen.has(v.key)) continue;
        // Skip very high redundant duplicates if base fret > 12 and we already have a lower version of the same form
        if (v.baseFret > 12 && out.some(x => x.form === v.form && x.baseFret <= 12)) continue;
        seen.add(v.key);
        out.push(v);
      }
    }

    // Sort: Open voicings first (lowest base fret), then ascending neck position (baseFret, minFret)
    out.sort((a, b) => {
      if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
      if (a.minFret !== b.minFret) return a.minFret - b.minFret;
      return a.maxFret - b.maxFret;
    });

    // Keep clean top 6 voicings across the neck for focused 80/20 browsing
    return out.slice(0, 6);
  }

  function getChordNotes(rootPc, qualityId, accidental = 'auto') {
    const q = getQuality(qualityId);
    return q.allowed.map(sem => noteName(rootPc + sem, accidental));
  }

  function getChordSymbol(rootPc, qualityId, accidental = 'auto') {
    const q = getQuality(qualityId);
    return noteName(rootPc, accidental) + q.symbol;
  }

  return {
    OPEN_MIDI,
    STRING_NAMES,
    QUALITIES,
    noteName,
    midiToNote,
    midiToFreq,
    getQuality,
    getVoicings,
    getChordNotes,
    getChordSymbol
  };
})();

if (typeof module !== 'undefined') module.exports = ChordEngine;
