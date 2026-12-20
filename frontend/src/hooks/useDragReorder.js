import { useCallback, useEffect, useRef, useState } from "react";

const EDGE = 56; // px from the top or bottom of the scroll area where it starts scrolling
const MAX_SCROLL_STEP = 14; // px per frame, reached at the very edge
const MOVE_THRESHOLD = 4; // px the pointer must move before a press counts as a drag

/**
 * Reorders the rows of a list by dragging a handle, with a mouse, pen or finger.
 *
 * The rows stay in place while dragging: `drag.gap` says where the row would land
 * (0 = before the first row, n = after the last one) and `onMove(from, to)` is
 * called only on release. Moving the dragged row's element earlier could make the
 * browser drop the pointer capture and end the drag.
 *
 * `listRef` is the element whose children are the rows, `scrollRef` the one that
 * scrolls. Spread `handleProps(index)` on each row's handle, which also needs
 * `touch-action: none` so a finger drags instead of scrolling.
 */
export function useDragReorder({ listRef, scrollRef, onMove }) {
  const [drag, setDrag] = useState(null); // { from, gap } while dragging
  const live = useRef(null); // the same press, up to date between renders

  const stop = useCallback(() => {
    if (live.current) cancelAnimationFrame(live.current.frame);
    live.current = null;
    setDrag(null);
  }, []);

  useEffect(() => stop, [stop]);

  // Escape cancels the drag, without also leaving the editor.
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      stop();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [dragging, stop]);

  const updateGap = () => {
    const press = live.current;
    const gap = [...listRef.current.children].filter((row) => {
      const { top, height } = row.getBoundingClientRect();
      return top + height / 2 < press.y;
    }).length;
    if (gap === press.gap) return;
    press.gap = gap;
    setDrag({ from: press.from, gap });
  };

  // Runs every frame of a drag, so holding still near an edge keeps scrolling.
  const autoScroll = () => {
    const press = live.current;
    const area = scrollRef.current;
    if (!press || !area) return;
    const { top, bottom } = area.getBoundingClientRect();
    const past = press.y < top + EDGE ? press.y - (top + EDGE) : Math.max(0, press.y - (bottom - EDGE));
    if (past !== 0) {
      const step = Math.ceil(Math.min(1, Math.abs(past) / EDGE) * MAX_SCROLL_STEP);
      area.scrollTop += Math.sign(past) * step;
      updateGap();
    }
    press.frame = requestAnimationFrame(autoScroll);
  };

  const track = (e) => {
    const press = live.current;
    press.y = e.clientY;
    if (!press.moved) {
      if (Math.abs(press.y - press.startY) < MOVE_THRESHOLD) return;
      press.moved = true;
      press.frame = requestAnimationFrame(autoScroll);
    }
    updateGap();
  };

  const isPress = (e) => live.current !== null && e.pointerId === live.current.pointerId;

  const handleProps = (index) => ({
    onPointerDown: (e) => {
      if (e.button !== 0 || live.current) return; // ignores a second finger
      e.currentTarget.setPointerCapture?.(e.pointerId);
      live.current = { pointerId: e.pointerId, from: index, gap: index, startY: e.clientY, y: e.clientY, moved: false };
      setDrag({ from: index, gap: index });
    },
    onPointerMove: (e) => {
      if (isPress(e)) track(e);
    },
    onPointerUp: (e) => {
      if (!isPress(e)) return;
      track(e);
      const { from, gap } = live.current;
      stop();
      // Taking the row out shifts the ones after it up by one.
      const to = gap > from ? gap - 1 : gap;
      if (to !== from) onMove(from, to);
    },
    onPointerCancel: (e) => {
      if (isPress(e)) stop();
    },
    onLostPointerCapture: (e) => {
      if (isPress(e)) stop();
    },
  });

  return { drag, handleProps };
}
