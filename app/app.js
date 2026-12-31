// AIR INSTRUMENT — © 2026 Aman Mishra
// Play full-scale glowing strings (including Sa Re Ga Ma), 12-note Piano,
// 11 synthesized instruments (with Sitar & Bansuri), Tanpura drone, metronome & looper.
// Webcam + MediaPipe Hand Landmarker + Canvas 2D + Web Audio.
import { FilesetResolver, HandLandmarker } from './lib/vision_bundle.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#c');
const screenCtx = canvas.getContext('2d', { alpha: false });
let ctx = screenCtx;
const video = $('#v');
const params = new URLSearchParams(location.search);
const SIM = params.has('sim');

const MODEL_LOCAL = './models/hand_landmarker.task';
const MODEL_REMOTE = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- settings (migrates airguitar.* -> airinstrument.*)
const store = {
  get(k, d) {
    try {
      const v = JSON.parse(localStorage.getItem('airinstrument.' + k));
      if (v !== null && v !== undefined) return v;
      const legacy = JSON.parse(localStorage.getItem('airguitar.' + k));
      return legacy ?? d;
    } catch (e) { return d; }
  },
  set(k, v) { try { localStorage.setItem('airinstrument.' + k, JSON.stringify(v)); } catch (e) { /* private window */ } },
};
const IS_TOUCH = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const IS_PORTRAIT = innerHeight > innerWidth;
const savedLayout = params.get('layout') ?? store.get('layout', null);
const CFG = {
  layout: clamp(parseInt(savedLayout !== null ? savedLayout : (IS_PORTRAIT ? 1 : 0), 10) || 0, 0, 3),
  mirror: true,
  skin: 0,
  dimIdx: 0,
  hud: true,
  noteLabels: store.get('noteLabels', true),
  labelMode: ['both', 'swara', 'abc'].includes(store.get('labelMode', 'both')) ? store.get('labelMode', 'both') : 'both',
  log: store.get('log', true),
  autoLock: SIM ? false : store.get('autoLock', true),
  screenLock: false,
  mode: store.get('mode', 'strings'),
  scaleOctaves: store.get('scaleOctaves', 1) === 2 ? 2 : 1,
  root: clamp(store.get('root', 0), 0, 11),   // Sa / root pitch class (0=C..11=B)
  pianoOct: clamp(store.get('pianoOct', 3), 1, 6),
  pianoOctaves: (() => { const v = store.get('pianoOctaves', IS_PORTRAIT && innerWidth < 600 ? 1 : 2); return [1, 2, 3].includes(v) ? v : (IS_PORTRAIT ? 1 : 2); })(),
  pianoHandMode: ['pinch', 'tap', 'hover', 'multi'].includes(store.get('pianoHandMode', 'pinch')) ? store.get('pianoHandMode', 'pinch') : 'pinch',
  sustain: store.get('sustain', false),
  kbPlay: true,
  keyHints: store.get('keyHints', true),
  tanpura: false,
  droneVol: clamp(store.get('droneVol', 0.35), 0, 1),
  beatOn: false,
  bpm: clamp(store.get('bpm', 96), 50, 180),
  volume: clamp(store.get('volume', 0.95), 0, 1),
  reverb: clamp(store.get('reverb', 0.36), 0, 1),
  maxStrings: 28,
  title: store.get('title', 'I play music\nin thin air'),
};
const DIMS = [0, 0.22, 0.42];
const LAYOUTS = [
  { name: 'Landscape 16:9', tag: '16x9', w: 1920, h: 1080, stacked: false },
  { name: 'Vertical 9:16 (full crop)', tag: '9x16', w: 1080, h: 1920, stacked: false },
  { name: 'Vertical 9:16 (stacked, whole camera view)', tag: '9x16-stacked', w: 1080, h: 1920, stacked: true },
  { name: 'Reel 9:16 (black with your title, T to edit)', tag: 'reel', w: 1080, h: 1920, stacked: true, title: true },
];
const LAYOUT_SHORT = ['16:9', '9:16', '9:16 stack', 'Reel'];
const SKINS = ['Red lines, green dots', 'Neon skeleton', 'Fingertips only'];
const ROOT_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

// Proper Indian Classical Sargam (Sa Re Ga Ma Pa Dha Ni) + World & Western Scales
const SWARA_12 = ['Sa', 're', 'Ga', 'ga', 'Ga', 'Ma', 'Ma♯', 'Pa', 'dha', 'Dha', 'ni', 'Ni'];
const SCALES = [
  { name: 'Bilawal (Sa Re Ga Ma)', short: 'Bilawal', steps: [0, 2, 4, 5, 7, 9, 11], swaras: ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni'], sargam: true },
  { name: 'Yaman (Kalyan · Tivra Ma)', short: 'Yaman', steps: [0, 2, 4, 6, 7, 9, 11], swaras: ['Sa', 'Re', 'Ga', 'Ma♯', 'Pa', 'Dha', 'Ni'], sargam: true },
  { name: 'Bhairavi (Komal)', short: 'Bhairavi', steps: [0, 1, 3, 5, 7, 8, 10], swaras: ['Sa', 're', 'ga', 'Ma', 'Pa', 'dha', 'ni'], sargam: true },
  { name: 'Kafi (Dorian)', short: 'Kafi', steps: [0, 2, 3, 5, 7, 9, 10], swaras: ['Sa', 'Re', 'ga', 'Ma', 'Pa', 'Dha', 'ni'], sargam: true },
  { name: 'Bhairav', short: 'Bhairav', steps: [0, 1, 4, 5, 7, 8, 11], swaras: ['Sa', 're', 'Ga', 'Ma', 'Pa', 'dha', 'Ni'], sargam: true },
  { name: 'Bhupali (Pentatonic)', short: 'Bhupali', steps: [0, 2, 4, 7, 9], swaras: ['Sa', 'Re', 'Ga', 'Pa', 'Dha'], sargam: true },
  { name: 'Minor (Natural)', short: 'Minor', steps: [0, 2, 3, 5, 7, 8, 10], swaras: ['Sa', 'Re', 'ga', 'Ma', 'Pa', 'dha', 'ni'] },
  { name: 'Minor Pentatonic', short: 'Min Pent', steps: [0, 3, 5, 7, 10], swaras: ['Sa', 'ga', 'Ma', 'Pa', 'ni'] },
  { name: 'Major (Ionian)', short: 'Major', steps: [0, 2, 4, 5, 7, 9, 11], swaras: ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni'] },
  { name: 'Hirajoshi (Dreamy)', short: 'Hirajoshi', steps: [0, 2, 3, 7, 8], swaras: ['Sa', 'Re', 'ga', 'Pa', 'dha'] },
  { name: 'Minor Blues', short: 'Blues', steps: [0, 3, 5, 6, 7, 10], swaras: ['Sa', 'ga', 'Ma', 'Ma♯', 'Pa', 'ni'] },
  { name: 'Free (Chromatic · 12)', short: 'Chromatic', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], swaras: ['Sa', 're', 'Re', 'ga', 'Ga', 'Ma', 'Ma♯', 'Pa', 'dha', 'Dha', 'ni', 'Ni'] },
];
let scaleIdx = clamp(store.get('scale', 0), 0, SCALES.length - 1);
const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const noteName = (m) => NOTE_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Proper swara relative to CFG.root (Sa) with octave dots (̣ mandra, ̇ taar)
function swaraOf(midi, includeOctDot = true) {
  const sc = SCALES[scaleIdx];
  const baseMidi = 60 + CFG.root; // Middle Sa (C4 + root)
  const rel = ((midi - CFG.root) % 12 + 12) % 12;
  const idx = sc.steps.indexOf(rel);
  const name = idx >= 0 && sc.swaras ? sc.swaras[idx] : ['Sa', 're', 'Re', 'ga', 'Ga', 'Ma', 'Ma♯', 'Pa', 'dha', 'Dha', 'ni', 'Ni'][rel];
  if (!includeOctDot) return name;
  const oct = Math.floor((midi - baseMidi) / 12);
  if (oct >= 1) return name + '̇';
  if (oct <= -1) return name + '̣';
  return name;
}

function displayNote(midi, compact = false) {
  const abc = noteName(midi);
  const sw = swaraOf(midi, true);
  if (CFG.labelMode === 'swara') return sw;
  if (CFG.labelMode === 'abc') return abc;
  return compact ? sw : `${sw} · ${abc}`;
}

function currentScaleNotes(octaves = 1) {
  const sc = SCALES[scaleIdx];
  const base = 60 + CFG.root; // Middle Sa (e.g. C4 = 60)
  const out = [];
  for (let o = 0; o < octaves; o++) {
    for (const step of sc.steps) {
      const m = base + o * 12 + step;
      if (m <= 96) out.push(m);
    }
  }
  const topSa = base + octaves * 12;
  if (topSa <= 96) out.push(topSa);
  return out;
}

// Real guitar-friendly chord voicings + 12-note chromatic octave (MIDI notes, low to high)
const CHORDS = {
  Em: [40, 47, 52, 55, 59, 64],
  Am: [45, 52, 57, 60, 64],
  C:  [48, 52, 55, 60, 64],
  G:  [43, 47, 50, 55, 59, 67],
  Dm: [50, 57, 62, 65],
  Oct12: [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71],
};

let W = 1920, H = 1080, S = 1, G = 1;  // canvas size, drawing scale, gesture scale (camera px vs a 1920-wide frame)

// ---------------------------------------------------------------- helpers
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const rand = (a, b) => a + Math.random() * (b - a);

function segCross(p, q, a, b) {
  // returns position u (0..1) along a->b where segment p->q crosses it, else -1
  const rx = q.x - p.x, ry = q.y - p.y, sx = b.x - a.x, sy = b.y - a.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-6) return -1;
  const ax = a.x - p.x, ay = a.y - p.y;
  const t = (ax * sy - ay * sx) / den;
  const u = (ax * ry - ay * rx) / den;
  return (t >= 0 && t <= 1 && u >= 0 && u <= 1) ? u : -1;
}

class OneEuro {
  constructor(minCutoff = 1.6, beta = 0.012, dCutoff = 1.0) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff;
    this.x = null; this.dx = 0; this.t = null;
  }
  static alpha(cutoff, dt) { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); }
  filter(x, t) {
    if (this.x === null) { this.x = x; this.t = t; return x; }
    const dt = Math.max(1e-3, t - this.t); this.t = t;
    const dx = (x - this.x) / dt;
    this.dx += OneEuro.alpha(this.dCutoff, dt) * (dx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += OneEuro.alpha(cutoff, dt) * (x - this.x);
    return this.x;
  }
}

// ---------------------------------------------------------------- audio (11 synthesized instruments + Tanpura + Metronome)
const PRESETS = ['Guitar', 'Harp', 'Electric', 'Glass', 'Piano', 'Flute', 'Violin', 'Marimba', 'Synth Pad', 'Sitar', 'Bansuri'];
const GUITAR = 0, ELECTRIC = 2, GLASS = 3, PIANO = 4, FLUTE = 5, VIOLIN = 6, MARIMBA = 7, PAD = 8, SITAR = 9, BANSURI = 10;
const SUSTAINED_PRESETS = new Set([FLUTE, VIOLIN, PAD, BANSURI]);

class Sound {
  constructor() {
    this.ctx = null;
    this.preset = clamp(store.get('sound', 0), 0, PRESETS.length - 1);
    this.cache = new Map();
    this.voices = [];
    this.held = new Map();   // keyId -> voice
    this.noiseBuf = null;
  }

  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ac = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    this.comp = ac.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.knee.value = 12; this.comp.ratio.value = 4;
    this.comp.attack.value = 0.003; this.comp.release.value = 0.25;
    this.master = ac.createGain(); this.master.gain.value = CFG.volume;
    this.bus = ac.createGain();
    const dry = ac.createGain(); dry.gain.value = 0.9;
    this.reverb = ac.createConvolver(); this.reverb.buffer = this.makeIR(3.4, 2.6);
    this.wet = ac.createGain(); this.wet.gain.value = CFG.reverb;
    this.bus.connect(dry).connect(this.comp);
    this.bus.connect(this.reverb).connect(this.wet).connect(this.comp);
    this.comp.connect(this.master).connect(ac.destination);
    this.recDest = ac.createMediaStreamDestination();
    this.master.connect(this.recDest);

    // reusable white noise buffer for flute breath & hammer texture
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;

    // per-preset input chains
    const guitar = ac.createGain(); guitar.gain.value = 0.95;
    let node = guitar;
    for (const [f, q, gain] of [[108, 2.2, 5], [205, 2.4, 4], [410, 1.6, 2.5], [2600, 0.9, 3]]) {
      const b = ac.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = gain;
      node.connect(b); node = b;
    }
    node.connect(this.bus);

    const harp = ac.createGain(); harp.gain.value = 1.0; harp.connect(this.bus);

    const elIn = ac.createGain(); elIn.gain.value = 1.0;
    const shaper = ac.createWaveShaper(); shaper.curve = this.distCurve(28); shaper.oversample = '4x';
    const cab = ac.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 4200; cab.Q.value = 0.8;
    const mids = ac.createBiquadFilter(); mids.type = 'peaking'; mids.frequency.value = 900; mids.gain.value = 4; mids.Q.value = 0.9;
    const elOut = ac.createGain(); elOut.gain.value = 0.32;
    elIn.connect(shaper).connect(cab).connect(mids).connect(elOut).connect(this.bus);

    const glass = ac.createGain(); glass.gain.value = 0.9; glass.connect(this.bus);

    // piano: warm soundboard resonance + gentle presence
    const piano = ac.createGain(); piano.gain.value = 0.92;
    const pBody = ac.createBiquadFilter(); pBody.type = 'peaking'; pBody.frequency.value = 260; pBody.Q.value = 1.1; pBody.gain.value = 2.5;
    const pAir = ac.createBiquadFilter(); pAir.type = 'highshelf'; pAir.frequency.value = 4200; pAir.gain.value = 2;
    piano.connect(pBody).connect(pAir).connect(this.bus);

    // flute: airy smooth shaping
    const flute = ac.createGain(); flute.gain.value = 0.92;
    const fLP = ac.createBiquadFilter(); fLP.type = 'lowpass'; fLP.frequency.value = 5400; fLP.Q.value = 0.5;
    flute.connect(fLP).connect(this.bus);

    // violin: wooden body formants
    const violin = ac.createGain(); violin.gain.value = 0.65;
    let vn = violin;
    for (const [f, q, gain] of [[290, 2.0, 4], [520, 2.4, 3.5], [1400, 1.8, 2.5], [3200, 1.5, -2]]) {
      const b = ac.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = gain;
      vn.connect(b); vn = b;
    }
    vn.connect(this.bus);

    // marimba: warm woody low-mid resonance
    const marimba = ac.createGain(); marimba.gain.value = 1.05;
    const mWarm = ac.createBiquadFilter(); mWarm.type = 'lowpass'; mWarm.frequency.value = 3600;
    marimba.connect(mWarm).connect(this.bus);

    // synth pad: lush wide warmth
    const pad = ac.createGain(); pad.gain.value = 0.68;
    const padCut = ac.createBiquadFilter(); padCut.type = 'lowpass'; padCut.frequency.value = 2800; padCut.Q.value = 1.1;
    pad.connect(padCut).connect(this.bus);

    // sitar: shimmering jawari buzz + bright harmonic resonance
    const sitar = ac.createGain(); sitar.gain.value = 0.85;
    const sj = ac.createWaveShaper(); sj.curve = this.distCurve(14);
    const sPeak = ac.createBiquadFilter(); sPeak.type = 'peaking'; sPeak.frequency.value = 1850; sPeak.Q.value = 1.6; sPeak.gain.value = 5.5;
    const sAir = ac.createBiquadFilter(); sAir.type = 'highshelf'; sAir.frequency.value = 3600; sAir.gain.value = 3.5;
    sitar.connect(sj).connect(sPeak).connect(sAir).connect(this.bus);

    // bansuri: warm deep bamboo flute
    const bansuri = ac.createGain(); bansuri.gain.value = 0.98;
    const bLP = ac.createBiquadFilter(); bLP.type = 'lowpass'; bLP.frequency.value = 3400; bLP.Q.value = 0.7;
    const bWarm = ac.createBiquadFilter(); bWarm.type = 'peaking'; bWarm.frequency.value = 520; bWarm.Q.value = 1.2; bWarm.gain.value = 3;
    bansuri.connect(bWarm).connect(bLP).connect(this.bus);

