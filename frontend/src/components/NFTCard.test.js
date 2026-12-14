import React from "react";
import { render, screen } from "@testing-library/react";
import NFTCard from "./NFTCard";

describe("NFTCard Component", () => {
  test("renders NFT details correctly", () => {
    const mockNFT = {
      name: "Artwork 1",
      artist: "Artist 1",
      image_url: "http://example.com/nft1.png",
    };

    render(<NFTCard nft={mockNFT} />);

    expect(screen.getByText("Artwork 1")).toBeInTheDocument();
    expect(screen.getByText("Artist 1")).toBeInTheDocument();

    // Check that the image has the correct src
    const imageElement = screen.getByRole("img");
    expect(imageElement).toHaveAttribute("src", "http://example.com/nft1.png");
    expect(imageElement).toHaveAttribute("alt", "Artwork 1");
  });

  test("shows a placeholder when the NFT has no image", () => {
    render(<NFTCard nft={{ name: null, artist: "Artist 2", image_url: null }} />);

    expect(screen.getByRole("img", { name: "NFT Image (image unavailable)" })).toBeInTheDocument();
    expect(screen.getByText("Image unavailable")).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
  });

  test("omits the artist line when no artist is provided", () => {
    render(<NFTCard nft={{ name: "Artwork 3", image_url: "x.png" }} />);

    expect(screen.getByText("Artwork 3")).toBeInTheDocument();
    expect(screen.queryByText("Unknown Artist")).not.toBeInTheDocument();
  });

  test("requests the uncropped artwork from the OpenSea CDN", () => {
    render(<NFTCard nft={{ name: "Wide", image_url: "https://i2c.seadn.io/ethereum/0xabc/1.png" }} />);

    const image = screen.getByRole("img");
    expect(image).toHaveAttribute("src", "https://i2c.seadn.io/ethereum/0xabc/1.png?w=1000");
    expect(image.getAttribute("srcset")).toContain("?w=2000 2000w");
    expect(image.getAttribute("srcset")).not.toContain("3000w");
  });
});
