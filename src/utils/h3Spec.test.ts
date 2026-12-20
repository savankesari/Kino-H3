import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildH3Payload,
  clampDuration,
  computeDimensions,
  computeFrameCount,
  formatTimecode,
  validateGenerationInput,
} from './h3Spec';
import type { GenerationParams } from '../types/studio';

const baseParams: GenerationParams = {
  workflow: 't2va',
  prompt: 'Anamorphic tracking shot through misty cedar forest at dawn.',
  negativePrompt: '',
  aspectRatio: '16:9',
  duration: 8,
  resolution: '768p',
  variant: 'h3-standard',
  cameraMotion: 'slow-dolly-in',
  nativeAudio: true,
  audioCue: 'wind through pine needles, distant stream',
  audioMood: 'alpine-wind',
  seed: 42019,
  seedLocked: true,
  guidanceScale: 6.5,
  inferenceSteps: 36,
  references: [],
  detailPreservation: 0.75,
};

test('clampDuration enforces MiniMax-H3 4s to 15s range', () => {
  assert.equal(clampDuration(1), 4);
  assert.equal(clampDuration(4), 4);
  assert.equal(clampDuration(10.4), 10);
  assert.equal(clampDuration(30), 15);
  assert.equal(clampDuration(Number.NaN), 4);
});

test('computeFrameCount calculates exact 24fps frame totals', () => {
  assert.equal(computeFrameCount(4), 96);
  assert.equal(computeFrameCount(8), 192);
  assert.equal(computeFrameCount(15), 360);
});

test('computeDimensions aligns to 16px DiT patch multiples for 768p and 2K', () => {
  assert.deepEqual(computeDimensions('16:9', '768p'), { width: 1360, height: 768 });
  assert.deepEqual(computeDimensions('9:16', '768p'), { width: 768, height: 1360 });
  assert.deepEqual(computeDimensions('21:9', '768p'), { width: 1792, height: 768 });
  assert.deepEqual(computeDimensions('1:1', '768p'), { width: 768, height: 768 });
  assert.deepEqual(computeDimensions('16:9', '2K'), { width: 2560, height: 1440 });
});

test('formatTimecode renders SMPTE 24fps HH:MM:SS:FF accurately', () => {
  assert.equal(formatTimecode(0), '00:00:00:00');
  assert.equal(formatTimecode(6.5), '00:00:06:12');
  assert.equal(formatTimecode(65.25), '00:01:05:06');
});

test('validateGenerationInput enforces mode-specific constraints', () => {
  assert.equal(validateGenerationInput(baseParams).valid, true);

  const shortPrompt = validateGenerationInput({ ...baseParams, prompt: 'hi' });
  assert.equal(shortPrompt.valid, false);

  const missingFirstFrame = validateGenerationInput({
    ...baseParams,
    workflow: 'fl2va',
    firstFrameUrl: undefined,
  });
  assert.equal(missingFirstFrame.valid, false);

  const missingRef = validateGenerationInput({
    ...baseParams,
    workflow: 'ref2va',
    references: [],
  });
  assert.equal(missingRef.valid, false);

  const upscaleWithoutSource = validateGenerationInput({
    ...baseParams,
    workflow: 'upscale-2k',
    prompt: '',
    sourceClipId: undefined,
  });
  assert.equal(upscaleWithoutSource.valid, false);
});

test('buildH3Payload constructs spec-compliant Hugging Face MiniMax-H3 payload', () => {
  const payload = buildH3Payload(baseParams);
  assert.equal(payload.model, 'MiniMaxAI/MiniMax-H3');
  assert.equal(payload.pipeline, 'FL2VA');
  assert.equal(payload.fps, 24);
  assert.equal(payload.audio_sample_rate, 32000);
  assert.equal(payload.audio_channels, 2);

  const upscalePayload = buildH3Payload({
    ...baseParams,
    workflow: 'upscale-2k',
    resolution: '768p',
    sourceClipId: 'clip-1',
  });
  assert.equal(upscalePayload.pipeline, 'H3-Regenerate-2K');
  assert.equal(upscalePayload.resolution, '2K');
  assert.equal(upscalePayload.width, 2560);
  assert.equal(upscalePayload.height, 1440);
});
