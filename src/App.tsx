import { useCallback, useEffect, useState } from 'react';
import type { GenerationParams, StoryboardShot, StudioCapabilities, VideoClip } from './types/studio';
import { buildH3Payload, clampDuration, computeDimensions } from './utils/h3Spec';
import { loadSavedClips, loadStoryboardShots, saveStoryboardShots, saveUserClips } from './utils/storage';
import { TopBar, type StudioNavTab } from './components/TopBar';
import { EdgeBlurMarqueeHero, type EdgeBlurMarqueeImage } from './components/ui/edge-blur-marquee-hero';
import { StudioWorkspace } from './components/StudioWorkspace';
import { StoryboardView } from './components/StoryboardView';
import { LibraryView } from './components/LibraryView';
import { ModelSpecsView } from './components/ModelSpecsView';
import { ScreeningLightbox } from './components/ScreeningLightbox';
import { StudioToastStack, type ToastNotice } from './components/ui/Toast';

const STUDIO_BACKDROP_ROWS: EdgeBlurMarqueeImage[][] = [
  [
    { src: '/src/assets/images/reel_alpine_train_1797772547440.jpg', alt: 'Alpine viaduct train' },
    { src: '/src/assets/images/reel_kyoto_rain_1797772547969.jpg', alt: 'Kyoto rain alley' },
    { src: '/src/assets/images/keyframe_desert_rover_1797772547522.jpg', alt: 'Namibia dunes rover' },
    { src: '/src/assets/images/reel_ocean_lighthouse_1797772547414.jpg', alt: 'Headland lighthouse swell' },
    { src: '/src/assets/images/reel_atelier_ceramic_1797772545998.jpg', alt: 'Stoneware pottery atelier' },
  ],
  [
    { src: '/src/assets/images/reel_ocean_lighthouse_1797772547414.jpg', alt: 'Atlantic cliffs storm dusk' },
    { src: '/src/assets/images/reel_atelier_ceramic_1797772545998.jpg', alt: 'Spinning stoneware wheel' },
    { src: '/src/assets/images/keyframe_portrait_director_1797772549407.jpg', alt: 'Brutalist concert hall' },
    { src: '/src/assets/images/reel_alpine_train_1797772547440.jpg', alt: 'Swiss misty viaduct' },
    { src: '/src/assets/images/reel_kyoto_rain_1797772547969.jpg', alt: 'Lantern street reflections' },
  ],
  [
    { src: '/src/assets/images/keyframe_desert_rover_1797772547522.jpg', alt: 'Terracotta desert ridge' },
    { src: '/src/assets/images/keyframe_portrait_director_1797772549407.jpg', alt: 'Sunlit concrete window shafts' },
    { src: '/src/assets/images/reel_kyoto_rain_1797772547969.jpg', alt: 'Quiet traditional rain lane' },
    { src: '/src/assets/images/reel_atelier_ceramic_1797772545998.jpg', alt: 'Macro clay studio study' },
    { src: '/src/assets/images/reel_alpine_train_1797772547440.jpg', alt: 'Mountain valley arches' },
  ],
];

function resolveInitialTab(): StudioNavTab {
  if (typeof window === 'undefined') return 'studio';
  const query = new URLSearchParams(window.location.search);
  const tab = query.get('tab');
  if (tab === 'about') return 'specs';
  if (tab === 'storyboard' || tab === 'library' || tab === 'specs' || tab === 'studio') {
    return tab;
  }
  return 'studio';
}

const DEFAULT_PARAMS: GenerationParams = {
  workflow: 't2va',
  prompt: '',
  negativePrompt: 'motion smear, warped faces, temporal flicker',
  aspectRatio: '16:9',
  duration: 8,
  resolution: '768p',
  variant: 'h3-standard',
  cameraMotion: 'slow-dolly-in',
  nativeAudio: true,
  audioCue: 'subtle wind ambience, distant room tone',
  audioMood: 'rain-alley',
  seed: 482910,
  seedLocked: false,
  guidanceScale: 6.5,
  inferenceSteps: 36,
  references: [],
  detailPreservation: 0.75,
};

