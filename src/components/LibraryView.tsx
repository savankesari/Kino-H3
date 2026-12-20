import { useMemo, useState } from 'react';
import { Play, Search, SlidersHorizontal } from 'lucide-react';
import type { VideoClip, WorkflowMode } from '../types/studio';
import { CAMERA_LABELS, WORKFLOW_LABELS, WORKFLOW_PIPES } from '../utils/h3Spec';

interface LibraryViewProps {
  clips: VideoClip[];
  onScreenClip: (clip: VideoClip) => void;
  onRemixInStudio: (clip: VideoClip) => void;
}

type WorkflowFilter = 'all' | WorkflowMode;

export function LibraryView({ clips, onScreenClip, onRemixInStudio }: LibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [workflowFilter, setWorkflowFilter] = useState<WorkflowFilter>('all');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clips.filter((clip) => {
      if (workflowFilter !== 'all' && clip.workflow !== workflowFilter) return false;
      if (!q) return true;
      return (
        clip.title.toLowerCase().includes(q) ||
        clip.prompt.toLowerCase().includes(q) ||
        clip.audioCue.toLowerCase().includes(q)
      );
    });
  }, [clips, searchQuery, workflowFilter]);

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-black/[0.08] bg-white/90 px-5 py-7 sm:px-8 backdrop-blur-xl shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/[0.08] pb-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.04em] text-[#0E0F12]">
              Reel Library
            </h1>
            <p className="mt-1.5 text-sm text-[#4A4D55]">
              Curated MiniMax-H3 showcase reels and your saved studio renders.
            </p>
          </div>

          <p className="font-mono text-xs text-[#4A4D55] tabular-nums">
            {filtered.length} of {clips.length} clips
          </p>
        </div>

        {/* Filter & Search Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filter clips by workflow"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-black/[0.06] bg-[#F4F5F7] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workflowFilter === 'all'}
              onClick={() => setWorkflowFilter('all')}
              className={`tactile-press rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                workflowFilter === 'all' ? 'bg-white text-[#0E0F12] shadow-sm' : 'text-[#4A4D55] hover:text-[#0E0F12]'
              }`}
            >
              All Clips
            </button>
            {(Object.keys(WORKFLOW_LABELS) as WorkflowMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={workflowFilter === mode}
                onClick={() => setWorkflowFilter(mode)}
                className={`tactile-press rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  workflowFilter === mode ? 'bg-white text-[#0E0F12] shadow-sm' : 'text-[#4A4D55] hover:text-[#0E0F12]'
                }`}
              >
                {WORKFLOW_LABELS[mode]}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="search"
              aria-label="Search reels and prompts"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search prompts or titles..."
              className="w-full rounded-lg border border-black/[0.12] bg-white pl-9 pr-3 py-2 text-xs text-[#0E0F12] placeholder-[#8C929D] focus:border-[#0E0F12] focus:outline-none"
            />
          </div>
        </div>

        {/* Grid */}
        {filtered.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-black/15 py-16 text-center">
            <p className="font-display text-base font-semibold tracking-[-0.02em] text-[#0E0F12]">No matching clips</p>
            <p className="mt-1 text-sm text-[#4A4D55]">
              Clear your search query or switch workflow filter.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((clip) => (
              <article
                key={clip.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-black/[0.09] bg-white transition-all duration-150 hover:border-black/25 hover:shadow-md"
              >
                <button
                  type="button"
                  onClick={() => onScreenClip(clip)}
                  className="relative aspect-video w-full overflow-hidden bg-black cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E0F12]"
                >
                  {clip.posterUrl ? (
                    <img
                      src={clip.posterUrl}
                      alt={clip.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#F4F5F7]">
                      <span className="font-mono text-xs text-[#4A4D55]">{clip.aspectRatio}</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100 flex items-end justify-between p-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                      <Play className="h-3.5 w-3.5 fill-current text-white" />
                      Screen Clip
                    </span>
                    <span className="font-mono text-xs text-white/85 tabular-nums">{clip.duration}s</span>
                  </div>
                </button>

                <div className="flex flex-1 flex-col p-4">
                  <h2 className="font-display text-base font-semibold tracking-[-0.02em] text-[#0E0F12] truncate">
                    {clip.title}
                  </h2>
                  <p className="mt-1 text-xs text-[#4A4D55] tabular-nums">
                    {WORKFLOW_PIPES[clip.workflow]}
                    <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
                    {clip.aspectRatio}
                    <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
                    {clip.resolution}
                    <span aria-hidden="true" className="mx-1.5 text-[#B4B9C2]"> · </span>
                    {CAMERA_LABELS[clip.cameraMotion]}
                  </p>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#4A4D55]">
                    {clip.prompt}
                  </p>

                  <div className="mt-4 flex items-center justify-between border-t border-black/[0.06] pt-3">
                    <button
                      type="button"
                      onClick={() => onScreenClip(clip)}
                      className="tactile-press text-xs font-semibold text-[#0E0F12] hover:opacity-75 cursor-pointer"
                    >
                      Open Screening
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemixInStudio(clip)}
                      className="tactile-press inline-flex items-center gap-1 text-xs font-medium text-[#4A4D55] hover:text-[#0E0F12] cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>Load in Studio</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
