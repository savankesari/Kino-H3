import type { AudioMood, CameraMotion, VideoClip } from '../types/studio';

/**
 * Renders a single frame of a clip onto a 2D canvas at normalized time t in [0, 1].
 * Supports camera motion trajectories, FL2VA cross-keyframe blending, subtle cinema grain,
 * and procedural film lighting when no photographic keyframe is attached.
 */
export function renderCinemaFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  clip: Pick<VideoClip, 'cameraMotion' | 'workflow' | 'title' | 'seed' | 'audioMood'>,
  firstImg: HTMLImageElement | null,
  lastImg: HTMLImageElement | null,
): void {
  const t = Math.max(0, Math.min(1, progress));
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Base deep obsidian frame
  ctx.fillStyle = '#08090B';
  ctx.fillRect(0, 0, width, height);

  const computeTransform = (motion: CameraMotion, p: number) => {
    const ease = p * p * (3 - 2 * p);
    let scale = 1.06;
    let tx = 0;
    let ty = 0;
    let rot = 0;

    switch (motion) {
      case 'slow-dolly-in':
        scale = 1.02 + ease * 0.14;
        break;
      case 'dolly-out':
        scale = 1.16 - ease * 0.13;
        break;
      case 'pan-left':
        scale = 1.12;
        tx = (0.5 - ease) * width * 0.08;
        break;
      case 'pan-right':
        scale = 1.12;
        tx = (ease - 0.5) * width * 0.08;
        break;
      case 'orbit-arc':
        scale = 1.1 + Math.sin(ease * Math.PI) * 0.04;
        tx = Math.sin(ease * Math.PI * 1.2) * width * 0.035;
        rot = Math.sin(ease * Math.PI) * 0.012;
        break;
      case 'crane-rise':
        scale = 1.12;
        ty = (0.5 - ease) * height * 0.08;
        break;
      case 'handheld-35mm':
        scale = 1.09;
        tx = Math.sin(p * Math.PI * 5) * 4 + Math.cos(p * Math.PI * 3) * 3;
        ty = Math.cos(p * Math.PI * 4) * 3;
        rot = Math.sin(p * Math.PI * 3) * 0.004;
        break;
      case 'static-tripod':
      default:
        scale = 1.015 + Math.sin(p * Math.PI) * 0.008;
        break;
    }
    return { scale, tx, ty, rot };
  };

  const drawCoverImage = (img: HTMLImageElement, alpha: number, xform: ReturnType<typeof computeTransform>) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(width / 2 + xform.tx, height / 2 + xform.ty);
    ctx.rotate(xform.rot);
    ctx.scale(xform.scale, xform.scale);

    const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const boxRatio = width / Math.max(1, height);
    let drawW = width;
    let drawH = height;
    if (imgRatio > boxRatio) {
      drawH = height;
      drawW = height * imgRatio;
    } else {
      drawW = width;
      drawH = width / imgRatio;
    }
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  };

  const xform = computeTransform(clip.cameraMotion, t);

  if (firstImg && firstImg.complete && firstImg.naturalWidth > 0) {
    if (lastImg && lastImg.complete && lastImg.naturalWidth > 0 && clip.workflow === 'fl2va') {
      const blend = Math.max(0, Math.min(1, (t - 0.15) / 0.7));
      const smoothBlend = blend * blend * (3 - 2 * blend);
      drawCoverImage(firstImg, 1 - smoothBlend, xform);
      drawCoverImage(lastImg, smoothBlend, xform);
    } else {
      drawCoverImage(firstImg, 1, xform);
    }
  } else {
    // Procedural cinema lighting gradient field for text-only generations without reference imagery
    drawProceduralCinemaBackdrop(ctx, width, height, t, clip.seed, clip.audioMood);
  }

  // Subtle 35mm optical vignette
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.3,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(4,5,7,0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // Fine drifting atmospheric dust / grain overlay
  const grainSeed = Math.floor(t * 240) + (clip.seed % 997);
  ctx.fillStyle = 'rgba(255, 244, 224, 0.08)';
  for (let i = 0; i < 18; i++) {
    const px = ((grainSeed * 73 + i * 193) % 1000) / 1000;
    const py = ((grainSeed * 37 + i * 311 + Math.floor(t * 80)) % 1000) / 1000;
    const radius = ((i % 3) + 1) * 0.9;
    ctx.beginPath();
    ctx.arc(px * width, py * height, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawProceduralCinemaBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  seed: number,
  mood: AudioMood,
): void {
  const palettes: Record<AudioMood, [string, string, string]> = {
    'rain-alley': ['#0B131E', '#182A3B', '#D49144'],
    'alpine-wind': ['#11181F', '#2B3A42', '#DFAC64'],
    'workshop-foley': ['#18120D', '#37291E', '#D89A4B'],
    'ocean-swell': ['#0A1219', '#1D2E3D', '#7E9EB3'],
    'desert-breeze': ['#1C120C', '#4A2B18', '#E09B52'],
    'concert-hall': ['#121315', '#282A2E', '#C9A46B'],
    silent: ['#0E1014', '#1E232B', '#A6B0BE'],
  };

  const [bg0, bg1, keyColor] = palettes[mood] || palettes.silent;
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, bg0);
  grad.addColorStop(0.6, bg1);
  grad.addColorStop(1, bg0);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Moving anamorphic volumetric light sweep
  const lightX = width * (0.25 + 0.5 * t + ((seed % 17) - 8) * 0.01);
  const lightY = height * (0.35 + Math.sin(t * Math.PI) * 0.08);
  const glow = ctx.createRadialGradient(lightX, lightY, 10, lightX, lightY, width * 0.45);
  glow.addColorStop(0, `${keyColor}66`);
  glow.addColorStop(0.45, `${keyColor}1F`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizon line / architectural perspective band
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  const horizonY = height * 0.62;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(width, horizonY);
  ctx.stroke();
}

/**
 * Synthesizes real-time 32kHz-inspired stereo ambient soundscape via Web Audio API
 * synchronized to play/pause and mute state.
 */
export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeStopper: (() => void) | null = null;

  public start(mood: AudioMood, volume: number, muted: boolean): void {
    this.stop();
    if (mood === 'silent') return;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const ctx = this.ctx;
    const master = ctx.createGain();
    master.gain.setValueAtTime(muted ? 0 : volume * 0.25, ctx.currentTime);
    master.connect(ctx.destination);
    this.masterGain = master;

    // Create filtered stereo noise buffer for realistic ambience/foley bed
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = noiseBuffer.getChannelData(ch);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Brownian/pink weighted texture
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
      }
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();

    switch (mood) {
      case 'rain-alley':
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.7;
        osc.type = 'sine';
        osc.frequency.value = 110;
        oscGain.gain.value = 0.06;
        break;
      case 'ocean-swell':
        filter.type = 'lowpass';
        filter.frequency.value = 380;
        osc.type = 'triangle';
        osc.frequency.value = 65;
        oscGain.gain.value = 0.08;
        break;
      case 'alpine-wind':
        filter.type = 'bandpass';
        filter.frequency.value = 540;
        filter.Q.value = 1.6;
        osc.type = 'sine';
        osc.frequency.value = 146.83;
        oscGain.gain.value = 0.05;
        break;
      case 'concert-hall':
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        osc.type = 'sine';
        osc.frequency.value = 196;
        oscGain.gain.value = 0.09;
        break;
      default:
        filter.type = 'lowpass';
        filter.frequency.value = 620;
        osc.type = 'sine';
        osc.frequency.value = 98;
        oscGain.gain.value = 0.05;
        break;
    }

    noise.connect(filter);
    filter.connect(master);
    osc.connect(oscGain);
    oscGain.connect(master);

    noise.start();
    osc.start();

    this.activeStopper = () => {
      try {
        noise.stop();
        osc.stop();
        noise.disconnect();
        osc.disconnect();
        master.disconnect();
      } catch {
        // Ignore teardown errors
      }
    };
  }

  public setVolume(volume: number, muted: boolean): void {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : volume * 0.25, this.ctx.currentTime, 0.04);
    }
  }

  public stop(): void {
    if (this.activeStopper) {
      this.activeStopper();
      this.activeStopper = null;
    }
  }
}

