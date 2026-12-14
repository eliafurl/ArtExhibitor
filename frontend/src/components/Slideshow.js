import React, { useEffect, useState } from "react";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import NFTCard from "./NFTCard";
import { isDarkColor } from "../utils/color";
import { slidePosition } from "../utils/playlist";

const DEFAULT_EMPTY_MESSAGE = "No NFTs found. Add a wallet to get started.";

/**
 * Displays a playlist (see utils/playlist.js). Loading is handled by the caller,
 * so the slideshow and the collection editor share the same NFT data.
 */
function Slideshow({
  items = [],
  loading = false,
  error = null,
  interval,
  background = "#ffffff",
  emptyMessage = DEFAULT_EMPTY_MESSAGE,
}) {
  const dark = isDarkColor(background);
  const [current, setCurrent] = useState(0);

  // A new playlist starts from the first slide.
  useEffect(() => {
    setCurrent(0);
  }, [items]);

  const sliderSettings = {
    // Dots don't scale to large collections; a counter is shown instead.
    dots: false,
    arrows: false,
    infinite: items.length > 1,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplay: true,
    autoplaySpeed: interval,
    // react-slick pauses on hover by default, and its hover area is the whole
    // slider row. An exhibit should keep the set pace wherever the mouse rests.
    pauseOnHover: false,
    afterChange: setCurrent,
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
  const counter = [collectionName, count].filter(Boolean).join(" · ");

  return (
    <section
      aria-label="NFT slideshow"
      className="flex flex-1 flex-col justify-center px-4 py-8 transition-colors duration-300"
      style={{ backgroundColor: background }}
    >
      {error && (
        <p role="alert" className={`mb-4 text-center text-sm ${dark ? "text-red-300" : "text-red-600"}`}>
          {error}
        </p>
      )}
      {status && (
        <p className={`text-center text-lg ${dark ? "text-neutral-300" : "text-neutral-500"}`}>{status}</p>
      )}
      {!loading && items.length > 0 && (
        <div className="mx-auto w-full max-w-5xl">
          <Slider {...sliderSettings}>
            {items.map(({ key, nft, collection }, index) => (
              <NFTCard
                key={`${collection?.id ?? "all"}:${key}:${index}`}
                nft={nft}
                dark={dark}
                // Full-quality originals only for the slide on screen and the next one.
                upgrade={index === shown || index === (shown + 1) % items.length}
              />
            ))}
          </Slider>
          {counter && (
            <p
              className={`mx-auto mt-3 max-w-md truncate text-center text-sm tabular-nums ${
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
