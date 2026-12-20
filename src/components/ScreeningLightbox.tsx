import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { VideoClip } from '../types/studio';
import { ScreeningMonitor } from './ScreeningMonitor';

interface ScreeningLightboxProps {
  clip: VideoClip | null;
  onClose: () => void;
  onUpscale2K: (clip: VideoClip) => void;
  onNotify?: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function ScreeningLightbox({ clip, onClose, onUpscale2K, onNotify }: ScreeningLightboxProps) {
  useEffect(() => {
    if (!clip) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clip, onClose]);

  if (!clip) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Fullscreen screening for ${clip.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E0F12]/70 p-4 sm:p-6 backdrop-blur-md"
    >
      <div className="animate-modal-enter relative w-full max-w-5xl overflow-hidden rounded-2xl border border-black/[0.12] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-black/[0.08] px-4 py-3">
          <span className="font-display text-sm font-semibold tracking-[-0.02em] text-[#0E0F12] truncate pr-4">
            {clip.title}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fullscreen screening"
            className="tactile-press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 bg-[#F4F5F7] text-[#0E0F12] hover:bg-black/[0.08] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ScreeningMonitor
          clip={clip}
          isRendering={false}
          renderProgress={100}
          renderStageLabel=""
          onUpscale2K={(target) => {
            onClose();
            onUpscale2K(target);
          }}
          onNotify={onNotify}
          headingLevel="h2"
        />
      </div>
    </div>
  );
}
