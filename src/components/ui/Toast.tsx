import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastNotice {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

interface StudioToastStackProps {
  notices: ToastNotice[];
  onDismiss: (id: string) => void;
}

export function StudioToastStack({ notices, onDismiss }: StudioToastStackProps) {
  if (notices.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Studio notifications"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none"
    >
      {notices.map((notice) => (
        <div
          key={notice.id}
          role="status"
          className="animate-toast-enter pointer-events-auto flex items-center gap-3 rounded-xl border border-black/[0.1] bg-white/95 px-3.5 py-2.5 text-xs text-[#0E0F12] shadow-xl backdrop-blur-xl"
        >
          {notice.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0E0F12]" />
          )}
          <span className="flex-1 leading-snug">{notice.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(notice.id)}
            aria-label="Dismiss notification"
            className="rounded p-1 text-[#6B7280] hover:text-[#0E0F12] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
