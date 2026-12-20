import React from "react";
import ArtworkImage from "./ArtworkImage";
import ArtworkVideo from "./ArtworkVideo";
import { ALL_DETAILS, DEFAULT_SIZE } from "../utils/details";

// The panel's share of the screen: its width beside the artwork on a landscape screen,
// and how much of the description it shows (its height, on a portrait one). Large text gets fewer
// lines, so a long description still fits the screen.
const PANEL_SIZES = {
  small: {
    width: "landscape:w-[20vw] landscape:min-w-[13rem] landscape:max-w-[24rem]",
    description: "line-clamp-[7] portrait:line-clamp-3",
    largeText: "line-clamp-5 portrait:line-clamp-3",
  },
  medium: {
    width: "landscape:w-[30vw] landscape:min-w-[18rem] landscape:max-w-[36rem]",
    description: "line-clamp-[9] portrait:line-clamp-5",
    largeText: "line-clamp-[7] portrait:line-clamp-5",
  },
  large: {
    width: "landscape:w-[40vw] landscape:min-w-[22rem] landscape:max-w-[52rem]",
    description: "line-clamp-[11] portrait:line-clamp-[8]",
    largeText: "line-clamp-[8] portrait:line-clamp-[8]",
  },
};
const TEXT_SCALES = { small: 0.8, medium: 1, large: 1.35 };

/**
 * One slide: the artwork as large as the screen allows, with its details in a
 * side panel. On a landscape screen the panel is a column to the right of the
 * artwork; on a portrait screen it sits below it, in two columns.
 *
 * Sizes follow the screen (vmin), so the layout looks the same on any display.
 *
 * With `video` (the props of ArtworkVideo: active, onEnded, …), an animated NFT
 * plays its video in place of the still image.
 */
function NFTCard({
  nft,
  details = ALL_DETAILS,
  panelSize = DEFAULT_SIZE,
  textSize = DEFAULT_SIZE,
  dark = false,
  upgrade = false,
  video = null,
}) {
  const panel = PANEL_SIZES[panelSize] ?? PANEL_SIZES[DEFAULT_SIZE];
  const show = { ...ALL_DETAILS, ...details };
  const title = show.title ? nft.name || "Untitled NFT" : null;
  const artist = show.artist ? nft.artist : null;
  const description = show.description ? nft.description?.trim() : null;
  const collection = show.collection ? nft.collection_name : null;
  // The backend gives the day the collection was created; the year is enough here.
  const year = show.date ? (nft.date || "").slice(0, 4) : null;
  const hasText = Boolean(title || artist || description || collection || year);

  const muted = dark ? "text-neutral-300" : "text-neutral-600";

  return (
    <figure className="flex h-[100dvh] w-full flex-col landscape:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center p-[5vmin]">
        {video ? (
          <ArtworkVideo nft={nft} alt={nft.name || "NFT video"} className="h-full w-full object-contain" {...video} />
        ) : (
          <ArtworkImage
            nft={nft}
            alt={nft.name || "NFT Image"}
            dark={dark}
            upgrade={upgrade}
            className="h-full w-full object-contain"
            placeholderClassName="aspect-square max-h-full w-full max-w-[60vmin]"
          />
        )}
      </div>

      {hasText && (
        <figcaption
          style={{ "--text-scale": TEXT_SCALES[textSize] ?? 1 }}
          className={`grid shrink-0 gap-x-[4vmin] gap-y-[1.5vmin] text-left ${panel.width} landscape:content-center landscape:py-[8vmin] landscape:pr-[7vmin] portrait:mx-[5vmin] portrait:mb-[7vmin] portrait:grid-cols-2 portrait:border-t portrait:pt-[3.5vmin] ${
            dark ? "border-white/15" : "border-black/10"
          }`}
        >
          {/* Artist and title; on a portrait screen also the collection and year,
              with the description in the column beside them. */}
          <div className="flex min-w-0 flex-col gap-[1.2vmin]">
            {artist && (
              <p className={`text-[calc(clamp(0.95rem,2.2vmin,1.6rem)*var(--text-scale))] font-medium ${muted}`}>
                {artist}
              </p>
            )}
            {title && (
              <h3
                className={`break-words text-[calc(clamp(1.5rem,4.6vmin,4rem)*var(--text-scale))] font-semibold leading-tight ${
                  dark ? "text-neutral-100" : "text-neutral-800"
                }`}
              >
                {title}
              </h3>
            )}
            {(collection || year) && (
              <p className={`mt-[1vmin] text-[calc(clamp(0.85rem,1.85vmin,1.4rem)*var(--text-scale))] landscape:hidden ${muted}`}>
                {[collection, year].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
          {description && (
            <p
              className={`${textSize === "large" ? panel.largeText : panel.description} min-w-0 self-start whitespace-pre-line break-words text-[calc(clamp(0.9rem,2vmin,1.5rem)*var(--text-scale))] leading-relaxed landscape:mt-[1.5vmin] ${muted}`}
            >
              {description}
            </p>
          )}
          {/* On a landscape screen, the collection and year close the panel. */}
          {(collection || year) && (
            <p
             
              className={`mt-[2vmin] flex flex-col gap-[0.4vmin] border-t pt-[2vmin] text-[calc(clamp(0.85rem,1.85vmin,1.4rem)*var(--text-scale))] portrait:hidden ${
                dark ? "border-white/15" : "border-black/10"
              }`}
            >
              {collection && <span className={dark ? "text-neutral-100" : "text-neutral-800"}>{collection}</span>}
              {year && <span className={muted}>{year}</span>}
            </p>
          )}
        </figcaption>
      )}
    </figure>
  );
}

export default NFTCard;
