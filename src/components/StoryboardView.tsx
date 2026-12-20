import { useState } from 'react';
import { ArrowRight, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { AspectRatio, CameraMotion, StoryboardShot, VideoClip } from '../types/studio';
import { ASPECT_RATIOS, CAMERA_LABELS, clampDuration } from '../utils/h3Spec';
import { StudioButton } from './ui/Primitives';

interface StoryboardViewProps {
  shots: StoryboardShot[];
  clips: VideoClip[];
  onUpdateShots: (next: StoryboardShot[]) => void;
  onLoadShotInStudio: (shot: StoryboardShot) => void;
  onNotify?: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function StoryboardView({
  shots,
  clips,
  onUpdateShots,
  onLoadShotInStudio,
  onNotify,
}: StoryboardViewProps) {
  const [concept, setConcept] = useState('');
  const [targetRatio, setTargetRatio] = useState<AspectRatio>('21:9');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const totalRuntime = shots.reduce((acc, s) => acc + s.duration, 0);

  const handleGenerateShotList = async () => {
    if (concept.trim().length < 4) {
      setErrorMsg('Enter a brief film treatment or scene concept (at least 4 characters).');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/storyboard/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ concept, aspectRatio: targetRatio }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to generate shot list.');
      }

      const incoming = Array.isArray(data.shots) ? data.shots : [];
      if (incoming.length === 0) {
        throw new Error('No shots returned from breakdown.');
      }

      const formatted: StoryboardShot[] = incoming.map(
        (
          s: {
            title: string;
            shotSize: string;
            cameraMotion: CameraMotion;
            duration: number;
            visualPrompt: string;
            audioCue: string;
          },
          idx: number,
        ) => ({
          id: `sb-${Date.now()}-${idx}`,
          shotNumber: idx + 1,
          title: s.title || `Shot ${idx + 1}`,
          shotSize: s.shotSize || 'Medium Wide',
          cameraMotion: s.cameraMotion || 'slow-dolly-in',
          duration: clampDuration(Number(s.duration) || 6),
          aspectRatio: targetRatio,
          visualPrompt: s.visualPrompt || '',
          audioCue: s.audioCue || '',
          audioMood: 'concert-hall',
        }),
      );
      onUpdateShots(formatted);
      onNotify?.(`Generated ${formatted.length}-shot sequence breakdown.`, 'success');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Storyboard breakdown failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAddBlankShot = () => {
    const nextNum = shots.length + 1;
    const newShot: StoryboardShot = {
      id: `sb-${Date.now()}`,
      shotNumber: nextNum,
      title: `Untitled Shot ${String(nextNum).padStart(2, '0')}`,
      shotSize: 'Medium Wide',
      cameraMotion: 'slow-dolly-in',
      duration: 6,
      aspectRatio: targetRatio,
      visualPrompt: '',
      audioCue: '',
      audioMood: 'rain-alley',
    };
    onUpdateShots([...shots, newShot]);
  };

  const updateShot = (id: string, patch: Partial<StoryboardShot>) => {
    onUpdateShots(shots.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeShot = (id: string) => {
    const remaining = shots
      .filter((s) => s.id !== id)
      .map((s, idx) => ({ ...s, shotNumber: idx + 1 }));
    onUpdateShots(remaining);
  };

  return (
    <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-black/[0.08] bg-white/90 px-5 py-7 sm:px-8 backdrop-blur-xl shadow-sm">
        {/* Header & Summary */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/[0.08] pb-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.04em] text-[#0E0F12]">
              Sequence Storyboard
            </h1>
            <p className="mt-1.5 max-w-[65ch] text-sm text-[#4A4D55]">
              Break a film treatment into timed MiniMax-H3 shots with camera blocking and 32 kHz stereo foley cues.
            </p>
          </div>

          <div className="flex items-center gap-6 text-sm tabular-nums">
            <div>
              <span className="text-[#6B7280]">Shots </span>
              <span className="font-mono font-medium text-[#0E0F12]">{shots.length}</span>
            </div>
            <div>
              <span className="text-[#6B7280]">Runtime </span>
              <span className="font-mono font-medium text-[#0E0F12]">{totalRuntime}s</span>
            </div>
            <StudioButton variant="secondary" size="sm" onClick={handleAddBlankShot}>
              <Plus className="h-3.5 w-3.5" />
              <span>Add Shot</span>
            </StudioButton>
          </div>
        </div>

        {/* Director Breakdown Composer */}
        <section aria-label="Treatment breakdown" className="mt-6 border-b border-black/[0.08] pb-6">
          <label htmlFor="treatment-input" className="block text-xs font-medium text-[#4A4D55]">
            Film Treatment or Sequence Concept
          </label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <input
              id="treatment-input"
              type="text"
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              placeholder="e.g., A lone watchmaker repairs an observatory clock before a solar eclipse..."
              className="flex-1 rounded-lg border border-black/[0.12] bg-white px-3.5 py-2.5 text-sm text-[#0E0F12] placeholder-[#8C929D] focus:border-[#0E0F12] focus:outline-none"
            />

            <select
              aria-label="Target storyboard aspect ratio"
              value={targetRatio}
              onChange={(e) => setTargetRatio(e.target.value as AspectRatio)}
              className="rounded-lg border border-black/[0.12] bg-white px-3 py-2.5 font-mono text-xs text-[#0E0F12] focus:border-[#0E0F12] focus:outline-none"
            >
              {ASPECT_RATIOS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <StudioButton
              variant="primary"
              onClick={handleGenerateShotList}
              disabled={isGenerating}
              className="h-10 px-5"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isGenerating ? 'Breaking Down...' : 'Generate Shot List'}</span>
            </StudioButton>
          </div>

          {errorMsg && (
            <p role="alert" className="mt-2 text-xs text-amber-700">
              {errorMsg}
            </p>
          )}
        </section>

        {/* Shots List — Clean Hairline Sequence Rows */}
        <div className="divide-y divide-black/[0.08]">
          {shots.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-base font-semibold tracking-[-0.02em] text-[#0E0F12]">
                No shots in sequence
              </p>
              <p className="mt-1 text-sm text-[#4A4D55]">
                Generate a 4-shot breakdown above or add a blank shot to start assembling.
              </p>
            </div>
          ) : (
            shots.map((shot) => {
              const linkedClip = clips.find((c) => c.id === shot.linkedClipId);
              return (
                <article
                  key={shot.id}
                  className="grid grid-cols-1 gap-5 py-6 sm:grid-cols-[248px_1fr]"
                >
                  {/* Shot Preview Frame */}
                  <div className="flex flex-col justify-between">
                    <div className="aspect-video overflow-hidden rounded-xl border border-black/[0.09] bg-[#F4F5F7]">
                      {linkedClip?.posterUrl ? (
                        <img
                          src={linkedClip.posterUrl}
                          alt={shot.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#F4F5F7] px-3 text-center">
                          <span className="font-mono text-xs text-[#4A4D55]">
                            Shot {String(shot.shotNumber).padStart(2, '0')} · {shot.aspectRatio}
                          </span>
                        </div>
                      )}
                    </div>
                    <p className="mt-2 truncate font-mono text-xs text-[#4A4D55] tabular-nums">
                      Shot {String(shot.shotNumber).padStart(2, '0')} · {shot.shotSize} · {shot.duration}s
                    </p>
                  </div>

                  {/* Editable Shot Specs */}
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        aria-label={`Title for shot ${shot.shotNumber}`}
                        value={shot.title}
                        onChange={(e) => updateShot(shot.id, { title: e.target.value })}
                        className="font-display text-base font-semibold tracking-[-0.02em] bg-transparent text-[#0E0F12] border-b border-transparent focus:border-[#0E0F12] focus:outline-none"
                      />

                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Camera motion for shot ${shot.shotNumber}`}
                          value={shot.cameraMotion}
                          onChange={(e) => updateShot(shot.id, { cameraMotion: e.target.value as CameraMotion })}
                          className="rounded-lg border border-black/[0.12] bg-white px-2.5 py-1.5 text-xs text-[#0E0F12]"
                        >
                          {(Object.keys(CAMERA_LABELS) as CameraMotion[]).map((cm) => (
                            <option key={cm} value={cm}>
                              {CAMERA_LABELS[cm]}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label={`Duration for shot ${shot.shotNumber}`}
                          value={shot.duration}
                          onChange={(e) => updateShot(shot.id, { duration: clampDuration(Number(e.target.value)) })}
                          className="rounded-lg border border-black/[0.12] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0E0F12] tabular-nums"
                        >
                          {[4, 6, 8, 10, 12, 15].map((sec) => (
                            <option key={sec} value={sec}>
                              {sec}s
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => removeShot(shot.id)}
                          aria-label={`Delete '${shot.title}'`}
                          className="tactile-press rounded p-1.5 text-[#6B7280] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      aria-label={`Visual prompt for shot ${shot.shotNumber}`}
                      value={shot.visualPrompt}
                      onChange={(e) => updateShot(shot.id, { visualPrompt: e.target.value })}
                      placeholder="Visual prompt..."
                      className="w-full rounded-lg border border-black/[0.12] bg-white px-3 py-2 text-xs leading-relaxed text-[#0E0F12] focus:border-[#0E0F12] focus:outline-none"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <input
                        type="text"
                        aria-label={`Audio cue for shot ${shot.shotNumber}`}
                        value={shot.audioCue}
                        onChange={(e) => updateShot(shot.id, { audioCue: e.target.value })}
                        placeholder="32 kHz stereo foley & dialogue cue..."
                        className="flex-1 min-w-[200px] rounded-lg border border-black/[0.12] bg-white px-3 py-1.5 text-xs text-[#4A4D55] focus:border-[#0E0F12] focus:outline-none"
                      />

                      <StudioButton variant="secondary" size="sm" onClick={() => onLoadShotInStudio(shot)}>
                        <span>Load in Studio</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </StudioButton>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </main>
  );
}
