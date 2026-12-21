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

  const fullNFT = {
    name: "Midnight",
    artist: "Guido_D",
    description: "Dedicated to my Papà.",
    collection_name: "Editions x Guido",
    date: "2022-02-03",
    image_url: "m.png",
  };

  test("shows every detail by default, with the year of the date", () => {
    render(<NFTCard nft={fullNFT} />);

    expect(screen.getByRole("heading", { name: "Midnight" })).toBeInTheDocument();
    expect(screen.getByText("Guido_D")).toBeInTheDocument();
    expect(screen.getByText("Dedicated to my Papà.")).toBeInTheDocument();
    // Landscape and portrait screens place the collection and year differently.
    expect(screen.getByText("Editions x Guido")).toBeInTheDocument();
    expect(screen.getByText("2022")).toBeInTheDocument();
    expect(screen.getByText("Editions x Guido · 2022")).toBeInTheDocument();
  });

  test("leaves out the details that are switched off", () => {
    render(<NFTCard nft={fullNFT} details={{ description: false, date: false, artist: false }} />);

    expect(screen.getByRole("heading", { name: "Midnight" })).toBeInTheDocument();
    expect(screen.queryByText("Guido_D")).not.toBeInTheDocument();
    expect(screen.queryByText("Dedicated to my Papà.")).not.toBeInTheDocument();
    expect(screen.queryByText(/2022/)).not.toBeInTheDocument();
    // Once for landscape screens, once for portrait ones.
    expect(screen.getAllByText("Editions x Guido")).toHaveLength(2);
  });

  test("sizes the panel and the text separately", () => {
    const { container, rerender } = render(<NFTCard nft={fullNFT} />);
    const panel = () => container.querySelector("figcaption");
    expect(panel()).toHaveClass("landscape:w-[30vw]");
    expect(panel().style.getPropertyValue("--text-scale")).toBe("1");

    rerender(<NFTCard nft={fullNFT} panelSize="small" textSize="large" />);
    expect(panel()).toHaveClass("landscape:w-[20vw]");
    expect(panel().style.getPropertyValue("--text-scale")).toBe("1.35");
  });

  test("shows only the artwork when every detail is off", () => {
    const off = { title: false, artist: false, description: false, collection: false, date: false };
    const { container } = render(<NFTCard nft={fullNFT} details={off} />);

    expect(container.querySelector("figcaption")).toBeNull();
    expect(screen.getByAltText("Midnight")).toBeInTheDocument();
  });
});
