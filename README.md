# Air Instrument

Pull glowing strings out of thin air with your webcam, lock them in place, play full **Sa Re Ga Ma (Sargam)** and Western scales, switch to a **12-note multi-octave frosted-glass Piano**, and perform with **11 synthesized instruments** — all directly in your browser.

**© 2026 Aman Mishra** · Based on MIT-licensed [Air Guitar](https://github.com/Ravi-paribrajak/Air_Guitar) and [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0).

## Features
- **11 Synthesized Instruments (zero external samples):** Guitar, Harp, Electric, Glass, Piano, Flute, Violin, Marimba, Synth Pad, **Sitar**, and **Bansuri**.
- **Sa Re Ga Ma (Sargam) & 12 Scales/Ragas:** Bilawal, Yaman (Kalyan), Bhairavi, Kafi, Bhairav, Bhupali, Minor, Minor Pentatonic, Major, Hirajoshi, Blues, and Chromatic (12 notes), with selectable **Root (`Sa: C`–`B`)** and **Swara / ABC / Both** labels.
- **Full-Scale Strings (`+ Full Scale` / `J`):** Load every single note of your active scale across 1 or 2 octaves in one click.
- **String Lock & Screen Lock (`Q`):** Auto-lock new strings on release (`A`), lock/unlock individual strings via padlock badges, lock/unlock all (`X`), or freeze the entire stage with **Screen Lock (`Q`)** so no new strings or edits happen while performing.
- **12-Note Multi-Octave Glass Piano (`G`):** 1, 2, or 3 full chromatic octaves across C1–C7, with 4 webcam hand trigger modes (**Pinch**, **Tap**, **Index**, **All 5**), mouse/multi-touch glissandos, sustain (`E`), and computer keyboard play (`Z–M` / `Q–I`).
- **Vibrato, Pitch Bend & Hammer-On:** Click/hold and wiggle on any string with mouse, touch, or webcam hand for real-time vibrato (`~VIB`), pitch bend (*meend*), and hammer-on (`H`) effects.
- **Studio Tools:** **Tanpura** drone (`Sa–Pa–Ṡa`), **Metronome** beat with BPM slider, **Aaroh–Avroh**, **Strum (`Y`)**, **Melody Looper**, and built-in **MP4/WebM Recorder**.
- **Mobile & Tablet Responsive:** Safe-area aware, dynamic `100dvh`, true multi-touch strumming & vibrato, bottom-sheet Studio drawer on phones, and smart portrait defaults.
- **100% Local & Private:** Video processing and audio synthesis stay entirely on your device.

## Run Locally
```bash
cd app
python serve.py
```
Open `http://localhost:8777` (or `http://localhost:8777/?sim` for demo mode without a webcam).

## Deploy on Vercel
This repository includes a pre-configured `vercel.json` (static hosting serving `app/` directly with proper `.wasm`, `.task`, caching, and `camera=(self)` headers — no build step required).

```bash
npx vercel --prod
```

Or import `https://github.com/AmanMishra107/air-instrument` directly in the [Vercel Dashboard](https://vercel.com/new) and click **Deploy**.