    this.inputs = [guitar, harp, elIn, glass, piano, flute, violin, marimba, pad, sitar, bansuri];
  }

  // Tanpura Drone (Sa - Pa - Sȧ) tuned automatically to CFG.root
  startTanpura() {
    if (!this.ctx) this.init();
    this.stopTanpura();
    const ac = this.ctx, now = ac.currentTime;
    const rootMidi = 48 + CFG.root; // C3 + root
    const notes = [rootMidi - 5, rootMidi, rootMidi, rootMidi - 12]; // Pa, Sa, Sa, low Sa
    const master = ac.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(CFG.droneVol * 0.28, now + 1.2);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 1.4;
    master.connect(lp).connect(this.bus);
    this.tanpuraNode = { master, stop: false };
    let idx = 0;
    const pluckOne = () => {
      if (!this.tanpuraNode || this.tanpuraNode.stop) return;
      const m = notes[idx % notes.length]; idx++;
      const freq = mtof(m), t0 = ac.currentTime;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(m === rootMidi - 12 ? 0.55 : 0.42, t0 + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 3.8);
      const o1 = ac.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = freq;
      const o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq * 1.002;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq * 2.8; f.Q.value = 1.3;
      o1.connect(f); o2.connect(f); f.connect(g).connect(master);
      o1.start(t0); o2.start(t0); o1.stop(t0 + 4.0); o2.stop(t0 + 4.0);
      this.tanpuraTimer = setTimeout(pluckOne, 1150);
    };
    pluckOne();
  }
  setDroneVol(v) {
    CFG.droneVol = clamp(v, 0, 1); store.set('droneVol', CFG.droneVol);
    if (this.tanpuraNode && this.ctx) this.tanpuraNode.master.gain.setTargetAtTime(CFG.droneVol * 0.28, this.ctx.currentTime, 0.08);
  }
  stopTanpura() {
    clearTimeout(this.tanpuraTimer);
    if (this.tanpuraNode && this.ctx) {
      this.tanpuraNode.stop = true;
      const m = this.tanpuraNode.master;
      try { m.gain.cancelScheduledValues(this.ctx.currentTime); m.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.18); } catch (_) { /* ignore */ }
    }
    this.tanpuraNode = null;
  }

  // Soft tabla-style metronome click
  playBeat(accent = false) {
    if (!this.ctx) this.init();
    const ac = this.ctx, t0 = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(accent ? 540 : 360, t0);
    o.frequency.exponentialRampToValueAtTime(accent ? 160 : 120, t0 + 0.065);
    g.gain.setValueAtTime(accent ? 0.34 : 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);
    o.connect(g).connect(this.master);
    o.start(t0); o.stop(t0 + 0.09);
  }

  setVolume(v) { CFG.volume = clamp(v, 0, 1); if (this.master) this.master.gain.setTargetAtTime(CFG.volume, this.ctx.currentTime, 0.02); store.set('volume', CFG.volume); }
  setReverb(v) { CFG.reverb = clamp(v, 0, 1); if (this.wet) this.wet.gain.setTargetAtTime(CFG.reverb, this.ctx.currentTime, 0.03); store.set('reverb', CFG.reverb); }

  makeIR(sec, decay) {
    const ac = this.ctx, sr = ac.sampleRate, n = Math.floor(sr * sec);
    const buf = ac.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) {
        lp += 0.55 * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * Math.pow(1 - i / n, decay) * (i < sr * 0.012 ? i / (sr * 0.012) : 1);
      }
    }
    return buf;
  }

  distCurve(k) {
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    return c;
  }

  getBuffer(midi) {
    const key = this.preset + ':' + midi;
    if (this.cache.has(key)) return this.cache.get(key);
    const ac = this.ctx, sr = ac.sampleRate, freq = mtof(midi);
    let out;
    if (this.preset === SITAR) {
      // Shimmering metallic sitar with jawari overtones + octave sympathetic ring
      const dur = 4.6, n = Math.floor(sr * dur), buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0);
      const maxH = Math.min(14, Math.floor((sr * 0.42) / freq));
      const baseTau = clamp(2.4 * Math.sqrt(220 / Math.max(80, freq)), 0.9, 3.4);
      for (let h = 1; h <= maxH; h++) {
        const w = 2 * Math.PI * freq * h * (1 + 0.0003 * h * h) / sr;
        const amp = (1 / Math.pow(h, 0.88)) * (h % 2 === 1 ? 1.0 : 0.72);
        const tau = baseTau / Math.pow(h, 0.48);
        const buzz = h >= 3 ? 0.2 : 0;
        for (let i = 0; i < n; i++) {
          d[i] += amp * Math.sin(w * i + buzz * Math.sin(w * 2 * i)) * Math.exp(-i / (tau * sr));
        }
      }
      // crisp mizrab pluck transient
      const pn = Math.min(n, Math.floor(sr * 0.015));
      for (let i = 0; i < pn; i++) d[i] += (Math.random() * 2 - 1) * 0.42 * (1 - i / pn);
      this.normalize(d, n);
      out = { buf, f0: freq };
    } else if (this.preset === PIANO) {
      const dur = clamp(4.6 * Math.sqrt(261.6 / Math.max(55, freq)), 2.0, 5.2);
      const n = Math.floor(sr * dur), buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0);
      const B = 0.00012 * Math.pow(freq / 261.6, 1.3);
      const baseTau = clamp(2.1 * Math.sqrt(261.6 / Math.max(55, freq)), 0.6, 3.0);
      const maxH = Math.min(12, Math.floor((sr * 0.43) / freq));
      for (let h = 1; h <= maxH; h++) {
        const inh = Math.sqrt(1 + B * h * h);
        const f = freq * h * inh;
        const amp = (1 / Math.pow(h, 1.18)) * (h === 1 ? 1.0 : h === 2 ? 0.68 : 0.9);
        const tau = baseTau / Math.pow(h, 0.72);
        const w1 = 2 * Math.PI * f / sr;
        const w2 = 2 * Math.PI * (f * 1.0014) / sr;
        const w3 = 2 * Math.PI * (f * 0.9988) / sr;
        const spread = h <= 4 ? 0.34 : 0.2;
        for (let i = 0; i < n; i++) {
          const env = Math.exp(-i / (tau * sr));
          const s = (1 - spread) * Math.sin(w1 * i) + (spread * 0.5) * (Math.sin(w2 * i) + Math.sin(w3 * i));
          d[i] += amp * s * env;
        }
      }
      const hn = Math.min(n, Math.floor(sr * 0.018));
      let lp = 0;
      for (let i = 0; i < hn; i++) {
        lp += 0.28 * ((Math.random() * 2 - 1) - lp);
        d[i] += lp * 0.55 * Math.pow(1 - i / hn, 2.2);
      }
      const att = Math.floor(sr * 0.0025);
      for (let i = 0; i < att; i++) d[i] *= i / att;
      const fade = Math.floor(sr * 0.08);
      for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
      this.normalize(d, n);
      out = { buf, f0: freq };
    } else if (this.preset === MARIMBA) {
      const dur = clamp(2.0 * Math.sqrt(261.6 / Math.max(80, freq)), 0.8, 2.5);
      const n = Math.floor(sr * dur), buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0);
      const parts = [[1, 1.0, 0.58], [4.0, 0.28, 0.14], [10.0, 0.07, 0.05]];
      const scaleTau = clamp(Math.sqrt(330 / Math.max(80, freq)), 0.55, 1.5);
      for (const [mul, amp, tBase] of parts) {
        const f = freq * mul; if (f > sr / 2.2) continue;
        const w = 2 * Math.PI * f / sr, t2 = tBase * scaleTau * sr;
        for (let i = 0; i < n; i++) d[i] += amp * Math.sin(w * i) * Math.exp(-i / t2);
      }
      const att = Math.floor(sr * 0.002);
      for (let i = 0; i < att; i++) d[i] *= i / att;
      this.normalize(d, n);
      out = { buf, f0: freq };
    } else if (this.preset === GLASS) {
      const dur = 3.2, n = Math.floor(sr * dur), buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0);
      const parts = [[1, 1, 1.0], [2.0, 0.32, 0.55], [3.0, 0.16, 0.38], [4.01, 0.07, 0.25], [5.98, 0.03, 0.16]];
      const tau = clamp(2.6 * Math.sqrt(220 / freq), 0.7, 3.0);
      for (const [mul, amp, tmul] of parts) {
        const f = freq * mul; if (f > sr / 2.2) continue;
        const w = 2 * Math.PI * f / sr, t2 = tau * tmul * sr;
        for (let i = 0; i < n; i++) d[i] += amp * Math.sin(w * i) * Math.exp(-i / t2);
      }
      for (let i = 0; i < 200; i++) d[i] *= i / 200;
      this.normalize(d, n);
      out = { buf, f0: freq };
    } else {
      const electric = this.preset === ELECTRIC, guitar = this.preset === GUITAR;
      const dur = electric ? 4.5 : 3.6, n = Math.floor(sr * dur);
      const buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0);
      const N = Math.max(2, Math.round(sr / freq - 0.5));
      const f0 = sr / (N + 0.5);
      const bright = electric ? 0.85 : guitar ? 0.75 : 0.55;
      let lp = 0, mean = 0;
      for (let i = 0; i < N; i++) { lp += bright * ((Math.random() * 2 - 1) - lp); d[i] = lp; mean += lp; }
      mean /= N; for (let i = 0; i < N; i++) d[i] -= mean;
      if (guitar) {
        const src = d.slice(0, N), at = Math.max(1, Math.round(N * 0.21));
        for (let i = 0; i < N; i++) d[i] = src[i] - 0.85 * src[(i - at + N) % N];
      }
      const perSecond = electric ? 0.55 : guitar ? 0.3 : 0.2;
      const g = Math.pow(perSecond, 1 / f0) * 0.5;
      d[N] = g * d[0];
      for (let i = N + 1; i < n; i++) d[i] = g * (d[i - N] + d[i - N - 1]);
      const fade = Math.floor(sr * 0.08);
      for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
      this.normalize(d, n);
      out = { buf, f0 };
    }
    this.cache.set(key, out);
    return out;
  }

  warm() {
    if (!this.ctx || SUSTAINED_PRESETS.has(this.preset)) return;
    const token = this.warmToken = {}, todo = [];
    for (let m = 40; m <= 84; m++) if (inScale(m) || this.preset === PIANO) todo.push(m);
    const step = () => { if (this.warmToken !== token || !todo.length) return; this.getBuffer(todo.shift()); setTimeout(step, 28); };
    setTimeout(step, 180);
  }

  normalize(d, n) { let pk = 1e-6; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); const k = 0.9 / pk; for (let i = 0; i < n; i++) d[i] *= k; }

  startSustained(midi, vel, x, preset, autoDur = null) {
    const ac = this.ctx, now = ac.currentTime, freq = mtof(midi);
    const outG = ac.createGain();
    outG.gain.setValueAtTime(0.0001, now);
    const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (pan) { pan.pan.value = clamp((x / W) * 2 - 1, -1, 1) * 0.6; outG.connect(pan).connect(this.inputs[preset]); }
    else outG.connect(this.inputs[preset]);

    const nodes = [];
    const pitchOscs = []; // [[oscNode, freqRatio]] so bend/vibrato works on ALL sustained instruments!
    const peak = (0.24 + 0.56 * vel) * (preset === PAD ? 0.58 : preset === VIOLIN ? 0.62 : 0.78);
    let relTime = 0.22;

    if (preset === FLUTE || preset === BANSURI) {
      const isBansuri = preset === BANSURI;
      const o1 = ac.createOscillator(); o1.type = 'sine'; o1.frequency.setValueAtTime(freq, now);
      if (isBansuri) {
        o1.frequency.setValueAtTime(freq * 0.975, now);
        o1.frequency.exponentialRampToValueAtTime(freq, now + 0.065);
      }
      const o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.setValueAtTime(freq * 2, now);
      const o2g = ac.createGain(); o2g.gain.value = (isBansuri ? 0.08 : 0.12) + 0.08 * vel;
      const o3 = ac.createOscillator(); o3.type = 'sine'; o3.frequency.setValueAtTime(freq * 3, now);
      const o3g = ac.createGain(); o3g.gain.value = isBansuri ? 0.02 : 0.035;
      pitchOscs.push([o1, 1], [o2, 2], [o3, 3]);

      const lfo = ac.createOscillator(); lfo.frequency.value = isBansuri ? 4.8 : 5.4;
      const lg = ac.createGain(); lg.gain.setValueAtTime(0, now);
      lg.gain.linearRampToValueAtTime(freq * (isBansuri ? 0.013 : 0.009), now + 0.32);
      lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency); lg.connect(o3.frequency);

      const noise = ac.createBufferSource(); noise.buffer = this.noiseBuf; noise.loop = true;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = clamp(freq * (isBansuri ? 1.15 : 1.4), 350, 5800); bp.Q.value = isBansuri ? 3.2 : 2.6;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime((isBansuri ? 0.28 : 0.24) * vel, now + 0.04);
      ng.gain.exponentialRampToValueAtTime((isBansuri ? 0.075 : 0.055) * vel, now + 0.2);

      o1.connect(outG); o2.connect(o2g).connect(outG); o3.connect(o3g).connect(outG);
      noise.connect(bp).connect(ng).connect(outG);
      outG.gain.linearRampToValueAtTime(peak, now + (isBansuri ? 0.095 : 0.075));
      [o1, o2, o3, lfo, noise].forEach((n) => { n.start(now); nodes.push(n); });
      relTime = isBansuri ? 0.3 : 0.24;
    } else if (preset === VIOLIN) {
      const o1 = ac.createOscillator(); o1.type = 'sawtooth'; o1.frequency.setValueAtTime(freq, now);
      const o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.setValueAtTime(freq * 1.003, now);
      const o2g = ac.createGain(); o2g.gain.value = 0.45;
      pitchOscs.push([o1, 1], [o2, 1.003]);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900 + 2600 * vel, now); lp.Q.value = 1.2;

      const lfo = ac.createOscillator(); lfo.frequency.value = 5.9;
      const lg = ac.createGain(); lg.gain.setValueAtTime(0, now);
      lg.gain.linearRampToValueAtTime(freq * 0.011, now + 0.28);
      lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);

      o1.connect(lp); o2.connect(o2g).connect(lp); lp.connect(outG);
      outG.gain.linearRampToValueAtTime(peak, now + 0.11);
      [o1, o2, lfo].forEach((n) => { n.start(now); nodes.push(n); });
      relTime = 0.3;
    } else {
      const o1 = ac.createOscillator(); o1.type = 'sawtooth'; o1.frequency.setValueAtTime(freq, now); o1.detune.value = -9;
      const o2 = ac.createOscillator(); o2.type = 'sawtooth'; o2.frequency.setValueAtTime(freq, now); o2.detune.value = 9;
      const o3 = ac.createOscillator(); o3.type = 'triangle'; o3.frequency.setValueAtTime(freq * 0.5, now);
      const o3g = ac.createGain(); o3g.gain.value = 0.45;
      pitchOscs.push([o1, 1], [o2, 1], [o3, 0.5]);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(clamp(freq * 1.5, 300, 1800), now);
      lp.frequency.exponentialRampToValueAtTime(clamp(freq * 5.2, 900, 5200), now + 0.8);
      lp.Q.value = 1.6;
      o1.connect(lp); o2.connect(lp); o3.connect(o3g).connect(lp); lp.connect(outG);
      outG.gain.linearRampToValueAtTime(peak, now + 0.22);
      [o1, o2, o3].forEach((n) => { n.start(now); nodes.push(n); });
      relTime = 0.55;
    }

    let stopped = false;
    const stop = (when = ac.currentTime) => {
      if (stopped) return; stopped = true;
      try {
        outG.gain.cancelScheduledValues(when);
        outG.gain.setTargetAtTime(0.0001, when, relTime * 0.32);
        const endAt = when + relTime + 0.15;
        nodes.forEach((n) => n.stop(endAt));
      } catch (e) { /* already stopped */ }
    };
    if (autoDur !== null) stop(now + autoDur);
    return { stop, g: outG, freq, rate: 1, start: now, sustained: true, nodes, pitchOscs };
  }

  pluck(str, vel, x) {
    if (!this.ctx) return;
    const ac = this.ctx, now = ac.currentTime;
    if (str.voice) this.release(str.voice, now);
    if (SUSTAINED_PRESETS.has(this.preset)) {
      const dur = this.preset === PAD ? 1.7 : this.preset === VIOLIN ? 1.25 : 0.95;
      const v = this.startSustained(str.midi, vel, x, this.preset, dur);
      str.voice = v;
      this.voices.push(v);
      while (this.voices.length > 32) this.release(this.voices.shift(), now);
      return;
    }
    const { buf, f0 } = this.getBuffer(str.midi);
    const src = ac.createBufferSource(); src.buffer = buf;
    const rate = mtof(str.midi) / f0;
    src.playbackRate.value = rate;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.value = 1800 + 11000 * vel * vel; lp.Q.value = 0.5;
    const g = ac.createGain(); g.gain.value = 0.18 + 0.62 * vel;
    const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    src.connect(lp).connect(g);
    if (pan) { pan.pan.value = clamp((x / W) * 2 - 1, -1, 1) * 0.65; g.connect(pan).connect(this.inputs[this.preset]); }
    else g.connect(this.inputs[this.preset]);
    src.start(now);
    const v = { src, g, rate, freq: mtof(str.midi), start: now };
    src.onended = () => { const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1); if (str.voice === v) str.voice = null; };
    this.voices.push(v);
    str.voice = v;
    while (this.voices.length > 36) this.release(this.voices.shift(), now);
  }

  noteOn(midi, vel, x, keyId) {
    if (!this.ctx) this.init();
    if (this.held.has(keyId)) this.noteOff(keyId, true);
    const ac = this.ctx, now = ac.currentTime;
    if (SUSTAINED_PRESETS.has(this.preset)) {
      const v = this.startSustained(midi, vel, x, this.preset, null);
      this.held.set(keyId, v);
      this.voices.push(v);
      while (this.voices.length > 32) this.release(this.voices.shift(), now);
      return;
    }
    const { buf, f0 } = this.getBuffer(midi);
    const src = ac.createBufferSource(); src.buffer = buf;
    const rate = mtof(midi) / f0; src.playbackRate.value = rate;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.value = 2200 + 11500 * vel * vel; lp.Q.value = 0.5;
    const g = ac.createGain(); g.gain.value = 0.22 + 0.62 * vel;
    const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    src.connect(lp).connect(g);
    if (pan) { pan.pan.value = clamp((x / W) * 2 - 1, -1, 1) * 0.65; g.connect(pan).connect(this.inputs[this.preset]); }
    else g.connect(this.inputs[this.preset]);
    src.start(now);
    const v = { src, g, rate, freq: mtof(midi), start: now };
    src.onended = () => { const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1); if (this.held.get(keyId) === v) this.held.delete(keyId); };
    this.held.set(keyId, v);
    this.voices.push(v);
    while (this.voices.length > 36) this.release(this.voices.shift(), now);
  }

  noteOff(keyId, force = false) {
    const v = this.held.get(keyId);
    if (!v) return;
    this.held.delete(keyId);
    if (CFG.sustain && !force) {
      if (v.sustained) setTimeout(() => v.stop(), 1200);
      return;
    }
    if (this.ctx) this.release(v, this.ctx.currentTime);
  }

  release(v, now) {
    if (v.sustained) { v.stop(now); return; }
    try { v.g.gain.cancelScheduledValues(now); v.g.gain.setTargetAtTime(0, now, 0.045); v.src.stop(now + 0.22); } catch (e) { /* already stopped */ }
  }

  bend(str, liveFreq) {
    const v = str.voice; if (!v || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (v.sustained) {
      if (v.pitchOscs) {
        for (const [osc, mul] of v.pitchOscs) {
          osc.frequency.setTargetAtTime(liveFreq * mul, now, 0.018);
        }
      }
      return;
    }
    v.src.playbackRate.setTargetAtTime(v.rate * liveFreq / v.freq, now, 0.018);
  }

  // Soft legato hammer-on / pull-off transient with crisp pitch hop!
  hammer(str, vel, x, semiOffset = 2) {
    if (!this.ctx) return;
    const ac = this.ctx, now = ac.currentTime;
    const baseFreq = mtof(str.midi);
    const targetFreq = baseFreq * Math.pow(2, semiOffset / 12);
    // brief fret-tap thump for realistic hammer-on feel
    if (this.noiseBuf) {
      const n = ac.createBufferSource(); n.buffer = this.noiseBuf;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = clamp(targetFreq * 3.2, 700, 4200); bp.Q.value = 3.0;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.18 * vel, now + 0.004);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      n.connect(bp).connect(ng).connect(this.master);
      n.start(now); n.stop(now + 0.055);
    }
    // If string already has a ringing voice, bend it smoothly into the hammered pitch!
    if (str.voice) {
      this.bend(str, targetFreq);
      // gentle re-excite bloom on existing voice gain if possible
      try {
        str.voice.g.gain.setTargetAtTime(Math.min(0.95, 0.42 + 0.45 * vel), now, 0.008);
      } catch (_) { /* ignore */ }
    } else {
      // Otherwise trigger a soft legato attack directly
      const prevMidi = str.midi;
      this.noteOn(prevMidi, clamp(vel * 0.72, 0.28, 0.8), x, `hm:${str.id}`);
      setTimeout(() => this.noteOff(`hm:${str.id}`, true), 650);
    }
  }
}
const sound = new Sound();

// ---------------------------------------------------------------- world state
const strings = [];
const particles = [];
const flashes = [];
let hands = [];
let nextHandId = 1;
let nextStrId = 1;
const stats = { plucks: 0, fps: 0, ms: 0 };
let snapLatch = false;
let bothFistSince = 0;
let crop = { s: 1, dw: 1920, dh: 1080, ox: 0, oy: 0 };
let stringsVersion = 0;
let hoveredLockId = null;
let pointer = { x: -999, y: -999, down: false, prev: null, prevT: 0 };

const LOW_NOTE = 40, HIGH_NOTE = 91;
const freqFromLen = (L) => 172.5 * (960 * G / Math.max(40 * G, L));
const inScale = (k) => { const sc = SCALES[scaleIdx]; return sc.steps.includes(((k - CFG.root) % 12 + 12) % 12); };
function quantize(f, current = null) {
  const m = clamp(69 + 12 * Math.log2(f / 440), LOW_NOTE, HIGH_NOTE);
  let best = Math.round(m), bd = 99;
  for (let k = Math.floor(m) - 4; k <= Math.ceil(m) + 4; k++) {
    if (inScale(k)) { const d = Math.abs(k - m); if (d < bd) { bd = d; best = k; } }
  }
  if (current !== null && inScale(current) && Math.abs(current - m) < bd + 0.35) return current;
  return best;
}
const DEGREE_HUES = [315, 200, 155, 28, 52, 265, 182, 340, 95, 288, 128, 42];
const hueOf = (m) => {
  const sc = SCALES[scaleIdx], pc = ((m - CFG.root) % 12 + 12) % 12;
  const deg = sc.steps.indexOf(pc);
  return DEGREE_HUES[deg >= 0 ? deg : pc];
};

// ---------------------------------------------------------------- Melody Looper & Metronome
const looper = {
  state: 'idle', // 'idle' | 'rec' | 'play'
  events: [],    // [{ t, midi, vel, x }]
  startAt: 0,
  dur: 0,
  timers: [],
  clear() {
    this.stop();
    this.events = []; this.dur = 0; this.state = 'idle';
    toast('Loop cleared', 1400); updateHud();
  },
  stop() {
    this.timers.forEach(clearTimeout); this.timers = [];
    if (this.state === 'play') this.state = 'idle';
  },
  recordNote(midi, vel = 0.72, x = W / 2) {
    if (this.state !== 'rec') return;
    this.events.push({ t: performance.now() - this.startAt, midi, vel, x });
  },
  schedulePlayback() {
    if (this.state !== 'play' || !this.events.length || this.dur < 120) return;
    this.timers.forEach(clearTimeout); this.timers = [];
    const playCycle = () => {
      if (this.state !== 'play') return;
      this.events.forEach((ev) => {
        this.timers.push(setTimeout(() => {
          if (this.state !== 'play') return;
          sound.init();
          const lpKey = `lp:${ev.midi}:${Math.random()}`;
          sound.noteOn(ev.midi, ev.vel * 0.85, ev.x, lpKey);
          setTimeout(() => sound.noteOff(lpKey, true), 460);
          // also vibrate matching string if present
          const match = strings.find((s) => !s.dying && s.midi === ev.midi);
          if (match) {
            const m = mid(match.a, match.b);
            match.amp = Math.min(26 * S, match.len * 0.16);
            match.t0 = performance.now() / 1000; match.labelT = performance.now();
            sparks(m.x, m.y, match.hue, 8, 0.55);
          }
        }, ev.t));
      });
      this.timers.push(setTimeout(playCycle, this.dur));
    };
    playCycle();
  },
  toggle() {
    if (this.state === 'idle') {
      if (this.events.length > 0 && this.dur > 120) {
        this.state = 'play'; this.schedulePlayback();
        toast('🔁 Playing loop — jam over it!', 1800, 'good');
      } else {
        this.events = []; this.startAt = performance.now(); this.state = 'rec';
        toast('● Recording loop — play notes, then click Loop again to play!', 2600, 'warn');
      }
    } else if (this.state === 'rec') {
      this.dur = Math.max(400, performance.now() - this.startAt);
      if (!this.events.length) {
        this.state = 'idle'; toast('No notes recorded in loop', 1600);
      } else {
        this.state = 'play'; this.schedulePlayback();
        toast(`🔁 Looping ${this.events.length} notes (${(this.dur / 1000).toFixed(1)}s)`, 2200, 'good');
      }
    } else {
      this.stop(); toast('Loop paused', 1400);
    }
    updateHud();
  },
};

