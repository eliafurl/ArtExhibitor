import { useEffect, useState } from "react";

const ACTIVITY_EVENTS = ["mousemove", "pointerdown", "keydown", "wheel", "touchstart"];

/**
 * True while the user is interacting with the page (moving the mouse, tapping,
 * typing), and for `timeout` ms afterwards. Starts as active, so controls are
 * visible for a moment after the page loads.
 */
export function useUserActive(timeout) {
  const [active, setActive] = useState(true);

  useEffect(() => {
    let timer = setTimeout(() => setActive(false), timeout);
    const onActivity = () => {
      setActive(true); // no re-render when already active
      clearTimeout(timer);
      timer = setTimeout(() => setActive(false), timeout);
    };
    ACTIVITY_EVENTS.forEach((type) => window.addEventListener(type, onActivity, { passive: true }));
    return () => {
      clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((type) => window.removeEventListener(type, onActivity));
    };
  }, [timeout]);

  return active;
}
