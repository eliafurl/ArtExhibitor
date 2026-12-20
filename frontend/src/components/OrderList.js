import React, { useEffect, useRef, useState } from "react";
import { useDragReorder } from "../hooks/useDragReorder";
import { moveItem } from "../utils/collections";
import ArtworkImage, { ArtworkPlaceholder } from "./ArtworkImage";
import { ArrowDownIcon, ArrowUpIcon, GripIcon } from "./icons";
import { IconButton } from "./ui";

const THUMBNAIL = { widths: [128, 256], defaultWidth: 128, sizes: "48px" };

/**
 * The NFTs of a collection in playing order. Each one moves by dragging its handle
 * or with its up / down buttons. NFTs no wallet holds right now are listed too:
 * they keep their place for when they come back.
 *
 * `items` are NFT keys, `available` maps the keys that can be shown to their NFT,
 * and `scrollRef` is the scrolling element around the list.
 */
function OrderList({ items, available, loading, scrollRef, onReorder }) {
  const listRef = useRef(null);
  const [moved, setMoved] = useState(null); // { key, message } of the last move

  const titleOf = (key) => {
    const nft = available.get(key);
    if (nft) return nft.name || "Untitled NFT";
    return loading ? "Loading..." : "Not in your wallets";
  };

  const move = (from, to) => {
    if (to < 0 || to >= items.length) return;
    const key = items[from];
    onReorder(moveItem(items, from, to));
    setMoved({ key, message: `${titleOf(key)} moved to position ${to + 1} of ${items.length}` });
  };

  const { drag, handleProps } = useDragReorder({ listRef, scrollRef, onMove: move });

  // Follows a row moved step by step past the edge of the visible part.
  useEffect(() => {
    if (moved) listRef.current?.querySelector("[data-moved]")?.scrollIntoView?.({ block: "nearest" });
  }, [moved]);

  if (items.length === 0) {
    return <p className="py-10 text-center text-white/70">Choose some NFTs first, then set their order here.</p>;
  }

  // No drop line where releasing would leave the row in its place.
  const gap = drag && drag.gap !== drag.from && drag.gap !== drag.from + 1 ? drag.gap : null;

  return (
    <>
      <ol ref={listRef} aria-label="Playing order" className="mx-auto max-w-2xl select-none space-y-2">
        {items.map((key, i) => {
          const nft = available.get(key);
          const title = titleOf(key);
          const last = i === items.length - 1;
          return (
            <li
              key={key}
              data-moved={moved?.key === key || undefined}
              className={`relative flex scroll-my-2 items-center gap-2 rounded-2xl px-2 py-1.5 transition-colors sm:gap-3 sm:px-3 ${
                drag?.from === i ? "bg-white/20" : moved?.key === key ? "bg-white/10" : "bg-white/5"
              }`}
            >
              {gap === i && <DropLine className="-top-[5px]" />}
              {last && gap === items.length && <DropLine className="-bottom-[5px]" />}

              <span className="w-6 shrink-0 text-center text-sm tabular-nums text-white/60">{i + 1}</span>
              {nft ? (
                <ArtworkImage
                  nft={nft}
                  alt=""
                  sizing={THUMBNAIL}
                  loading="lazy"
                  draggable={false}
                  dark
                  compact
                  className="h-12 w-12 shrink-0 rounded-lg bg-black/25 object-contain"
                  placeholderClassName="h-12 w-12 shrink-0 !rounded-lg"
                />
              ) : (
                <ArtworkPlaceholder dark compact className="h-12 w-12 shrink-0 !rounded-lg" />
              )}
              <span className={`line-clamp-2 min-w-0 flex-1 break-words ${nft ? "" : "text-white/60"}`}>{title}</span>

              <span className="flex shrink-0 items-center">
                <MoveButton icon={ArrowUpIcon} label={`Move ${title} up`} disabled={i === 0} onMove={() => move(i, i - 1)} />
                <MoveButton icon={ArrowDownIcon} label={`Move ${title} down`} disabled={last} onMove={() => move(i, i + 1)} />
                {/* For pointers only: the buttons do the same from a keyboard or screen reader. */}
                <span
                  {...handleProps(i)}
                  data-testid="drag-handle"
                  aria-hidden="true"
                  title="Drag to reorder"
                  className={`touch-none p-2 text-white/60 hover:text-white ${drag ? "cursor-grabbing" : "cursor-grab"}`}
                >
                  <GripIcon className="h-6 w-6" />
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <p role="status" className="sr-only">
        {moved?.message}
      </p>
    </>
  );
}

/** aria-disabled rather than disabled, so the button keeps the focus at the end of the list. */
function MoveButton({ icon, label, disabled, onMove }) {
  return (
    <IconButton
      icon={icon}
      label={label}
      aria-disabled={disabled}
      onClick={() => !disabled && onMove()}
      className={`!p-2 ${disabled ? "cursor-not-allowed opacity-30" : ""}`}
    />
  );
}

/** Shows where the dragged row will land. */
function DropLine({ className }) {
  return (
    <span
      data-testid="drop-line"
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-1 h-0.5 rounded-full bg-emerald-400 ${className}`}
    />
  );
}

export default OrderList;
