import { useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Film,
  Lock,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import type {
  AspectRatio,
  AudioMood,
  CameraMotion,
  GenerationParams,
  PipelineVariant,
  ReferenceAsset,
  ReferenceRole,
  ResolutionTier,
  StudioCapabilities,
  VideoClip,
  WorkflowMode,
} from '../types/studio';
import {
  ASPECT_RATIOS,
  CAMERA_LABELS,
  MAX_PROMPT_CHARS,
  MAX_REF_IMAGES,
  MAX_REF_VIDEOS,
  MINIMAX_H3_MAX_DURATION,
  MINIMAX_H3_MIN_DURATION,
  VARIANT_LABELS,
  WORKFLOW_LABELS,
  buildH3Payload,
  computeFrameCount,
  estimateGenerationSpecs,
  validateGenerationInput,
} from '../utils/h3Spec';
import { STUDIO_KEYFRAME_PRESETS } from '../data/showcaseReels';
import { ScreeningMonitor } from './ScreeningMonitor';
import { KbdHint, StudioButton } from './ui/Primitives';

interface StudioWorkspaceProps {
  params: GenerationParams;
  onChangeParams: (next: GenerationParams) => void;
  clips: VideoClip[];
  activeClip: VideoClip | null;
  onSelectClip: (clip: VideoClip) => void;
  onDeleteClip: (clipId: string) => void;
  onGenerate: () => void;
  isRendering: boolean;
  renderProgress: number;
  renderStageLabel: string;
  capabilities: StudioCapabilities | null;
  onUpscaleClip: (clip: VideoClip) => void;
  onExpandLightbox: (clip: VideoClip) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type StageInspectorTab = 'takes' | 'audio' | 'payload';

const AUDIO_MOOD_OPTIONS: Array<{ value: AudioMood; label: string }> = [
  { value: 'rain-alley', label: 'Rain & Wet Cobbles' },
  { value: 'alpine-wind', label: 'Alpine Wind & Distant Rail' },
  { value: 'workshop-foley', label: 'Workshop Foley & Room Tone' },
  { value: 'ocean-swell', label: 'Coastal Surf & Gale' },
  { value: 'desert-breeze', label: 'Sand Drift & Desert Air' },
  { value: 'concert-hall', label: 'Concert Hall Resonance' },
];

const ROLE_OPTIONS: Array<{ value: ReferenceRole; label: string }> = [
  { value: 'subject', label: 'Subject' },
  { value: 'environment', label: 'Environment' },
  { value: 'style', label: 'Visual Style' },
  { value: 'wardrobe', label: 'Wardrobe' },
  { value: 'motion-video', label: 'Motion Video' },
  { value: 'audio-bed', label: 'Audio Bed' },
];

const PROMPT_STARTERS: Array<{
  label: string;
  prompt: string;
  mood: AudioMood;
  audioCue: string;
  camera: CameraMotion;
}> = [
  {
    label: 'Rainy Kyoto Alley',
    prompt:
      'Anamorphic 35mm tracking shot down a quiet Kyoto wooden alley right after dusk rain, warm amber lanterns reflecting on dark wet flagstones, rising steam.',
    mood: 'rain-alley',
    audioCue: 'Light rain on wooden eaves, footsteps on wet stone',
    camera: 'slow-dolly-in',
  },
  {
    label: 'Alpine Viaduct',
    prompt:
      '65mm aerial tracking shot following a crimson mountain train crossing a tall stone arch viaduct above a misty Swiss valley at sunrise.',
    mood: 'alpine-wind',
    audioCue: 'Distant steel rail clatter, crisp morning mountain wind',
    camera: 'pan-right',
  },
  {
    label: 'Stoneware Studio',
    prompt:
      'Macro 50mm close-up of potter hands centering wet charcoal stoneware clay on a spinning wheel under warm tungsten window light.',
    mood: 'workshop-foley',
    audioCue: 'Steady wheel hum, wet clay friction, quiet room tone',
    camera: 'orbit-arc',
  },
];

export function StudioWorkspace({
  params,
  onChangeParams,
  clips,
  activeClip,
  onSelectClip,
  onDeleteClip,
  onGenerate,
  isRendering,
  renderProgress,
  renderStageLabel,
  capabilities,
  onUpscaleClip,
  onExpandLightbox,
  onNotify,
}: StudioWorkspaceProps) {
  const [showNegative, setShowNegative] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<StageInspectorTab>('takes');
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [enhanceError, setEnhanceError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const specs = estimateGenerationSpecs(params);
  const payloadPreview = buildH3Payload(params);
  const frames = computeFrameCount(params.duration);

  const updateField = <K extends keyof GenerationParams>(key: K, value: GenerationParams[K]) => {
    setValidationErrors([]);
    onChangeParams({ ...params, [key]: value });
  };

  const handleSubmitGenerate = () => {
    const check = validateGenerationInput(params);
    if (!check.valid) {
      setValidationErrors(check.errors);
      return;
    }
    setValidationErrors([]);
    onGenerate();
  };

  const handlePromptKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmitGenerate();
    }
  };

  const handleEnhancePrompt = async () => {
    if (params.prompt.trim().length < 2) {
      setEnhanceError('Write a brief scene idea first so the director assistant can expand it.');
      return;
    }
    setIsEnhancing(true);
    setEnhanceError(null);
    try {
      const response = await fetch('/api/prompt/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: params.prompt,
          workflow: params.workflow,
          cameraMotion: params.cameraMotion,
          nativeAudio: params.nativeAudio,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Prompt enhancement failed.');
      }
      onChangeParams({
        ...params,
        prompt: data.enhancedPrompt || params.prompt,
        audioCue: data.audioCue || params.audioCue,
        negativePrompt: data.suggestedNegative || params.negativePrompt,
      });
      onNotify('Enhanced prompt with camera and 32 kHz audio direction.', 'success');
    } catch (err: unknown) {
      setEnhanceError(err instanceof Error ? err.message : 'Unable to reach prompt enhancement service.');
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleImageFileUpload = (slot: 'first' | 'last', e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (slot === 'first') updateField('firstFrameUrl', reader.result);
        else updateField('lastFrameUrl', reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddPresetRef = (presetUrl: string, label: string) => {
    const currentImages = params.references.filter((r) => r.kind === 'image');
    if (currentImages.length >= MAX_REF_IMAGES) return;
    const nextAsset: ReferenceAsset = {
      id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: label,
      kind: 'image',
      role: currentImages.length === 0 ? 'subject' : 'environment',
      previewUrl: presetUrl,
    };
    updateField('references', [...params.references, nextAsset]);
  };

  const handleUploadRefAsset = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const imgCount = params.references.filter((r) => r.kind === 'image').length;
    const vidCount = params.references.filter((r) => r.kind === 'video').length;
    if (!isVideo && imgCount >= MAX_REF_IMAGES) return;
    if (isVideo && vidCount >= MAX_REF_VIDEOS) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const nextAsset: ReferenceAsset = {
          id: `ref-${Date.now()}`,
          name: file.name,
          kind: isVideo ? 'video' : 'image',
          role: isVideo ? 'motion-video' : 'subject',
          previewUrl: reader.result,
        };
        updateField('references', [...params.references, nextAsset]);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="mx-auto max-w-[1260px] px-0 sm:px-6 sm:py-5">
      <div className="grid grid-cols-1 lg:grid-cols-[376px_1fr] sm:rounded-2xl border-y sm:border border-black/[0.08] bg-white/86 backdrop-blur-xl shadow-[0_24px_80px_-24px_rgba(14,15,18,0.16)] overflow-hidden">
        {/* Left Parameter Composer Rail */}
        <aside
          aria-label="Generation parameters"
          className="border-b lg:border-b-0 lg:border-r border-black/[0.08] bg-white/90 flex flex-col lg:max-h-[calc(100vh-6rem)]"
        >
        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-5 sm:px-5 space-y-4">
          {/* Workflow Segmented Control */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-[#4A4D55]">Pipeline Workflow</span>
              <span className="font-mono text-xs text-[#6B7280] tabular-nums">MiniMax-H3</span>
            </div>
            <div
              role="tablist"
              aria-label="MiniMax-H3 pipeline mode"
              className="grid grid-cols-2 gap-1 rounded-xl border border-black/[0.06] bg-[#F4F5F7] p-1"
            >
              {(Object.keys(WORKFLOW_LABELS) as WorkflowMode[]).map((mode) => {
                const active = params.workflow === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => updateField('workflow', mode)}
                    className={`tactile-press rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E0F12] ${
                      active
                        ? 'bg-white text-[#0E0F12] shadow-sm'
                        : 'text-[#4A4D55] hover:text-[#0E0F12]'
                    }`}
                  >
                    {WORKFLOW_LABELS[mode]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Prompt Composer */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="scene-prompt" className="text-xs font-medium text-[#4A4D55]">
                {params.workflow === 'upscale-2k' ? 'Regeneration Guidance' : 'Scene Prompt'}
              </label>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                  {params.prompt.length}/{MAX_PROMPT_CHARS}
                </span>
                <button
                  type="button"
                  onClick={handleEnhancePrompt}
                  disabled={isEnhancing}
                  className="tactile-press inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#0E0F12] hover:bg-black/[0.05] disabled:opacity-50 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E0F12]"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{isEnhancing ? 'Enhancing...' : 'Enhance Prompt'}</span>
                </button>
              </div>
            </div>

            <textarea
              id="scene-prompt"
              rows={4}
              maxLength={MAX_PROMPT_CHARS}
              value={params.prompt}
              onChange={(e) => updateField('prompt', e.target.value)}
              onKeyDown={handlePromptKeyDown}
              placeholder="Describe subject, lens framing, lighting, physics, and ambient action..."
              className="w-full resize-y rounded-lg border border-black/[0.12] bg-white px-3 py-2 text-sm leading-relaxed text-[#0E0F12] placeholder-[#8C929D] transition-colors focus:border-[#0E0F12] focus:outline-none"
            />

            {/* Clean Starter Links when empty */}
            {params.prompt.trim().length === 0 && params.workflow !== 'upscale-2k' && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6B7280]">
                <span>Try:</span>
                {PROMPT_STARTERS.map((starter) => (
                  <button
                    key={starter.label}
                    type="button"
                    onClick={() =>
                      onChangeParams({
                        ...params,
                        prompt: starter.prompt,
                        audioMood: starter.mood,
                        audioCue: starter.audioCue,
                        cameraMotion: starter.camera,
                      })
                    }
                    className="text-[#4A4D55] hover:text-[#0E0F12] underline-offset-4 hover:underline cursor-pointer"
                  >
                    {starter.label}
                  </button>
                ))}
              </div>
            )}

            {enhanceError && (
              <p role="alert" className="mt-1.5 text-xs text-amber-700">
                {enhanceError}
              </p>
            )}

            {/* Negative Prompt Disclosure */}
            <div className="mt-2">
              <button
                type="button"
                aria-expanded={showNegative}
                onClick={() => setShowNegative((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#4A4D55] hover:text-[#0E0F12] cursor-pointer"
              >
                {showNegative ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                <span>Negative constraints</span>
              </button>
              {showNegative && (
                <div className="mt-1.5">
                  <input
                    type="text"
                    aria-label="Negative prompt"
                    value={params.negativePrompt}
                    onChange={(e) => updateField('negativePrompt', e.target.value)}
                    placeholder="Avoid motion smear, flicker, warped hands..."
                    className="w-full rounded-lg border border-black/[0.12] bg-white px-3 py-1.5 text-xs text-[#0E0F12] placeholder-[#8C929D] focus:border-[#0E0F12] focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Conditional Mode Controls: Keyframes (FL2VA) */}
          {params.workflow === 'fl2va' && (
            <div className="border-t border-black/[0.08] pt-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-[#4A4D55]">First &amp; Last Keyframes (FL2VA)</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-[#6B7280]">Start Frame</span>
                  <label className="relative flex aspect-video cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-black/20 bg-[#F7F8FA] text-xs text-[#4A4D55] hover:border-[#0E0F12]/50">
                    {params.firstFrameUrl ? (
                      <img src={params.firstFrameUrl} alt="First keyframe" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex items-center gap-1 px-2 text-center">
                        <Upload className="h-3.5 w-3.5" />
                        Upload
                      </span>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      aria-label="Upload first keyframe"
                      onChange={(e) => handleImageFileUpload('first', e)}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-[#6B7280]">End Frame (Optional)</span>
                  <label className="relative flex aspect-video cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-black/20 bg-[#F7F8FA] text-xs text-[#4A4D55] hover:border-[#0E0F12]/50">
                    {params.lastFrameUrl ? (
                      <img src={params.lastFrameUrl} alt="Last keyframe" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex items-center gap-1 px-2 text-center">
                        <Upload className="h-3.5 w-3.5" />
                        Upload
                      </span>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      aria-label="Upload last keyframe"
                      onChange={(e) => handleImageFileUpload('last', e)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-2.5">
                <span className="block text-[11px] text-[#6B7280] mb-1">Quick Studio Stills</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {STUDIO_KEYFRAME_PRESETS.slice(0, 3).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onChangeParams({
                          ...params,
                          firstFrameUrl: preset.url,
                          audioMood: preset.mood,
                        })
                      }
                      className="tactile-press rounded-md border border-black/[0.1] bg-white px-2 py-1 text-[11px] text-[#4A4D55] hover:border-[#0E0F12]/40 hover:text-[#0E0F12] truncate cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Conditional Mode Controls: Omni Reference (Ref2VA) */}
          {params.workflow === 'ref2va' && (
            <div className="border-t border-black/[0.08] pt-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-[#4A4D55]">Omni References (Up to 9 Images)</span>
                <label className="inline-flex items-center gap-1 text-xs font-medium text-[#0E0F12] hover:underline cursor-pointer">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Asset</span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    aria-label="Add omni reference asset"
                    onChange={handleUploadRefAsset}
                    className="sr-only"
                  />
                </label>
              </div>

              {params.references.length === 0 ? (
                <div className="rounded-lg border border-dashed border-black/15 bg-[#F7F8FA] p-3 text-xs text-[#4A4D55]">
                  <p>Attach character, style, environment, or motion references.</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {STUDIO_KEYFRAME_PRESETS.slice(3, 6).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleAddPresetRef(preset.url, preset.label)}
                        className="tactile-press rounded-md border border-black/[0.1] bg-white px-2 py-1 text-[11px] text-[#0E0F12] hover:border-[#0E0F12]/40 cursor-pointer"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {params.references.map((asset) => (
                    <div
                      key={asset.id}
                      className="flex items-center gap-2.5 rounded-lg border border-black/[0.09] bg-white p-2"
                    >
                      <img
                        src={asset.previewUrl}
                        alt={asset.name}
                        className="h-9 w-12 rounded object-cover shrink-0 bg-black"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-[#0E0F12]">{asset.name}</p>
                        <select
                          aria-label={`Role for ${asset.name}`}
                          value={asset.role}
                          onChange={(e) => {
                            const updated = params.references.map((r) =>
                              r.id === asset.id ? { ...r, role: e.target.value as ReferenceRole } : r,
                            );
                            updateField('references', updated);
                          }}
                          className="mt-0.5 w-full bg-transparent text-[11px] text-[#4A4D55] focus:outline-none"
                        >
                          {ROLE_OPTIONS.map((ro) => (
                            <option key={ro.value} value={ro.value}>
                              {ro.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove reference ${asset.name}`}
                        onClick={() =>
                          updateField(
                            'references',
                            params.references.filter((r) => r.id !== asset.id),
                          )
                        }
                        className="p-1.5 text-[#6B7280] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Conditional Mode Controls: 2K Upscale */}
          {params.workflow === 'upscale-2k' && (
            <div className="border-t border-black/[0.08] pt-3.5 space-y-3">
              <div>
                <label htmlFor="upscale-source" className="mb-1 block text-xs font-medium text-[#4A4D55]">
                  Source Clip (H3-Regenerate-2K)
                </label>
                <select
                  id="upscale-source"
                  value={params.sourceClipId || ''}
                  onChange={(e) => updateField('sourceClipId', e.target.value || undefined)}
                  className="w-full rounded-lg border border-black/[0.12] bg-white px-3 py-2 text-xs text-[#0E0F12] focus:border-[#0E0F12] focus:outline-none"
                >
                  <option value="">Select a clip to upscale...</option>
                  {clips.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.resolution} · {c.aspectRatio})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-[#4A4D55]">Detail Preservation</span>
                  <span className="font-mono text-[#0E0F12] tabular-nums">
                    {Math.round(params.detailPreservation * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Detail preservation strength"
                  min={0.35}
                  max={0.95}
                  step={0.05}
                  value={params.detailPreservation}
                  onChange={(e) => updateField('detailPreservation', Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-[#0E0F12]"
                />
              </div>
            </div>
          )}

          {/* Aspect Ratio & Duration */}
          <div className="border-t border-black/[0.08] pt-3.5 space-y-3.5">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#4A4D55]">Aspect Ratio</span>
              <div className="grid grid-cols-6 gap-1">
                {ASPECT_RATIOS.map((ratio: AspectRatio) => {
                  const active = params.aspectRatio === ratio;
                  return (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => updateField('aspectRatio', ratio)}
                      aria-pressed={active}
                      className={`tactile-press rounded-md border py-1.5 font-mono text-xs tabular-nums cursor-pointer ${
                        active
                          ? 'border-[#0E0F12] bg-[#0E0F12] text-white'
                          : 'border-black/[0.1] bg-white text-[#4A4D55] hover:border-black/25 hover:text-[#0E0F12]'
                      }`}
                    >
                      {ratio}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label htmlFor="duration-range" className="font-medium text-[#4A4D55]">
                  Duration (24 fps)
                </label>
                <span className="font-mono text-[#0E0F12] tabular-nums">
                  {params.duration}s · {frames} frames
                </span>
              </div>
              <input
                id="duration-range"
                type="range"
                min={MINIMAX_H3_MIN_DURATION}
                max={MINIMAX_H3_MAX_DURATION}
                step={1}
                value={params.duration}
                onChange={(e) => updateField('duration', Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer accent-[#0E0F12]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="mb-1 block text-xs font-medium text-[#4A4D55]">Resolution</span>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-black/[0.06] bg-[#F4F5F7] p-0.5">
                  {(['768p', '2K'] as ResolutionTier[]).map((res) => {
                    const active = (params.workflow === 'upscale-2k' ? '2K' : params.resolution) === res;
                    return (
                      <button
                        key={res}
                        type="button"
                        disabled={params.workflow === 'upscale-2k' && res === '768p'}
                        onClick={() => updateField('resolution', res)}
                        className={`tactile-press rounded-md py-1 text-xs font-medium cursor-pointer disabled:opacity-40 ${
                          active ? 'bg-white text-[#0E0F12] shadow-sm' : 'text-[#4A4D55] hover:text-[#0E0F12]'
                        }`}
                      >
                        {res}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="variant-select" className="mb-1 block text-xs font-medium text-[#4A4D55]">
                  Model Variant
                </label>
                <select
                  id="variant-select"
                  value={params.variant}
                  onChange={(e) => updateField('variant', e.target.value as PipelineVariant)}
                  className="w-full rounded-lg border border-black/[0.12] bg-white px-2.5 py-1.5 text-xs text-[#0E0F12] focus:border-[#0E0F12] focus:outline-none"
                >
                  {(Object.keys(VARIANT_LABELS) as PipelineVariant[]).map((v) => (
                    <option key={v} value={v}>
                      {VARIANT_LABELS[v]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Camera & Native 32kHz Stereo Audio */}
          <div className="border-t border-black/[0.08] pt-3.5 space-y-2.5">
            <div>
              <label htmlFor="camera-motion" className="mb-1 block text-xs font-medium text-[#4A4D55]">
                Camera Blocking
              </label>
              <select
                id="camera-motion"
                value={params.cameraMotion}
                onChange={(e) => updateField('cameraMotion', e.target.value as CameraMotion)}
                className="w-full rounded-lg border border-black/[0.12] bg-white px-3 py-1.5 text-xs text-[#0E0F12] focus:border-[#0E0F12] focus:outline-none"
              >
                {(Object.keys(CAMERA_LABELS) as CameraMotion[]).map((cm) => (
                  <option key={cm} value={cm}>
                    {CAMERA_LABELS[cm]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label htmlFor="native-audio-toggle" className="text-xs font-medium text-[#4A4D55]">
                Native 32 kHz Stereo Audio
              </label>
              <input
                id="native-audio-toggle"
                type="checkbox"
                checked={params.nativeAudio}
                onChange={(e) => updateField('nativeAudio', e.target.checked)}
                className="h-4 w-4 accent-[#0E0F12] cursor-pointer"
              />
            </div>

            {params.nativeAudio && (
              <div className="space-y-1.5">
                <select
                  aria-label="Acoustic soundscape mood"
                  value={params.audioMood}
                  onChange={(e) => updateField('audioMood', e.target.value as AudioMood)}
                  className="w-full rounded-lg border border-black/[0.12] bg-white px-3 py-1.5 text-xs text-[#0E0F12] focus:border-[#0E0F12] focus:outline-none"
                >
                  {AUDIO_MOOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label="Audio foley and dialogue cue"
                  value={params.audioCue}
                  onChange={(e) => updateField('audioCue', e.target.value)}
                  placeholder="Foley, ambience, or dialogue cue..."
                  className="w-full rounded-lg border border-black/[0.12] bg-white px-3 py-1.5 text-xs text-[#0E0F12] placeholder-[#8C929D] focus:border-[#0E0F12] focus:outline-none"
                />
              </div>
            )}

            {/* Seed Control */}
            <div className="flex items-center gap-2 pt-0.5">
              <label htmlFor="seed-input" className="text-xs text-[#4A4D55] shrink-0">
                Seed
              </label>
              <input
                id="seed-input"
                type="number"
                value={params.seed}
                onChange={(e) => updateField('seed', Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-lg border border-black/[0.12] bg-white px-2.5 py-1 font-mono text-xs text-[#0E0F12] tabular-nums focus:border-[#0E0F12] focus:outline-none"
              />
              <button
                type="button"
                aria-label={params.seedLocked ? 'Unlock seed' : 'Lock seed'}
                onClick={() => updateField('seedLocked', !params.seedLocked)}
                className="tactile-press rounded-lg border border-black/[0.1] bg-white p-1.5 text-[#4A4D55] hover:text-[#0E0F12] cursor-pointer"
              >
                {params.seedLocked ? <Lock className="h-3.5 w-3.5 text-[#0E0F12]" /> : <Unlock className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                aria-label="Randomize seed"
                onClick={() => updateField('seed', Math.floor(100000 + Math.random() * 899999))}
                className="tactile-press rounded-lg border border-black/[0.1] bg-white p-1.5 text-[#4A4D55] hover:text-[#0E0F12] cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Validation Messages */}
          {validationErrors.length > 0 && (
            <div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">
              {validationErrors.map((err) => (
                <p key={err}>{err}</p>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Primary Footer */}
        <div className="shrink-0 border-t border-black/[0.08] bg-white/92 px-4 py-3.5 sm:px-5">
          <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-[#4A4D55] tabular-nums">
            <span>
              {specs.width}×{specs.height} · {specs.audioSpec}
            </span>
            <span>~{specs.estimatedStepSeconds}s</span>
          </div>
          <StudioButton
            variant="primary"
            onClick={handleSubmitGenerate}
            disabled={isRendering}
            className="w-full h-10 text-sm"
          >
            <Clapperboard className="h-4 w-4" />
            <span>{isRendering ? 'Rendering Clip...' : 'Generate Clip'}</span>
            <KbdHint>⌘↵</KbdHint>
          </StudioButton>
        </div>
      </aside>

      {/* Center / Right Screening Stage & Session Takes */}
      <main className="flex flex-col min-w-0">
        <ScreeningMonitor
          clip={activeClip}
          isRendering={isRendering}
          renderProgress={renderProgress}
          renderStageLabel={renderStageLabel}
          onUpscale2K={onUpscaleClip}
          onExpandLightbox={onExpandLightbox}
          onNotify={onNotify}
          enableKeyboardShortcuts
          headingLevel="h1"
        />

        {/* Lower Studio Inspector Tabs */}
        <div className="flex-1 bg-white/86 backdrop-blur-xl px-4 py-5 sm:px-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] pb-2.5">
            <div role="tablist" aria-label="Stage inspector" className="flex items-center gap-1.5">
              {(
                [
                  { id: 'takes', label: `Session Takes (${clips.length})` },
                  { id: 'audio', label: 'Audio Track' },
                  { id: 'payload', label: 'H3 Payload' },
                ] as Array<{ id: StageInspectorTab; label: string }>
              ).map((tab) => {
                const active = inspectorTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setInspectorTab(tab.id)}
                    className={`tactile-press rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#0E0F12] text-white'
                        : 'text-[#4A4D55] hover:bg-black/[0.05] hover:text-[#0E0F12]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <span className="text-xs text-[#4A4D55]">
              {capabilities?.hfConfigured
                ? 'Hugging Face Inference Connected'
                : 'Local 24 fps Storyboard Renderer'}
            </span>
          </div>

          {/* Tab 1: Session Takes Filmstrip */}
          {inspectorTab === 'takes' && (
            <div
              data-testid="session-takes-grid"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              {clips.map((clip) => {
                const isSelected = activeClip?.id === clip.id;
                return (
                  <article
                    key={clip.id}
                    className={`group flex flex-col overflow-hidden rounded-xl border transition-all duration-150 ${
                      isSelected
                        ? 'border-[#0E0F12] bg-white shadow-md'
                        : 'border-black/[0.09] bg-white/95 hover:border-black/25 hover:shadow-sm'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectClip(clip)}
                      className="relative aspect-video w-full overflow-hidden bg-black text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E0F12]"
                    >
                      {clip.posterUrl ? (
                        <img
                          src={clip.posterUrl}
                          alt={clip.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-[#F4F5F7] px-4 text-center">
                          <Film className="mb-1.5 h-5 w-5 text-[#0E0F12]" />
                          <span className="text-xs font-medium text-[#0E0F12] line-clamp-1">
                            {clip.title}
                          </span>
                        </div>
                      )}
                    </button>

                    <div className="flex items-start justify-between gap-2 p-3">
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onSelectClip(clip)}
                          className="block w-full truncate text-left text-sm font-semibold tracking-[-0.02em] text-[#0E0F12] hover:opacity-75 cursor-pointer"
                        >
                          {clip.title}
                        </button>
                        <p className="mt-1 text-xs text-[#4A4D55] tabular-nums">
                          {clip.aspectRatio}
                          <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
                          {clip.duration}s
                          <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
                          {clip.resolution}
                          <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
                          {clip.isUserGenerated ? 'Rendered' : 'Showcase'}
                        </p>
                      </div>

                      {clip.isUserGenerated && (
                        <button
                          type="button"
                          aria-label={`Delete '${clip.title}'`}
                          onClick={() => onDeleteClip(clip.id)}
                          className="tactile-press rounded p-1.5 text-[#6B7280] hover:bg-black/5 hover:text-red-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Tab 2: Synchronized 32 kHz Audio Track */}
          {inspectorTab === 'audio' && (
            <div className="rounded-xl border border-black/[0.09] bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-3">
                <div>
                  <h2 className="font-display text-sm font-semibold tracking-[-0.02em] text-[#0E0F12]">
                    Synchronized Stereo Soundtrack
                  </h2>
                  <p className="mt-0.5 text-xs text-[#4A4D55]">
                    {activeClip?.nativeAudio
                      ? '32 kHz Stereo AAC · Jointly conditioned with video diffusion'
                      : 'Audio disabled for this take'}
                  </p>
                </div>
                <span className="font-mono text-xs text-[#0E0F12] tabular-nums">
                  {activeClip ? `${activeClip.duration}s · 2 ch` : '—'}
                </span>
              </div>

              <div className="mt-4">
                <p className="text-xs font-medium text-[#4A4D55]">Foley &amp; Ambience Cue</p>
                <p className="mt-1 text-sm text-[#0E0F12]">
                  {activeClip?.audioCue || params.audioCue || 'No specific soundscape cue attached.'}
                </p>
              </div>

              <div className="mt-4 flex h-20 items-center gap-[3px] overflow-hidden rounded-lg border border-black/[0.08] bg-[#F7F8FA] px-3">
                {Array.from({ length: 72 }).map((_, idx) => {
                  const seedVal = (activeClip?.seed ?? 1024) + idx * 37;
                  const heightPct = activeClip?.nativeAudio
                    ? 18 + ((Math.sin(seedVal * 0.19) + 1) * 34)
                    : 6;
                  return (
                    <div
                      key={idx}
                      className="flex-1 rounded-full bg-[#0E0F12]/75"
                      style={{ height: `${Math.round(heightPct)}%` }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 3: Live MiniMax-H3 Request Payload */}
          {inspectorTab === 'payload' && (
            <div className="rounded-xl border border-black/[0.09] bg-white p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-[#4A4D55]">
                  MiniMaxAI/MiniMax-H3 Inference Payload
                </span>
                <span className="font-mono text-xs text-[#6B7280]">
                  POST /api/generate/video
                </span>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-[#F7F8FA] p-3 font-mono text-xs leading-relaxed text-[#0E0F12]">
                {JSON.stringify(payloadPreview, null, 2)}
              </pre>
            </div>
          )}
        </div>
        </main>
      </div>
    </div>
  );
}
