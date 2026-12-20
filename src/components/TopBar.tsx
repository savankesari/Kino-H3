import { StudioButton } from './ui/Primitives';

export type StudioNavTab = 'studio' | 'storyboard' | 'library' | 'specs';

interface TopBarProps {
  activeTab: StudioNavTab;
  onSelectTab: (tab: StudioNavTab) => void;
  onNewShot: () => void;
}

const NAV_ITEMS: Array<{ id: StudioNavTab; label: string }> = [
  { id: 'studio', label: 'Studio' },
  { id: 'storyboard', label: 'Storyboard' },
  { id: 'library', label: 'Library' },
  { id: 'specs', label: 'About & Guide' },
];

export function TopBar({ activeTab, onSelectTab, onNewShot }: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-black/[0.08] bg-white/88 text-[#0E0F12] backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 sm:gap-8 px-4 sm:px-6">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('studio');
          }}
          className="font-display text-base sm:text-lg font-semibold tracking-[-0.04em] text-[#0E0F12] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E0F12] rounded-sm"
        >
          Kino H3
        </a>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav aria-label="Primary studio navigation" className="flex items-center gap-3.5 sm:gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`tactile-press relative py-4 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E0F12] ${
                  isActive ? 'text-[#0E0F12]' : 'text-[#5C606B] hover:text-[#0E0F12]'
                }`}
              >
                {item.id === 'specs' ? (
                  <>
                    <span className="sm:hidden">About</span>
                    <span className="hidden sm:inline">About &amp; Guide</span>
                  </>
                ) : (
                  item.label
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0E0F12]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden sm:block shrink-0">
          <StudioButton variant="primary" size="sm" onClick={onNewShot}>
            New Shot
          </StudioButton>
        </div>
      </div>
    </header>
  );
}
