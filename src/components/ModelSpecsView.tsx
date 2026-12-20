import { ArrowLeft, ExternalLink } from 'lucide-react';
import { StudioButton } from './ui/Primitives';

interface ModelSpecsViewProps {
  onOpenStudio?: () => void;
}

const HOW_TO_USE_STEPS = [
  {
    step: '01',
    title: 'Choose a Pipeline & Prompt',
    detail:
      'Pick Text to Video (T2VA), Keyframes (FL2VA), Omni Ref (Ref2VA), or 2K Upscale in the left rail. Write a scene prompt up to 7,000 characters or click Enhance Prompt for camera and foley direction.',
  },
  {
    step: '02',
    title: 'Dial Format, Camera & Audio',
    detail:
      'Set aspect ratio (21:9 to 9:16), clip duration (4s–15s at 24 fps), resolution (768p or 2K), camera blocking, seed lock, and synchronized 32 kHz stereo ambience mood.',
  },
  {
    step: '03',
    title: 'Generate, Scrub & Export',
    detail:
      'Press Generate Clip (or Cmd/Ctrl+Enter). Screen the take on the 24 fps monitor, inspect frame guides or SMPTE timecode, and click Download Clip to save a 24 fps WebM video.',
  },
  {
    step: '04',
    title: 'Storyboard & Remix Takes',
    detail:
      'Use Storyboard to turn a film treatment into a 4-shot sequence, or open Library to search saved renders and load any clip’s prompt, keyframes, and seed back into Studio.',
  },
];

const SHORTCUTS = [
  { keys: 'Cmd / Ctrl + Enter', action: 'Generate clip from Scene Prompt' },
  { keys: 'Space', action: 'Play or pause screening monitor' },
  { keys: 'Arrow Left / Right', action: 'Step backward or forward 1 frame' },
  { keys: 'Shift + Arrow Left / Right', action: 'Jump backward or forward 1 second (24 frames)' },
  { keys: 'M', action: 'Mute or unmute 32 kHz stereo audio' },
  { keys: 'Esc', action: 'Close fullscreen screening lightbox' },
];

const DEPLOYMENT_PROFILES = [
  {
    profile: 'Full BF16 Pipeline',
    architecture: '33.1B Dense DiT + Qwen3-VL-32B',
    vram: '~124 GB',
    resolution: '768p / 2K',
    useCase: 'Multi-GPU cluster & cloud endpoints',
  },
  {
    profile: 'AdaLN-Pruned Inference',
    architecture: '20.1B Active Weights',
    vram: '~64 GB',
    resolution: '768p Base',
    useCase: 'Single 80 GB A100/H100 node',
  },
  {
    profile: 'Auto CPU Offload',
    architecture: 'Diffusers ModularPipeline',
    vram: '24–48 GB',
    resolution: '768p Base',
    useCase: 'Workstation with host RAM offload',
  },
  {
    profile: 'Quantized GGUF / NVFP4',
    architecture: 'Community ComfyUI Nodes',
    vram: '16–24 GB',
    resolution: '768p Base',
    useCase: 'Consumer workstation inference',
  },
];

const PIPELINE_MODES = [
  {
    code: '01 · T2VA',
    title: 'Text-to-Video & Audio',
    detail:
      'Generates 4 to 15 second clips at 24 fps from natural-language prompts up to 7,000 characters alongside synchronized 32 kHz stereo audio.',
  },
  {
    code: '02 · FL2VA',
    title: 'First / Last Frame Keyframing',
    detail:
      'Locks start and optional end frames so camera trajectories, lighting shifts, and subject motion interpolate cleanly between editorial stills.',
  },
  {
    code: '03 · Ref2VA',
    title: 'Omni-Modal Reference Conditioning',
    detail:
      'Accepts up to 9 role-tagged reference images, 3 reference video clips, and audio beds within a unified sequence architecture.',
  },
  {
    code: '04 · H3-Regenerate-2K',
    title: '2K High-Detail Regeneration',
    detail:
      'Refines 768p base generations up to 2K (1440p short edge) while preserving temporal stability, film grain, and fine surface texture.',
  },
];

