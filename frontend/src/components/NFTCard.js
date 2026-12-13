import React from "react";

const FALLBACK_IMAGE = "https://arweave.net/c354rSc2YXAYmeRgmAM3dEoRoOPY9Fdwy_tWHLtCEWI";

function NFTCard({ nft }) {
  return (
    <figure className="flex flex-col items-center px-2 text-center">
      <img
        src={nft.image_url || FALLBACK_IMAGE}
        alt={nft.name || "NFT Image"}
        className="mx-auto max-h-[65vh] w-auto max-w-full object-contain"
      />
      <figcaption className="mt-6">
        <h3 className="text-xl font-semibold text-neutral-800">{nft.name || "Untitled NFT"}</h3>
        {/* The backend doesn't provide an artist yet; only show it when present. */}
        {nft.artist && <p className="mt-1 text-neutral-500">{nft.artist}</p>}
      </figcaption>
    </figure>
  );
}

export default NFTCard;
