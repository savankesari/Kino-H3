import type {
  AspectRatio,
  CameraMotion,
  GenerationParams,
  PipelineVariant,
  ResolutionTier,
  WorkflowMode,
} from '../types/studio';

export const MINIMAX_H3_MODEL_ID = 'MiniMaxAI/MiniMax-H3';
export const MINIMAX_H3_FPS = 24;
export const MINIMAX_H3_MIN_DURATION = 4;
export const MINIMAX_H3_MAX_DURATION = 15;
export const MAX_PROMPT_CHARS = 7000;
export const MAX_REF_IMAGES = 9;
export const MAX_REF_VIDEOS = 3;

export const ASPECT_RATIOS: AspectRatio[] = ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'];

export const WORKFLOW_LABELS: Record<WorkflowMode, string> = {
  t2va: 'Text to Video',
  fl2va: 'Keyframes',
  ref2va: 'Omni Ref',
  'upscale-2k': '2K Upscale',
};

export const WORKFLOW_PIPES: Record<WorkflowMode, string> = {
  t2va: 'T2VA · DiT-33B',
  fl2va: 'FL2VA · Frame Lock',
  ref2va: 'Ref2VA · Multi-Asset',
  'upscale-2k': 'H3-Regenerate-2K',
};

export const CAMERA_LABELS: Record<CameraMotion, string> = {
  'static-tripod': 'Locked Tripod',
  'slow-dolly-in': 'Slow Dolly In',
  'dolly-out': 'Pull Back Dolly',
  'pan-left': 'Smooth Pan Left',
  'pan-right': 'Smooth Pan Right',
  'orbit-arc': '180° Arc Orbit',
  'crane-rise': 'Crane Rise',
  'handheld-35mm': 'Handheld 35mm',
};

export const VARIANT_LABELS: Record<PipelineVariant, string> = {
  'h3-standard': 'H3 Standard',
  'h3-turbo': 'H3 Turbo',
  'h3-dit-full': 'H3 DiT Full',
};

export function clampDuration(seconds: number): number {
  if (!Number.isFinite(seconds)) return MINIMAX_H3_MIN_DURATION;
  return Math.min(MINIMAX_H3_MAX_DURATION, Math.max(MINIMAX_H3_MIN_DURATION, Math.round(seconds)));
}

export function computeFrameCount(durationSeconds: number, fps: number = MINIMAX_H3_FPS): number {
  const clamped = clampDuration(durationSeconds);
  return clamped * fps;
}

const RATIO_PARTS: Record<AspectRatio, [number, number]> = {
  '21:9': [21, 9],
  '16:9': [16, 9],
  '4:3': [4, 3],
  '1:1': [1, 1],
  '3:4': [3, 4],
  '9:16': [9, 16],
};

function roundToMultipleOf16(val: number): number {
  return Math.max(16, Math.round(val / 16) * 16);
}

/**
 * Computes exact pixel dimensions aligned to 16px DiT patch boundaries.
 * Base 768p sets the short edge to 768px; 2K Regenerate scales short edge to 1440px (1:1 -> 1440x1440).
 */
export function computeDimensions(
  aspectRatio: AspectRatio,
  resolution: ResolutionTier,
): { width: number; height: number } {
  const [rw, rh] = RATIO_PARTS[aspectRatio];
  const shortEdge = resolution === '2K' ? 1440 : 768;

  if (rw === rh) {
    return { width: shortEdge, height: shortEdge };
  }

  if (rw > rh) {
    const height = shortEdge;
    const width = roundToMultipleOf16((shortEdge * rw) / rh);
    return { width, height };
  }

  const width = shortEdge;
  const height = roundToMultipleOf16((shortEdge * rh) / rw);
  return { width, height };
}

/**
 * Formats seconds into SMPTE 24fps timecode HH:MM:SS:FF.
 */
