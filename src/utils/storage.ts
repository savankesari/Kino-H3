import type { StoryboardShot, VideoClip } from '../types/studio';
import { INITIAL_STORYBOARD_SHOTS, SHOWCASE_REELS } from '../data/showcaseReels';

const CLIPS_STORAGE_KEY = 'kino_h3_clips_v1';
const STORYBOARD_STORAGE_KEY = 'kino_h3_storyboard_v1';

export function loadSavedClips(): VideoClip[] {
  try {
    const raw = localStorage.getItem(CLIPS_STORAGE_KEY);
    if (!raw) return SHOWCASE_REELS;
    const parsed = JSON.parse(raw) as VideoClip[];
    if (!Array.isArray(parsed) || parsed.length === 0) return SHOWCASE_REELS;

    // Ensure user-generated clips keep any non-blob poster paths and merge showcase defaults cleanly
    const userClips = parsed.filter((c) => c.isUserGenerated);
    return [...userClips, ...SHOWCASE_REELS];
  } catch {
    return SHOWCASE_REELS;
  }
}

export function saveUserClips(allClips: VideoClip[]): void {
  try {
    const userOnly = allClips
      .filter((c) => c.isUserGenerated)
      .slice(0, 24)
      .map((c) => ({
        ...c,
        // Avoid persisting ephemeral object URLs across page reloads
        videoUrl: c.videoUrl?.startsWith('blob:') ? undefined : c.videoUrl,
      }));
    localStorage.setItem(CLIPS_STORAGE_KEY, JSON.stringify(userOnly));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadStoryboardShots(): StoryboardShot[] {
  try {
    const raw = localStorage.getItem(STORYBOARD_STORAGE_KEY);
    if (!raw) return INITIAL_STORYBOARD_SHOTS;
    const parsed = JSON.parse(raw) as StoryboardShot[];
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_STORYBOARD_SHOTS;
    return parsed;
  } catch {
    return INITIAL_STORYBOARD_SHOTS;
  }
}

export function saveStoryboardShots(shots: StoryboardShot[]): void {
  try {
    localStorage.setItem(STORYBOARD_STORAGE_KEY, JSON.stringify(shots));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
