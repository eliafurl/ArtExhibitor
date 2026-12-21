import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { artworkImage } from "../utils/artworkImage";

/**
 * An animated NFT's video, muted (browsers only autoplay muted videos), with its
 * still image as the poster until the first frame is ready.
 *
 * `active`: the slide is on screen, so the video plays from the start. Otherwise
 * it is only loaded, ready for when its slide comes. The slideshow renders a video
 * only for the slide on screen and the next one, since the files are large.
 *
 * Callbacks, only for the active video:
 * - `onPlaying` once it plays, `onProgress` as it advances;
 * - `onEnded` when it ends: return true when the slideshow moves on, otherwise the
 *   video starts again;
 * - `onFailed` when it can't be loaded or played (also while only loading), so the
 *   still image can be shown instead.
 *
 * react-slick also renders copies of the first and last slides, to loop smoothly.
 * A copy never plays or loads its video: it shows the poster.
 */
function ArtworkVideo({ nft, alt, active = false, className = "", onPlaying, onProgress, onEnded, onFailed }) {
  const ref = useRef(null);
  // null until checked, then whether this is one of react-slick's copies.
  const [copy, setCopy] = useState(null);
  useLayoutEffect(() => {
    setCopy(Boolean(ref.current?.closest(".slick-cloned")));
  }, []);
  const playing = active && copy === false;

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (!playing) {
      video.pause?.();
      return;
    }
    video.currentTime = 0;
    play(video, onFailed);
    // Only a change of slide (re)starts the video; callbacks change on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const poster = nft.image_url ? artworkImage(nft.image_url).src : undefined;
  const ifPlaying = (callback) => (playing ? callback : undefined);

  return (
    <video
      ref={ref}
      src={nft.video_url}
      poster={poster}
      muted
      playsInline
      // The browser may load just the first frame of a video that isn't next.
      preload={copy === false ? "auto" : "none"}
      aria-label={alt}
      className={className}
      data-playing={playing || undefined}
      onPlaying={ifPlaying(() => onPlaying?.())}
      onTimeUpdate={ifPlaying(() => onProgress?.())}
      onEnded={ifPlaying((event) => {
        if (onEnded?.()) return;
        const video = event.currentTarget;
        video.currentTime = 0;
        play(video, onFailed);
      })}
      onError={copy === false ? () => onFailed?.() : undefined}
    />
  );
}

/** Plays `video`; a refusal counts as a failure, but not an interruption by pause(). */
function play(video, onFailed) {
  const started = video.play?.();
  started?.catch?.((error) => {
    if (error?.name !== "AbortError") onFailed?.();
  });
}

export default ArtworkVideo;
