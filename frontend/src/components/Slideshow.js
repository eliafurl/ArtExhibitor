import React, { useEffect, useRef, useState } from "react";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import NFTCard from "./NFTCard";
import { isDarkColor } from "../utils/color";
import { findInPlaylist, slidePosition } from "../utils/playlist";

const DEFAULT_EMPTY_MESSAGE = "No NFTs found. Add a wallet to get started.";

/**
 * Displays a playlist (see utils/playlist.js). Loading is handled by the caller,
 * so the slideshow and the collection editor share the same NFT data.
 * A new `jump` ({ key, collection }) shows that NFT now, then the show goes on from it.
 * While `paused`, the slide on screen stays; playing again gives it a full interval.
 * `showPosition` shows the collection, position and pause status in the corner.
 */
function Slideshow({
  items = [],
  loading = false,
  error = null,
  interval,
  background = "#ffffff",
  details,
  panelSize,
  textSize,
  jump = null,
  paused = false,
  showPosition = true,
  emptyMessage = DEFAULT_EMPTY_MESSAGE,
}) {
  const dark = isDarkColor(background);
  const [current, setCurrent] = useState(0);

  const sliderRef = useRef(null);
  // The NFT on screen, and the playlist it was last looked up in.
  const shownEntry = useRef(null);
  const syncedItems = useRef(null);

  const handleChange = (index) => {
    // With a shorter playlist the slider moves by itself first; that isn't the NFT to stay on.
    if (syncedItems.current !== items) return;
    shownEntry.current = items[index] ?? null;
    setCurrent(index);
  };

  // Cuts straight to a slide, which then stays for a full interval.
  const goTo = (index) => {
    handleChange(index);
    sliderRef.current?.slickGoTo(index, true);
  };

  // When the playlist changes, stay on the same NFT; start over if it's gone.
  useEffect(() => {
    if (loading || items.length === 0) return;
    const entry = shownEntry.current;
    syncedItems.current = items;
    if (entry) goTo(Math.max(0, findInPlaylist(items, entry.key, entry.collection?.id)));
    else handleChange(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, loading]);

  // Runs once per request. An NFT that isn't in the playlist is ignored.
  useEffect(() => {
    if (!jump || loading) return;
    const index = findInPlaylist(items, jump.key, jump.collection);
    if (index >= 0) goTo(index);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump]);

  // react-slick doesn't always follow a change of its autoplay setting by itself.
  useEffect(() => {
    if (paused) sliderRef.current?.slickPause();
    else sliderRef.current?.slickPlay();
  }, [paused]);

  const sliderSettings = {
    // Dots don't scale to large collections; a counter is shown instead.
    dots: false,
    arrows: false,
    infinite: items.length > 1,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplay: !paused,
    autoplaySpeed: interval,
    // react-slick pauses on hover by default, and its hover area is the whole
    // slider row. An exhibit should keep the set pace wherever the mouse rests.
    pauseOnHover: false,
    // Not afterChange: it reports the old slide when a transition is interrupted.
    beforeChange: (_from, to) => handleChange(to),
    // Otherwise a jump made during a transition would be ignored.
    waitForAnimate: false,
  };

  const status = loading
    ? "Loading NFTs..."
    : items.length === 0 && !error
    ? emptyMessage
    : null;

  // "Night Series · 2 / 5" within a collection, "2 / 20" otherwise; a lone slide
  // shows just its collection name (or nothing).
  const shown = Math.min(current, items.length - 1);
  const { collectionName, position, total } = slidePosition(items, shown);
  const count = total > 1 ? `${position} / ${total}` : null;
  const counter = [collectionName, count, paused && "Paused"].filter(Boolean).join(" · ");

  return (
    <section
      aria-label="NFT slideshow"
      className="relative flex flex-1 flex-col justify-center transition-colors duration-300"
      style={{ backgroundColor: background }}
    >
      {error && (
        <p
          role="alert"
          className={`absolute inset-x-0 top-4 z-10 mx-auto max-w-xl px-4 text-center text-sm ${
            dark ? "text-red-300" : "text-red-600"
          }`}
        >
          {error}
        </p>
      )}
      {status && (
        <p className={`px-4 text-center text-lg ${dark ? "text-neutral-300" : "text-neutral-500"}`}>{status}</p>
      )}
      {!loading && items.length > 0 && (
        <div className="w-full">
          <Slider ref={sliderRef} {...sliderSettings}>
            {items.map(({ key, nft, collection }, index) => (
              <NFTCard
                key={`${collection?.id ?? "all"}:${key}:${index}`}
                nft={nft}
                details={details}
                panelSize={panelSize}
                textSize={textSize}
                dark={dark}
                // Full-quality originals only for the slide on screen and the next one.
                upgrade={index === shown || index === (shown + 1) % items.length}
              />
            ))}
          </Slider>
          {showPosition && counter && (
            <p
              // In the screen's bottom-right corner, clear of the artwork and its details.
              className={`absolute bottom-[2vmin] right-[3vmin] max-w-[40vw] truncate text-[clamp(0.75rem,1.4vmin,1rem)] tabular-nums ${
                dark ? "text-neutral-300" : "text-neutral-500"
              }`}
              aria-live="polite"
            >
              {counter}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default Slideshow;