export function ModelSpecsView({ onOpenStudio }: ModelSpecsViewProps) {
  return (
    <main className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-black/[0.08] bg-white/90 px-5 py-7 sm:px-8 backdrop-blur-xl shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/[0.08] pb-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.04em] text-[#0E0F12]">
              About Kino H3 &amp; Studio Guide
            </h1>
            <p className="mt-1.5 max-w-[65ch] text-sm text-[#4A4D55]">
              An omni-modal AI video and 32 kHz stereo audio studio powered by MiniMaxAI/MiniMax-H3’s 33B Diffusion Transformer architecture.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onOpenStudio && (
              <StudioButton variant="secondary" size="md" onClick={onOpenStudio}>
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Studio</span>
              </StudioButton>
            )}
            <a
              href="https://huggingface.co/MiniMaxAI/MiniMax-H3"
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-press inline-flex items-center gap-1.5 rounded-full bg-[#0E0F12] px-4 py-2 text-xs font-medium text-white hover:bg-[#23262E] whitespace-nowrap"
            >
              <span>Hugging Face Model Card</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* How to Use Walkthrough */}
        <section aria-label="How to use Kino H3" className="mt-8 border-b border-black/[0.08] pb-8">
          <h2 className="font-display text-lg font-semibold tracking-[-0.03em] text-[#0E0F12]">How to Use</h2>
          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
            {HOW_TO_USE_STEPS.map((item) => (
              <div key={item.step} className="rounded-xl border border-black/[0.08] bg-white/80 p-4">
                <p className="font-mono text-xs font-medium text-[#6B7280] tabular-nums">STEP {item.step}</p>
                <h3 className="mt-1 font-display text-base font-semibold tracking-[-0.02em] text-[#0E0F12]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#4A4D55]">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Keyboard Shortcuts & Engine Behavior */}
        <section aria-label="Keyboard shortcuts" className="mt-8 border-b border-black/[0.08] pb-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold tracking-[-0.03em] text-[#0E0F12]">
              Keyboard Shortcuts
            </h2>
            <p className="text-xs text-[#4A4D55]">
              All generated clips and storyboard sequences persist automatically in browser storage.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2.5 sm:grid-cols-2">
            {SHORTCUTS.map((item) => (
              <div
                key={item.keys}
                className="flex items-center justify-between gap-4 border-b border-black/[0.06] py-2 text-xs"
              >
                <span className="text-[#4A4D55]">{item.action}</span>
                <kbd className="rounded-md border border-black/[0.12] bg-[#F4F5F7] px-2 py-0.5 font-mono text-[11px] font-medium text-[#0E0F12] whitespace-nowrap shrink-0">
                  {item.keys}
                </kbd>
              </div>
            ))}
          </div>
        </section>

        {/* Key Specs Strip */}
        <section aria-label="Core model parameters" className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4 border-b border-black/[0.08] pb-8">
          <div>
            <p className="text-xs text-[#4A4D55]">Parameters</p>
            <p className="mt-1 font-display text-2xl font-semibold tracking-[-0.03em] text-[#0E0F12] tabular-nums">33.1B</p>
            <p className="mt-0.5 text-xs text-[#6B7280]">Dense DiT + Qwen3-VL-32B</p>
          </div>
          <div>
            <p className="text-xs text-[#4A4D55]">Frame Rate</p>
            <p className="mt-1 font-display text-2xl font-semibold tracking-[-0.03em] text-[#0E0F12] tabular-nums">24 fps</p>
            <p className="mt-0.5 text-xs text-[#6B7280]">4s to 15s (96–360 frames)</p>
          </div>
          <div>
            <p className="text-xs text-[#4A4D55]">Resolution Tiers</p>
            <p className="mt-1 font-display text-2xl font-semibold tracking-[-0.03em] text-[#0E0F12] tabular-nums">768p / 2K</p>
            <p className="mt-0.5 text-xs text-[#6B7280]">21:9, 16:9, 4:3, 1:1, 3:4, 9:16</p>
          </div>
          <div>
            <p className="text-xs text-[#4A4D55]">Native Soundtrack</p>
            <p className="mt-1 font-display text-2xl font-semibold tracking-[-0.03em] text-[#0E0F12] tabular-nums">32 kHz</p>
            <p className="mt-0.5 text-xs text-[#6B7280]">Synchronized Stereo AAC</p>
          </div>
        </section>

        {/* Supported Pipelines */}
        <section aria-label="Workflow pipelines" className="mt-10">
          <h2 className="font-display text-lg font-semibold tracking-[-0.03em] text-[#0E0F12]">Supported Pipelines</h2>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 border-y border-black/[0.08] divide-y md:divide-y-0 md:divide-x divide-black/[0.08]">
            {PIPELINE_MODES.map((pipe, idx) => (
              <div
                key={pipe.code}
                className={`py-6 ${idx % 2 === 0 ? 'md:pr-8' : 'md:pl-8'} ${idx >= 2 ? 'md:border-t md:border-black/[0.08]' : ''}`}
              >
                <p className="font-mono text-xs font-medium text-[#4A4D55] tabular-nums">{pipe.code}</p>
                <h3 className="mt-1.5 font-display text-base font-semibold tracking-[-0.02em] text-[#0E0F12]">{pipe.title}</h3>
                <p className="mt-2 max-w-[54ch] text-xs leading-relaxed text-[#4A4D55]">{pipe.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Hardware & Quantization Table */}
        <section aria-label="Deployment profiles" className="mt-10">
          <h2 className="font-display text-lg font-semibold tracking-[-0.03em] text-[#0E0F12]">
            Hardware &amp; Diffusers Deployment Profiles
          </h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-black/[0.09]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-black/[0.08] bg-[#F4F5F7] text-[#4A4D55]">
                  <th className="px-4 py-3 font-medium">Profile</th>
                  <th className="px-4 py-3 font-medium">Components</th>
                  <th className="px-4 py-3 font-medium text-right">VRAM Target</th>
                  <th className="px-4 py-3 font-medium">Output</th>
                  <th className="px-4 py-3 font-medium">Environment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] bg-white">
                {DEPLOYMENT_PROFILES.map((row) => (
                  <tr key={row.profile} className="transition-colors hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3 font-medium text-[#0E0F12]">{row.profile}</td>
                    <td className="px-4 py-3 text-[#4A4D55]">{row.architecture}</td>
                    <td className="px-4 py-3 text-right font-mono font-medium text-[#0E0F12] tabular-nums">{row.vram}</td>
                    <td className="px-4 py-3 font-mono text-[#4A4D55] tabular-nums">{row.resolution}</td>
                    <td className="px-4 py-3 text-[#4A4D55]">{row.useCase}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