let beatTimer = 0, beatStep = 0;
function startBeat() {
  stopBeat();
  CFG.beatOn = true; beatStep = 0;
  const tickBeat = () => {
    if (!CFG.beatOn) return;
    const acc = beatStep % 4 === 0;
    sound.playBeat(acc);
    const dot = $('#beatDot');
    if (dot) {
      dot.className = acc ? 'accent' : 'hit';
      setTimeout(() => { if (dot) dot.className = ''; }, 130);
    }
    beatStep++;
    beatTimer = setTimeout(tickBeat, 60000 / CFG.bpm);
  };
  tickBeat();
}
function stopBeat() {
  CFG.beatOn = false; clearTimeout(beatTimer);
  const dot = $('#beatDot'); if (dot) dot.className = '';
}

// ---------------------------------------------------------------- "live tracking" log
const logLines = [];
function log(text, result, hue = null, kind = '') {
  logLines.push({ text, result, hue, kind });
  if (logLines.length > 10) logLines.shift();
}

function markStringsDirty() { stringsVersion++; }

class Str {
  constructor(a, b, fixedMidi = null) {
    this.id = nextStrId++;
    this.a = { ...a }; this.b = { ...b };
    this.born = performance.now(); this.dying = 0; this.drag = 0; this.midi = fixedMidi;
    this.fixedMidi = fixedMidi !== null;
    this.locked = false; this.lockPulse = 0;
    this.amp = 0; this.t0 = 0; this.p = 0.5; this.voice = null; this.lastPluck = 0; this.labelT = this.born;
    // Live expression state (vibrato + pitch bend + hammer-on)
    this.vibAmt = 0; this.bendSemi = 0; this.targetBend = 0;
    this.lastExprT = 0; this.hammerAt = 0; this.lastDir = 0;
    this.retune(true);
  }
  get len() { return dist(this.a, this.b); }
  get tooShort() { return this.len < 55 * G; }
  retune(force = false) {
    if (this.locked && !force) return false;
    const old = this.midi;
    if (this.fixedMidi && this.midi !== null) {
      this.freq = mtof(this.midi);
    } else {
      this.midi = quantize(freqFromLen(this.len), old);
      this.freq = mtof(this.midi);
    }
    this.hue = hueOf(this.midi);
    this.tau = clamp(2.0 * Math.sqrt(196 / this.freq), 0.55, 2.6);
    this.fv = 8 + 7 * (1 - clamp(this.len / (1300 * G), 0, 1));
    if (old !== this.midi) markStringsDirty();
    return old !== this.midi;
  }
}

function pluckString(s, u, vel, x, y, quiet = false) {
  const now = performance.now();
  if (now - s.lastPluck < 60) return false;
  s.lastPluck = now; s.labelT = now;
  s.amp = Math.min((14 + 46 * vel) * S, s.len * 0.2); s.t0 = now / 1000; s.p = clamp(u, 0.08, 0.92);
  sound.pluck(s, vel, x);
  if (!quiet) looper.recordNote(s.midi, vel, x);
  if (quiet) return true;
  sparks(x, y, s.hue, Math.round(14 + 46 * vel), 0.7 + vel);
  for (let i = 0; i < 6 + 16 * vel; i++) { const t = Math.random(); sparks(s.a.x + (s.b.x - s.a.x) * t, s.a.y + (s.b.y - s.a.y) * t, s.hue, 1, 0.3); }
  flashes.push({ x, y, r: (46 + 90 * vel) * S, life: 0.28, max: 0.28, hue: s.hue });
  return true;
}

function sparks(x, y, hue, n, power = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = rand(180, 760) * power * S;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120 * S, life: rand(0.45, 1.5), max: 1.5,
      hue, white: Math.random() < 0.7 });
  }
  if (particles.length > 1400) particles.splice(0, particles.length - 1400);
}

const liveStrings = () => strings.filter((s) => !s.dying);
const liveCount = () => strings.reduce((n, s) => n + (s.dying ? 0 : 1), 0);
const lockedCount = () => strings.reduce((n, s) => n + (!s.dying && s.locked ? 1 : 0), 0);

let lastScreenLockToast = 0;
function notifyScreenLocked(msg = '🔒 Screen locked — press Q or Unlock to add/edit strings') {
  const now = performance.now();
  if (now - lastScreenLockToast < 2000) return;
  lastScreenLockToast = now;
  toast(msg, 2000, 'lock');
}

function setStringLocked(s, state, silent = false) {
  if (!s || s.dying) return;
  if (CFG.screenLock && !silent) return notifyScreenLocked('🔒 Screen locked — unlock first to change string locks');
  if (s.locked === state) return;
  s.locked = state;
  s.lockPulse = performance.now();
  s.labelT = performance.now();
  if (state) {
    // release any active hand dragging this string
    for (const h of hands) if (h.drag && h.drag.s === s) { h.drag = null; h.mode = 'spent'; }
    s.drag = 0;
  }
  markStringsDirty();
  if (!silent) {
    log(`string ${noteName(s.midi)}`, state ? 'locked' : 'unlocked', s.hue, state ? 'lock' : 'good');
    toast(state ? `🔒 Locked ${noteName(s.midi)}` : `🔓 Unlocked ${noteName(s.midi)}`, 1500, state ? 'lock' : 'good');
  }
  updateHud();
}

function lockAllStrings(state = null) {
  if (CFG.screenLock) return notifyScreenLocked('🔒 Screen locked — unlock first to change string locks');
  const live = liveStrings();
  if (!live.length) return toast('No strings yet — pinch both hands or load a chord', 2000);
  const target = state === null ? live.some((s) => !s.locked) : state;
  let changed = 0;
  for (const s of live) {
    if (s.locked !== target) {
      s.locked = target; s.lockPulse = performance.now(); s.labelT = performance.now();
      if (target) { s.drag = 0; for (const h of hands) if (h.drag && h.drag.s === s) { h.drag = null; h.mode = 'spent'; } }
      changed++;
    }
  }
  if (!changed) return toast(target ? 'All strings already locked' : 'All strings already unlocked', 1500, target ? 'lock' : '');
  markStringsDirty();
  log(target ? 'lock all' : 'unlock all', `${changed} string${changed > 1 ? 's' : ''}`, null, target ? 'lock' : 'good');
  toast(target ? `🔒 Locked ${live.length} string${live.length > 1 ? 's' : ''} — safe while playing` : `🔓 Unlocked ${live.length} string${live.length > 1 ? 's' : ''}`, 2200, target ? 'lock' : 'good');
  updateHud();
}

function removeStringById(id) {
  if (CFG.screenLock) return notifyScreenLocked('🔒 Screen locked — cannot delete strings');
  const s = strings.find((x) => x.id === id && !x.dying);
  if (!s) return;
  if (s.locked) { s.lockPulse = performance.now(); return toast(`🔒 ${noteName(s.midi)} is locked — unlock it first`, 1800, 'lock'); }
  s.dying = performance.now();
  markStringsDirty();
  toast(`Removed ${noteName(s.midi)}`, 1400);
  updateHud();
}

function pullString(h1, h2) {
  if (CFG.screenLock) {
    h1.mode = h2.mode = 'spent';
    notifyScreenLocked();
    return;
  }
  const s = new Str(h1.pinchPt, h2.pinchPt);
  s.drag = 2; s.fresh = true; strings.push(s);
  h1.mode = h2.mode = 'drag'; h1.drag = { s, end: 'a' }; h2.drag = { s, end: 'b' };
  const live = liveStrings();
  if (live.length > CFG.maxStrings) {
    const victim = live.find((x) => !x.locked) || live[0];
    victim.dying = performance.now();
  }
  markStringsDirty();
  log('both hands pinch', 'pull a string', null, 'pinch');
  updateHud();
}

function addChord(name) {
  if (CFG.screenLock) return notifyScreenLocked('🔒 Screen locked — unlock (Q) to add chords');
  const notes = CHORDS[name];
  if (!notes) return;
  sound.init();
  const top = crop.oy + crop.dh * 0.24, bot = crop.oy + crop.dh * 0.78;
  const x0 = crop.ox + crop.dw * 0.22, x1 = crop.ox + crop.dw * 0.78;
  const existing = liveStrings();
  const baseIdx = existing.length % 3;
  notes.forEach((midi, i) => {
    const frac = notes.length === 1 ? 0.5 : i / (notes.length - 1);
    const y = bot - (bot - top) * frac + (baseIdx - 1) * 14 * S;
    const inset = frac * 28 * S;
    const s = new Str({ x: x0 + inset, y }, { x: x1 - inset, y: y - 10 * S }, midi);
    s.locked = CFG.autoLock;
    s.lockPulse = performance.now();
    strings.push(s);
    setTimeout(() => {
      if (s.dying) return;
      const m = mid(s.a, s.b);
      pluckString(s, 0.5, 0.55, m.x, m.y);
    }, i * 55);
  });
  while (liveCount() > CFG.maxStrings) {
    const victim = liveStrings().find((x) => !x.locked) || liveStrings()[0];
    victim.dying = performance.now();
  }
  markStringsDirty();
  log(`load chord ${name}`, `${notes.length} strings${CFG.autoLock ? ' (locked)' : ''}`, null, CFG.autoLock ? 'lock' : 'good');
  toast(`Added ${name} (${notes.length} strings${CFG.autoLock ? ' · locked' : ''})`, 2100, CFG.autoLock ? 'lock' : 'good');
  updateHud();
}

// Spawn EVERY single note of the selected scale (e.g. Sa Re Ga Ma Pa Dha Ni Sȧ) evenly across the screen!
function loadFullScaleStrings(octaves = CFG.scaleOctaves, silent = false) {
  if (CFG.screenLock) return notifyScreenLocked('🔒 Screen locked — unlock (Q) to load scale strings');
  if (CFG.mode !== 'strings') { CFG.mode = 'strings'; store.set('mode', 'strings'); }
  sound.init();
  const notes = currentScaleNotes(octaves);
  // Replace existing scale strings (keep user's non-scale locked strings untouched only if few)
  for (let i = strings.length - 1; i >= 0; i--) {
    const s = strings[i];
    if (!s.dying && (s.fromScale || !s.locked)) s.dying = performance.now();
  }
  const top = crop.oy + crop.dh * 0.19;
  const bot = crop.oy + crop.dh * 0.80;
  const x0 = crop.ox + crop.dw * 0.14;
  const x1 = crop.ox + crop.dw * 0.86;
  const created = [];
  notes.forEach((midi, i) => {
    const frac = notes.length === 1 ? 0.5 : i / (notes.length - 1);
    const y = bot - (bot - top) * frac;
    // Slight taper from low Sa (widest) to high Sȧ (slightly shorter like a real harp/santoor!)
    const inset = frac * crop.dw * 0.08;
    const s = new Str({ x: x0 + inset, y }, { x: x1 - inset, y: y - 8 * S }, midi);
    s.fromScale = true;
    s.locked = true;
    s.lockPulse = performance.now();
    strings.push(s);
    created.push(s);
  });
  markStringsDirty();
  if (!silent) {
    created.forEach((s, i) => setTimeout(() => {
      if (s.dying) return;
      const m = mid(s.a, s.b);
      pluckString(s, 0.5, 0.5, m.x, m.y);
    }, i * 75));
    const sc = SCALES[scaleIdx];
    toast(`✨ Loaded ${notes.length} notes: ${sc.short} (${ROOT_NAMES[CFG.root]}) — press 1–${Math.min(9, notes.length)} or flick!`, 2800, 'good');
    log(`load scale ${sc.short}`, `${notes.length} locked strings`, null, 'good');
  }
  updateHud();
}

function strumStrings(dir = 'up') {
  const live = liveStrings().sort((p, q) => (q.a.y + q.b.y) - (p.a.y + p.b.y)); // low to high
  if (!live.length) return loadFullScaleStrings(CFG.scaleOctaves);
  sound.init();
  const seq = dir === 'down' ? [...live].reverse() : live;
  seq.forEach((s, i) => setTimeout(() => {
    if (s.dying) return;
    const m = mid(s.a, s.b);
    pluckString(s, 0.5, 0.65, m.x, m.y); stats.plucks++;
  }, i * 68));
}

function playAarohAvroh() {
  const notes = liveStrings().length >= 3
    ? liveStrings().sort((p, q) => p.midi - q.midi)
    : (() => { loadFullScaleStrings(CFG.scaleOctaves, true); return liveStrings().sort((p, q) => p.midi - q.midi); })();
  if (!notes.length) return;
  sound.init();
  const seq = [...notes, ...[...notes].reverse().slice(1)];
  toast(`🎵 Playing Aaroh–Avroh (${SCALES[scaleIdx].short} · Sa = ${ROOT_NAMES[CFG.root]})`, 2600, 'good');
  seq.forEach((s, i) => setTimeout(() => {
    if (s.dying) return;
    const m = mid(s.a, s.b);
    pluckString(s, 0.5, 0.64, m.x, m.y); stats.plucks++;
  }, i * 195));
}

function undoString() {
  if (CFG.screenLock) return notifyScreenLocked('🔒 Screen locked — cannot undo strings');
  for (let i = strings.length - 1; i >= 0; i--) {
    const s = strings[i];
    if (!s.dying && !s.locked) {
      s.dying = performance.now();
      markStringsDirty();
      toast(`Removed ${noteName(s.midi)}`);
      updateHud();
      return;
    }
  }
  if (liveCount() > 0) {
    liveStrings().forEach((s) => (s.lockPulse = performance.now()));
    toast('🔒 All strings are locked — press X or click a padlock to unlock', 2200, 'lock');
  }
}

function snapAll(force = false) {
  if (CFG.screenLock && !force) return notifyScreenLocked('🔒 Screen locked — cannot clear strings');
  const live = liveStrings().sort((p, q) => (p.a.y + p.b.y) - (q.a.y + q.b.y));
  if (!live.length) return;
  const targets = force ? live : live.filter((s) => !s.locked);
  const kept = live.length - targets.length;
  if (!targets.length) {
    live.forEach((s) => (s.lockPulse = performance.now()));
    log('clear blocked', `${kept} locked kept`, null, 'lock');
    toast(`🔒 Kept all ${kept} locked string${kept > 1 ? 's' : ''} — unlock with X to clear`, 2300, 'lock');
    return;
  }
  log('two fists', `snap ${targets.length} string${targets.length > 1 ? 's' : ''}`, null, 'warn');
  for (const h of hands) {
    if (h.drag && targets.includes(h.drag.s)) { h.drag = null; if (h.pinch) h.mode = 'spent'; }
  }
  targets.forEach((s, i) => setTimeout(() => {
    const m = mid(s.a, s.b);
    for (let k = 0; k <= 14; k++) { const t = k / 14; sparks(s.a.x + (s.b.x - s.a.x) * t, s.a.y + (s.b.y - s.a.y) * t, s.hue, 3, 1.3); }
    s.lastPluck = 0; pluckString(s, 0.5, 0.9, m.x, m.y);
    s.drag = 0; s.dying = performance.now();
    markStringsDirty(); updateHud();
  }, i * 50));
  flashes.push({ x: W / 2, y: H / 2, r: Math.max(W, H), life: 0.35, max: 0.35, hue: 0, full: true });
  if (kept > 0) toast(`Cleared ${targets.length} · 🔒 kept ${kept} locked`, 2200, 'lock');
}

// ---------------------------------------------------------------- lock badge geometry
function lockBadgePos(s) {
  const f = frameOf(s), c = mid(s.a, s.b);
  const r = 18 * S;
  const off = -28 * S;
  return { x: c.x + f.nx * off, y: c.y + f.ny * off, r };
}

// ---------------------------------------------------------------- hands
const TIPS = [4, 8, 12, 16, 20];
const CONN = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

function newHand(raw) {
  return { id: nextHandId++, pts: raw.map((p) => ({ ...p })), raw, fx: raw.map(() => new OneEuro()), fy: raw.map(() => new OneEuro()),
    pinch: false, mode: null, drag: null, pinchPt: { ...raw[8] }, gap: 1, trail: [], quietUntil: 0, prev: null, prevT: 0, frames: 0, fist: false, lastSeen: 0, logT: 0 };
}

function toCanvas(lm) {
  const x = CFG.mirror ? 1 - lm.x : lm.x;
  return { x: crop.ox + x * crop.dw, y: crop.oy + lm.y * crop.dh };
}

function handleHands(rawHands, nowMs) {
  const t = nowMs / 1000;
  const pairs = [];
  rawHands.forEach((r, i) => hands.forEach((h) => pairs.push({ i, h, d: dist(r[0], h.raw[0]) + dist(r[9], h.raw[9]) })));
  pairs.sort((p, q) => p.d - q.d);
  const usedR = new Set(), usedH = new Set(), assigned = [];
  for (const p of pairs) {
    if (usedR.has(p.i) || usedH.has(p.h) || p.d > 0.5 * crop.dw) continue;
    usedR.add(p.i); usedH.add(p.h); assigned.push([p.h, rawHands[p.i]]);
  }
  rawHands.forEach((r, i) => { if (!usedR.has(i)) { const h = newHand(r); hands.push(h); assigned.push([h, r]); log('new hand, 21 points', 'follow it', null, 'good'); } });

  for (const [h, raw] of assigned) {
    h.raw = raw; h.lastSeen = nowMs; h.frames++;
    h.pts = raw.map((p, k) => ({ x: h.fx[k].filter(p.x, t), y: h.fy[k].filter(p.y, t) }));
    gesture(h, nowMs);
  }
  hands = hands.filter((h) => {
    if (nowMs - h.lastSeen < (h.pinch ? 500 : 250)) return true;
    if (h.pinch) endPinch(h);
    log('hand left the picture', 'let it go', null, 'warn');
    return false;
  });
  // two free pinching hands make a string (only in Strings mode when Screen Lock is OFF)
  if (CFG.mode === 'strings') {
    if (!CFG.screenLock) {
      const free = hands.filter((h) => h.pinch && h.mode === 'create' && nowMs - h.lastSeen < 200);
      if (free.length >= 2 && dist(free[0].pinchPt, free[1].pinchPt) > 45 * G) pullString(free[0], free[1]);
      const fists = hands.filter((h) => h.fist && nowMs - h.lastSeen < 100);
      if (fists.length >= 2) {
        if (!bothFistSince) bothFistSince = nowMs;
        if (!snapLatch && nowMs - bothFistSince > 600) { snapLatch = true; snapAll(); }
      } else { bothFistSince = 0; snapLatch = false; }
    } else { bothFistSince = 0; snapLatch = false; }
  } else {
    bothFistSince = 0; snapLatch = false;
    checkPianoHands(nowMs);
  }
}

function gesture(h, nowMs) {
  const p = h.pts, wrist = p[0];
  const size = Math.max(dist(wrist, p[9]), 1.35 * dist(p[5], p[17])) || 1;
  h.gap = dist(p[4], p[8]) / size;
  h.fist = [8, 12, 16, 20].every((i) => dist(p[i], wrist) < dist(p[i - 3], wrist) * 1.08);
  h.pinchPt = mid(p[4], p[8]);

  if (CFG.mode === 'strings') {
    if (!h.pinch && h.gap < 0.3 && !h.fist && h.frames > 2) startPinch(h);
    else if (h.pinch && (h.gap > 0.48 || h.fist)) endPinch(h);
    if (h.pinch) movePinch(h, nowMs);
    else checkPlucks(h, nowMs);
  } else {
    // In Piano Mode track pinch state cleanly for 'pinch' key-press trigger (without creating strings)
    if (!h.pinch && h.gap < 0.31 && !h.fist && h.frames > 1) { h.pinch = true; h.mode = 'piano'; }
    else if (h.pinch && (h.gap > 0.46 || h.fist)) { h.pinch = false; h.mode = null; }
  }

  if (nowMs - h.logT > 520 + 90 * (h.id % 3)) {
    h.logT = nowMs;
    const n = (v, o, d) => clamp((v - o) / d, 0, 1).toFixed(3);
    log(`index tip ${n(p[8].x, crop.ox, crop.dw)}, ${n(p[8].y, crop.oy, crop.dh)}`, `gap ${h.gap.toFixed(2)}`);
  }
  h.prev = TIPS.map((i) => ({ x: p[i].x, y: p[i].y }));
  h.prevT = nowMs;
}

function findExprString(pt) {
  let best = null, bd = 34 * S;
  for (const s of strings) {
    if (s.dying || s.tooShort) continue;
    const f = frameOf(s), vx = pt.x - s.a.x, vy = pt.y - s.a.y;
    const proj = vx * f.ux + vy * f.uy, perp = Math.abs(vx * f.nx + vy * f.ny);
    const u = proj / f.L;
    // middle zone (avoid grabbing endpoints)
    if (u > 0.12 && u < 0.88 && perp < bd) { bd = perp; best = { s, u }; }
  }
  return best;
}

