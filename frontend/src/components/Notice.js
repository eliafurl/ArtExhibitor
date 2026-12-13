import React, { useEffect } from "react";
import { CloseIcon } from "./icons";

export const NOTICE_TIMEOUT_MS = 8000;

/** A dismissible message at the bottom of the screen, e.g. when saving failed. */
function Notice({ message, onDismiss }) {
  // Hide by itself after a while; a new message restarts the timer.
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(onDismiss, NOTICE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
      <div
        role="alert"
        className="pointer-events-auto flex max-w-xl items-start gap-3 rounded-2xl bg-neutral-900/95 px-5 py-3 text-sm text-white shadow-2xl"
      >
        <span className="min-w-0 break-words">{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="-mr-1 shrink-0 rounded text-white/70 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

export default Notice;