/**
 * Exports a real downloadable .webm video clip using Canvas captureStream(24) + MediaRecorder.
 */
export async function exportClipAsWebM(
  clip: VideoClip,
  onProgress?: (pct: number) => void,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  // Cap export canvas width at 1280 for brisk client-side encoding while preserving exact aspect ratio
  const scaleFactor = Math.min(1, 1280 / clip.width);
  canvas.width = Math.max(320, Math.round(clip.width * scaleFactor));
  canvas.height = Math.max(180, Math.round(clip.height * scaleFactor));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for WebM export.');
  }

  const loadImg = (url?: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      if (!url) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });

  const [firstImg, lastImg] = await Promise.all([loadImg(clip.posterUrl), loadImg(clip.lastFrameUrl)]);

  const stream = canvas.captureStream(24);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const durationMs = Math.min(clip.duration, 6) * 1000;
  const startTime = performance.now();

  return new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: 'video/webm' }));
    };
    recorder.onerror = () => {
      reject(new Error('MediaRecorder failed during export.'));
    };

    recorder.start(100);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      renderCinemaFrame(ctx, canvas.width, canvas.height, progress, clip, firstImg, lastImg);
      onProgress?.(Math.round(progress * 100));

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        setTimeout(() => recorder.stop(), 80);
      }
    };

    requestAnimationFrame(step);
  });
}
