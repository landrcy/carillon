// Historic 17th-century Flemish carillon repertoire for Live Peal & Pin-The-Drum commissions,
// plus deterministic Daily Peal generator.

export function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Each Live Peal score is an array of [beatFloat, bellIndex (0..5)]
export const PEAL_SCORES = [
  {
    id: 'matins',
    name: 'I. Matins Peel',
    sub: '96 BPM · Gentle Quarter-Hour',
    bpm: 96,
    notes: [
      [2, 0], [3, 2], [4, 3], [5, 2],
      [6, 1], [7, 2], [8, 3], [9, 5],
      [10, 4], [11, 3], [12, 2], [13, 0],
      [14, 2], [15, 3], [16, 5], [16, 0],
      [18, 3], [19, 4], [20, 5], [21, 4],
      [22, 3], [23, 2], [24, 1], [25, 0],
      [26, 2], [27, 3], [28, 5], [28, 2],
      [30, 0], [30, 3], [30, 5],
    ],
  },
  {
    id: 'delft',
    name: 'II. Delft Quarter',
    sub: '106 BPM · Nieuwe Kerk Chime',
    bpm: 106,
    notes: [
      [2, 5], [2.5, 4], [3, 3], [4, 2],
      [5, 3], [5.5, 4], [6, 5], [7, 3],
      [8, 0], [8.5, 2], [9, 3], [10, 4],
      [11, 3], [11.5, 2], [12, 1], [13, 0],
      [14, 2], [14.5, 3], [15, 5], [16, 4],
      [17, 3], [17.5, 2], [18, 3], [19, 5],
      [20, 0], [20, 3], [21, 4], [22, 5],
      [23, 4], [23.5, 3], [24, 2], [25, 0],
      [26, 2], [26.5, 4], [27, 5], [28, 0], [28, 5],
    ],
  },
  {
    id: 'bruges',
    name: 'III. Bruges Canon',
    sub: '114 BPM · Cascading Arpeggios',
    bpm: 114,
    notes: [
      [2, 0], [2.5, 1], [3, 2], [3.5, 3], [4, 4], [4.5, 5],
      [5.5, 4], [6, 3], [6.5, 2], [7, 1], [7.5, 0],
      [8.5, 2], [9, 3], [9.5, 5], [10, 3], [10.5, 4], [11, 5],
      [12, 0], [12, 4], [13, 3], [13.5, 2], [14, 1], [14.5, 2], [15, 3],
      [16, 5], [16.5, 3], [17, 4], [17.5, 2], [18, 3], [18.5, 1], [19, 2], [19.5, 0],
      [20.5, 0], [21, 2], [21.5, 3], [22, 5], [22.5, 3], [23, 4], [23.5, 5],
      [24.5, 1], [25, 3], [25.5, 4], [26, 5], [27, 0], [27, 3], [27, 5],
    ],
  },
  {
    id: 'antwerp',
    name: 'IV. Antwerp Loom',
    sub: '120 BPM · Twin-Bell Harmonies',
    bpm: 120,
    notes: [
      [2, 0], [2, 3], [3, 2], [3.5, 4], [4, 5], [5, 1], [5, 4],
      [6, 3], [6.5, 2], [7, 0], [8, 2], [8, 5], [9, 4], [9.5, 3],
      [10, 2], [10.5, 1], [11, 0], [11.5, 2], [12, 3], [12, 5],
      [13, 4], [13.5, 2], [14, 3], [14.5, 5], [15, 4], [15.5, 3],
      [16, 0], [16, 2], [17, 1], [17, 3], [18, 2], [18, 4], [19, 3], [19, 5],
      [20, 4], [20.5, 3], [21, 2], [21.5, 1], [22, 0], [22, 3], [23, 2], [23, 5],
      [24, 0], [24, 3], [24, 5],
    ],
  },
  {
    id: 'midnight',
    name: 'V. Midnight Plenum',
    sub: '128 BPM · New Year Belfry Finale',
    bpm: 128,
    notes: [
      [2, 0], [2.5, 3], [3, 5], [3.5, 3], [4, 4], [4.5, 2], [5, 3], [5.5, 0],
      [6, 1], [6.5, 3], [7, 4], [7.5, 5], [8, 2], [8, 5], [9, 4], [9.5, 3],
      [10, 2], [10.5, 4], [11, 5], [11.5, 4], [12, 3], [12, 0], [13, 2], [13.5, 3],
      [14, 5], [14.5, 4], [15, 3], [15.5, 2], [16, 1], [16, 4], [17, 2], [17, 5],
      [18, 3], [18.5, 5], [19, 4], [19.5, 2], [20, 3], [20.5, 1], [21, 2], [21.5, 0],
      [22, 0], [22, 2], [22.5, 3], [23, 4], [23.5, 5],
      [24, 0], [24, 3], [24, 5], [25, 2], [25, 4], [26, 0], [26, 3], [26, 5],
    ],
  },
];

