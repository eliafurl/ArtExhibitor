import React, { useEffect, useRef, useState } from "react";
import SlickModule from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import NFTCard from "./NFTCard";
import { isDarkColor } from "../utils/color";
import { findInPlaylist, slidePosition } from "../utils/playlist";

// react-slick is a CommonJS package with its component on `exports.default`. Vite's
// build hands the whole `exports` object to a default import, the tests hand the
// component itself: take whichever is the component.
const Slider = SlickModule.default ?? SlickModule;

const DEFAULT_EMPTY_MESSAGE = "No NFTs found. Add a wallet to get started.";
// A video that makes no progress for this long (a stalled download) is left for the next slide.
export const VIDEO_STALL_MS = 30000;

/**
 * Displays a playlist (see utils/playlist.js). Loading is handled by the caller,
 * so the slideshow and the collection editor share the same NFT data.
 * A new `jump` ({ key, collection }) shows that NFT now, then the show goes on from it.
 * While `paused`, the slide on screen stays; playing again gives it a full interval.
 * `showPosition` shows the collection, position and pause status in the corner.
 *
 * With `videos`, animated NFTs play their video; only the slide on screen and the
 * next one load theirs. A video slide stays until its video ends, and for at least
 * the interval: a shorter video plays again until then. A video that hasn't started
 * when the interval is up, or stalls, is skipped; one that fails shows its still image.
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
  videos = true,
  emptyMessage = DEFAULT_EMPTY_MESSAGE,
}) {
  const dark = isDarkColor(background);
  const [current, setCurrent] = useState(0);
  // Videos that couldn't be loaded or played: their slides show the still image.
  const [failedVideos, setFailedVideos] = useState(() => new Set());
  // Counts slide changes, to restart a video slide's timing.
  const [turn, setTurn] = useState(0);
  // The video slide on screen: whether its interval is up, whether its video has
  // started, and the timer that skips it if it stalls.
  const videoTiming = useRef({ due: false, started: false, stall: null });

  const sliderRef = useRef(null);
  // The NFT on screen, and the playlist it was last looked up in.
  const shownEntry = useRef(null);
  const syncedItems = useRef(null);

  const handleChange = (index) => {
    // With a shorter playlist the slider moves by itself first; that isn't the NFT to stay on.
    if (syncedItems.current !== items) return;
    shownEntry.current = items[index] ?? null;
    clearTimeout(videoTiming.current.stall);
    videoTiming.current = { due: false, started: false, stall: null };
    setCurrent(index);
    setTurn((n) => n + 1);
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

  const shown = Math.min(current, items.length - 1);
  const playsVideo = (nft) => Boolean(videos && nft?.video_url && !failedVideos.has(nft.video_url));
  // On a video slide, the slideshow moves on by itself (below) rather than with react-slick's autoplay.
  const onVideo = !loading && items.length > 0 && playsVideo(items[shown]?.nft);
  const next = () => sliderRef.current?.slickNext();

  // react-slick doesn't always follow a change of its autoplay setting by itself.
  useEffect(() => {
    if (paused || onVideo) sliderRef.current?.slickPause();
    else sliderRef.current?.slickPlay();
  }, [paused, onVideo]);

  // A video slide's interval, counted again when playing resumes. A video that
  // hasn't started by then is skipped; otherwise the slide waits for its end.
  useEffect(() => {
    if (!onVideo || paused) return undefined;
    const timing = videoTiming.current;
    timing.due = false;
    const timer = setTimeout(() => {
      timing.due = true;
      if (!timing.started) next();
    }, interval);
    return () => {
      clearTimeout(timer);
      clearTimeout(timing.stall);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, onVideo, paused, interval]);

  // The video slide stalls when its video makes no progress for VIDEO_STALL_MS.
  const watchVideo = () => {
    const timing = videoTiming.current;
    clearTimeout(timing.stall);
    if (!paused) timing.stall = setTimeout(next, VIDEO_STALL_MS);
  };
  const videoHandlers = {
    onPlaying: () => {
      videoTiming.current.started = true;
      watchVideo();
    },
    onProgress: watchVideo,
    // Moves on at the first end after the interval, unless paused or alone.
    onEnded: () => {
      if (paused || !videoTiming.current.due || items.length < 2) return false;
      next();
      return true;
    },
  };
  const videoFailed = (url) =>
    setFailedVideos((failed) => (failed.has(url) ? failed : new Set(failed).add(url)));

  const sliderSettings = {
    // Dots don't scale to large collections; a counter is shown instead.
    dots: false,
    arrows: false,
    infinite: items.length > 1,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplay: !paused && !onVideo,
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
            {items.map(({ key, nft, collection }, index) => {
              // Full-quality originals and videos only for the slide on screen and the next one.
              const near = index === shown || index === (shown + 1) % items.length;
              return (
                <NFTCard
                  key={`${collection?.id ?? "all"}:${key}:${index}`}
                  nft={nft}
                  details={details}
                  panelSize={panelSize}
                  textSize={textSize}
                  dark={dark}
                  upgrade={near}
                  video={
                    near && playsVideo(nft)
                      ? {
                          active: index === shown,
                          ...(index === shown ? videoHandlers : {}),
                          onFailed: () => videoFailed(nft.video_url),
                        }
                      : null
                  }
                />
              );
            })}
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
