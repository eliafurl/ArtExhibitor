import React, { useState, useEffect } from "react";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import { fetchNFTsAPI } from "../services/api";
import NFTCard from "./NFTCard";

function Slideshow({ wallets, interval }) {
  const [nfts, setNfts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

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
    dots: true,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplay: true,
    autoplaySpeed: interval,
  };

  return (
    <div>
      <h2>NFT Slideshow</h2>
      {loading && <p>Loading NFTs...</p>}
      {error && <p style={{ color: "red" }}>{error}</p>}
      {!loading && nfts.length === 0 && <p>No NFTs found. Add a wallet to get started.</p>}
      {nfts.length > 0 && (
        <Slider {...sliderSettings}>
          {nfts.map((nft, index) => (
            <NFTCard key={`${nft.contract_address}:${nft.token_id}:${index}`} nft={nft} />
          ))}
        </Slider>
      )}
    </div>
  );
}

export default Slideshow;