export function formatTimecode(totalSeconds: number, fps: number = MINIMAX_H3_FPS): string {
  const safe = Math.max(0, Number.isFinite(totalSeconds) ? totalSeconds : 0);
  const totalFrames = Math.floor(safe * fps);
  const frames = totalFrames % fps;
  const allSec = Math.floor(totalFrames / fps);
  const secs = allSec % 60;
  const mins = Math.floor(allSec / 60) % 60;
  const hrs = Math.floor(allSec / 3600);

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateGenerationInput(params: GenerationParams): ValidationResult {
  const errors: string[] = [];
  const trimmedPrompt = params.prompt.trim();

  if (params.workflow !== 'upscale-2k' && trimmedPrompt.length < 4) {
    errors.push('Enter a scene description of at least 4 characters.');
  }

  if (params.prompt.length > MAX_PROMPT_CHARS) {
    errors.push(`Prompt exceeds the ${MAX_PROMPT_CHARS.toLocaleString()} character limit.`);
  }

  if (params.workflow === 'fl2va' && !params.firstFrameUrl) {
    errors.push('Keyframes mode requires at least a First Frame image.');
  }

  if (params.workflow === 'ref2va') {
    const imgCount = params.references.filter((r) => r.kind === 'image').length;
    const vidCount = params.references.filter((r) => r.kind === 'video').length;
    if (imgCount === 0 && vidCount === 0) {
      errors.push('Omni Ref mode requires at least one reference image or video asset.');
    }
    if (imgCount > MAX_REF_IMAGES) {
      errors.push(`Maximum ${MAX_REF_IMAGES} reference images allowed.`);
    }
    if (vidCount > MAX_REF_VIDEOS) {
      errors.push(`Maximum ${MAX_REF_VIDEOS} reference video clips allowed.`);
    }
  }

  if (params.workflow === 'upscale-2k' && !params.sourceClipId) {
    errors.push('Select a source clip from your takes to run 2K regeneration.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export interface H3ApiPayload {
  model: string;
  pipeline: 'FL2VA' | 'Ref2VA' | 'H3-Regenerate-2K';
  prompt: string;
  negative_prompt?: string;
  duration: number;
  fps: number;
  resolution: ResolutionTier;
  aspect_ratio: AspectRatio;
  width: number;
  height: number;
  seed: number;
  guidance_scale: number;
  num_inference_steps: number;
  generate_audio: boolean;
  audio_sample_rate?: 32000;
  audio_channels?: 2;
  audio_prompt?: string;
  camera_motion: CameraMotion;
  first_frame_image?: string;
  last_frame_image?: string;
  image_with_roles?: Array<{ url: string; role: string }>;
  video_with_roles?: Array<{ url: string; role: string }>;
  source_clip_id?: string;
  detail_preservation?: number;
}

export function buildH3Payload(params: GenerationParams): H3ApiPayload {
  const duration = clampDuration(params.duration);
  const resolution: ResolutionTier = params.workflow === 'upscale-2k' ? '2K' : params.resolution;
  const { width, height } = computeDimensions(params.aspectRatio, resolution);

  const pipeline: H3ApiPayload['pipeline'] =
    params.workflow === 'ref2va'
      ? 'Ref2VA'
      : params.workflow === 'upscale-2k'
        ? 'H3-Regenerate-2K'
        : 'FL2VA';

  const payload: H3ApiPayload = {
    model: MINIMAX_H3_MODEL_ID,
    pipeline,
    prompt: params.prompt.trim(),
    duration,
    fps: MINIMAX_H3_FPS,
    resolution,
    aspect_ratio: params.aspectRatio,
    width,
    height,
    seed: params.seed,
    guidance_scale: Number(params.guidanceScale.toFixed(1)),
    num_inference_steps: params.inferenceSteps,
    generate_audio: params.nativeAudio,
    camera_motion: params.cameraMotion,
  };

  if (params.negativePrompt.trim()) {
    payload.negative_prompt = params.negativePrompt.trim();
  }

  if (params.nativeAudio) {
    payload.audio_sample_rate = 32000;
    payload.audio_channels = 2;
    if (params.audioCue.trim()) {
      payload.audio_prompt = params.audioCue.trim();
    }
  }

  if (params.workflow === 'fl2va') {
    if (params.firstFrameUrl) payload.first_frame_image = params.firstFrameUrl;
    if (params.lastFrameUrl) payload.last_frame_image = params.lastFrameUrl;
  }

  if (params.workflow === 'ref2va') {
    const imgs = params.references
      .filter((r) => r.kind === 'image')
      .slice(0, MAX_REF_IMAGES)
      .map((r) => ({ url: r.previewUrl, role: r.role }));
    const vids = params.references
      .filter((r) => r.kind === 'video')
      .slice(0, MAX_REF_VIDEOS)
      .map((r) => ({ url: r.previewUrl, role: r.role }));
    if (imgs.length > 0) payload.image_with_roles = imgs;
    if (vids.length > 0) payload.video_with_roles = vids;
  }

  if (params.workflow === 'upscale-2k') {
    payload.source_clip_id = params.sourceClipId;
    payload.detail_preservation = params.detailPreservation;
  }

  return payload;
}

export function estimateGenerationSpecs(params: GenerationParams): {
  frames: number;
  width: number;
  height: number;
  audioSpec: string;
  estimatedStepSeconds: number;
} {
  const duration = clampDuration(params.duration);
  const resolution: ResolutionTier = params.workflow === 'upscale-2k' ? '2K' : params.resolution;
  const { width, height } = computeDimensions(params.aspectRatio, resolution);
  const frames = computeFrameCount(duration);
  const baseFactor = params.variant === 'h3-turbo' ? 0.55 : params.variant === 'h3-dit-full' ? 1.35 : 1.0;
  const resFactor = resolution === '2K' ? 1.8 : 1.0;

  return {
    frames,
    width,
    height,
    audioSpec: params.nativeAudio ? '32 kHz Stereo AAC' : 'Video Only',
    estimatedStepSeconds: Math.round(duration * 1.4 * baseFactor * resFactor),
  };
}