let lastLockToast = 0;
function startPinch(h) {
  h.pinch = true; h.trail = [];
  // Pinching the MIDDLE of a string enters expressive Vibrato / Bend / Hammer mode (works even when locked!)
  const exprHit = findExprString(h.pinchPt);
  if (exprHit) {
    h.mode = 'expr'; h.expr = exprHit.s; h.exprPrev = { ...h.pinchPt }; h.exprT = performance.now();
    exprHit.s.lastDir = 0;
    const nowMs = performance.now();
    if (nowMs - exprHit.s.lastPluck > 400) {
      pluckString(exprHit.s, exprHit.u, 0.7, h.pinchPt.x, h.pinchPt.y); stats.plucks++;
    }
    log('hand grab', `vibrato ${displayNote(exprHit.s.midi)}`, exprHit.s.hue, 'pinch');
    return;
  }
  if (CFG.screenLock) {
    h.mode = 'spent';
    notifyScreenLocked('🔒 Screen locked — pinching won’t add or move strings');
    return;
  }
  log(`fingers touch, gap ${h.gap.toFixed(2)}`, 'pinch', null, 'pinch');
  // grab an UNLOCKED string end if close
  let best = null, bd = 80 * G, blockedLocked = null;
  for (const s of strings) {
    if (s.dying) continue;
    for (const end of ['a', 'b']) {
      if (hands.some((o) => o.drag && o.drag.s === s && o.drag.end === end)) continue;
      const d = dist(s[end], h.pinchPt);
      if (d < bd) {
        if (s.locked) blockedLocked = s;
        else { bd = d; best = { s, end }; }
      }
    }
  }
  if (best) {
    h.mode = 'drag'; h.drag = best; best.s.drag++;
    sparks(h.pinchPt.x, h.pinchPt.y, best.s.hue, 6, 0.4);
  } else {
    if (blockedLocked) {
      blockedLocked.lockPulse = performance.now();
      const now = performance.now();
      if (now - lastLockToast > 2200) {
        lastLockToast = now;
        toast(`🔒 ${noteName(blockedLocked.midi)} is locked — press X or click padlock to unlock`, 1800, 'lock');
      }
    }
    h.mode = 'create';
    sparks(h.pinchPt.x, h.pinchPt.y, 0, 4, 0.3);
  }
}

function movePinch(h, nowMs) {
  if (h.gap < 0.36 || !h.trail.length) { h.trail.push({ t: nowMs, x: h.pinchPt.x, y: h.pinchPt.y }); if (h.trail.length > 6) h.trail.shift(); }
  if (h.mode === 'expr' && h.expr && !h.expr.dying) {
    const dt = Math.max(0.008, (nowMs - (h.exprT || nowMs)) / 1000);
    applyStringExpr(h.expr, h.pinchPt, h.exprPrev || h.pinchPt, dt, nowMs, 'hand');
    h.exprPrev = { ...h.pinchPt }; h.exprT = nowMs;
    return;
  }
  if (h.mode !== 'drag' || !h.drag) return;
  const { s, end } = h.drag;
  if (s.locked) return;
  s[end] = { ...h.pinchPt };
  s.fixedMidi = false;
  if (s.retune()) {
    const ringing = s.voice && nowMs / 1000 - s.t0 < s.tau;
    if (ringing) sound.bend(s, s.freq);
    else if (!s.tooShort && nowMs - s.lastPluck > 110) { const m = mid(s.a, s.b); pluckString(s, 0.5, 0.12, m.x, m.y, true); }
  }
}

function endPinch(h) {
  const nowMs = performance.now();
  if (h.mode === 'drag' && h.drag) {
    const { s, end } = h.drag, last = h.trail[h.trail.length - 1];
    if (last && !s.locked) s[end] = { x: last.x, y: last.y };
    s.drag = Math.max(0, s.drag - 1);
    if (!s.locked) s.retune();
    s.labelT = nowMs;
    if (s.voice) sound.bend(s, s.freq);
    if (s.tooShort) {
      if (!s.drag && !s.locked) { s.dying = nowMs; markStringsDirty(); }
    } else if (!s.dying) {
      const px = Math.round(s.len / crop.dw * 1280);
      const live = liveStrings();
      const idx = live.indexOf(s) + 1;
      if (s.fresh) {
        const m = mid(s.a, s.b);
        pluckString(s, 0.5, 0.42, m.x, m.y);
        s.fresh = false;
      }
      // Auto-lock once BOTH ends are released
      if (CFG.autoLock && s.drag === 0 && !s.locked) {
        s.locked = true; s.lockPulse = nowMs;
        markStringsDirty();
        log(`let go, ${px} px`, `string ${idx} ${noteName(s.midi)} locked`, s.hue, 'lock');
        toast(`🔒 Locked ${noteName(s.midi)} (click padlock or X to unlock)`, 1800, 'lock');
      } else {
        log(`let go, ${px} px`, `string ${idx} is ${noteName(s.midi)}`, null, 'pinch');
      }
      updateHud();
    }
  }
  h.pinch = false; h.mode = null; h.drag = null; h.expr = null; h.exprPrev = null;
  h.quietUntil = nowMs + 130;
}

// Trigger expressive Vibrato / Bend / Hammer-on from mouse OR webcam hand moving on a string!
function applyStringExpr(s, pt, prevPt, dt, nowMs, source = 'mouse') {
  if (s.dying || s.tooShort) return;
  const f = frameOf(s);
  const dx = pt.x - prevPt.x, dy = pt.y - prevPt.y;
  const move = Math.hypot(dx, dy);
  if (move < 1.2) return;
  const vx = dx / dt, vy = dy / dt;
  const speedAlong = vx * f.ux + vy * f.uy;
  const speedPerp = vx * f.nx + vy * f.ny;
  const proj = (pt.x - s.a.x) * f.ux + (pt.y - s.a.y) * f.uy;
  const perp = (pt.x - s.a.x) * f.nx + (pt.y - s.a.y) * f.ny;
  const u = clamp(proj / f.L, 0.05, 0.95);

  // 1) Vibrato from wiggling/oscillating here & there along or across the string
  const wiggleSpeed = Math.hypot(speedAlong, speedPerp);
  const vig = clamp((wiggleSpeed - 65 * G) / (900 * G), 0, 1);
  s.vibAmt = clamp(Math.max(s.vibAmt, vig * 0.95), 0, 1);
  s.lastExprT = nowMs;
  s.labelT = nowMs;

  // 2) Pitch bend / meend from pulling slightly up/down perpendicular to the string (±2 semitones)
  s.targetBend = clamp(perp / (78 * S), -2.0, 2.0);

  // 3) Hammer-on when reversing direction quickly or flicking along the string while it's ringing!
  const dir = Math.sign(speedAlong);
  const reversed = dir !== 0 && s.lastDir !== 0 && dir !== s.lastDir;
  if (dir !== 0) s.lastDir = dir;
  const hammerCooldown = source === 'mouse' ? 150 : 210;
  const hammerThreshold = source === 'mouse' ? 520 * G : 620 * G;
  if ((reversed && wiggleSpeed > hammerThreshold * 0.55) || Math.abs(speedAlong) > hammerThreshold) {
    if (nowMs - s.hammerAt > hammerCooldown) {
      s.hammerAt = nowMs;
      const hop = s.targetBend > 0.35 ? 2 : s.targetBend < -0.35 ? -2 : (u > 0.5 ? 2 : 1);
      s.bendSemi = clamp(hop * 0.65, -2, 2);
      s.amp = Math.min(Math.max(s.amp, 22 * S), s.len * 0.18);
      s.t0 = nowMs / 1000; s.p = u;
      sound.init();
      sound.hammer(s, clamp(0.45 + vig * 0.45, 0.4, 0.95), pt.x, hop);
      sparks(pt.x, pt.y, s.hue, 9, 0.55);
      flashes.push({ x: pt.x, y: pt.y, r: 34 * S, life: 0.18, max: 0.18, hue: s.hue });
      log(`${source} hammer`, `${displayNote(s.midi)} ${hop > 0 ? '+' : ''}${hop}st`, s.hue, 'play');
    }
  } else if (Math.random() < 0.35 * vig) {
    // subtle expressive trail sparks while vibrating
    sparks(pt.x, pt.y, s.hue, 1, 0.25);
  }
}

function updateStringExpr(nowMs, dt) {
  const t = nowMs / 1000;
  for (const s of strings) {
    if (s.dying) continue;
    const active = nowMs - s.lastExprT < 160;
    if (!active) {
      s.vibAmt = Math.max(0, s.vibAmt - dt * 2.6);
      s.targetBend *= Math.max(0, 1 - dt * 6.5);
    }
    // smooth live pitch bend towards target
    s.bendSemi += (s.targetBend - s.bendSemi) * Math.min(1, dt * 14);
    if (s.voice && (s.vibAmt > 0.02 || Math.abs(s.bendSemi) > 0.015)) {
      const vibWave = s.vibAmt * 0.42 * Math.sin(2 * Math.PI * 5.8 * t);
      const totalSemi = s.bendSemi + vibWave;
      const liveFreq = s.freq * Math.pow(2, totalSemi / 12);
      sound.bend(s, liveFreq);
    }
  }
}

function checkPlucks(h, nowMs) {
  if (!h.prev || nowMs - h.prevT > 160 || h.frames < 3 || nowMs < h.quietUntil || h.fist) return;
  const dt = Math.max(0.008, (nowMs - h.prevT) / 1000), wrist = h.pts[0];
  TIPS.forEach((tip, k) => {
    if (tip !== 4 && dist(h.pts[tip], wrist) < dist(h.pts[tip - 2], wrist)) return;
    const p0 = h.prev[k], p1 = h.pts[tip], move = dist(p0, p1);
    if (move < 2 || move > 0.35 * crop.dw) return;
    for (const s of strings) {
      if (s.dying || s.tooShort) continue;
      // Check vibrato / hammer when index finger hovers & wiggles right on a ringing string!
      if (tip === 8) {
        const f = frameOf(s), vx = p1.x - s.a.x, vy = p1.y - s.a.y;
        const proj = vx * f.ux + vy * f.uy, perp = Math.abs(vx * f.nx + vy * f.ny);
        const ringing = nowMs - s.lastPluck < 2400 || nowMs - s.hammerAt < 1200;
        if (ringing && proj >= 0 && proj <= f.L && perp < 40 * S && nowMs - s.lastPluck > 90) {
          applyStringExpr(s, p1, p0, dt, nowMs, 'hand');
        }
      }
      const u = segCross(p0, p1, s.a, s.b);
      if (u < 0) continue;
      const speed = move / dt, vel = clamp((speed - 120 * G) / (1700 * G), 0.2, 1);
      const x = s.a.x + (s.b.x - s.a.x) * u, y = s.a.y + (s.b.y - s.a.y) * u;
      if (pluckString(s, u, vel, x, y)) { log(`flick ${Math.round(speed / crop.dw * 1280)} px/s`, `play ${noteName(s.midi)}`, s.hue, 'play'); stats.plucks++; }
    }
  });
}

