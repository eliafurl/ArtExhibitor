import React from "react";
import { artworkImage } from "../utils/artworkImage";

const FALLBACK_IMAGE = "https://arweave.net/c354rSc2YXAYmeRgmAM3dEoRoOPY9Fdwy_tWHLtCEWI";

function NFTCard({ nft, dark = false }) {
  const image = artworkImage(nft.image_url || FALLBACK_IMAGE);

  return (
    <figure className="flex flex-col items-center px-2 text-center">
      {/* Fixed-height frame: the artwork keeps its aspect ratio (object-contain,
          never cropped) and the caption stays in place from slide to slide. */}
      <img
        {...image}
        alt={nft.name || "NFT Image"}
        className="h-[65vh] w-full object-contain"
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
