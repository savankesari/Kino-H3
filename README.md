# Kino H3 — MiniMax-H3 Video & Audio Studio

**Kino H3** is an editorial AI video and synchronized stereo audio generation studio built around [`MiniMaxAI/MiniMax-H3`](https://huggingface.co/MiniMaxAI/MiniMax-H3) (33.1B dense DiT + Qwen3-VL-32B omni-modal architecture).

---

## About

MiniMax-H3 unifies cinematic 24 fps video synthesis (4s to 15s, 768p to 2K across 6 aspect ratios) with native 32 kHz stereo audio generation inside a single diffusion transformer. **Kino H3** wraps those pipelines inside a distraction-free workspace with:

- **Four MiniMax-H3 Workflows:** Text-to-Video & Audio (**T2VA**), First/Last Frame Keyframing (**FL2VA**), Omni-Modal Reference Conditioning (**Ref2VA**), and **2K Detail Regeneration** (`H3-Regenerate-2K`).
- **Director Prompt Assistance:** Server-side Gemini prompt expansion (`POST /api/prompt/enhance`) and 4-shot treatment breakdowns (`POST /api/storyboard/generate`).
- **24 fps Screening Monitor:** Frame-accurate SMPTE timecode playback (`HH:MM:SS:FF`), framing guides, synchronized Web Audio API ambient stereo synthesis, and client-side WebM export.
- **Hugging Face Inference + Local Renderer:** Connects automatically to Hugging Face inference providers when `HF_TOKEN` is configured, and gracefully renders locally at 24 fps whenever a serverless HF endpoint is unavailable.

---

## How to Use

### 1. Compose & Generate in Studio
1. **Pick a Pipeline Workflow** in the left rail:
   - **Text to Video (`T2VA`):** Describe subject, lens, lighting, physics, and motion (up to 7,000 characters), or click one of the starter prompts.
   - **Keyframes (`FL2VA`):** Upload a Start Frame (and optional End Frame) or pick one of the bundled cinema stills.
   - **Omni Ref (`Ref2VA`):** Attach up to 9 reference images and up to 3 motion/audio clips tagged by role (`Subject`, `Environment`, `Visual Style`, `Wardrobe`, `Motion Video`, `Audio Bed`).
   - **2K Upscale (`H3-Regenerate-2K`):** Select an existing take to refine at 2K resolution with adjustable Detail Preservation (`35%–95%`).
2. **Enhance Prompt (Optional):** Click **Enhance Prompt** to expand a rough scene note into camera direction, negative constraints, and a 32 kHz stereo foley cue.
3. **Set Format & Blocking:** Choose aspect ratio (`21:9`, `16:9`, `4:3`, `1:1`, `3:4`, `9:16`), duration (`4s–15s` at 24 fps), resolution (`768p` / `2K`), model variant (`H3 Standard`, `H3 Turbo`, `H3 DiT Full`), camera motion, and 32 kHz stereo soundscape.
4. **Render:** Click **Generate Clip** (or press `Cmd/Ctrl + Enter`). Generated takes appear at the top of **Session Takes** and persist locally in your browser.

### 2. Screen, Inspect & Export
- Use the transport controls (`Play/Pause`, frame-step `←`/`→`, `Return to start`, timeline scrubber, and mute toggle) to review takes frame by frame.
- Toggle rule-of-thirds framing guides or open **Fullscreen Screening** from the top-right corner of the monitor.
- Switch between **Session Takes**, **Audio Track**, and **H3 Payload** (exact JSON payload sent to MiniMax-H3) below the monitor.
- Click **Download Clip** to export a 24 fps `.webm` video (or direct `.mp4` when streamed from a live inference backend).

### 3. Plan Multi-Shot Sequences in Storyboard
1. Open the **Storyboard** tab.
2. Enter a short film treatment and select a target aspect ratio, then click **Generate Shot List** to create a 4-shot sequence with camera blocking and foley cues.
3. Edit shot titles, timing, prompts, or audio notes inline, or click **Load in Studio** on any shot to send it straight into the generator.

### 4. Browse & Remix in Library
- Open **Library** to filter curated MiniMax-H3 reels and saved session takes by workflow or search query, screen clips in fullscreen, or click **Load in Studio** to remix any clip's parameters and seed.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd / Ctrl + Enter` | Generate Clip (while typing in Scene Prompt) |
| `Space` | Play / Pause clip on Screening Monitor |
| `Arrow Left / Right` | Step back / forward 1 frame |
| `Shift + Arrow Left / Right` | Jump back / forward 1 second (24 frames) |
| `M` | Mute / unmute 32 kHz stereo audio |
| `Esc` | Close fullscreen screening lightbox |

---

## Getting Started

### Prerequisites
- Node.js 20+

### Environment Variables
Copy `.env.example` to `.env` (or configure environment secrets in your hosting environment):

- `GEMINI_API_KEY` — Required for **Enhance Prompt** and **Generate Shot List** (`/api/prompt/enhance` and `/api/storyboard/generate`).
- `HF_TOKEN` — *(Optional)* Hugging Face token for live `MiniMaxAI/MiniMax-H3` inference provider lookups. When omitted or when no serverless HF provider is active for the model, Kino H3 runs its local 24 fps studio renderer cleanly.
- `APP_URL` — Public base URL where the app is hosted.

### Scripts

```bash
# Install dependencies
npm install

# Run full-stack Express + Vite dev server on port 3000
npm run dev

# Type-check with TypeScript
npm run lint

# Build production frontend bundle
npm run build

# Run production server
npm start

# Run H3 specification unit tests
npx tsx --test src/utils/h3Spec.test.ts
```

---

## Project Structure

- `server.ts` — Express server hosting Vite middleware in dev, serving production `dist/` in prod, and exposing:
  - `GET /api/studio/capabilities`
  - `POST /api/prompt/enhance`
  - `POST /api/storyboard/generate`
  - `POST /api/generate/video`
- `src/App.tsx` — Single-page studio shell with ambient WebGL edge-blur marquee backdrop and state management.
- `src/components/StudioWorkspace.tsx` — Parameter composer rail, prompt enhancer, keyframe/omni reference controls, and lower session inspector.
- `src/components/ScreeningMonitor.tsx` — 24 fps canvas/video screening monitor, SMPTE transport bar, framing guides, and WebM exporter.
- `src/components/StoryboardView.tsx` — Sequence breakdown generator and shot-list editor.
- `src/components/LibraryView.tsx` — Searchable clip & reel archive.
- `src/components/ModelSpecsView.tsx` — In-app About, How to Use guide, keyboard shortcuts, and MiniMax-H3 architecture/VRAM tables.
- `src/components/ui/edge-blur-marquee-hero.tsx` — Single-pass WebGL curved tunnel marquee backdrop with automatic CSS fallback.
- `src/utils/h3Spec.ts` — Pure MiniMax-H3 validation, 16px-aligned dimension calculation, SMPTE timecode formatting, and payload construction.