// ---------------------------------------------------------------- piano keyboard (all 12 chromatic notes × multiple octaves)
const PIANO_WHITE_PC = [0, 2, 4, 5, 7, 9, 11];
const PIANO_BLACK_AFTER = { 0: 1, 2: 3, 5: 6, 7: 8, 9: 10 }; // semitone offset after white key
const NOTE_LABELS_SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const pianoNoteName = (m) => NOTE_LABELS_SHARP[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

// Computer keyboard map (relative semitones from C of CFG.pianoOct)
const KB_MAP = {
  // Lower octave (12 notes: C..B)
  z: 0, s: 1, x: 2, d: 3, c: 4, v: 5, g: 6, b: 7, h: 8, n: 9, j: 10, m: 11,
  // Upper octave (12 notes: C..B + top C)
  q: 12, '2': 13, w: 14, '3': 15, e: 16, r: 17, '5': 18, t: 19, '6': 20, y: 21, '7': 22, u: 23, i: 24,
  '9': 25, o: 26, '0': 27, p: 28,
};
const KB_LABEL_BY_OFFSET = Object.fromEntries(Object.entries(KB_MAP).map(([k, off]) => [off, k.toUpperCase()]));

const activePianoKeys = new Map();     // midi -> Set<sourceId>
const hoveredPianoKeys = new Map();    // midi -> Set<sourceId>
const pianoFlash = new Map();          // midi -> timestampMs
const handKeyState = new Map();        // srcId -> midi (currently sounding)
const handHoverState = new Map();      // srcId -> { midi, since, cooldownUntil }
const handAimCursors = [];             // [{ x, y, midi, pressing, pinchGap }]
const pointerKeyState = new Map();     // pointerId -> midi
const kbKeyState = new Map();          // key -> midi
let pianoLayout = { keys: [], white: [], black: [], x: 0, y: 0, w: 0, h: 0 };

function computePianoLayout() {
  const startMidi = (CFG.pianoOct + 1) * 12; // C3 = 48, C4 = 60
  const octs = CFG.pianoOctaves;
  const totalWhite = octs * 7 + 1;           // include top C
  const padX = Math.max(24 * S, W * 0.045);
  const w = Math.min(W - padX * 2, Math.max(crop.dw * 0.9, 680));
  const h = clamp(H * (W > H ? 0.25 : 0.2), 185, 270);
  const x = (W - w) / 2;
  const y = Math.min(H, crop.oy + crop.dh) - h - (W > H ? 84 : 96);
  const ww = w / totalWhite;
  const bw = ww * 0.6;
  const bh = h * 0.58;
  const white = [], black = [];
  for (let i = 0; i < totalWhite; i++) {
    const oct = Math.floor(i / 7), step = i % 7;
    const midi = startMidi + oct * 12 + PIANO_WHITE_PC[step];
    if (midi > 108) break;
    const kx = x + i * ww;
    const wk = { midi, x: kx, y, w: ww, h, isBlack: false, offset: midi - startMidi, pc: midi % 12 };
    white.push(wk);
    const bOff = PIANO_BLACK_AFTER[PIANO_WHITE_PC[step]];
    if (bOff !== undefined && i < totalWhite - 1 && midi + 1 <= 108) {
      black.push({ midi: midi + 1, x: kx + ww - bw / 2, y, w: bw, h: bh, isBlack: true, offset: midi + 1 - startMidi, pc: (midi + 1) % 12 });
    }
  }
  pianoLayout = { keys: [...white, ...black], white, black, x, y, w, h, startMidi, endMidi: startMidi + octs * 12 };
}

function pianoKeyAt(pt, margin = 0) {
  // Check black keys first (they sit on top of white keys)
  for (const k of pianoLayout.black) {
    if (pt.x >= k.x + margin && pt.x <= k.x + k.w - margin && pt.y >= k.y && pt.y <= k.y + k.h - margin) return k;
  }
  for (const k of pianoLayout.white) {
    if (pt.x >= k.x + margin && pt.x <= k.x + k.w - margin && pt.y >= k.y && pt.y <= k.y + k.h) return k;
  }
  return null;
}

function pressPianoKey(midi, sourceId, vel = 0.78, label = '') {
  if (midi == null) return;
  let set = activePianoKeys.get(midi);
  if (!set) { set = new Set(); activePianoKeys.set(midi, set); }
  const firstPress = set.size === 0;
  set.add(sourceId);
  if (firstPress) {
    sound.init();
    const k = pianoLayout.keys.find((x) => x.midi === midi);
    const px = k ? k.x + k.w / 2 : W / 2;
    const py = k ? k.y + (k.isBlack ? k.h * 0.65 : k.h * 0.5) : H * 0.75;
    sound.noteOn(midi, vel, px, `p:${midi}`);
    looper.recordNote(midi, vel, px);
    pianoFlash.set(midi, performance.now());
    const hue = hueOf(midi);
    sparks(px, k ? k.y + 8 * S : py, hue, 10, 0.55 + vel * 0.35);
    flashes.push({ x: px, y: py, r: 52 * S, life: 0.22, max: 0.22, hue });
    stats.plucks++;
    log(label || `${PRESETS[sound.preset]} key`, `play ${pianoNoteName(midi)}`, hue, 'play');
  }
}

function releasePianoKey(midi, sourceId) {
  if (midi == null) return;
  const set = activePianoKeys.get(midi);
  if (!set) return;
  set.delete(sourceId);
  if (set.size === 0) {
    activePianoKeys.delete(midi);
    sound.noteOff(`p:${midi}`);
  }
}

function releaseAllPianoKeys() {
  for (const [midi] of activePianoKeys) sound.noteOff(`p:${midi}`, true);
  activePianoKeys.clear(); hoveredPianoKeys.clear();
  handKeyState.clear(); handHoverState.clear(); handAimCursors.length = 0;
  pointerKeyState.clear(); kbKeyState.clear();
}

function setHoverKey(midi, srcId) {
  let set = hoveredPianoKeys.get(midi);
  if (!set) { set = new Set(); hoveredPianoKeys.set(midi, set); }
  set.add(srcId);
}

function checkPianoHands(nowMs) {
  hoveredPianoKeys.clear();
  handAimCursors.length = 0;
  const seenSrc = new Set();
  const mode = CFG.pianoHandMode;
  const tipsToCheck = mode === 'multi' ? TIPS : [8];   // default modes use ONLY index fingertip (no accidental 5-key blasts!)

  for (const h of hands) {
    if (nowMs - h.lastSeen > 120 || h.fist) continue;
    tipsToCheck.forEach((tip) => {
      const kIdx = TIPS.indexOf(tip);
      // In multi mode ignore curled fingers except thumb
      if (mode === 'multi' && tip !== 4 && dist(h.pts[tip], h.pts[0]) < dist(h.pts[tip - 2], h.pts[0])) return;
      const srcId = `h:${h.id}:${tip}`;
      seenSrc.add(srcId);

      // In pinch mode, aim with the midpoint of thumb+index when pinching, else index tip
      const pt = (mode === 'pinch' && h.pinch) ? h.pinchPt : h.pts[tip];
      const rawHit = pianoKeyAt(pt, 0);
      const innerHit = pianoKeyAt(pt, mode === 'multi' ? 5 : 4);
      const prevMidi = handKeyState.get(srcId);

      let st = handHoverState.get(srcId);
      if (!st) { st = { midi: null, since: 0, cooldownUntil: 0, tapReleaseAt: 0, lockedMidi: null }; handHoverState.set(srcId, st); }

      if (rawHit) setHoverKey(rawHit.midi, srcId);

      if (mode === 'pinch') {
        // BEST / CLEANEST MODE: hover silently to aim, pinch thumb+index to press ONE exact key!
        if (h.pinch) {
          if (prevMidi === undefined && rawHit && nowMs >= st.cooldownUntil) {
            handKeyState.set(srcId, rawHit.midi);
            st.lockedMidi = rawHit.midi;
            st.cooldownUntil = nowMs + 90;
            pressPianoKey(rawHit.midi, srcId, 0.82, 'pinch key');
          }
          // keep holding the original pressed key until fingers open (no sliding onto neighbors!)
        } else if (prevMidi !== undefined) {
          releasePianoKey(prevMidi, srcId);
          handKeyState.delete(srcId);
          st.lockedMidi = null;
          st.cooldownUntil = nowMs + 70;
        }
        handAimCursors.push({ x: pt.x, y: pt.y, midi: prevMidi ?? (rawHit && rawHit.midi), pressing: prevMidi !== undefined, gap: h.gap, isPinchMode: true });
      } else if (mode === 'tap') {
        // Index flick DOWN strikes the hovered key once cleanly
        if (prevMidi !== undefined && nowMs >= st.tapReleaseAt) {
          releasePianoKey(prevMidi, srcId);
          handKeyState.delete(srcId);
        }
        if (rawHit && h.prev && nowMs - h.prevT < 140 && nowMs >= st.cooldownUntil) {
          const dt = Math.max(0.012, (nowMs - h.prevT) / 1000);
          const vy = (pt.y - h.prev[kIdx].y) / dt;
          if (vy > 480 * G) {
            if (prevMidi !== undefined) releasePianoKey(prevMidi, srcId);
            const vel = clamp(0.45 + (vy - 480 * G) / (1500 * G), 0.45, 1);
            handKeyState.set(srcId, rawHit.midi);
            st.cooldownUntil = nowMs + 200;
            st.tapReleaseAt = nowMs + 280;
            pressPianoKey(rawHit.midi, srcId, vel, 'tap key');
          }
        }
        handAimCursors.push({ x: pt.x, y: pt.y, midi: rawHit && rawHit.midi, pressing: prevMidi !== undefined, gap: h.gap, isPinchMode: false });
      } else {
        // 'hover' (single index) or 'multi' (all 5): dwell settle + inner-key hysteresis + cooldown
        const dwellMs = mode === 'multi' ? 85 : 65;
        const target = prevMidi !== undefined ? (innerHit || rawHit) : innerHit;
        if (!rawHit) {
          st.midi = null; st.since = 0;
          if (prevMidi !== undefined) { releasePianoKey(prevMidi, srcId); handKeyState.delete(srcId); }
        } else if (target) {
          if (st.midi !== target.midi) { st.midi = target.midi; st.since = nowMs; }
          if (target.midi !== prevMidi && nowMs - st.since >= dwellMs && nowMs >= st.cooldownUntil) {
            if (prevMidi !== undefined) releasePianoKey(prevMidi, srcId);
            handKeyState.set(srcId, target.midi);
            st.cooldownUntil = nowMs + (mode === 'multi' ? 140 : 110);
            pressPianoKey(target.midi, srcId, 0.72, mode === 'multi' ? 'finger key' : 'index key');
          }
        }
        handAimCursors.push({ x: pt.x, y: pt.y, midi: prevMidi ?? (rawHit && rawHit.midi), pressing: prevMidi !== undefined, gap: h.gap, isPinchMode: false });
      }
    });
  }

  // release keys whose finger disappeared
  for (const [srcId, midi] of [...handKeyState.entries()]) {
    if (!seenSrc.has(srcId)) { releasePianoKey(midi, srcId); handKeyState.delete(srcId); }
  }
  for (const srcId of [...handHoverState.keys()]) {
    if (!seenSrc.has(srcId)) handHoverState.delete(srcId);
  }
}

function drawPianoCursors() {
  for (const c of handAimCursors) {
    if (c.midi == null && !c.isPinchMode) continue;
    const hue = c.midi != null ? hueOf(c.midi) : 200;
    const nearPinch = c.isPinchMode && c.gap < 0.48;
    const r = c.pressing ? 16 * S : nearPinch ? 19 * S : 22 * S;
    ctx.save();
    ctx.strokeStyle = c.pressing ? '#ffd166' : (c.midi != null ? `hsla(${hue},95%,80%,0.95)` : 'rgba(255,255,255,0.65)');
    ctx.lineWidth = (c.pressing ? 3.5 : 2.4) * S;
    ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = c.pressing ? '#ffd166' : '#fff';
    ctx.beginPath(); ctx.arc(c.x, c.y, 4.5 * S, 0, Math.PI * 2); ctx.fill();
    if (c.midi != null) {
      const txt = pianoNoteName(c.midi);
      ctx.font = `800 ${15 * S}px ui-monospace, Menlo, monospace`;
      const tw = ctx.measureText(txt).width + 14 * S;
      const bx = c.x, by = c.y - r - 18 * S;
      ctx.fillStyle = c.pressing ? 'rgba(255,209,102,0.95)' : 'rgba(10,11,20,0.85)';
      ctx.strokeStyle = c.pressing ? '#fff' : `hsla(${hue},95%,74%,0.85)`;
      ctx.lineWidth = 1.5 * S;
      roundRect(bx - tw / 2, by - 12 * S, tw, 24 * S, 12 * S);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = c.pressing ? '#1d1400' : '#fff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, bx, by + 0.5 * S);
    }
    ctx.restore();
  }
}

function drawPiano(nowMs) {
  const { white, black, x, y, w, h } = pianoLayout;
  if (!white.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  // Sleek translucent glass deck so you can see your hands clearly through/around it!
  const pad = 10 * S;
  roundRect(x - pad, y - pad - 18 * S, w + pad * 2, h + pad * 2 + 18 * S, 18 * S);
  ctx.fillStyle = 'rgba(8,10,20,0.52)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.5 * S;
  ctx.stroke();

  // subtle felt strip & instrument header inside piano deck
  ctx.fillStyle = 'rgba(255,93,108,0.62)';
  ctx.fillRect(x, y - 4 * S, w, 3.5 * S);
  ctx.font = `700 ${11.5 * S}px ui-monospace, "SF Mono", Menlo, monospace`;
  ctx.fillStyle = 'rgba(245,247,255,0.82)';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const hLabel = { pinch: 'PINCH TO PRESS', tap: 'FLICK DOWN', hover: 'INDEX HOVER', multi: 'ALL 5 FINGERS' }[CFG.pianoHandMode];
  ctx.fillText(`${PRESETS[sound.preset].toUpperCase()} · ${pianoNoteName(pianoLayout.startMidi)} – ${pianoNoteName(pianoLayout.endMidi)} · ${hLabel}`, x + 6 * S, y - 14 * S);
  ctx.textAlign = 'right';
  ctx.fillStyle = CFG.sustain ? '#ffd166' : 'rgba(245,247,255,0.62)';
  ctx.fillText(CFG.sustain ? 'SUSTAIN ON' : `${CFG.pianoOctaves} OCT · 12 NOTES`, x + w - 6 * S, y - 14 * S);

  // White keys (frosted translucent glass so webcam hands show through!)
  for (const k of white) {
    const active = activePianoKeys.has(k.midi);
    const hovered = hoveredPianoKeys.has(k.midi);
    const fl = pianoFlash.get(k.midi) || 0;
    const fAmt = fl ? clamp(1 - (nowMs - fl) / 420, 0, 1) : 0;
    const hue = hueOf(k.midi);
    const pressY = active ? 3 * S : 0;
    roundRect(k.x + 1.4, k.y + pressY, k.w - 2.8, k.h - pressY, 7 * S);
    if (active || fAmt > 0.08) {
      const g = ctx.createLinearGradient(0, k.y, 0, k.y + k.h);
      g.addColorStop(0, `hsla(${hue},95%,86%,${active ? 0.92 : 0.72})`);
      g.addColorStop(1, `hsla(${hue},92%,62%,${active ? 0.88 : 0.56})`);
      ctx.fillStyle = g;
    } else if (hovered) {
      const g = ctx.createLinearGradient(0, k.y, 0, k.y + k.h);
      g.addColorStop(0, `hsla(${hue},85%,88%,0.54)`);
      g.addColorStop(1, `hsla(${hue},80%,72%,0.42)`);
      ctx.fillStyle = g;
    } else {
      const g = ctx.createLinearGradient(0, k.y, 0, k.y + k.h);
      g.addColorStop(0, 'rgba(255,255,255,0.28)');
      g.addColorStop(0.85, 'rgba(235,240,255,0.34)');
      g.addColorStop(1, 'rgba(210,220,245,0.44)');
      ctx.fillStyle = g;
    }
    ctx.fill();
    ctx.strokeStyle = active ? `hsla(${hue},100%,88%,1)` : hovered ? `hsla(${hue},95%,78%,0.95)` : 'rgba(255,255,255,0.38)';
    ctx.lineWidth = (active || hovered) ? 2.4 : 1.1;
    ctx.stroke();

    if (CFG.keyHints && inScale(k.midi)) {
      ctx.fillStyle = active ? 'rgba(10,10,18,0.8)' : `hsla(${hue},95%,72%,0.95)`;
      ctx.beginPath(); ctx.arc(k.x + k.w / 2, k.y + k.h - 40 * S, 4 * S, 0, Math.PI * 2); ctx.fill();
    }
    if (CFG.noteLabels) {
      const isC = k.pc === CFG.root;
      ctx.font = `${isC ? 800 : 700} ${clamp(k.w * 0.25, 9.5, 13.5)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = active ? '#0b0c14' : (isC ? '#ffe5a3' : 'rgba(255,255,255,0.92)');
      ctx.fillText(CFG.labelMode === 'abc' ? (k.pc === 0 ? pianoNoteName(k.midi) : NOTE_LABELS_SHARP[k.pc]) : swaraOf(k.midi, true), k.x + k.w / 2, k.y + k.h - 24 * S);
    }
    if (CFG.keyHints && CFG.kbPlay && KB_LABEL_BY_OFFSET[k.offset]) {
      ctx.font = `700 ${clamp(k.w * 0.23, 9, 11.5)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = active ? 'rgba(0,0,0,0.72)' : 'rgba(255,255,255,0.68)';
      ctx.fillText(KB_LABEL_BY_OFFSET[k.offset], k.x + k.w / 2, k.y + k.h - 10 * S);
    }
  }

  // Black keys (smoked glass ebony on top)
  for (const k of black) {
    const active = activePianoKeys.has(k.midi);
    const hovered = hoveredPianoKeys.has(k.midi);
    const fl = pianoFlash.get(k.midi) || 0;
    const fAmt = fl ? clamp(1 - (nowMs - fl) / 420, 0, 1) : 0;
    const hue = hueOf(k.midi);
    const pressY = active ? 3 * S : 0;
    roundRect(k.x, k.y + pressY, k.w, k.h - pressY, 5.5 * S);
    if (active || fAmt > 0.08) {
      const g = ctx.createLinearGradient(0, k.y, 0, k.y + k.h);
      g.addColorStop(0, `hsla(${hue},92%,64%,0.95)`);
      g.addColorStop(1, `hsla(${hue},88%,42%,0.92)`);
      ctx.fillStyle = g;
    } else if (hovered) {
      ctx.fillStyle = `hsla(${hue},70%,32%,0.88)`;
    } else {
      const g = ctx.createLinearGradient(0, k.y, 0, k.y + k.h);
      g.addColorStop(0, 'rgba(26,28,44,0.82)');
      g.addColorStop(0.75, 'rgba(12,13,24,0.86)');
      g.addColorStop(1, 'rgba(8,9,16,0.9)');
      ctx.fillStyle = g;
    }
    ctx.fill();
    ctx.strokeStyle = active ? `hsla(${hue},100%,88%,1)` : hovered ? `hsla(${hue},95%,78%,0.95)` : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = (active || hovered) ? 2.2 : 1;
    ctx.stroke();

    if (CFG.keyHints && inScale(k.midi)) {
      ctx.fillStyle = active ? '#fff' : `hsla(${hue},95%,74%,0.92)`;
      ctx.beginPath(); ctx.arc(k.x + k.w / 2, k.y + k.h - 30 * S, 3 * S, 0, Math.PI * 2); ctx.fill();
    }
    if (CFG.noteLabels && k.w >= 20) {
      ctx.font = `700 ${clamp(k.w * 0.3, 8.5, 11)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.fillText(NOTE_LABELS_SHARP[k.pc], k.x + k.w / 2, k.y + k.h - 18 * S);
    }
    if (CFG.keyHints && CFG.kbPlay && KB_LABEL_BY_OFFSET[k.offset] && k.w >= 18) {
      ctx.font = `700 ${clamp(k.w * 0.27, 8, 10)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = active ? 'rgba(255,255,255,0.95)' : 'rgba(200,210,235,0.72)';
      ctx.fillText(KB_LABEL_BY_OFFSET[k.offset], k.x + k.w / 2, k.y + k.h - 7.5 * S);
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- mouse / touch strumming & padlock click
function canvasPt(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
}
function findLockBadgeAt(pt) {
  for (let i = strings.length - 1; i >= 0; i--) {
    const s = strings[i];
    if (s.dying || s.tooShort) continue;
    const b = lockBadgePos(s);
    if (dist(pt, b) <= b.r * 1.35) return s;
  }
  return null;
}
const touchMap = new Map(); // pointerId -> { prev, prevT, modStr }
canvas.addEventListener('pointerdown', (e) => {
  if (!started) return;
  sound.init();
  const pt = canvasPt(e);
  if (CFG.mode === 'piano') {
    const key = pianoKeyAt(pt);
    if (key) {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      pointerKeyState.set(e.pointerId, key.midi);
      pressPianoKey(key.midi, `ptr:${e.pointerId}`, 0.82, 'key click');
      return;
    }
  }
  const hit = CFG.mode === 'strings' ? findLockBadgeAt(pt) : null;
  if (hit) { setStringLocked(hit, !hit.locked); return; }
  const nowMs = performance.now();
  const st = { prev: pt, prevT: nowMs, modStr: null };
  touchMap.set(e.pointerId, st);
  pointer.down = true; pointer.prev = pt; pointer.prevT = nowMs; pointer.modStr = null;
  if (CFG.mode === 'strings') {
    let closest = null, bestD = (e.pointerType === 'touch' ? 44 : 32) * S;
    for (const s of strings) {
      if (s.dying || s.tooShort) continue;
      const f = frameOf(s), vx = pt.x - s.a.x, vy = pt.y - s.a.y;
      const proj = vx * f.ux + vy * f.uy, perp = Math.abs(vx * f.nx + vy * f.ny);
      if (proj >= 0 && proj <= f.L && perp < bestD) { bestD = perp; closest = { s, proj, f }; }
    }
    if (closest) {
      const { s, proj, f } = closest;
      st.modStr = s; pointer.modStr = s;
      s.lastDir = 0;
      if (pluckString(s, proj / f.L, 0.72, pt.x, pt.y)) { log(e.pointerType === 'touch' ? 'touch pluck' : 'click strum', `play ${displayNote(s.midi)}`, s.hue, 'play'); stats.plucks++; }
    }
  }
});
canvas.addEventListener('pointermove', (e) => {
  const pt = canvasPt(e);
  pointer.x = pt.x; pointer.y = pt.y;
  if (CFG.mode === 'piano') {
    const overKey = pianoKeyAt(pt);
    canvas.style.cursor = overKey ? 'pointer' : 'default';
    if (pointerKeyState.has(e.pointerId)) {
      const prevMidi = pointerKeyState.get(e.pointerId);
      if (overKey && overKey.midi !== prevMidi) {
        releasePianoKey(prevMidi, `ptr:${e.pointerId}`);
        pointerKeyState.set(e.pointerId, overKey.midi);
        pressPianoKey(overKey.midi, `ptr:${e.pointerId}`, 0.76, 'glissando');
      } else if (!overKey) {
        releasePianoKey(prevMidi, `ptr:${e.pointerId}`);
        pointerKeyState.set(e.pointerId, null);
      }
      return;
    }
    return;
  }
  const hit = findLockBadgeAt(pt);
  hoveredLockId = hit ? hit.id : null;
  const st = touchMap.get(e.pointerId);
  canvas.style.cursor = hit ? 'pointer' : (st && st.modStr ? 'ew-resize' : (st ? 'grabbing' : 'default'));
  if (!st || !st.prev || !started) return;
  const nowMs = performance.now(), dt = Math.max(0.008, (nowMs - st.prevT) / 1000);
  const move = dist(st.prev, pt);
  if (st.modStr && !st.modStr.dying) {
    const s = st.modStr, f = frameOf(s);
    const perp = Math.abs((pt.x - s.a.x) * f.nx + (pt.y - s.a.y) * f.ny);
    if (perp < 130 * S) {
      applyStringExpr(s, pt, st.prev, dt, nowMs, e.pointerType === 'touch' ? 'touch' : 'mouse');
      st.prev = pt; st.prevT = nowMs;
      return;
    }
    st.modStr = null;
  }
  if (move >= 2) {
    for (const s of strings) {
      if (s.dying || s.tooShort) continue;
      const u = segCross(st.prev, pt, s.a, s.b);
      if (u < 0) continue;
      const speed = move / dt, vel = clamp((speed - 100 * G) / (1600 * G), 0.25, 1);
      const x = s.a.x + (s.b.x - s.a.x) * u, y = s.a.y + (s.b.y - s.a.y) * u;
      if (pluckString(s, u, vel, x, y)) { log(e.pointerType === 'touch' ? 'touch strum' : 'mouse strum', `play ${displayNote(s.midi)}`, s.hue, 'play'); stats.plucks++; }
    }
  }
  st.prev = pt; st.prevT = nowMs;
});
function releasePointer(e) {
  if (pointerKeyState.has(e.pointerId)) {
    const midi = pointerKeyState.get(e.pointerId);
    if (midi != null) releasePianoKey(midi, `ptr:${e.pointerId}`);
    pointerKeyState.delete(e.pointerId);
  }
  touchMap.delete(e.pointerId);
  if (touchMap.size === 0) { pointer.down = false; pointer.prev = null; pointer.modStr = null; }
}
addEventListener('pointerup', releasePointer);
addEventListener('pointercancel', releasePointer);

// ---------------------------------------------------------------- rendering
let vignette = null;
function buildVignette() {
  vignette = document.createElement('canvas'); vignette.width = W; vignette.height = H;
  const v = vignette.getContext('2d');
  const g = v.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
  v.fillStyle = g; v.fillRect(0, 0, W, H);
}

const blurC = document.createElement('canvas'); blurC.width = 36; blurC.height = 64;
const blurX = blurC.getContext('2d');
function drawVideo(x, y, w, h, target = ctx, tw = W) {
  target.save();
  if (CFG.mirror) { target.translate(tw, 0); target.scale(-1, 1); }
  target.drawImage(video, x, y, w, h);
  target.restore();
}

function drawBackground() {
  ctx.globalCompositeOperation = 'source-over';
  const { stacked, title } = LAYOUTS[CFG.layout];
  if (title) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  if (!SIM && video.readyState >= 2) {
    if (stacked && !title) {
      const vw = video.videoWidth, vh = video.videoHeight, k = Math.max(blurC.width / vw, blurC.height / vh);
      drawVideo((blurC.width - vw * k) / 2, (blurC.height - vh * k) / 2, vw * k, vh * k, blurX, blurC.width);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(blurC, 0, 0, W, H);
      ctx.fillStyle = 'rgba(6,5,12,0.62)'; ctx.fillRect(0, 0, W, H);
    }
    drawVideo(crop.ox, crop.oy, crop.dw, crop.dh);
  } else {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    g.addColorStop(0, '#1d1930'); g.addColorStop(0.55, '#100d1c'); g.addColorStop(1, '#07070d');
    ctx.fillStyle = g; if (title) ctx.fillRect(crop.ox, crop.oy, crop.dw, crop.dh); else ctx.fillRect(0, 0, W, H);
    if (stacked) { ctx.fillStyle = 'rgba(255,255,255,0.035)'; ctx.fillRect(crop.ox, crop.oy, crop.dw, crop.dh); }
    if (SIM) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.font = `700 ${16 * S}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'left'; ctx.fillText('DEMO MODE · SIMULATED HANDS', Math.max(0, crop.ox) + 28 * S, Math.max(0, crop.oy) + 86 * S);
    }
  }
  if (stacked && !title) {
    const f = 70 * S;
    let g = ctx.createLinearGradient(0, crop.oy, 0, crop.oy + f);
    g.addColorStop(0, 'rgba(6,5,12,0.75)'); g.addColorStop(1, 'rgba(6,5,12,0)');
    ctx.fillStyle = g; ctx.fillRect(0, crop.oy, W, f);
    g = ctx.createLinearGradient(0, crop.oy + crop.dh - f, 0, crop.oy + crop.dh);
    g.addColorStop(0, 'rgba(6,5,12,0)'); g.addColorStop(1, 'rgba(6,5,12,0.75)');
    ctx.fillStyle = g; ctx.fillRect(0, crop.oy + crop.dh - f, W, f);
  }
  const dim = DIMS[CFG.dimIdx];
  if (dim > 0) { ctx.fillStyle = `rgba(0,0,0,${dim})`; ctx.fillRect(0, 0, W, H); }
  if (dim > 0 && vignette && !title) ctx.drawImage(vignette, 0, 0);
}

function frameOf(s) {
  const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, L = Math.hypot(dx, dy) || 1;
  let nx = -dy / L, ny = dx / L;
  if (ny > 0) { nx = -nx; ny = -ny; }
  return { L, ux: dx / L, uy: dy / L, nx, ny };
}

function drawEnd(p, f, hue, alpha, locked) {
  if (locked) {
    // crisp golden diamond anchor for locked strings
    const r = 8 * S;
    ctx.fillStyle = `rgba(255,209,102,${alpha})`;
    ctx.beginPath();
    ctx.moveTo(p.x + f.nx * r, p.y + f.ny * r);
    ctx.lineTo(p.x + f.ux * r, p.y + f.uy * r);
    ctx.lineTo(p.x - f.nx * r, p.y - f.ny * r);
    ctx.lineTo(p.x - f.ux * r, p.y - f.uy * r);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(255,245,210,${alpha})`;
    ctx.lineWidth = 2 * S;
    ctx.stroke();
  } else {
    ctx.strokeStyle = `hsla(${hue},90%,95%,${alpha})`;
    ctx.lineWidth = 3 * S;
    ctx.beginPath(); ctx.moveTo(p.x - f.nx * 11 * S, p.y - f.ny * 11 * S); ctx.lineTo(p.x + f.nx * 11 * S, p.y + f.ny * 11 * S); ctx.stroke();
  }
}

function stringPath(s, f, A, tt) {
  const N = 56, path = new Array(N + 1);
  let norm = 0; const c = [];
  for (let n = 1; n <= 4; n++) { c[n] = Math.sin(n * Math.PI * s.p) / (n * n); norm += c[n] * Math.sin(n * Math.PI * s.p); }
  norm = Math.max(0.3, norm);
  const ph = tt - s.t0;
  for (let i = 0; i <= N; i++) {
    const u = i / N; let d = 0;
    for (let n = 1; n <= 4; n++) d += c[n] * Math.sin(n * Math.PI * u) * Math.cos(2 * Math.PI * s.fv * n * ph);
    d *= A / norm;
    path[i] = { x: s.a.x + f.ux * f.L * u + f.nx * d, y: s.a.y + f.uy * f.L * u + f.ny * d };
  }
  return path;
}
function strokePath(path) { ctx.beginPath(); ctx.moveTo(path[0].x, path[0].y); for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y); ctx.stroke(); }

function amplitude(s, t) { return s.amp * Math.exp(-(t - s.t0) / s.tau); }
const lifeOf = (s, nowMs) => (s.dying ? clamp(1 - (nowMs - s.dying) / 350, 0, 1) : clamp((nowMs - s.born) / 160, 0, 1));

function drawStringShadow(s, nowMs) {
  const life = lifeOf(s, nowMs); if (life <= 0) return;
  ctx.lineCap = 'round';
  for (const [w, a] of [[18, 0.08], [9, 0.14]]) {
    ctx.strokeStyle = `rgba(8,5,18,${a * life})`; ctx.lineWidth = w * S;
    ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke();
  }
}

function drawString(s, nowMs) {
  const t = nowMs / 1000, f = frameOf(s), life = lifeOf(s, nowMs);
  if (life <= 0) return;
  const vibRipple = s.vibAmt * 10 * S;
  const A = amplitude(s, t) + vibRipple, e = clamp(A / (40 * S), 0, 1);
  const hue = (s.hue + s.bendSemi * 14 + 360) % 360;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const still = A < 0.5 * S;
  const path = still ? [s.a, s.b] : stringPath(s, f, A, t);
  if (!still) {
    for (let k = 5; k >= 1; k--) {
      ctx.strokeStyle = `hsla(${hue},100%,86%,${(0.5 - 0.08 * k) * life})`; ctx.lineWidth = 1.5 * S;
      strokePath(stringPath(s, f, A * (1 + 0.1 * k), t - k * 0.012));
    }
  }
  const hamFlash = nowMs - s.hammerAt < 320 ? clamp(1 - (nowMs - s.hammerAt) / 320, 0, 1) : 0;
  ctx.strokeStyle = `hsla(${hue},100%,68%,${(0.18 + 0.18 * e + 0.28 * hamFlash) * life})`; ctx.lineWidth = (14 + 16 * e + 12 * hamFlash) * S; strokePath(path);
  ctx.strokeStyle = `hsla(${hue},100%,72%,${(0.52 + 0.22 * e) * life})`; ctx.lineWidth = (6.5 + 3.2 * e) * S; strokePath(path);
  ctx.strokeStyle = `hsla(${hue},100%,96%,${life})`; ctx.lineWidth = (3 + 1.2 * e) * S; strokePath(path);
  drawEnd(s.a, f, hue, 0.96 * life, s.locked);
  drawEnd(s.b, f, hue, 0.96 * life, s.locked);
}

function drawLockBadge(s, nowMs) {
  if (s.dying || s.tooShort) return;
  const life = lifeOf(s, nowMs);
  const hovered = hoveredLockId === s.id;
  const pulseAge = (nowMs - s.lockPulse) / 480;
  const pulsing = s.lockPulse > 0 && pulseAge < 1;
  // Always show badge for locked strings; show subtle unlock badge when hovering or HUD visible
  const show = s.locked || hovered || (CFG.hud && !rec);
  if (!show) return;
  const b = lockBadgePos(s);
  const baseAlpha = s.locked ? (hovered ? 1 : 0.9) : (hovered ? 0.95 : 0.34);
  const a = baseAlpha * life;
  const r = b.r * (hovered ? 1.12 : 1);

  ctx.save();
  if (pulsing) {
    const pr = r + 24 * S * pulseAge;
    ctx.strokeStyle = `rgba(255,209,102,${(1 - pulseAge) * 0.85})`;
    ctx.lineWidth = 3 * S;
    ctx.beginPath(); ctx.arc(b.x, b.y, pr, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = s.locked ? `rgba(28,20,4,${0.86 * a})` : `rgba(14,15,26,${0.75 * a})`;
  ctx.strokeStyle = s.locked ? `rgba(255,209,102,${a})` : `rgba(255,255,255,${0.48 * a})`;
  ctx.lineWidth = (s.locked ? 2.1 : 1.5) * S;
  ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // mini vector padlock
  const sc = S * 0.92;
  ctx.strokeStyle = s.locked ? `rgba(255,214,112,${a})` : `rgba(235,240,255,${a})`;
  ctx.fillStyle = s.locked ? `rgba(255,214,112,${a})` : 'transparent';
  ctx.lineWidth = 2 * sc;
  ctx.lineCap = 'round';
  // shackle
  ctx.beginPath();
  if (s.locked) ctx.arc(b.x, b.y - 2.2 * sc, 4.2 * sc, Math.PI, 0, false);
  else ctx.arc(b.x + 1.8 * sc, b.y - 3.6 * sc, 4.2 * sc, Math.PI * 0.95, -0.15, false);
  ctx.stroke();
  // body
  roundRect(b.x - 6 * sc, b.y - 1.5 * sc, 12 * sc, 9 * sc, 2.2 * sc);
  if (s.locked) ctx.fill(); else ctx.stroke();
  ctx.restore();
}

function drawNoteLabel(s, nowMs) {
  const showAlways = s.locked || s.drag;
  const a = s.dying ? 0 : showAlways ? 0.95 : clamp(1.35 - (nowMs - s.labelT) / 750, 0, 1);
  if (a <= 0 || s.tooShort) return;
  const f = frameOf(s), c = mid(s.a, s.b), off = 32 * S + amplitude(s, nowMs / 1000) * 0.72;
  const y = c.y + f.ny * off, x = c.x + f.nx * off;
  const hamActive = nowMs - s.hammerAt < 460;
  const vibActive = s.vibAmt > 0.18;
  const bendActive = Math.abs(s.bendSemi) > 0.18;
  const fxTag = hamActive ? ' · H' : vibActive ? ' · ~VIB' : bendActive ? ` · ${s.bendSemi > 0 ? '+' : ''}${s.bendSemi.toFixed(1)}` : '';
  const text = displayNote(s.midi) + fxTag;
  ctx.save();
  ctx.font = `800 ${20 * S}px ui-monospace, "SF Mono", Menlo, monospace`;
  const tw = ctx.measureText(text).width;
  const pw = tw + 18 * S, ph = 28 * S;
  ctx.fillStyle = `rgba(10,11,18,${0.66 * a})`;
  ctx.strokeStyle = s.locked ? `rgba(255,209,102,${0.55 * a})` : `hsla(${s.hue},90%,76%,${0.55 * a})`;
  ctx.lineWidth = 1.6 * S;
  roundRect(x - pw / 2, y - ph / 2, pw, ph, ph / 2);
  ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.fillText(text, x, y + 0.5 * S);
  ctx.restore();
}

function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

function drawParticles(dt) {
  ctx.lineCap = 'round';
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; if (p.life <= 0) { particles.splice(i, 1); continue; }
    const drag = Math.max(0, 1 - 2.4 * dt);
    p.vx *= drag; p.vy = p.vy * drag + 420 * S * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    const a = clamp(p.life / p.max, 0, 1);
    ctx.strokeStyle = p.white ? `hsla(${p.hue},100%,94%,${a})` : `hsla(${p.hue},100%,70%,${a})`;
    ctx.lineWidth = 2.2 * S;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02); ctx.stroke();
  }
  for (let i = flashes.length - 1; i >= 0; i--) {
    const fl = flashes[i]; fl.life -= dt; if (fl.life <= 0) { flashes.splice(i, 1); continue; }
    const a = fl.life / fl.max;
    if (fl.full) { ctx.fillStyle = `rgba(255,255,255,${0.12 * a})`; ctx.fillRect(0, 0, W, H); continue; }
    const g = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, fl.r);
    g.addColorStop(0, `hsla(${fl.hue},100%,96%,${0.9 * a})`);
    g.addColorStop(0.25, `hsla(${fl.hue},100%,70%,${0.35 * a})`);
    g.addColorStop(1, `hsla(${fl.hue},100%,60%,0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFistProgress(nowMs) {
  if (!bothFistSince || snapLatch) return;
  const frac = clamp((nowMs - bothFistSince) / 600, 0, 1);
  if (frac <= 0.05) return;
  const unlocked = liveStrings().filter((s) => !s.locked).length;
  const cx = W / 2, cy = H / 2, r = 56 * S;
  ctx.save();
  ctx.fillStyle = 'rgba(10,10,18,0.72)';
  ctx.beginPath(); ctx.arc(cx, cy, r + 14 * S, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 6 * S;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = unlocked ? '#ff6b7a' : '#ffd166'; ctx.lineWidth = 6 * S; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `700 ${15 * S}px -apple-system, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(unlocked ? `Clear ${unlocked}` : 'Locked', cx, cy);
  ctx.restore();
}

function drawHands() {
  ctx.globalCompositeOperation = CFG.skin === 1 ? 'lighter' : 'source-over';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const nowMs = performance.now();
  for (const h of hands) {
    if (nowMs - h.lastSeen > 90) continue;
    const p = h.pts;
    if (CFG.skin === 0) {
      ctx.strokeStyle = 'rgb(255,62,56)'; ctx.lineWidth = 3 * S;
      ctx.beginPath(); for (const [i, j] of CONN) { ctx.moveTo(p[i].x, p[i].y); ctx.lineTo(p[j].x, p[j].y); } ctx.stroke();
      ctx.fillStyle = 'rgb(132,255,102)';
      for (const q of p) { ctx.beginPath(); ctx.arc(q.x, q.y, 5.5 * S, 0, Math.PI * 2); ctx.fill(); }
    } else if (CFG.skin === 1) {
      ctx.strokeStyle = 'rgba(120,230,255,0.28)'; ctx.lineWidth = 9 * S;
      ctx.beginPath(); for (const [i, j] of CONN) { ctx.moveTo(p[i].x, p[i].y); ctx.lineTo(p[j].x, p[j].y); } ctx.stroke();
      ctx.strokeStyle = 'rgba(230,250,255,0.92)'; ctx.lineWidth = 2 * S;
      ctx.beginPath(); for (const [i, j] of CONN) { ctx.moveTo(p[i].x, p[i].y); ctx.lineTo(p[j].x, p[j].y); } ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      for (const q of p) { ctx.beginPath(); ctx.arc(q.x, q.y, 3 * S, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalCompositeOperation = 'source-over';
    if (CFG.skin !== 0) {
      const ring = h.pinch ? 'rgb(255,180,65)' : 'rgba(255,255,255,0.95)';
      ctx.strokeStyle = ring; ctx.lineWidth = 2.6 * S;
      for (const i of [4, 8]) { ctx.beginPath(); ctx.arc(p[i].x, p[i].y, (h.pinch ? 9 : 8) * S, 0, Math.PI * 2); ctx.stroke(); }
    }
    if (h.pinch && h.mode === 'create') {
      const g = ctx.createRadialGradient(h.pinchPt.x, h.pinchPt.y, 0, h.pinchPt.x, h.pinchPt.y, 26 * S);
      g.addColorStop(0, 'rgba(255,220,170,0.9)'); g.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.pinchPt.x, h.pinchPt.y, 26 * S, 0, Math.PI * 2); ctx.fill();
    }
    if (CFG.skin === 1) ctx.globalCompositeOperation = 'lighter';
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawPanel() {
  const left = Math.max(0, crop.ox), right = Math.min(W, crop.ox + crop.dw), bottom = Math.min(H, crop.oy + crop.dh);
  const landscape = W > H, k = landscape ? 0.92 : LAYOUTS[CFG.layout].stacked ? 0.62 : 0.92;
  const w = 560 * k, line = 23 * k, h = 84 * k + line * 10, x = right - w - (landscape ? 24 : 0);
  const y = CFG.mode === 'piano'
    ? Math.max(crop.oy + 124 * k, 120)
    : bottom - h - (landscape ? 76 : LAYOUTS[CFG.layout].stacked ? 12 : 330);
  const font = (px, weight = 500) => { ctx.font = `${weight} ${px * k}px ui-monospace, "SF Mono", Menlo, monospace`; };
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  roundRect(Math.max(left, x), y, w, h, 16 * k);
  ctx.fillStyle = 'rgba(8,9,16,0.82)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.6 * k; ctx.stroke();
  ctx.clip();
  ctx.beginPath(); ctx.moveTo(x, y + 36 * k); ctx.lineTo(x + w, y + 36 * k);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1 * k; ctx.stroke();
  ctx.textBaseline = 'middle';
  // status dot
  const seen = hands.filter((q) => performance.now() - q.lastSeen < 120).length;
  ctx.fillStyle = seen ? '#7dffb3' : '#ffd166';
  ctx.beginPath(); ctx.arc(x + 18 * k, y + 19 * k, 4.5 * k, 0, Math.PI * 2); ctx.fill();
  font(15, 700); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText('LIVE TRACKING', x + 31 * k, y + 19 * k);
  ctx.textAlign = 'right'; ctx.fillStyle = stats.ms > 35 ? '#ffd166' : '#7dffb3';
  ctx.fillText(`${stats.fps} fps · ${Math.round(stats.ms)} ms`, x + w - 16 * k, y + 19 * k);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffe28a'; font(14.5, 600);
  const lc = liveCount(), lk = lockedCount();
  ctx.fillText(`hands ${seen}   strings ${lc}   locked ${lk}   notes ${stats.plucks}`, x + 16 * k, y + 58 * k);
  const colours = { pinch: '123,232,255', good: '125,255,179', warn: '255,148,110', lock: '255,209,102', '': '165,170,185' };
  logLines.forEach((l, i) => {
    const a = 0.45 + 0.55 * (i + 1) / logLines.length, ly = y + 88 * k + i * line;
    ctx.fillStyle = l.hue !== null ? `hsla(${l.hue},95%,80%,${a})` : `rgba(${colours[l.kind] || colours['']},${a})`;
    font(14.5, l.kind ? 600 : 500);
    ctx.fillText('> ' + l.text, x + 16 * k, ly);
    ctx.fillStyle = `rgba(240,242,250,${l.kind ? a : a * 0.68})`;
    ctx.fillText('→ ' + l.result, x + 322 * k, ly);
  });
  ctx.restore();
}

function drawTitle() {
  const lines = CFG.title.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3);
  let y = crop.oy - 46 - lines.length * 100;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((text) => {
    let px = 62; ctx.font = `800 ${px}px -apple-system, BlinkMacSystemFont, sans-serif`;
    const tw = ctx.measureText(text).width;
    if (tw > 940) { px *= 940 / tw; ctx.font = `800 ${px}px -apple-system, BlinkMacSystemFont, sans-serif`; }
    const w = ctx.measureText(text).width + 46;
    ctx.fillStyle = '#fff'; roundRect(W / 2 - w / 2, y, w, 90, 16); ctx.fill();
    ctx.fillStyle = '#000'; ctx.fillText(text, W / 2, y + 47);
    y += 102;
  });
}

const glow = document.createElement('canvas'), glowCtx = glow.getContext('2d');
const bloom = document.createElement('canvas'), bloomCtx = bloom.getContext('2d');
let lastFrame = performance.now();
function render(nowMs) {
  const dt = clamp((nowMs - lastFrame) / 1000, 0, 0.05); lastFrame = nowMs;
  if (CFG.mode === 'strings') updateStringExpr(nowMs, dt);
  ctx = screenCtx;
  drawBackground();
  const { stacked } = LAYOUTS[CFG.layout];
  ctx.save();
  if (stacked) { ctx.beginPath(); ctx.rect(crop.ox, crop.oy, crop.dw, crop.dh); ctx.clip(); }
  let removed = false;
  for (let i = strings.length - 1; i >= 0; i--) {
    if (strings[i].dying && nowMs - strings[i].dying > 360) { strings.splice(i, 1); removed = true; }
  }
  if (removed) { markStringsDirty(); updateHud(); }
  if (CFG.mode === 'strings') {
    drawHands();
    for (const s of strings) drawStringShadow(s, nowMs);
  } else {
    drawPiano(nowMs);
    drawHands();
  }

  if ((CFG.mode === 'strings' && strings.length) || particles.length || flashes.length) {
    ctx = glowCtx;
    ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    if (CFG.mode === 'strings') for (const s of strings) drawString(s, nowMs);
    drawParticles(dt);
    ctx = screenCtx;
    bloomCtx.globalCompositeOperation = 'copy'; bloomCtx.filter = `blur(${3 * S}px)`;
    bloomCtx.drawImage(glow, 0, 0, bloom.width, bloom.height);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glow, 0, 0);
    ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = 0.78; ctx.drawImage(bloom, 0, 0, W, H); ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  if (CFG.mode === 'strings') {
    for (const s of strings) drawLockBadge(s, nowMs);
    if (CFG.noteLabels) for (const s of strings) drawNoteLabel(s, nowMs);
    drawFistProgress(nowMs);
  } else {
    drawPianoCursors();
  }
  ctx.restore();
  if (CFG.log) drawPanel();
  if (LAYOUTS[CFG.layout].title) drawTitle();
}

// ---------------------------------------------------------------- layout / camera / model
function setLayout() {
  const old = { ...crop };
  const hasOld = old.dw > 0 && old.dh > 0 && strings.length > 0;
  const L = LAYOUTS[CFG.layout];
  W = L.w; H = L.h;
  canvas.width = glow.width = W; canvas.height = glow.height = H;
  bloom.width = W / 6; bloom.height = H / 6;
  computeCrop(); computePianoLayout(); buildVignette(); fit();
  // preserve strings (especially locked ones) across layout switches by remapping proportionally
  if (hasOld) {
    for (const s of strings) {
      for (const end of ['a', 'b']) {
        const nx = (s[end].x - old.ox) / old.dw, ny = (s[end].y - old.oy) / old.dh;
        s[end] = { x: crop.ox + nx * crop.dw, y: crop.oy + ny * crop.dh };
      }
    }
  }
  particles.length = 0; hands = [];
}
function computeCrop() {
  const vw = SIM ? 1920 : (video.videoWidth || 1280), vh = SIM ? 1080 : (video.videoHeight || 720);
  const s = LAYOUTS[CFG.layout].stacked ? Math.min(W / vw, H / vh) : Math.max(W / vw, H / vh);
  crop = { s, dw: vw * s, dh: vh * s, ox: (W - vw * s) / 2, oy: (H - vh * s) / 2 };
  G = crop.dw / 1920;
  S = clamp(G, 0.8, 1.25);
}
function fit() {
  const ar = W / H; let w = innerWidth, h = innerHeight;
  if (w / h > ar) w = h * ar; else h = w / ar;
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  computePianoLayout();
}
addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(() => { computeCrop(); computePianoLayout(); fit(); }, 180));

let cams = [], camIdx = 0, stream = null;
const isVirtual = (label) => /obs|virtual|snap camera|ndi/i.test(label || '');
async function openStream(deviceId) {
  const v = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } };
  if (deviceId) v.deviceId = { exact: deviceId };
  else if (IS_TOUCH) v.facingMode = 'user'; // open selfie camera on mobile/tablet by default
  return navigator.mediaDevices.getUserMedia({ video: v, audio: false });
}
async function startCamera(deviceId = store.get('camera', null)) {
  if (!navigator.mediaDevices) throw Object.assign(new Error('no camera API'), { name: 'InsecureError' });
  if (stream) stream.getTracks().forEach((t) => t.stop());
  try { stream = await openStream(deviceId); }
  catch (e) { if (!deviceId || e.name === 'NotAllowedError') throw e; store.set('camera', null); stream = await openStream(null); deviceId = null; }
  cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
  if (!deviceId && isVirtual(stream.getVideoTracks()[0].label)) {
    const real = cams.find((c) => !isVirtual(c.label));
    if (real) { stream.getTracks().forEach((t) => t.stop()); stream = await openStream(real.deviceId); }
  }
  video.srcObject = stream;
  await video.play();
  if (!video.videoWidth) await new Promise((r) => video.addEventListener('loadedmetadata', r, { once: true }));
  computeCrop(); computePianoLayout();
  hands = []; lastVT = -1; pictureAt = performance.now();
  const cur = stream.getVideoTracks()[0], set = cur.getSettings();
  cur.addEventListener('ended', () => toast('Camera disconnected. Press P or pick a camera to reconnect.', 6000, 'warn'));
  camIdx = Math.max(0, cams.findIndex((c) => c.deviceId === set.deviceId));
  fillCameraMenu();
  return `${cur.label || 'Camera'} · ${set.width}×${set.height} @ ${Math.round(set.frameRate || 30)} fps`;
}
async function useCamera(i) {
  camIdx = i;
  try { toast(await startCamera(cams[i].deviceId), 3000, 'good'); store.set('camera', cams[i].deviceId); }
  catch (err) { toast(explain(err), 6000, 'warn'); }
}

let trackers = [], splitView = !IS_TOUCH || innerWidth >= 900, trackErrors = 0, fileset = null, modelPath = MODEL_REMOTE, busyFrames = 0;
let clock = 0;
const tick = () => (clock = Math.max(clock + 1, performance.now()));
const newTracker = (delegate) => HandLandmarker.createFromOptions(fileset, {
  baseOptions: { modelAssetPath: modelPath, delegate }, runningMode: 'VIDEO', numHands: 2,
  minHandDetectionConfidence: 0.3, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4 });
async function makeTrackers(delegate) {
  const made = [];
  for (let i = 0; i < 2; i++) {
    const c = document.createElement('canvas');
    made.push({ c, g: c.getContext('2d'), lm: await newTracker(delegate) });
  }
  for (const t of made) { t.c.width = t.c.height = 256; t.lm.detectForVideo(t.c, tick()); }
  trackers = made;
}
async function loadModel(status) {
  fileset = await FilesetResolver.forVisionTasks(new URL('./lib/wasm', location.href).href.replace(/\/$/, ''));
  try { const r = await fetch(MODEL_LOCAL, { method: 'HEAD' }); if (r.ok) modelPath = MODEL_LOCAL; } catch (e) { /* use remote */ }
  status('Loading hand tracking model…');
  try { await makeTrackers('GPU'); }
  catch (e) { console.warn('GPU tracking failed, using the CPU', e); splitView = false; await makeTrackers('CPU'); }
}

const palm = (h) => dist(h[0], h[9]) + dist(h[5], h[17]);
function detectHands() {
  const vw = video.videoWidth, vh = video.videoHeight, found = [], t0 = performance.now(), stamp = tick();
  const side = splitView && vw > vh * 1.15 ? vh : vw;
  const tiles = side === vw ? [0] : [0, vw - side];
  tiles.forEach((x, i) => {
    const t = trackers[i];
    if (t.c.width !== side || t.c.height !== vh) { t.c.width = side; t.c.height = vh; }
    t.g.drawImage(video, -x, 0);
    for (const hand of t.lm.detectForVideo(t.c, stamp).landmarks || []) {
      const pts = hand.map((q) => ({ x: x + q.x * side, y: q.y * vh }));
      const cx = (pts[0].x + pts[9].x) / 2 - x;
      found.push({ pts, room: tiles.length < 2 ? 0 : i === 0 ? side - cx : cx });
    }
  });
  found.sort((p, q) => q.room - p.room);
  const keep = [];
  for (const f of found) {
    const near = keep.some((k) => [0, 5, 9, 17].reduce((sum, i) => sum + dist(f.pts[i], k.pts[i]), 0) / 4 < palm(f.pts) * 0.45);
    if (!near) keep.push(f);
  }
  const ms = performance.now() - t0;
  stats.ms += (ms - stats.ms) * 0.1;
  busyFrames = stats.ms > 45 ? busyFrames + 1 : 0;
  if (splitView && busyFrames > 80) { splitView = false; busyFrames = 0; stats.ms = 0; }
  return keep.slice(0, 4).map((k) => k.pts.map((q) => toCanvas({ x: q.x / vw, y: q.y / vh })));
}

// ---------------------------------------------------------------- recording
let rec = null, recChunks = [], recStart = 0, recTimer = 0, counting = false;
function pickMime() {
  const types = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.4d0033,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
}
async function toggleRecord() {
  if (counting) return;
  if (rec) { rec.stop(); return; }
  sound.init();
  counting = true;
  const c = $('#count'); c.style.display = 'flex';
  for (const n of ['3', '2', '1']) { c.textContent = n; await new Promise((r) => setTimeout(r, 800)); }
  c.style.display = 'none'; counting = false;
  const vs = canvas.captureStream(60);
  const tracks = [...vs.getVideoTracks(), ...sound.recDest.stream.getAudioTracks()];
  const mime = pickMime();
  recChunks = [];
  try { rec = new MediaRecorder(new MediaStream(tracks), { mimeType: mime || undefined, videoBitsPerSecond: 24_000_000, audioBitsPerSecond: 256_000 }); }
  catch (e) { toast('Recording not supported in this browser — use Chrome', 3500, 'warn'); rec = null; return; }
  rec.ondataavailable = (e) => e.data.size && recChunks.push(e.data);
  rec.onstop = () => {
    const type = rec.mimeType || mime || 'video/webm';
    const ext = type.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(recChunks, { type });
    const a = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
    a.href = URL.createObjectURL(blob); a.download = `air-instrument-${LAYOUTS[CFG.layout].tag}-${stamp}.${ext}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    toast(`Saved ${a.download}${ext === 'webm' ? ' (WebM)' : ''}`, 4000, 'good');
    rec = null; clearInterval(recTimer); $('#rec').style.display = 'none';
    $('#btnRec').classList.remove('recording');
  };
  rec.start(500);
  recStart = performance.now();
  $('#rec').style.display = 'flex';
  $('#btnRec').classList.add('recording');
  recTimer = setInterval(() => {
    const s = Math.floor((performance.now() - recStart) / 1000);
    $('#recTime').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }, 250);
}

// ---------------------------------------------------------------- UI
let toastT = 0, lastRenderedVersion = -1;
function toast(msg, ms = 1900, kind = '') {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'pill show' + (kind ? ' ' + kind : '');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), ms);
}

const SVG_LOCKED = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 10V7a5 5 0 0 0-10 0v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1zm-8 0V7a3 3 0 0 1 6 0v3H9z"/></svg>';
const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>';
const SVG_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const SVG_TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>';

function renderStringsPanel() {
  const panel = $('#stringsPanel');
  const live = liveStrings();
  $('#spCount').textContent = live.length;
  $('#autoLockToggle').setAttribute('aria-checked', String(CFG.autoLock));
  if (!panel.classList.contains('open') || lastRenderedVersion === stringsVersion) return;
  lastRenderedVersion = stringsVersion;
  const list = $('#spList');
  if (!live.length) {
    list.innerHTML = '<div class="sp-empty">Pinch with both hands and pull apart to create a string — or load a chord below.</div>';
    return;
  }
  const frag = document.createDocumentFragment();
  live.forEach((s) => {
    const row = document.createElement('div');
    row.className = 's-item' + (s.locked ? ' locked' : '');
    const dot = document.createElement('span');
    dot.className = 's-dot';
    dot.style.background = `hsl(${s.hue},95%,70%)`;
    dot.style.color = `hsl(${s.hue},95%,70%)`;
    const meta = document.createElement('div');
    meta.className = 's-meta';
    meta.innerHTML = `<div class="s-note">${displayNote(s.midi)}${s.locked ? ' <span style="color:#ffd166;font-size:9.5px">LOCKED</span>' : ''}</div><div class="s-sub">${Math.round(s.freq)} Hz · ${Math.round(s.len / crop.dw * 100)}% span</div>`;
    const btnPlay = document.createElement('button');
    btnPlay.className = 's-act'; btnPlay.title = 'Pluck string'; btnPlay.innerHTML = SVG_PLAY;
    btnPlay.addEventListener('click', () => { sound.init(); const m = mid(s.a, s.b); pluckString(s, 0.5, 0.72, m.x, m.y); stats.plucks++; });
    const btnLock = document.createElement('button');
    btnLock.className = 's-act' + (s.locked ? ' is-locked' : '');
    btnLock.title = s.locked ? 'Unlock string' : 'Lock string';
    btnLock.innerHTML = s.locked ? SVG_LOCKED : SVG_OPEN;
    btnLock.addEventListener('click', () => setStringLocked(s, !s.locked));
    const btnDel = document.createElement('button');
    btnDel.className = 's-act'; btnDel.title = s.locked ? 'Unlock to delete' : 'Delete string';
    btnDel.innerHTML = SVG_TRASH; btnDel.disabled = s.locked;
    btnDel.addEventListener('click', () => removeStringById(s.id));
    row.append(dot, meta, btnPlay, btnLock, btnDel);
    frag.append(row);
  });
  list.replaceChildren(frag);
}

function updateHud() {
  const lc = liveCount(), lk = lockedCount();
  const allLocked = lc > 0 && lk === lc;
  $('#hudSound').textContent = PRESETS[sound.preset];
  $('#hudScale').textContent = `Sa=${ROOT_NAMES[CFG.root]} · ${SCALES[scaleIdx].short}`;
  $('#hudMode').textContent = CFG.mode === 'piano' ? 'Piano 12' : 'Strings';
  const lockChip = $('#hudLock');
  if (CFG.mode === 'piano') {
    lockChip.textContent = `C${CFG.pianoOct}–C${CFG.pianoOct + CFG.pianoOctaves}`;
    lockChip.className = 'chip unlocked';
  } else if (lc === 0) { lockChip.textContent = CFG.autoLock ? 'Auto-lock on' : '0 strings'; lockChip.className = 'chip ' + (CFG.autoLock ? 'locked' : 'unlocked'); }
  else if (allLocked) { lockChip.textContent = `🔒 ${lk}/${lc} locked`; lockChip.className = 'chip locked'; }
  else if (lk > 0) { lockChip.textContent = `🔒 ${lk}/${lc} locked`; lockChip.className = 'chip locked'; }
  else { lockChip.textContent = `🔓 ${lc} unlocked`; lockChip.className = 'chip unlocked'; }
  $('#hudFps').textContent = `${stats.fps} fps`;

  $('#soundSel').value = sound.preset;
  $('#scaleSel').value = scaleIdx;
  $('#rootSel').value = CFG.root;
  $('#labelModeSel').value = CFG.labelMode;
  $('#btnMode').classList.toggle('active', CFG.mode === 'piano');
  $('#lblMode').textContent = CFG.mode === 'piano' ? 'Strings' : 'Piano';
  $('#stringsBar').classList.toggle('open', CFG.mode === 'strings' && started);
  $('#stringsBar').classList.toggle('off', !CFG.hud);
  $('#pianoBar').classList.toggle('open', CFG.mode === 'piano' && started);
  $('#pianoBar').classList.toggle('off', !CFG.hud);
  document.body.classList.toggle('piano-open', CFG.mode === 'piano' && started);
  const scaleCount = currentScaleNotes(CFG.scaleOctaves).length;
  $('#btnLoadScale').textContent = `+ Full Scale (${scaleCount})`;
  $('#spScaleMeta').textContent = `${scaleCount} notes`;
  $('#btnScaleOct').textContent = `${CFG.scaleOctaves} Oct`;
  $('#spScale1').classList.toggle('active', CFG.scaleOctaves === 1);
  $('#spScale2').classList.toggle('active', CFG.scaleOctaves === 2);
  $('#btnTanpura').classList.toggle('sust', CFG.tanpura);
  $('#btnPianoTanpura').classList.toggle('sust', CFG.tanpura);
  $('#spTanpura').classList.toggle('lock-on', CFG.tanpura);
  $('#btnBeat').classList.toggle('active', CFG.beatOn);
  $('#spBeat').classList.toggle('active', CFG.beatOn);
  const loopLabel = looper.state === 'rec' ? '■ Stop Rec' : looper.state === 'play' ? '⏸ Loop' : (looper.events.length ? '▶ Loop' : '● Loop');
  ['#btnLoop', '#spLoop'].forEach((id) => {
    const el = $(id); el.textContent = loopLabel;
    el.classList.toggle('loop-rec', looper.state === 'rec');
    el.classList.toggle('active', looper.state === 'play');
  });
  $('#pianoRangeLbl').textContent = `C${CFG.pianoOct}–C${CFG.pianoOct + CFG.pianoOctaves}`;
  $('#btnOctSpan').textContent = `${CFG.pianoOctaves} Oct`;
  $('#pianoHandSel').value = CFG.pianoHandMode;
  $('#btnSustain').classList.toggle('sust', CFG.sustain);
  $('#btnKbPlay').classList.toggle('active', CFG.kbPlay);
  $('#btnKeyHints').classList.toggle('active', CFG.keyHints);
  document.querySelectorAll('#instGrid [data-inst]').forEach((b) => b.classList.toggle('sel', +b.dataset.inst === sound.preset));
  $('#lblLayout').textContent = LAYOUT_SHORT[CFG.layout];
  $('#strBadge').textContent = lc;
  $('#stage').classList.toggle('screen-locked', CFG.screenLock);
  $('#screenLockPill').classList.toggle('open', CFG.screenLock && started);
  $('#rec').classList.toggle('shifted', CFG.screenLock && started);
  $('#btnScreenLock').classList.toggle('lock-on', CFG.screenLock);
  $('#lblScreenLock').textContent = CFG.screenLock ? 'Locked' : 'Stage';
  $('#btnLockAll').classList.toggle('lock-on', lk > 0);
  $('#lblLockAll').textContent = allLocked ? 'Unlock' : 'Lock';
  $('#lockAllIcon').innerHTML = allLocked
    ? '<rect x="4" y="11" width="16" height="10" rx="2.5" fill="currentColor" stroke="none"/><path d="M8 11V7a4 4 0 0 1 8 0v4" fill="none" stroke="currentColor" stroke-width="2"/>'
    : '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>';
  $('#btnNotes').classList.toggle('active', CFG.noteLabels);
  $('#btnPanel').classList.toggle('active', CFG.log);
  $('#btnMirror').classList.toggle('active', CFG.mirror);
  $('#btnStrings').classList.toggle('active', $('#stringsPanel').classList.contains('open'));
  $('#btnHelp').classList.toggle('active', $('#help').classList.contains('open'));
  $('#btnTitle').style.opacity = LAYOUTS[CFG.layout].title ? '1' : '.48';

  $('#hud').style.opacity = CFG.hud ? '' : 0;
  $('#barWrap').classList.toggle('off', !CFG.hud);
  if (!CFG.hud) { $('#help').classList.remove('open'); $('#stringsPanel').classList.remove('open'); }
  renderStringsPanel();
}

function fillCameraMenu() {
  const m = $('#cam'); m.replaceChildren(...cams.map((c, i) => new Option(c.label || `Camera ${i + 1}`, i)));
  m.value = camIdx; m.style.display = cams.length > 1 ? '' : 'none';
}
$('#cam').addEventListener('change', (e) => { useCamera(+e.target.value); e.target.blur(); });
$('#soundSel').addEventListener('change', (e) => {
  sound.preset = +e.target.value; store.set('sound', sound.preset); sound.warm();
  toast('Sound: ' + PRESETS[sound.preset]); updateHud(); e.target.blur();
});
$('#scaleSel').addEventListener('change', (e) => { applyScale(+e.target.value); e.target.blur(); });
$('#rootSel').addEventListener('change', (e) => { applyRoot(+e.target.value); e.target.blur(); });
$('#labelModeSel').addEventListener('change', (e) => {
  CFG.labelMode = e.target.value; store.set('labelMode', CFG.labelMode); markStringsDirty(); updateHud(); e.target.blur();
});

function applyRoot(r) {
  CFG.root = clamp(r, 0, 11); store.set('root', CFG.root);
  if (CFG.tanpura) sound.startTanpura();
  const hasScaleStrings = strings.some((s) => !s.dying && s.fromScale);
  if (hasScaleStrings && !CFG.screenLock) { loadFullScaleStrings(CFG.scaleOctaves, false); return; }
  sound.warm(); markStringsDirty();
  toast(`Sa / Root set to ${ROOT_NAMES[CFG.root]}`, 1700, 'good');
  updateHud();
}

function applyScale(idx) {
  scaleIdx = clamp(idx, 0, SCALES.length - 1);
  store.set('scale', scaleIdx);
  const hasScaleStrings = strings.some((s) => !s.dying && s.fromScale);
  if (hasScaleStrings && !CFG.screenLock) { loadFullScaleStrings(CFG.scaleOctaves, false); return; }
  let kept = 0;
  strings.forEach((s) => {
    if (s.locked || CFG.screenLock) { kept++; return; }
    s.fixedMidi = false; s.midi = null; s.retune(true);
  });
  sound.warm(); markStringsDirty();
  toast(`Scale: ${SCALES[scaleIdx].name}${kept ? ` (🔒 kept ${kept} locked)` : ''}`, 2100, kept ? 'lock' : '');
  updateHud();
}

// Strings Quick Bar & Studio Drawer wiring
$('#btnLoadScale').addEventListener('click', () => loadFullScaleStrings(CFG.scaleOctaves));
$('#spLoadScale').addEventListener('click', () => loadFullScaleStrings(CFG.scaleOctaves));
$('#btnScaleOct').addEventListener('click', () => {
  CFG.scaleOctaves = CFG.scaleOctaves === 1 ? 2 : 1; store.set('scaleOctaves', CFG.scaleOctaves);
  if (strings.some((s) => !s.dying && s.fromScale) && !CFG.screenLock) loadFullScaleStrings(CFG.scaleOctaves);
  else updateHud();
});
$('#spScale1').addEventListener('click', () => { CFG.scaleOctaves = 1; store.set('scaleOctaves', 1); loadFullScaleStrings(1); });
$('#spScale2').addEventListener('click', () => { CFG.scaleOctaves = 2; store.set('scaleOctaves', 2); loadFullScaleStrings(2); });
$('#btnAaroh').addEventListener('click', playAarohAvroh);
$('#spAaroh').addEventListener('click', playAarohAvroh);
$('#btnStrum').addEventListener('click', () => strumStrings('up'));
$('#spStrum').addEventListener('click', () => strumStrings('up'));
const toggleTanpura = () => {
  CFG.tanpura = !CFG.tanpura;
  if (CFG.tanpura) { sound.startTanpura(); toast(`Tanpura ON (Sa = ${ROOT_NAMES[CFG.root]})`, 1800, 'lock'); }
  else { sound.stopTanpura(); toast('Tanpura OFF', 1400); }
  updateHud();
};
$('#btnTanpura').addEventListener('click', toggleTanpura);
$('#btnPianoTanpura').addEventListener('click', toggleTanpura);
$('#spTanpura').addEventListener('click', toggleTanpura);
const toggleBeat = () => {
  if (CFG.beatOn) { stopBeat(); toast('Metronome OFF', 1300); }
  else { startBeat(); toast(`Metronome ON (${CFG.bpm} bpm)`, 1500, 'good'); }
  updateHud();
};
$('#btnBeat').addEventListener('click', toggleBeat);
$('#spBeat').addEventListener('click', toggleBeat);
$('#btnLoop').addEventListener('click', () => looper.toggle());
$('#spLoop').addEventListener('click', () => looper.toggle());
$('#spLoopClear').addEventListener('click', () => looper.clear());
$('#bpmSlider').value = CFG.bpm; $('#bpmOut').textContent = `${CFG.bpm} bpm`;
$('#bpmSlider').addEventListener('input', (e) => { CFG.bpm = +e.target.value; store.set('bpm', CFG.bpm); $('#bpmOut').textContent = `${CFG.bpm} bpm`; });
$('#droneSlider').value = Math.round(CFG.droneVol * 100); $('#droneOut').textContent = Math.round(CFG.droneVol * 100) + '%';
$('#droneSlider').addEventListener('input', (e) => { const v = +e.target.value; sound.setDroneVol(v / 100); $('#droneOut').textContent = v + '%'; });

// Strings panel wiring & Instrument quick-picker
$('#btnScreenUnlock').addEventListener('click', () => { actions.screenLock(); updateHud(); });
$('#spClose').addEventListener('click', () => { $('#stringsPanel').classList.remove('open'); updateHud(); });
$('#autoLockToggle').addEventListener('click', () => actions.autoLock());
$('#spLockAll').addEventListener('click', () => lockAllStrings(true));
$('#spUnlockAll').addEventListener('click', () => lockAllStrings(false));
document.querySelectorAll('#instGrid [data-inst]').forEach((b) => b.addEventListener('click', () => {
  sound.preset = +b.dataset.inst; store.set('sound', sound.preset); sound.warm();
  toast('Instrument: ' + PRESETS[sound.preset], 1600, 'good'); updateHud(); b.blur();
}));
document.querySelectorAll('#chordBtns [data-chord]').forEach((b) => b.addEventListener('click', () => { addChord(b.dataset.chord); b.blur(); }));

// Piano Mode bar wiring
$('#btnOctDown').addEventListener('click', () => { actions.octDown(); updateHud(); });
$('#btnOctUp').addEventListener('click', () => { actions.octUp(); updateHud(); });
$('#btnOctSpan').addEventListener('click', () => { actions.octSpan(); updateHud(); });
$('#pianoHandSel').addEventListener('change', (e) => {
  releaseAllPianoKeys();
  CFG.pianoHandMode = e.target.value;
  store.set('pianoHandMode', CFG.pianoHandMode);
  const tips = {
    pinch: 'Hand: Pinch — hover index finger to aim, pinch thumb+index to press 1 key cleanly',
    tap: 'Hand: Tap — hover over a key, flick index finger downward to strike',
    hover: 'Hand: Index — hold index finger over a key briefly (anti-jitter dwell)',
    multi: 'Hand: All 5 — play chords with all fingertips (with dwell & cooldown)',
  };
  toast(tips[CFG.pianoHandMode], 2600, 'good');
  updateHud(); e.target.blur();
});
$('#btnSustain').addEventListener('click', () => { actions.sustain(); updateHud(); });
$('#btnKbPlay').addEventListener('click', () => {
  CFG.kbPlay = !CFG.kbPlay;
  if (!CFG.kbPlay) releaseAllPianoKeys();
  toast(CFG.kbPlay ? 'KB Keys ON — play Z–M & Q–I (12 notes/oct)' : 'KB Keys OFF — app shortcuts active', 2000);
  updateHud();
});
$('#btnKeyHints').addEventListener('click', () => { CFG.keyHints = !CFG.keyHints; store.set('keyHints', CFG.keyHints); updateHud(); });
$('#volSlider').value = Math.round(CFG.volume * 100);
$('#volOut').textContent = Math.round(CFG.volume * 100) + '%';
$('#volSlider').addEventListener('input', (e) => { const v = +e.target.value; sound.setVolume(v / 100); $('#volOut').textContent = v + '%'; });
$('#revSlider').value = Math.round(CFG.reverb * 100);
$('#revOut').textContent = Math.round(CFG.reverb * 100) + '%';
$('#revSlider').addEventListener('input', (e) => { const v = +e.target.value; sound.setReverb(v / 100); $('#revOut').textContent = v + '%'; });

// coaching tip (never recorded)
let pictureAt = 0, lumaT = 0, dark = false, tipText = '';
const probe = document.createElement('canvas'); probe.width = 16; probe.height = 9;
const probeCtx = probe.getContext('2d', { willReadFrequently: true });
function coach(nowMs) {
  let tip = '';
  const seen = hands.filter((h) => nowMs - h.lastSeen < 250), pinching = seen.filter((h) => h.pinch).length;
  if (started && !SIM) {
    if (nowMs - lumaT > 700 && video.readyState >= 2) {
      lumaT = nowMs; probeCtx.drawImage(video, 0, 0, 16, 9);
      const d = probeCtx.getImageData(0, 0, 16, 9).data; let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
      dark = sum / (d.length / 4 * 3) < 7;
    }
    if (nowMs - pictureAt > 3000) tip = 'Camera stopped sending frames. Close other apps using it, or press P for the next camera';
    else if (dark) tip = 'Camera image is black. Uncover the lens, or press P for the next camera';
  }
  if (started && !tip && stats.plucks < 3) {
    if (CFG.mode === 'piano') {
      const hm = { pinch: 'hover index finger & pinch thumb+index to press 1 key', tap: 'hover index finger & flick down to strike', hover: 'hold index finger gently on a key', multi: 'tap keys with fingertips' }[CFG.pianoHandMode];
      tip = `${PRESETS[sound.preset]} 12-note Piano — ${hm}`;
    }
    else if (liveCount() && !strings.some((s) => s.drag)) tip = lockedCount() ? 'String locked 🔒 — flick a fingertip or drag your mouse to play it' : 'Now flick a fingertip through the string to play it';
    else if (strings.some((s) => s.drag)) tip = CFG.autoLock ? 'Pull apart, then open fingers to pin & lock it' : 'Pull apart, then open fingers to let go';
    else if (!seen.length && !SIM) tip = 'Hold both hands up, or press G for 12-note Piano & Flute';
    else if (seen.length === 1) tip = pinching ? 'Good! Now pinch with your other hand too' : 'Bring your other hand into the frame';
    else tip = 'Touch thumb and index finger together on both hands';
  }
  if (!CFG.hud) tip = '';
  if (tip !== tipText) { tipText = tip; const el = $('#hint'); if (tip) el.textContent = tip; el.style.opacity = tip ? 1 : 0; }
}

const actions = {
  record: toggleRecord,
  layout() { if (rec) return toast('Stop recording first', 1800, 'warn'); CFG.layout = (CFG.layout + 1) % LAYOUTS.length; store.set('layout', CFG.layout); setLayout(); toast(LAYOUTS[CFG.layout].name); },
  sound() { sound.preset = (sound.preset + 1) % PRESETS.length; store.set('sound', sound.preset); sound.warm(); toast('Instrument: ' + PRESETS[sound.preset]); },
  mode() {
    releaseAllPianoKeys();
    CFG.mode = CFG.mode === 'piano' ? 'strings' : 'piano';
    store.set('mode', CFG.mode);
    if (CFG.mode === 'piano') {
      if (sound.preset === 0 && !store.get('soundSetOnce', false)) { sound.preset = PIANO; store.set('sound', PIANO); store.set('soundSetOnce', true); }
      CFG.kbPlay = true;
      computePianoLayout();
      sound.warm();
      toast(`🎹 Piano Mode (${PRESETS[sound.preset]}) — C${CFG.pianoOct}–C${CFG.pianoOct + CFG.pianoOctaves} · Z–M / Q–I or hands`, 2600, 'good');
    } else {
      toast('Strings Mode — pinch both hands to pull strings', 2000);
    }
  },
  octDown() {
    releaseAllPianoKeys();
    CFG.pianoOct = clamp(CFG.pianoOct - 1, 1, 7 - CFG.pianoOctaves);
    store.set('pianoOct', CFG.pianoOct); computePianoLayout();
    toast(`Octave: C${CFG.pianoOct}–C${CFG.pianoOct + CFG.pianoOctaves}`, 1400);
  },
  octUp() {
    releaseAllPianoKeys();
    CFG.pianoOct = clamp(CFG.pianoOct + 1, 1, 7 - CFG.pianoOctaves);
    store.set('pianoOct', CFG.pianoOct); computePianoLayout();
    toast(`Octave: C${CFG.pianoOct}–C${CFG.pianoOct + CFG.pianoOctaves}`, 1400);
  },
  octSpan() {
    releaseAllPianoKeys();
    CFG.pianoOctaves = CFG.pianoOctaves === 1 ? 2 : CFG.pianoOctaves === 2 ? 3 : 1;
    CFG.pianoOct = clamp(CFG.pianoOct, 1, 7 - CFG.pianoOctaves);
    store.set('pianoOctaves', CFG.pianoOctaves); store.set('pianoOct', CFG.pianoOct);
    computePianoLayout();
    toast(`Showing ${CFG.pianoOctaves} octave${CFG.pianoOctaves > 1 ? 's' : ''} (C${CFG.pianoOct}–C${CFG.pianoOct + CFG.pianoOctaves})`, 1600);
  },
  sustain() {
    CFG.sustain = !CFG.sustain; store.set('sustain', CFG.sustain);
    toast(CFG.sustain ? 'Sustain ON' : 'Sustain OFF', 1400, CFG.sustain ? 'lock' : '');
  },
  scale() { applyScale((scaleIdx + 1) % SCALES.length); },
  hands() { CFG.skin = (CFG.skin + 1) % SKINS.length; toast(SKINS[CFG.skin]); },
  dim() { CFG.dimIdx = (CFG.dimIdx + 1) % DIMS.length; toast(`Background dim ${Math.round(DIMS[CFG.dimIdx] * 100)}%`); },
  notes() { CFG.noteLabels = !CFG.noteLabels; store.set('noteLabels', CFG.noteLabels); toast(CFG.noteLabels ? 'Note names on' : 'Note names off'); },
  panel() { CFG.log = !CFG.log; store.set('log', CFG.log); toast(CFG.log ? 'Tracking panel on' : 'Tracking panel off'); },
  strings() { $('#stringsPanel').classList.toggle('open'); lastRenderedVersion = -1; renderStringsPanel(); },
  lockAll() { lockAllStrings(); },
  screenLock() {
    CFG.screenLock = !CFG.screenLock;
    if (CFG.screenLock) {
      // release any active hand drags immediately so nothing moves
      for (const h of hands) { if (h.drag) { h.drag.s.drag = 0; h.drag = null; } if (h.pinch) h.mode = 'spent'; }
      log('screen lock ON', 'no new strings', null, 'lock');
      toast('🔒 Screen LOCKED — new strings & edits blocked (you can still play)', 2400, 'lock');
    } else {
      log('screen lock OFF', 'editing enabled', null, 'good');
      toast('🔓 Screen unlocked — you can add & edit strings', 1900, 'good');
    }
    updateHud();
  },
  autoLock() {
    CFG.autoLock = !CFG.autoLock;
    if (!SIM) store.set('autoLock', CFG.autoLock);
    toast(CFG.autoLock ? '🔒 Auto-lock ON — new strings lock on release' : '🔓 Auto-lock OFF — strings stay movable', 2100, CFG.autoLock ? 'lock' : 'good');
    updateHud();
  },
  undo: undoString,
  snap: () => snapAll(false),
  mirror() {
    CFG.mirror = !CFG.mirror;
    // flip existing strings horizontally instead of wiping them
    for (const s of strings) { s.a.x = W - s.a.x; s.b.x = W - s.b.x; }
    hands = []; toast(CFG.mirror ? 'Mirrored' : 'Not mirrored');
  },
  full() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); },
  hud() { CFG.hud = !CFG.hud; },
  loadScale() { loadFullScaleStrings(CFG.scaleOctaves); },
  strum() { strumStrings('up'); },
  help() { $('#help').classList.toggle('open'); },
  camera() { if (SIM) return; if (cams.length < 2) return toast('Only one camera found'); useCamera((camIdx + 1) % cams.length); },
  title() {
    if (!LAYOUTS[CFG.layout].title) return toast('Titles show in the Reel layout — press V to switch', 2500);
    $('#titleText').value = CFG.title; $('#titleBox').style.display = 'flex'; $('#titleText').focus(); $('#titleText').select();
  },
};
const KEYS = {
  ' ': 'record', r: 'record', v: 'layout', s: 'sound', k: 'scale', h: 'hands', b: 'dim',
  n: 'notes', l: 'panel', z: 'undo', c: 'snap', backspace: 'snap', m: 'mirror', f: 'full',
  u: 'hud', '?': 'help', '/': 'help', p: 'camera', t: 'title',
  x: 'lockAll', q: 'screenLock', a: 'autoLock', d: 'strings',
  g: 'mode', '[': 'octDown', ']': 'octUp', o: 'octSpan', e: 'sustain',
  j: 'loadScale', y: 'strum',
};
function closeTitle(save) {
  if (save) { CFG.title = $('#titleText').value; store.set('title', CFG.title); toast('Title saved', 1500, 'good'); }
  $('#titleBox').style.display = 'none'; $('#titleText').blur();
}
$('#titleOk').addEventListener('click', () => closeTitle(true));
$('#titleCancel').addEventListener('click', () => closeTitle(false));
$('#titleText').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Escape') closeTitle(false);
  else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); closeTitle(true); }
});
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !started) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
  const k = e.key.toLowerCase();

  // In Piano Mode with KB Keys active, computer keyboard plays all 12 chromatic notes/octave!
  if (CFG.mode === 'piano' && CFG.kbPlay) {
    if (k === 'escape') {
      CFG.kbPlay = false; releaseAllPianoKeys();
      toast('KB Keys OFF — app shortcuts active', 1600); updateHud(); return;
    }
    if (k === '[' || k === '-') { e.preventDefault(); actions.octDown(); updateHud(); return; }
    if (k === ']' || k === '=') { e.preventDefault(); actions.octUp(); updateHud(); return; }
    if (k === ' ') { e.preventDefault(); actions.record(); updateHud(); return; }
    if (k in KB_MAP) {
      e.preventDefault();
      // Number keys 1..9,0 play active strings directly in Strings Mode!
  if (CFG.mode === 'strings' && /^[0-9]$/.test(k)) {
    const idx = k === '0' ? 9 : (+k - 1);
    const live = liveStrings().sort((p, q) => p.midi - q.midi);
    const s = live[idx];
    if (s) {
      e.preventDefault(); sound.init();
      const m = mid(s.a, s.b);
      if (pluckString(s, 0.5, 0.72, m.x, m.y)) { log(`key ${k}`, `play ${displayNote(s.midi)}`, s.hue, 'play'); stats.plucks++; }
    }
    return;
  }
  if (e.repeat) return;
      const midi = pianoLayout.startMidi + KB_MAP[k];
      if (midi >= 24 && midi <= 108) {
        kbKeyState.set(k, midi);
        pressPianoKey(midi, `kb:${k}`, 0.82, `key ${k.toUpperCase()}`);
      }
      return;
    }
  }
  // Number keys 1..9,0 play active strings directly in Strings Mode!
  if (CFG.mode === 'strings' && /^[0-9]$/.test(k)) {
    const idx = k === '0' ? 9 : (+k - 1);
    const live = liveStrings().sort((p, q) => p.midi - q.midi);
    const s = live[idx];
    if (s) {
      e.preventDefault(); sound.init();
      const m = mid(s.a, s.b);
      if (pluckString(s, 0.5, 0.72, m.x, m.y)) { log(`key ${k}`, `play ${displayNote(s.midi)}`, s.hue, 'play'); stats.plucks++; }
    }
    return;
  }
  if (e.repeat) return;
  const act = KEYS[k];
  if (!act) return;
  e.preventDefault(); actions[act](); updateHud();
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (kbKeyState.has(k)) {
    const midi = kbKeyState.get(k);
    kbKeyState.delete(k);
    releasePianoKey(midi, `kb:${k}`);
  }
});
addEventListener('blur', releaseAllPianoKeys);
document.querySelectorAll('#bar [data-act]').forEach((b) => b.addEventListener('click', () => { actions[b.dataset.act](); b.blur(); updateHud(); }));
let idleT = 0;
function wakeBar() {
  document.body.classList.remove('idle'); clearTimeout(idleT);
  if (IS_TOUCH) return; // keep controls always accessible on mobile/tablet touchscreens
  idleT = setTimeout(() => {
    if (!started) return;
    if ($('#stringsPanel').classList.contains('open') || $('#help').classList.contains('open')) return;
    document.body.classList.add('idle');
  }, 4000);
}
addEventListener('mousemove', wakeBar);
addEventListener('pointerdown', wakeBar);

// ---------------------------------------------------------------- simulated hands (demo + testing)
const HAND_OPEN = [[0, 0], [-.35, .25], [-.6, .5], [-.75, .75], [-.85, .95], [-.25, 1], [-.3, 1.4], [-.32, 1.65], [-.33, 1.85],
  [0, 1.05], [0, 1.5], [0, 1.78], [0, 2], [.22, 1], [.25, 1.4], [.27, 1.65], [.28, 1.85], [.42, .88], [.5, 1.2], [.55, 1.4], [.58, 1.58]];
const HAND_PINCH = HAND_OPEN.map((p) => [...p]);
Object.assign(HAND_PINCH, { 3: [-.68, .85], 4: [-.56, 1.22], 6: [-.36, 1.38], 7: [-.47, 1.4], 8: [-.56, 1.27] });
const HAND_FIST = HAND_OPEN.map((p) => [...p]);
Object.assign(HAND_FIST, { 3: [-.4, .7], 4: [-.15, .85], 6: [-.25, 1.25], 7: [-.22, .95], 8: [-.2, .78], 10: [0, 1.3], 11: [0, 1.0], 12: [0, .82],
  14: [.22, 1.25], 15: [.22, .97], 16: [.2, .78], 18: [.42, 1.1], 19: [.4, .9], 20: [.38, .75] });
function synth(pose, cx, cy, side, size = 130) {
  const base = pose === 'pinch' ? HAND_PINCH : pose === 'fist' ? HAND_FIST : HAND_OPEN;
  const ref = base[8];
  return base.map(([x, y]) => ({ x: cx + (x - ref[0]) * side * size, y: cy - (y - ref[1]) * size }));
}
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
function simScript(t) {
  const T = t % 16, sx = 1, sy = 1, out = [];
  const H2 = (pose, x, y, side) => out.push(synth(pose, x * sx, y * sy, side));
  const build = (t0, a0, b0, a1, b1) => {
    const k = (T - t0) / 0.9;
    const pose = T < t0 + 1.1 ? 'pinch' : 'open';
    H2(pose, lerp(a0[0], a1[0], k), lerp(a0[1], a1[1], k), -1);
    H2(pose, lerp(b0[0], b1[0], k), lerp(b0[1], b1[1], k), 1);
  };
  const swing = (x0, x1, y0, y1, hz, t0) => { const k = 0.5 - 0.5 * Math.cos((T - t0) * hz * Math.PI * 2); return [lerp(x0, x1, k), lerp(y0, y1, k)]; };
  if (T < 0.6) { H2('open', 760, 560, -1); H2('open', 1160, 560, 1); }
  else if (T < 1.7) build(0.6, [880, 460], [1040, 460], [430, 420], [1400, 330]);
  else if (T < 5.6) {
    const k = 0.5 - 0.5 * Math.cos((T - 2.2) * 1.9), hold = T < 2.2 ? [1400, 330] : [lerp(1400, 800, k), lerp(330, 390, k)];
    H2('open', ...swing(560, 590, 640, 220, 1.4, 1.7), -1); H2('pinch', ...hold, 1);
  }
  else if (T < 5.9) { H2('open', 760, 760, -1); H2('open', 1160, 700, 1); }
  else if (T < 7.1) build(5.9, [850, 640], [1080, 640], [560, 700], [1350, 650]);
  else if (T < 8.6) build(7.1, [700, 860], [900, 860], [380, 920], [1100, 800]);
  else if (T < 10.2) { H2('open', 300, 1000, -1); H2('open', ...swing(1050, 700, 150, 1000, 0.65, 8.6), 1); }
  else if (T < 13.2) { H2('open', ...swing(620, 660, 1000, 200, 0.8, 10.2), -1); H2('open', ...swing(1010, 960, 200, 1000, 0.8, 10.2), 1); }
  else if (T < 14.4) { H2('fist', 760, 560, -1); H2('fist', 1160, 560, 1); }
  else { H2('open', 760, 560, -1); H2('open', 1160, 560, 1); }
  return out;
}

// ---------------------------------------------------------------- main loop
let lastVT = -1, fpsT = performance.now(), fpsN = 0, started = false, trackedAt = 0;
function track(nowMs) {
  if (video.readyState < 2 || video.currentTime === lastVT) return;
  pictureAt = nowMs;
  if (stats.ms > 11 && nowMs - trackedAt < 28) return;
  lastVT = video.currentTime; trackedAt = nowMs; fpsN++;
  try { handleHands(detectHands(), nowMs); trackErrors = 0; }
  catch (err) {
    console.error('tracking', err);
    if (++trackErrors === 5) {
      trackers = []; splitView = false;
      toast('Restarting hand tracking…', 3000, 'warn');
      makeTrackers('CPU').catch((e) => toast(explain(e), 8000, 'warn'));
    }
  }
}
function loop(nowMs) {
  requestAnimationFrame(loop);
  try {
    if (SIM) { if (started) { handleHands(simScript((nowMs - simStart) / 1000).map((hd) => hd.map((p) => ({ x: crop.ox + p.x / 1920 * crop.dw, y: crop.oy + p.y / 1080 * crop.dh }))), nowMs); fpsN++; } }
    else if (trackers.length) track(nowMs);
    render(nowMs);
    coach(nowMs);
  } catch (err) { console.error(err); }
  if (nowMs - fpsT > 1000) {
    stats.fps = Math.round(fpsN * 1000 / (nowMs - fpsT));
    fpsN = 0; fpsT = nowMs;
    $('#hudFps').textContent = `${stats.fps} fps`;
  }
}

function explain(err) {
  const name = err && err.name, msg = (err && err.message) || String(err);
  if (name === 'NotAllowedError' && /system/i.test(msg)) return 'Your OS is blocking the camera for this browser. Enable Camera permission in Privacy settings, then restart the browser.';
  if (name === 'NotAllowedError') return 'The camera is blocked for this page. Click the camera icon in the address bar, choose Allow, then click Start again.';
  if (name === 'NotReadableError') return 'Another app is using the camera. Close Zoom, Teams, OBS or other camera apps, then try again.';
  if (name === 'NotFoundError') return 'No camera was found. Plug one in, then try again — or use Try live demo.';
  if (name === 'InsecureError') return 'The browser only allows the camera on https:// or http://localhost. Open the hosted Vercel URL or run app/serve.py locally.';
  return `Could not start: ${msg}`;
}

let simStart = 0;
async function boot(quickSargam = false) {
  const status = (m) => ($('#status').textContent = m);
  $('#go').disabled = true;
  sound.init();
  try {
    if (!SIM && !quickSargam) {
      status('Asking for the camera… choose Allow if the browser asks.');
      const info = await startCamera();
      if (!trackers.length) await loadModel(status);
      toast(info, 3000, 'good');
    } else if (quickSargam && !SIM) {
      // Launch immediately with Sa Re Ga Ma strings; try camera in background without blocking!
      startCamera().then((info) => {
        loadModel(() => {}).catch(() => {});
        toast(info, 2500, 'good');
      }).catch(() => toast('Playing without camera — use mouse, drag, or keys 1–8!', 3200, 'good'));
    }
    simStart = pictureAt = performance.now();
    started = true; logLines.length = 0;
    $('#start').style.display = 'none';
    sound.warm(); wakeBar(); updateHud();
    if (quickSargam) {
      scaleIdx = 0; store.set('scale', 0);
      CFG.mode = 'strings'; store.set('mode', 'strings');
      CFG.labelMode = 'both'; store.set('labelMode', 'both');
      setTimeout(() => loadFullScaleStrings(1), 160);
    }
  } catch (err) {
    console.error(err);
    $('#go').disabled = false;
    status(explain(err));
  }
}

setLayout();
updateHud();
requestAnimationFrame(loop);
$('#go').addEventListener('click', () => boot(false));
$('#goSargam').addEventListener('click', () => boot(true));
if (SIM) {
  $('#go').textContent = 'Start demo';
  $('#start p.lead').textContent = 'Demo mode: simulated hands pull and play glowing strings. Turn your sound on, or drag your mouse across strings anytime.';
}
window.__app = { strings, get hands() { return hands; }, particles, CFG, sound, stats, logLines, lockAllStrings, setStringLocked, addChord, loadFullScaleStrings, strumStrings, playAarohAvroh, pianoLayout: () => pianoLayout, pressPianoKey, releasePianoKey, get split() { return splitView; } };
