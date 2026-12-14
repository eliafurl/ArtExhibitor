import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ArtworkImage, { artworkSources } from "./ArtworkImage";

const OPENSEA = "https://i2c.seadn.io/ethereum/0xabc/1.png";
const ORIGINAL = "https://arweave.net/original";

const image = () => document.querySelector("img");

describe("artworkSources", () => {
  test("tries OpenSea's copy, then the original", () => {
    expect(artworkSources({ image_url: OPENSEA, original_image_url: ORIGINAL })).toEqual([OPENSEA, ORIGINAL]);
  });

  test("skips missing and repeated URLs", () => {
    expect(artworkSources({ image_url: "", original_image_url: ORIGINAL })).toEqual([ORIGINAL]);
    expect(artworkSources({ image_url: ORIGINAL, original_image_url: ORIGINAL })).toEqual([ORIGINAL]);
    expect(artworkSources({ image_url: null })).toEqual([]);
    expect(artworkSources(undefined)).toEqual([]);
  });
});

describe("ArtworkImage", () => {
  test("loads OpenSea's copy first, resized", () => {
    render(<ArtworkImage nft={{ image_url: OPENSEA, original_image_url: ORIGINAL }} alt="Dawn" />);

    expect(image()).toHaveAttribute("src", `${OPENSEA}?w=1000`);
    expect(image()).toHaveAttribute("alt", "Dawn");
  });

  test("falls back to the original file, then to a placeholder", () => {
    render(<ArtworkImage nft={{ image_url: OPENSEA, original_image_url: ORIGINAL }} alt="Dawn" />);

    fireEvent.error(image());
    expect(image()).toHaveAttribute("src", ORIGINAL);
    expect(image()).not.toHaveAttribute("srcset");

    fireEvent.error(image());
    expect(image()).toBeNull();
    expect(screen.getByRole("img", { name: "Dawn (image unavailable)" })).toBeInTheDocument();
  });

  test("shows the placeholder straight away when there's no image", () => {
    render(<ArtworkImage nft={{ image_url: "" }} alt="" />);

    expect(image()).toBeNull();
    expect(screen.getByRole("img", { name: "Image unavailable" })).toBeInTheDocument();
  });

  test("starts again from the first source for another NFT", () => {
    const { rerender } = render(<ArtworkImage nft={{ image_url: OPENSEA, original_image_url: ORIGINAL }} alt="A" />);
    fireEvent.error(image());
    fireEvent.error(image());
    expect(image()).toBeNull();

    const other = "https://i2c.seadn.io/ethereum/0xabc/2.png";
    rerender(<ArtworkImage nft={{ image_url: other }} alt="B" />);
    expect(image()).toHaveAttribute("src", `${other}?w=1000`);
  });

  test("the compact placeholder has no caption", () => {
    render(<ArtworkImage nft={{}} alt="" compact />);
    expect(screen.queryByText("Image unavailable")).not.toBeInTheDocument();
  });

  test("passes extra attributes and sizing to the image", () => {
    render(
      <ArtworkImage
        nft={{ image_url: OPENSEA }}
        alt=""
        loading="lazy"
        sizing={{ widths: [256], defaultWidth: 256, sizes: "176px" }}
      />
    );
    expect(image()).toHaveAttribute("loading", "lazy");
    expect(image()).toHaveAttribute("src", `${OPENSEA}?w=256`);
  });
});
