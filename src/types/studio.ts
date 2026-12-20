export type WorkflowMode = 't2va' | 'fl2va' | 'ref2va' | 'upscale-2k';

export type AspectRatio = '21:9' | '16:9' | '4:3' | '1:1' | '3:4' | '9:16';

export type ResolutionTier = '768p' | '2K';

export type PipelineVariant = 'h3-standard' | 'h3-turbo' | 'h3-dit-full';

export type CameraMotion =
  | 'static-tripod'
  | 'slow-dolly-in'
  | 'dolly-out'
  | 'pan-left'
  | 'pan-right'
  | 'orbit-arc'
  | 'crane-rise'
  | 'handheld-35mm';

export type ReferenceRole = 'subject' | 'environment' | 'style' | 'wardrobe' | 'motion-video' | 'audio-bed';

export type AudioMood = 'rain-alley' | 'alpine-wind' | 'workshop-foley' | 'ocean-swell' | 'desert-breeze' | 'concert-hall' | 'silent';

export interface ReferenceAsset {
  id: string;
  name: string;
  kind: 'image' | 'video' | 'audio';
  role: ReferenceRole;
  previewUrl: string;
}

export interface GenerationParams {
  workflow: WorkflowMode;
  prompt: string;
  negativePrompt: string;
  aspectRatio: AspectRatio;
  duration: number;
  resolution: ResolutionTier;
  variant: PipelineVariant;
  cameraMotion: CameraMotion;
  nativeAudio: boolean;
  audioCue: string;
  audioMood: AudioMood;
  seed: number;
  seedLocked: boolean;
  guidanceScale: number;
  inferenceSteps: number;
  firstFrameUrl?: string;
  lastFrameUrl?: string;
  references: ReferenceAsset[];
  sourceClipId?: string;
  detailPreservation: number;
}

export interface VideoClip {
  id: string;
  title: string;
  workflow: WorkflowMode;
  prompt: string;
  negativePrompt: string;
  aspectRatio: AspectRatio;
  duration: number;
  fps: number;
  resolution: ResolutionTier;
  width: number;
  height: number;
  variant: PipelineVariant;
  cameraMotion: CameraMotion;
  nativeAudio: boolean;
  audioCue: string;
  audioMood: AudioMood;
  seed: number;
  createdAt: string;
  posterUrl: string;
  lastFrameUrl?: string;
  videoUrl?: string;
  renderSource: 'hf-inference' | 'studio-renderer' | 'showcase';
  isUserGenerated: boolean;
}

export interface StoryboardShot {
  id: string;
  shotNumber: number;
  title: string;
  shotSize: string;
  cameraMotion: CameraMotion;
  duration: number;
  aspectRatio: AspectRatio;
  visualPrompt: string;
  audioCue: string;
  audioMood: AudioMood;
  linkedClipId?: string;
}

export interface StudioCapabilities {
  modelId: string;
  hfConfigured: boolean;
  geminiConfigured: boolean;
  supportedAspectRatios: AspectRatio[];
  fps: number;
  minDuration: number;
  maxDuration: number;
}
