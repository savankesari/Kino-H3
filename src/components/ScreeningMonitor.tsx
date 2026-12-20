import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Grid3X3,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { VideoClip } from '../types/studio';
import { CAMERA_LABELS, WORKFLOW_PIPES, formatTimecode } from '../utils/h3Spec';
import { StudioAudioEngine, exportClipAsWebM, renderCinemaFrame } from '../utils/studioRenderer';
import { KbdHint, StudioButton } from './ui/Primitives';

interface ScreeningMonitorProps {
  clip: VideoClip | null;
  isRendering: boolean;
  renderProgress: number;
  renderStageLabel: string;
  onUpscale2K: (clip: VideoClip) => void;
  onExpandLightbox?: (clip: VideoClip) => void;
  onNotify?: (message: string, tone?: 'success' | 'error' | 'info') => void;
  enableKeyboardShortcuts?: boolean;
  headingLevel?: 'h1' | 'h2';
}

const RATIO_CSS_MAP: Record<string, string> = {
  '21:9': '21 / 9',
  '16:9': '16 / 9',
  '4:3': '4 / 3',
  '1:1': '1 / 1',
  '3:4': '3 / 4',
  '9:16': '9 / 16',
};

export function ScreeningMonitor({
  clip,
  isRendering,
  renderProgress,
  renderStageLabel,
  onUpscale2K,
  onExpandLightbox,
  onNotify,
  enableKeyboardShortcuts = false,
  headingLevel = 'h2',
}: ScreeningMonitorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<StudioAudioEngine | null>(null);
  const firstImgRef = useRef<HTMLImageElement | null>(null);
  const lastImgRef = useRef<HTMLImageElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [showGuides, setShowGuides] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);

  const duration = clip?.duration ?? 8;
  const fps = clip?.fps ?? 24;
  const hasRealVideoStream = Boolean(clip?.videoUrl);

  // Initialize audio engine once
  useEffect(() => {
    audioRef.current = new StudioAudioEngine();
    return () => {
      audioRef.current?.stop();
    };
  }, []);

  // Load clip poster & optional end frame when active clip changes
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setExportError(null);
    audioRef.current?.stop();

    if (!clip) {
      firstImgRef.current = null;
      lastImgRef.current = null;
      return;
    }

    let cancelled = false;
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

    void Promise.all([loadImg(clip.posterUrl), loadImg(clip.lastFrameUrl)]).then(([f, l]) => {
      if (cancelled) return;
      firstImgRef.current = f;
      lastImgRef.current = l;
      const canvas = canvasRef.current;
      if (canvas && !hasRealVideoStream) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderCinemaFrame(ctx, canvas.width, canvas.height, 0, clip, f, l);
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [clip, hasRealVideoStream]);

  // Draw current frame whenever scrubbed while paused
  useEffect(() => {
    if (!clip || hasRealVideoStream) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const progress = duration > 0 ? currentTime / duration : 0;
    renderCinemaFrame(ctx, canvas.width, canvas.height, progress, clip, firstImgRef.current, lastImgRef.current);
  }, [clip, currentTime, duration, hasRealVideoStream]);

  // Animation loop for 24fps storyboard/cinema playback
  useEffect(() => {
    if (!isPlaying || !clip || hasRealVideoStream) return;

    let rafId = 0;
    let lastTick = performance.now();

    if (clip.nativeAudio) {
      audioRef.current?.start(clip.audioMood, 0.7, isMuted);
    }

    const tick = (now: number) => {
      const dt = (now - lastTick) / 1000;
      lastTick = now;

      setCurrentTime((prev) => {
        const next = prev + dt;
        return next >= duration ? 0 : next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      audioRef.current?.stop();
    };
  }, [isPlaying, clip, duration, hasRealVideoStream, isMuted]);

  // Keep audio engine volume synced with mute toggle
  useEffect(() => {
    audioRef.current?.setVolume(0.7, isMuted);
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const togglePlay = useCallback(() => {
    if (!clip || isRendering) return;
    if (hasRealVideoStream && videoRef.current) {
      if (videoRef.current.paused) {
        void videoRef.current.play();
        setIsPlaying(true);
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }
    setIsPlaying((prev) => !prev);
  }, [clip, isRendering, hasRealVideoStream]);

  const stepFrame = useCallback(
    (deltaFrames: number) => {
      if (!clip || isRendering) return;
      setIsPlaying(false);
      const stepSec = deltaFrames / fps;
      setCurrentTime((prev) => {
        const next = Math.max(0, Math.min(duration - 1 / fps, prev + stepSec));
        if (hasRealVideoStream && videoRef.current) {
          videoRef.current.pause();
          videoRef.current.currentTime = next;
        }
        return next;
      });
    },
    [clip, isRendering, fps, duration, hasRealVideoStream],
  );

  // Pro keyboard shortcuts: Space (Play/Pause), Left/Right (Frame step), M (Mute)
  useEffect(() => {
    if (!enableKeyboardShortcuts) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        stepFrame(e.shiftKey ? -fps : -1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        stepFrame(e.shiftKey ? fps : 1);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setIsMuted((m) => !m);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableKeyboardShortcuts, togglePlay, stepFrame, fps]);

  const handleRestart = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (hasRealVideoStream && videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  };

  const handleScrub = (nextSec: number) => {
    setCurrentTime(nextSec);
    if (hasRealVideoStream && videoRef.current) {
      videoRef.current.currentTime = nextSec;
    }
  };

  const handleExportWebM = async () => {
    if (!clip || isExporting) return;
    setExportError(null);

    if (clip.videoUrl) {
      const a = document.createElement('a');
      a.href = clip.videoUrl;
      a.download = `${clip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mp4`;
      a.click();
      onNotify?.(`Downloaded ${clip.title}.mp4`, 'success');
      return;
    }

    setIsExporting(true);
    setExportPct(0);
    try {
      const blob = await exportClipAsWebM(clip, setExportPct);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${clip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-h3.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      onNotify?.(`Exported '${clip.title}' as 24 fps WebM.`, 'success');
    } catch (err: unknown) {
      setExportError(err instanceof Error ? err.message : 'Unable to export WebM clip.');
    } finally {
      setIsExporting(false);
      setExportPct(0);
    }
  };

  const ratioCss = clip ? RATIO_CSS_MAP[clip.aspectRatio] || '16 / 9' : '16 / 9';
  const canvasWidth = clip ? Math.min(1280, clip.width) : 1280;
  const canvasHeight = clip ? Math.round((canvasWidth * clip.height) / Math.max(1, clip.width)) : 720;

  const TitleHeading = headingLevel === 'h1' ? 'h1' : 'h2';

  return (
    <section aria-label="Screening monitor" className="border-b border-black/[0.08] bg-white/62 backdrop-blur-md">
      {/* Viewport Stage — translucent frosted surface so WebGL edge marquee shimmers around the screen */}
      <div className="relative flex min-h-[260px] sm:min-h-[385px] items-center justify-center px-4 py-5">
        {clip ? (
          <div
            style={{ aspectRatio: ratioCss }}
            className="relative max-h-[410px] max-w-full w-auto mx-auto overflow-hidden rounded-2xl border border-black/[0.12] bg-black shadow-[0_24px_64px_-18px_rgba(14,15,18,0.28)]"
          >
            {hasRealVideoStream ? (
              <video
                ref={videoRef}
                src={clip.videoUrl}
                poster={clip.posterUrl}
                loop
                playsInline
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                className="block h-full w-full object-cover"
              />
            ) : (
              <canvas
                ref={canvasRef}
                width={canvasWidth}
                height={canvasHeight}
                data-testid="screening-canvas"
                className="block h-full w-full object-cover"
              />
            )}

            {/* Optional Rule-of-Thirds & Action-Safe Reticle */}
            {showGuides && !isRendering && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                <div className="absolute inset-[5%] border border-white/25 border-dashed" />
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/20" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/20" />
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/20" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/20" />
              </div>
            )}

            {/* Rendering Progress Overlay */}
            {isRendering && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/92 backdrop-blur-md px-6 text-center">
                <p className="font-display text-base font-semibold tracking-[-0.02em] text-[#0E0F12]">
                  {renderStageLabel}
                </p>
                <div className="mt-3 h-1.5 w-64 max-w-full overflow-hidden rounded-full bg-black/10">
                  <div
                    className="h-full bg-[#0E0F12] transition-[width] duration-200"
                    style={{ width: `${Math.max(4, renderProgress)}%` }}
                  />
                </div>
                <p className="mt-2 font-mono text-xs text-[#4A4D55] tabular-nums">
                  {renderProgress}% complete
                </p>
              </div>
            )}

            {/* Top-right frame tools: Reticle toggle + Expand */}
            {!isRendering && (
              <div className="absolute right-3 top-3 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGuides((g) => !g)}
                  aria-pressed={showGuides}
                  aria-label="Toggle rule-of-thirds framing guides"
                  title="Toggle framing guides"
                  className={`tactile-press rounded-lg border p-2 backdrop-blur-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    showGuides
                      ? 'border-white bg-white text-[#0E0F12]'
                      : 'border-white/20 bg-black/55 text-white/90 hover:bg-black/80 hover:text-white'
                  }`}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                </button>
                {onExpandLightbox && (
                  <button
                    type="button"
                    onClick={() => onExpandLightbox(clip)}
                    aria-label={`Open fullscreen preview for ${clip.title}`}
                    title="Fullscreen screening"
                    className="tactile-press rounded-lg border border-white/20 bg-black/55 p-2 text-white/90 backdrop-blur-md hover:bg-black/80 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/15 bg-white/80 px-10 py-16 text-center">
            <p className="font-display text-base font-semibold tracking-[-0.02em] text-[#0E0F12]">
              No active clip loaded
            </p>
            <p className="mt-1 text-sm text-[#4A4D55]">
              Compose a scene prompt on the left or pick a reel below to screen it.
            </p>
          </div>
        )}
      </div>

      {/* Transport & Scrubber Bar */}
      <div className="border-t border-black/[0.08] bg-white/88 px-4 py-3 sm:px-6 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5">
          <div className="flex items-center gap-1.5 shrink-0">
            <StudioButton
              variant="primary"
              size="icon"
              onClick={togglePlay}
              disabled={!clip || isRendering}
              aria-label={isPlaying ? 'Pause clip' : 'Play clip'}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            >
              {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current ml-0.5" />}
            </StudioButton>

            <StudioButton
              variant="secondary"
              size="icon"
              onClick={() => stepFrame(-1)}
              disabled={!clip || isRendering}
              aria-label="Step back 1 frame"
              title="Previous frame (Left Arrow)"
            >
              <ChevronLeft className="h-4 w-4" />
            </StudioButton>

            <StudioButton
              variant="secondary"
              size="icon"
              onClick={() => stepFrame(1)}
              disabled={!clip || isRendering}
              aria-label="Step forward 1 frame"
              title="Next frame (Right Arrow)"
            >
              <ChevronRight className="h-4 w-4" />
            </StudioButton>

            <StudioButton
              variant="secondary"
              size="icon"
              onClick={handleRestart}
              disabled={!clip || isRendering}
              aria-label="Return to start frame"
              title="Return to start"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </StudioButton>
          </div>

          {/* SMPTE Timecode */}
          <div className="font-mono text-xs text-[#0E0F12] tabular-nums whitespace-nowrap shrink-0 flex items-center gap-2">
            <span>{formatTimecode(currentTime, fps)}</span>
            <span className="text-[#9CA3AF]">/</span>
            <span className="text-[#4A4D55]">{formatTimecode(duration, fps)}</span>
            {enableKeyboardShortcuts && <KbdHint>Space</KbdHint>}
          </div>

          {/* Timeline Scrubber */}
          <div className="flex-1 min-w-[120px]">
            <input
              type="range"
              aria-label="Scrub clip timeline"
              min={0}
              max={duration}
              step={1 / fps}
              value={Math.min(currentTime, duration)}
              disabled={!clip || isRendering}
              onChange={(e) => handleScrub(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-black/15 accent-[#0E0F12]"
            />
          </div>

          {/* Audio Mute & Export Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <StudioButton
              variant="secondary"
              size="md"
              onClick={() => setIsMuted((m) => !m)}
              disabled={!clip || !clip.nativeAudio}
              aria-label={isMuted ? 'Unmute stereo audio' : 'Mute stereo audio'}
              title="Toggle mute (M)"
            >
              {isMuted || !clip?.nativeAudio ? (
                <VolumeX className="h-3.5 w-3.5 text-[#6B7280]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#0E0F12]" />
              )}
              <span>{clip?.nativeAudio ? (isMuted ? 'Muted' : '32 kHz') : 'Silent'}</span>
            </StudioButton>

            {clip && clip.resolution !== '2K' && (
              <StudioButton
                variant="secondary"
                size="md"
                onClick={() => onUpscale2K(clip)}
                disabled={isRendering}
              >
                <ArrowUpRight className="h-3.5 w-3.5 text-[#0E0F12]" />
                <span>Upscale 2K</span>
              </StudioButton>
            )}

            <StudioButton
              variant="secondary"
              size="md"
              onClick={handleExportWebM}
              disabled={!clip || isRendering || isExporting}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isExporting ? `Exporting ${exportPct}%` : 'Download Clip'}</span>
            </StudioButton>
          </div>
        </div>

        {/* Clean Unboxed Metadata Line */}
        {clip && (
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-black/[0.06] pt-2.5">
            <TitleHeading className="font-display text-sm sm:text-base font-semibold tracking-[-0.03em] text-[#0E0F12] truncate max-w-xl">
              {clip.title}
            </TitleHeading>
            <p className="text-xs text-[#4A4D55] tabular-nums">
              {WORKFLOW_PIPES[clip.workflow]}
              <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
              {clip.aspectRatio}
              <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
              {clip.width}×{clip.height}
              <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
              {clip.fps} fps
              <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
              {clip.duration}s
              <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
              {CAMERA_LABELS[clip.cameraMotion]}
              <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
              Seed {clip.seed}
            </p>
          </div>
        )}

        {exportError && (
          <p role="alert" className="mt-2 text-xs text-red-600">
            {exportError}
          </p>
        )}
      </div>
    </section>
  );
}
