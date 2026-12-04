import { createPortal } from 'react-dom';

/** A message shown at the bottom centre, fading in and out. */
export interface ToastMessage {
  /** New for every message, so the same text twice still shows again. */
  readonly id: number;
  readonly text: string;
}

/** How long a toast stays before fading out (see .toast in editor.css). */
export const TOAST_MS = 3800;

/**
 * Fades in, stays [TOAST_MS], fades out, then calls [onDone]. Both fades are
 * CSS animations on the one element; the end of the fade out removes it.
 * Drawn into the page body: the editor's glass (backdrop-filter) would
 * otherwise centre it on the editor instead of the window.
 */
export function Toast({ toast, onDone }: { toast: ToastMessage; onDone: () => void }) {
  return createPortal(
    <div
      className="toast"
      role="status"
      aria-live="polite"
      style={{ ['--toast-stay' as string]: `${TOAST_MS}ms` }}
      onAnimationEnd={(e) => {
        if (e.animationName === 'toast-out') onDone();
      }}
    >
      {toast.text}
    </div>,
    document.body,
  );
}