function deriveTitleFromPrompt(prompt: string, fallback: string): string {
  const clean = prompt.trim().replace(/\s+/g, ' ');
  if (!clean) return fallback;
  const words = clean.split(' ').slice(0, 5).join(' ');
  return words.length > 36 ? `${words.slice(0, 34)}...` : words;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioNavTab>(resolveInitialTab);
  const [clips, setClips] = useState<VideoClip[]>(() => loadSavedClips());
  const [activeClipId, setActiveClipId] = useState<string>(() => loadSavedClips()[0]?.id ?? '');
  const [storyboardShots, setStoryboardShots] = useState<StoryboardShot[]>(() => loadStoryboardShots());
  const [params, setParams] = useState<GenerationParams>(DEFAULT_PARAMS);
  const [capabilities, setCapabilities] = useState<StudioCapabilities | null>(null);
  const [lightboxClip, setLightboxClip] = useState<VideoClip | null>(null);
  const [notices, setNotices] = useState<ToastNotice[]>([]);

  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderStageLabel, setRenderStageLabel] = useState('');

  const pushNotice = useCallback((message: string, tone: ToastNotice['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setNotices((prev) => [...prev.slice(-2), { id, tone, message }]);
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((n) => n.id !== id));
    }, 3800);
  }, []);

  useEffect(() => {
    fetch('/api/studio/capabilities')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setCapabilities(data);
      })
      .catch(() => {
        // Offline or dev reload safe fallback
      });
  }, []);

  const activeClip = clips.find((c) => c.id === activeClipId) ?? clips[0] ?? null;

  const handleUpdateClips = (nextClips: VideoClip[]) => {
    setClips(nextClips);
    saveUserClips(nextClips);
  };

  const handleUpdateShots = (nextShots: StoryboardShot[]) => {
    setStoryboardShots(nextShots);
    saveStoryboardShots(nextShots);
  };

  const handleNewShot = () => {
    setActiveTab('studio');
    setParams({
      ...DEFAULT_PARAMS,
      seed: Math.floor(100000 + Math.random() * 899999),
    });
  };

  const handleGenerate = async () => {
    setIsRendering(true);
    setRenderProgress(8);
    setRenderStageLabel('Preparing MiniMax-H3 diffusion tensor...');

    const activeSeed = params.seedLocked
      ? params.seed
      : Math.floor(100000 + Math.random() * 899999);

    const effectiveParams: GenerationParams = {
      ...params,
      seed: activeSeed,
    };
    if (!params.seedLocked) {
      setParams((prev) => ({ ...prev, seed: activeSeed }));
    }

    const payload = buildH3Payload(effectiveParams);

    const progressTimer = window.setInterval(() => {
      setRenderProgress((prev) => {
        if (prev >= 90) return prev;
        if (prev > 60) {
          setRenderStageLabel(
            payload.generate_audio
              ? 'Synthesizing 32 kHz stereo audio & muxing...'
              : 'Decoding 24 fps latent video frames...',
          );
        } else if (prev > 28) {
          setRenderStageLabel(
            `Denoising ${payload.duration * 24} frames (${payload.width}×${payload.height})...`,
          );
        }
        return prev + 12;
      });
    }, 180);

    try {
      const response = await fetch('/api/generate/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Video generation failed.');
      }

      await new Promise((r) => setTimeout(r, 420));
      window.clearInterval(progressTimer);
      setRenderProgress(100);

      const sourceClip = effectiveParams.sourceClipId
        ? clips.find((c) => c.id === effectiveParams.sourceClipId)
        : undefined;

      const resolution = effectiveParams.workflow === 'upscale-2k' ? '2K' : effectiveParams.resolution;
      const dims = computeDimensions(effectiveParams.aspectRatio, resolution);
      const posterFromRef =
        effectiveParams.firstFrameUrl ||
        effectiveParams.references.find((r) => r.kind === 'image')?.previewUrl ||
        sourceClip?.posterUrl ||
        '';

      const newClip: VideoClip = {
        id: `clip-${Date.now()}`,
        title:
          effectiveParams.workflow === 'upscale-2k' && sourceClip
            ? `${sourceClip.title} (2K)`
            : deriveTitleFromPrompt(effectiveParams.prompt, 'Untitled Studio Take'),
        workflow: effectiveParams.workflow,
        prompt: effectiveParams.prompt.trim() || sourceClip?.prompt || '2K Detail Regeneration',
        negativePrompt: effectiveParams.negativePrompt,
        aspectRatio: effectiveParams.aspectRatio,
        duration: clampDuration(effectiveParams.duration),
        fps: 24,
        resolution,
        width: dims.width,
        height: dims.height,
        variant: effectiveParams.variant,
        cameraMotion: effectiveParams.cameraMotion,
        nativeAudio: effectiveParams.nativeAudio,
        audioCue: effectiveParams.audioCue,
        audioMood: effectiveParams.audioMood,
        seed: activeSeed,
        createdAt: new Date().toISOString(),
        posterUrl: posterFromRef,
        lastFrameUrl: effectiveParams.lastFrameUrl,
        videoUrl: typeof result.videoDataUrl === 'string' ? result.videoDataUrl : undefined,
        renderSource: result.mode === 'hf-inference' ? 'hf-inference' : 'studio-renderer',
        isUserGenerated: true,
      };

      const updated = [newClip, ...clips];
      handleUpdateClips(updated);
      setActiveClipId(newClip.id);
      pushNotice(`Rendered '${newClip.title}' (${newClip.duration}s · ${newClip.resolution}).`, 'success');
    } catch (err: unknown) {
      window.clearInterval(progressTimer);
      pushNotice(err instanceof Error ? err.message : 'Unable to generate clip.', 'error');
    } finally {
      setIsRendering(false);
      setRenderProgress(0);
      setRenderStageLabel('');
    }
  };

  const handleDeleteClip = (clipId: string) => {
    const target = clips.find((c) => c.id === clipId);
    const next = clips.filter((c) => c.id !== clipId);
    handleUpdateClips(next);
    if (activeClipId === clipId) {
      setActiveClipId(next[0]?.id ?? '');
    }
    if (target) {
      pushNotice(`Removed '${target.title}' from Session Takes.`, 'info');
    }
  };

  const handleUpscaleClip = (clip: VideoClip) => {
    setActiveTab('studio');
    setParams({
      ...params,
      workflow: 'upscale-2k',
      sourceClipId: clip.id,
      prompt: clip.prompt,
      aspectRatio: clip.aspectRatio,
      duration: clip.duration,
      resolution: '2K',
      cameraMotion: clip.cameraMotion,
      nativeAudio: clip.nativeAudio,
      audioCue: clip.audioCue,
      audioMood: clip.audioMood,
      seed: clip.seed,
      seedLocked: true,
    });
    pushNotice(`Loaded '${clip.title}' into 2K Upscale pipeline.`, 'info');
  };

  const handleRemixInStudio = (clip: VideoClip) => {
    setActiveTab('studio');
    setActiveClipId(clip.id);
    setParams({
      ...params,
      workflow: clip.workflow === 'upscale-2k' ? 't2va' : clip.workflow,
      prompt: clip.prompt,
      negativePrompt: clip.negativePrompt,
      aspectRatio: clip.aspectRatio,
      duration: clip.duration,
      resolution: clip.resolution,
      variant: clip.variant,
      cameraMotion: clip.cameraMotion,
      nativeAudio: clip.nativeAudio,
      audioCue: clip.audioCue,
      audioMood: clip.audioMood,
      seed: clip.seed,
      firstFrameUrl: clip.posterUrl || undefined,
      lastFrameUrl: clip.lastFrameUrl,
    });
    pushNotice(`Loaded parameters from '${clip.title}'.`, 'info');
  };

  const handleLoadShotInStudio = (shot: StoryboardShot) => {
    setActiveTab('studio');
    setParams({
      ...params,
      workflow: 't2va',
      prompt: shot.visualPrompt,
      aspectRatio: shot.aspectRatio,
      duration: shot.duration,
      cameraMotion: shot.cameraMotion,
      audioCue: shot.audioCue,
      audioMood: shot.audioMood,
      nativeAudio: true,
    });
    pushNotice(`Loaded Shot ${String(shot.shotNumber).padStart(2, '0')} into Studio.`, 'info');
  };

  return (
    <div className="relative min-h-screen bg-[#FFFFFF] text-[#0E0F12]">
      {/* Fixed WebGL edge-blur marquee ambient background from reference */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#FFFFFF]">
        <EdgeBlurMarqueeHero
          rowImages={STUDIO_BACKDROP_ROWS}
          rows={3}
          directions={['ltr', 'rtl', 'ltr']}
          speed={26}
          draggable={false}
          hoverPause={false}
          cardWidth={360}
          cardHeight={270}
          phoneCardWidth={170}
          phoneCardHeight={130}
          cardGap={28}
          rowGap={28}
          radius={22}
          sharp={48}
          curve={90}
          depth={70}
          blur={18}
          stretch={140}
          smear={55}
          rainbow={75}
          wobble={18}
          backdrop={true}
          backdropWidth={68}
          backdropHeight={78}
          backdropSoftness={28}
          backdropOpacity={38}
          backdropBlur={4}
          headline=""
          subheadline=""
          buttonText=""
          background="#FFFFFF"
        />
      </div>

      <div className="relative z-10 min-h-screen">
        <TopBar activeTab={activeTab} onSelectTab={setActiveTab} onNewShot={handleNewShot} />

        {activeTab === 'studio' && (
        <StudioWorkspace
          params={params}
          onChangeParams={setParams}
          clips={clips}
          activeClip={activeClip}
          onSelectClip={(clip) => setActiveClipId(clip.id)}
          onDeleteClip={handleDeleteClip}
          onGenerate={handleGenerate}
          isRendering={isRendering}
          renderProgress={renderProgress}
          renderStageLabel={renderStageLabel}
          capabilities={capabilities}
          onUpscaleClip={handleUpscaleClip}
          onExpandLightbox={setLightboxClip}
          onNotify={pushNotice}
        />
      )}

      {activeTab === 'storyboard' && (
        <StoryboardView
          shots={storyboardShots}
          clips={clips}
          onUpdateShots={handleUpdateShots}
          onLoadShotInStudio={handleLoadShotInStudio}
          onNotify={pushNotice}
        />
      )}

      {activeTab === 'library' && (
        <LibraryView
          clips={clips}
          onScreenClip={(clip) => {
            setActiveClipId(clip.id);
            setLightboxClip(clip);
          }}
          onRemixInStudio={handleRemixInStudio}
        />
      )}

      {activeTab === 'specs' && <ModelSpecsView onOpenStudio={() => setActiveTab('studio')} />}

      <ScreeningLightbox
        clip={lightboxClip}
        onClose={() => setLightboxClip(null)}
        onUpscale2K={handleUpscaleClip}
        onNotify={pushNotice}
      />

        <StudioToastStack
          notices={notices}
          onDismiss={(id) => setNotices((prev) => prev.filter((n) => n.id !== id))}
        />
      </div>
    </div>
  );
}