export function buildDailyPeal(dateStr = getTodayDate()) {
  const rng = mulberry32(hashStr(`CARILLON-DAILY-${dateStr}`));
  const bpm = 104 + Math.floor(rng() * 18);
  const notes = [];
  let prev = 2;
  for (let beat = 2; beat <= 26; beat += 0.5) {
    const isDownbeat = beat % 1 === 0;
    const chance = isDownbeat ? 0.78 : 0.42;
    if (rng() < chance) {
      const step = Math.floor(rng() * 5) - 2;
      const bell = Math.max(0, Math.min(5, prev + step));
      notes.push([beat, bell]);
      // Occasional harmonious octave/fifth chord on bar downbeats
      if (beat % 4 === 0 && rng() < 0.65) {
        const mate = bell <= 2 ? bell + 3 : bell - 3;
        notes.push([beat, mate]);
      }
      prev = bell;
    }
  }
  notes.push([28, 0], [28, 3], [28, 5]);
  return {
    id: `daily-${dateStr}`,
    name: `Daily · ${dateStr}`,
    sub: `${bpm} BPM · Seeded Belfry Score`,
    bpm,
    notes,
    isDaily: true,
  };
}

// 6 Pin-The-Drum Speeltrommel Commissions (6 bells x 16 steps)
// Each entry has target pegs [bell, step] and optional pre-placed rusty pegs [bell, step] to unscrew!
export const DRUM_COMMISSIONS = [
  {
    id: 'c1',
    name: 'I. Quarter-Hour',
    sub: 'Pin 6 brass pegs',
    bpm: 100,
    target: [[0, 0], [2, 2], [3, 4], [5, 6], [3, 10], [0, 12]],
    initial: [[0, 0], [5, 6]],
    rusty: [],
  },
  {
    id: 'c2',
    name: 'II. Broken Chime',
    sub: 'Fix 2 rusty iron pegs',
    bpm: 106,
    target: [[0, 0], [2, 3], [3, 4], [4, 7], [5, 8], [3, 11], [2, 12], [0, 14]],
    initial: [[0, 0], [3, 4], [5, 8], [2, 12]],
    rusty: [[1, 2], [4, 10]],
  },
  {
    id: 'c3',
    name: 'III. Bruges Arch',
    sub: 'Symmetric 10-peg dome',
    bpm: 112,
    target: [[0, 0], [1, 2], [2, 4], [3, 6], [5, 8], [3, 10], [2, 12], [1, 14], [0, 8], [5, 0]],
    initial: [[0, 0], [5, 8], [2, 12]],
    rusty: [[4, 3], [1, 9]],
  },
  {
    id: 'c4',
    name: 'IV. Flemish Polyrhythm',
    sub: '3-against-4 bell weave',
    bpm: 116,
    target: [
      [0, 0], [0, 4], [0, 8], [0, 12],
      [3, 0], [3, 3], [3, 6], [3, 9], [3, 12],
      [5, 2], [5, 10], [4, 14],
    ],
    initial: [[0, 0], [0, 8], [3, 0], [3, 6]],
    rusty: [[2, 5], [1, 11], [4, 1]],
  },
  {
    id: 'c5',
    name: 'V. Midnight Carillon',
    sub: 'Full 14-peg New Year peal',
    bpm: 122,
    target: [
      [0, 0], [3, 0], [5, 2], [4, 3], [3, 4], [2, 6], [0, 8],
      [2, 8], [4, 10], [5, 11], [3, 12], [5, 12], [2, 14], [0, 15],
    ],
    initial: [[0, 0], [3, 4], [0, 8], [3, 12]],
    rusty: [[1, 1], [4, 7], [1, 13]],
  },
];
