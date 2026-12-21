import { act, fireEvent, render, screen } from "@testing-library/react";
import ArtworkImage from "./ArtworkImage";
import { artworkSources } from "../utils/artworkImage";
import { clearPreloadCache } from "../utils/preloadImage";

const OPENSEA = "https://i2c.seadn.io/ethereum/0xabc/1.png";
const ORIGINAL = "https://arweave.net/original";

const image = () => document.querySelector("img");

// jsdom never loads images: background downloads are recorded and settled by the test.
let downloads;
beforeEach(() => {
  downloads = [];
  clearPreloadCache();
  global.Image = class {
    constructor() {
      downloads.push(this);
    }
    decode() {
      return Promise.resolve();
    }
  };
});

const finish = async (download, ok = true) => {
  await act(async () => {
    if (ok) download.onload();
    else download.onerror(new Event("error"));
  });
};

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

  describe("upgrade to the original", () => {
    const nft = { image_url: OPENSEA, original_image_url: ORIGINAL };

    test("shows OpenSea's copy, then the original once it has loaded", async () => {
      render(<ArtworkImage nft={nft} alt="Dawn" upgrade />);
      expect(image()).toHaveAttribute("src", `${OPENSEA}?w=1000`);
      expect(downloads.map((d) => d.src)).toEqual([ORIGINAL]);

      const element = image();
      await finish(downloads[0]);
      expect(image()).toBe(element); // same element: no blank frame while swapping
      expect(image()).toHaveAttribute("src", ORIGINAL);
      expect(image()).not.toHaveAttribute("srcset");
      expect(image()).toHaveAttribute("data-quality", "original");
    });

    test("keeps OpenSea's copy when the original fails", async () => {
      render(<ArtworkImage nft={nft} alt="Dawn" upgrade />);
      await finish(downloads[0], false);
      expect(image()).toHaveAttribute("src", `${OPENSEA}?w=1000`);
      expect(image()).not.toHaveAttribute("data-quality");
    });

    test("goes back to OpenSea's copy if the displayed original errors", async () => {
      render(<ArtworkImage nft={nft} alt="Dawn" upgrade />);
      await finish(downloads[0]);
      fireEvent.error(image());
      expect(image()).toHaveAttribute("src", `${OPENSEA}?w=1000`);
    });

    test("downloads nothing without upgrade, or without an original", () => {
      render(<ArtworkImage nft={nft} alt="" />);
      render(<ArtworkImage nft={{ image_url: OPENSEA }} alt="" upgrade />);
      expect(downloads).toHaveLength(0);
    });

    test("shares one download between copies of a slide", async () => {
      render(
        <>
          <ArtworkImage nft={nft} alt="" upgrade />
          <ArtworkImage nft={nft} alt="" upgrade />
        </>
      );
      expect(downloads).toHaveLength(1);
      await finish(downloads[0]);
      document.querySelectorAll("img").forEach((img) => expect(img).toHaveAttribute("src", ORIGINAL));
    });

    test("shows OpenSea's copy again when no longer upgraded, and the cached original when upgraded again", async () => {
      const { rerender } = render(<ArtworkImage nft={nft} alt="" upgrade />);
      await finish(downloads[0]);
      rerender(<ArtworkImage nft={nft} alt="" upgrade={false} />);
      expect(image()).toHaveAttribute("src", `${OPENSEA}?w=1000`);
      rerender(<ArtworkImage nft={nft} alt="" upgrade />);
      expect(image()).toHaveAttribute("src", ORIGINAL);
      expect(downloads).toHaveLength(1);
    });

    test("doesn't upgrade when the original is already the fallback on screen", () => {
      render(<ArtworkImage nft={nft} alt="" upgrade />);
      fireEvent.error(image()); // OpenSea's copy failed: the original is shown directly
      expect(image()).toHaveAttribute("src", ORIGINAL);
      expect(downloads).toHaveLength(1); // only the download started before the error
    });
  });
});
