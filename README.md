# Air Instrument

> Play glowing strings in thin air with your webcam, lock your scale, explore **Sa Re Ga Ma** ragas, switch to a **12-note multi-octave glass Piano**, and perform with **11 synthesized instruments** — all directly in your browser. Zero installs, zero samples, 100% local & private.

[![Made with Web Audio](https://img.shields.io/badge/Audio-Web%20Audio%20API-7be8ff?style=flat-square)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
[![Hand Tracking](https://img.shields.io/badge/Tracking-MediaPipe%20Hands-ff7be8?style=flat-square)](https://developers.google.com/mediapipe)
[![Deploy with Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel)](https://vercel.com/new/clone?repository-url=https://github.com/AmanMishra107/air-instrument)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffd166?style=flat-square)](LICENSE)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/AmanMishra107/air-instrument)

![Air Instrument demo preview](docs/demo.gif)

---

## Highlights

- **Play your way** — webcam hand tracking, mouse/touch drag & click, multi-touch tablets/phones, or computer keyboard.
- **Full-scale Strings + Sa Re Ga Ma** — load **every note** of any scale or raga (1 or 2 octaves) in one click, with proper Sargam (`Sa Re Ga Ma Pa Dha Ni Ṡa`), komal/tivra markers, and selectable **Root (`Sa`)**.
- **12-Note Multi-Octave Glass Piano** — translucent frosted-glass keys spanning C1–C7 (1, 2, or 3 octaves visible at once) with 4 precision hand-trigger modes so you never hit accidental keys.
- **11 Real-Time Synthesized Instruments** — including **Sitar**, **Bansuri**, **Flute**, **Violin**, **Piano**, **Guitar**, **Harp**, **Electric**, **Glass**, **Marimba**, and **Synth Pad**.
- **Vibrato, Pitch Bend (*Meend*) & Hammer-On** — wiggle, pull, or slide on any string with your mouse, touch, or webcam hand.
- **String Lock & Stage (Screen) Lock** — auto-lock strings on release, lock/unlock individual strings, or freeze the entire stage (`Q`) so no new strings or edits happen during a performance.
- **Built-in Studio Tools** — **Tanpura** (`Sa–Pa–Ṡa`) drone, tabla-style **Metronome**, **Aaroh–Avroh**, **Strum**, **Melody Looper**, and **MP4 / WebM Video Recorder**.
- **Mobile & Tablet Ready** — responsive 3-tier UI, bottom-sheet Studio drawer on phones, `100dvh` safe areas, smart portrait defaults, and true multi-touch strumming & vibrato.
- **100% Private** — your camera video never leaves your device.

---

## 11 Synthesized Instruments

Every instrument is generated live in code via the Web Audio API — no external audio samples to download.

| Instrument | Engine | Notes |
|---|---|---|
| **Guitar** | Karplus-Strong | Wooden acoustic body resonances + pluck notch filter |
| **Harp** | Karplus-Strong | Warm, open orchestral string tone |
| **Electric** | Karplus-Strong + Waveshaper | Overdriven lead tone with cabinet low-pass & mid boost |
| **Glass** | Additive synthesis | Shimmering crystal bell partials |
| **Piano** | Multi-harmonic additive | Unison-detuned partials, felt hammer transient & soundboard resonance |
| **Flute** | Sustained oscillator + breath | Filtered air-jet noise, soft harmonics & natural vibrato |
| **Violin** | Sustained bowed + formants | Warm dual-oscillator bow with wooden body EQ & vibrato |
| **Marimba** | Harmonic bar synthesis | Woody fundamental + 4th & 10th overtones |
| **Synth Pad** | Triple-oscillator analog | Lush detuned saw/triangle pad with sweeping resonant filter |
| **Sitar** | Harmonic + jawari buzz | Metallic overtones, mizrab pluck & sympathetic shimmer |
| **Bansuri** | Sustained bamboo flute | Deep airy tone with gentle *meend* glide & warm breath |

Sustained instruments (**Flute**, **Violin**, **Synth Pad**, **Bansuri**) hold smoothly while keys or fingers remain pressed and respond to live pitch bend and vibrato.

---

## Sa Re Ga Ma (Sargam) & 12 Scales / Ragas

Choose any **Root (`Sa`: C through B)** and switch note labels anytime between **`Sa · ABC`**, **`Sa Re Ga`**, and **`C D E`**.

| Scale / Raga | Swaras |
|---|---|
| **Bilawal** *(Major / Sa Re Ga Ma)* | `Sa Re Ga Ma Pa Dha Ni` |
| **Yaman** *(Kalyan · Tivra Ma)* | `Sa Re Ga Ma♯ Pa Dha Ni` |
| **Bhairavi** *(Komal)* | `Sa re ga Ma Pa dha ni` |
| **Kafi** *(Dorian)* | `Sa Re ga Ma Pa Dha ni` |
| **Bhairav** | `Sa re Ga Ma Pa dha Ni` |
| **Bhupali** *(Major Pentatonic)* | `Sa Re Ga Pa Dha` |
| **Minor (Natural)** | `Sa Re ga Ma Pa dha ni` |
| **Minor Pentatonic** | `Sa ga Ma Pa ni` |
| **Major (Ionian)** | `Sa Re Ga Ma Pa Dha Ni` |
| **Hirajoshi** *(Dreamy)* | `Sa Re ga Pa dha` |
| **Minor Blues** | `Sa ga Ma Ma♯ Pa ni` |
| **Chromatic (12 notes)** | All 12 semitones |

- Click **`+ Full Scale`** (or press **`J`**) to spawn **every note of the active scale + closing `Ṡa`** evenly tapered across the screen (toggle **1 Oct** or **2 Oct**).
- Click **Quick play: Sa Re Ga Ma** on the Start Screen to jump straight into 8 glowing Sargam strings (`Sa Re Ga Ma Pa Dha Ni Ṡa`).
- Changing your **Scale** or **Root (`Sa`)** automatically updates scale-built strings.
- Lower octave notes show the **mandra** dot (`̣`) and upper octave notes show the **taar** dot (`̇`).

---

## 12-Note Multi-Octave Glass Piano (`G`)

Press **`G`** (or click **Piano** in the dock) to switch to a translucent frosted-glass keyboard covering **all 12 chromatic notes per octave** across **C1–C7**.

- **1, 2, or 3 octaves** visible at once (`O` key or `2 Oct` button).
- **Shift octave range** anytime with **`[` / `]`** (or **`− Oct` / `+ Oct`**).
- **4 Webcam Hand Trigger Modes** (select in the top piano bar):
  - **`Hand: Pinch`** *(default)* — hover your index finger silently to aim with a glowing target ring & live note badge, then **pinch thumb + index** to press **one exact key** cleanly.
  - **`Hand: Tap`** — hover silently, then **flick your index finger downward** to strike the key.
  - **`Hand: Index`** — single index finger with settle dwell, inner-key dead-zone, and cooldown.
  - **`Hand: All 5`** — multi-finger chords with dwell & cooldown protection.
- **Hands & aim cursors draw on top** of the semi-transparent glass keys so you always see your exact finger position.
- **Mouse / multi-touch:** click or slide across keys for glissandos (multi-touch supports chords).
- **Computer keyboard play** *(auto-enabled in Piano Mode; `Esc` to disable)*:
  - **Lower octave (12 notes):** `Z X C V B N M` (white) · `S D G H J` (black)
  - **Upper octave (12 notes + top C):** `Q W E R T Y U I` (white) · `2 3 5 6 7` (black)

---

## String Controls, Vibrato & Locks

### Gestures (Strings Mode)
- **Create a string:** pinch thumb + index on both hands and pull apart.
- **Pin & lock:** open your fingers — once both ends are released, **Auto-Lock** freezes pitch and position.
- **Play:** flick any outstretched fingertip across a string, drag with mouse/touch, or press **`1–9, 0`**.
- **Vibrato (`~VIB`), Pitch Bend & Hammer-On (`H`):**
  - **Mouse / Touch:** click & hold a string, then **wiggle back and forth** for vibrato, **pull up/down** to bend pitch (±2 semitones), or **reverse/slide quickly** for a crisp hammer-on.
  - **Webcam hand:** pinch on the **middle** of any string (works even when locked!) and wiggle/pull — or wiggle your index fingertip over a ringing string.
- **Clear unlocked strings:** hold both fists for `0.6 s` (shows a circular progress ring).

### Locking System
- **Auto-Lock (`A`):** automatically locks newly created strings once both hands release.
- **Per-String Lock:** click the **padlock badge** directly below any string, or toggle it inside the **Studio drawer (`D`)**.
- **Lock / Unlock All (`X`):** protect or unlock every string in one click.
- **Screen Lock / Stage Lock (`Q`):** freezes the entire stage — blocks new strings, drags, chord loads, undo, clear, and scale retuning while keeping **playing, vibrato, and piano** 100% responsive.

---

## Studio Tools

- **Tanpura Drone (`Sa–Pa–Ṡa`):** hypnotic background drone tuned automatically to your chosen `Sa` root, with a dedicated **Drone** level slider.
- **Metronome (`Beat`):** soft tabla-style pulse (`50–180 BPM`) with a live pulsing HUD beat indicator.
- **Aaroh–Avroh & Strum (`Y`):** play the ascending & descending scale or sweep all strings smoothly.
- **Melody Looper (`● Loop`):** record notes from Strings or Piano and loop them seamlessly so you can layer another instrument over your loop.
- **Instant Chords & 12-Note Set:** load `Em`, `Am`, `C`, `G`, `Dm`, or a full **12-note chromatic set** from the Studio drawer.
- **Mixer:** live **Volume**, **Reverb**, and **Drone** sliders persisted in `localStorage`.
- **Built-in Recorder (`Space` / `R`):** 3-2-1 countdown recording of canvas + synthesized audio to MP4/WebM in **16:9**, **9:16**, **9:16 stacked**, or **Reel** (with editable title).

---

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `J` | Load full scale (`+ Full Scale`) as strings |
| `1` – `9`, `0` | Play individual strings directly (Strings Mode) |
| `Y` | Strum all strings |
| `G` | Switch between **Strings Mode** and **12-Note Piano Mode** |
| `S` / `K` | Cycle instrument / Cycle scale or raga |
| `Q` | **Screen Lock** (blocks new strings & edits; play stays on) |
| `X` / `A` | Lock/Unlock all strings / Toggle Auto-Lock on release |
| `D` | Open / close **Studio & Strings Drawer** |
| `Space` / `R` | Record MP4 / WebM video |
| `V` / `T` | Cycle layout (16:9, 9:16, stacked, Reel) / Edit Reel title |
| `[` / `]` | Piano octave down / up |
| `O` / `E` | Piano visible octaves (1 / 2 / 3) / Sustain pedal |
| `Z` / `C` | Undo last unlocked string / Clear unlocked strings |
| `H` / `B` | Hand skeleton style / Background dimming |
| `N` / `L` | Note & Swara labels / Live tracking panel |
| `P` / `M` | Next camera / Mirror camera |
| `F` / `U` / `?` | Fullscreen / Hide UI overlays / Help panel |

---

## Project Structure

Plain HTML, JavaScript, Canvas 2D, and Web Audio — **no build step required**.

| Path | Description |
|---|---|
| `app/index.html` | Responsive 3-tier studio UI, Start Screen, Studio drawer, Help modal & styles |
| `app/app.js` | Hand tracking, gestures, string physics, vibrato/hammer, 12-note Piano, 11 instruments, Sargam engine, Tanpura, metronome, looper & recorder |
| `app/lib/`, `app/models/` | Bundled MediaPipe Hand Landmarker WASM runtime and model (`hand_landmarker.task`) |
| `app/serve.py` | Lightweight local Python server for webcam access on `http://localhost:8777` |
| `vercel.json`, `.vercelignore` | Static Vercel hosting config (`outputDirectory: "app"`, WASM/model MIME & cache headers, `camera=(self)`) |
| `docs/demo.gif` | Demo animation |

---

## Run Locally

Requires **Python 3** and a modern browser (**Chrome** recommended).

```bash
git clone https://github.com/AmanMishra107/air-instrument.git
cd air-instrument/app
python serve.py
```

Open **`http://localhost:8777`** (or **`http://localhost:8777/?sim`** for demo mode without a webcam).

### Testing on Mobile / Tablet
- **Desktop preview:** open Chrome DevTools (`F12`) → Device Toolbar (`Ctrl+Shift+M`).
- **Real phone/tablet:** deploy to **Vercel** (recommended — mobile browsers require `https://` for webcam access).

---

## Deploy on Vercel

This repository is pre-configured with [`vercel.json`](vercel.json) — no framework or build step needed.

### Option 1: One-click GitHub Import (Recommended)
1. Click **[Deploy with Vercel](https://vercel.com/new/clone?repository-url=https://github.com/AmanMishra107/air-instrument)** or visit https://vercel.com/new.
2. Select **`AmanMishra107/air-instrument`**.
3. Leave all build settings at their defaults and click **Deploy**.

### Option 2: Vercel CLI
```bash
npx vercel login
npx vercel --prod
```

---

## Troubleshooting

- **Camera blocked:** Click the camera icon in the browser address bar and select **Allow**, then reload.
- **Black camera feed:** Another camera (e.g. OBS Virtual Camera) may be selected — press **`P`** or choose a camera from the bottom dock.
- **Multiple piano keys pressed by hand:** Make sure the top piano bar is set to **`Hand: Pinch`** (default) or **`Hand: Tap`**.
- **Hands not detected:** Improve front lighting, keep both hands within the frame, and face your palms or fingers toward the camera.
- **Page feels slow:** Close heavy browser tabs; on slower machines the app automatically drops from dual-tile to single-tile tracking.

---

## Credits & License

- **© 2026 Aman Mishra** — Air Instrument enhancements, Sa Re Ga Ma / Sargam engine, 12-note frosted-glass Piano, 11-instrument synthesis (including Sitar & Bansuri), Vibrato/Bend/Hammer-On, String & Stage Locking, Tanpura, Metronome, Looper, responsive mobile/tablet UI, and Vercel hosting configuration.
- Built upon the MIT-licensed [Air Guitar](https://github.com/Ravi-paribrajak/Air_Guitar) base concept by Ravi Paribrajak.
- Hand tracking powered by [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0, license in `app/lib/MEDIAPIPE_LICENSE`).

Released under the [MIT License](LICENSE).
