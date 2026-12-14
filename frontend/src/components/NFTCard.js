import React from "react";
import ArtworkImage from "./ArtworkImage";

function NFTCard({ nft, dark = false, upgrade = false }) {
  return (
    <figure className="flex flex-col items-center px-2 text-center">
      {/* Fixed-height frame: the artwork keeps its aspect ratio (object-contain,
          never cropped) and the caption stays in place from slide to slide. */}
      <ArtworkImage
        nft={nft}
        alt={nft.name || "NFT Image"}
        dark={dark}
        upgrade={upgrade}
        className="h-[65vh] w-full object-contain"
        placeholderClassName="aspect-square h-[65vh] max-w-full"
      />
      <figcaption className="mt-6">
        <h3 className={`text-xl font-semibold ${dark ? "text-neutral-100" : "text-neutral-800"}`}>{nft.name || "Untitled NFT"}</h3>
        {/* The backend doesn't provide an artist yet; only show it when present. */}
        {nft.artist && (
          <p className={`mt-1 ${dark ? "text-neutral-300" : "text-neutral-500"}`}>{nft.artist}</p>
        )}
      </figcaption>
    </figure>
  );
}

export default NFTCard;
