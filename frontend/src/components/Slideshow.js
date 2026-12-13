import React, { useState, useEffect } from "react";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import { fetchNFTsAPI } from "../services/api";
import NFTCard from "./NFTCard";
import { isDarkColor } from "../utils/color";

function Slideshow({ wallets, interval, background = "#ffffff" }) {
  const dark = isDarkColor(background);
  const [nfts, setNfts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    // Ignore results from a fetch that was superseded by a newer wallet list.
    let cancelled = false;

    const loadNFTs = async () => {
      setLoading(true);
      setError(null);
      // allSettled: one failing wallet shouldn't hide the NFTs of the others.
      const results = await Promise.allSettled(wallets.map(fetchNFTsAPI));
      if (cancelled) return;

      const failed = wallets.filter((_, i) => results[i].status === "rejected");
      setNfts(results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])));
      setCurrent(0);
      if (failed.length === wallets.length) {
        setError("Failed to load NFTs. Please try again.");
      } else if (failed.length > 0) {
        setError(`Failed to load NFTs for: ${failed.join(", ")}`);
      }
      setLoading(false);
    };

    if (wallets.length > 0) {
      loadNFTs();
    } else {
      setNfts([]);
      setError(null);
      setLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [wallets]);

  const sliderSettings = {
    // Dots don't scale to large collections; a counter is shown instead.
    dots: false,
    arrows: false,
    infinite: nfts.length > 1,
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
    : nfts.length === 0 && !error
    ? "No NFTs found. Add a wallet to get started."
    : null;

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
      {!loading && nfts.length > 0 && (
        <div className="mx-auto w-full max-w-5xl">
          <Slider {...sliderSettings}>
            {nfts.map((nft, index) => (
              <NFTCard key={`${nft.contract_address}:${nft.token_id}:${index}`} nft={nft} dark={dark} />
            ))}
          </Slider>
          {nfts.length > 1 && (
            <p
              className={`mt-3 text-center text-sm tabular-nums ${dark ? "text-neutral-300" : "text-neutral-500"}`}
              aria-live="polite"
            >
              {current + 1} / {nfts.length}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default Slideshow;
