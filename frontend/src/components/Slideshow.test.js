import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Slideshow, { VIDEO_STALL_MS } from "./Slideshow";
import { clearPreloadCache } from "../utils/preloadImage";

const item = (name, extra = {}) => ({
  key: `0x1:${name}`,
  nft: { name, image_url: `${name}.png`, contract_address: "0x1", token_id: name, ...extra },
  collection: null,
});

describe("Slideshow Component", () => {
  test("shows a loading message while NFTs load", () => {
    render(<Slideshow items={[]} loading interval={3000} />);
    expect(screen.getByText("Loading NFTs...")).toBeInTheDocument();
  });

  test("displays the playlist items", () => {
    render(<Slideshow items={[item("Artwork 1", { artist: "Artist 1", image_url: "https://example.com/a.png" })]} interval={3000} />);

    // A single NFT isn't looped, so the carousel doesn't clone it.
    expect(screen.getByText("Artwork 1")).toBeInTheDocument();
    expect(screen.getByText("Artist 1")).toBeInTheDocument();
    expect(screen.getByAltText("Artwork 1")).toHaveAttribute("src", "https://example.com/a.png");
  });

  test("shows the error message", () => {
    render(<Slideshow items={[]} error="Failed to load NFTs. Please try again." interval={3000} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Failed to load NFTs. Please try again.");
    expect(screen.queryByText(/No NFTs found/)).not.toBeInTheDocument();
  });

  test("shows the items that loaded alongside a partial error", () => {
    render(<Slideshow items={[item("Good Art")]} error="Failed to load NFTs for: 0xBad" interval={3000} />);
    expect(screen.getByText("Good Art")).toBeInTheDocument();
    expect(screen.getByText("Failed to load NFTs for: 0xBad")).toBeInTheDocument();
  });

  test("displays 'No NFTs found' when there is nothing to show", () => {
    render(<Slideshow items={[]} interval={3000} />);
    expect(screen.getByText("No NFTs found. Add a wallet to get started.")).toBeInTheDocument();
  });

  test("shows a position counter when there is more than one NFT", () => {
    render(<Slideshow items={[item("One"), item("Two")]} interval={3000} />);
    expect(screen.getByText("1 / 2")).toBeInTheDocument();
  });

  test("fills the slideshow with the background and uses light text on dark colors", () => {
    render(<Slideshow items={[item("Night Piece")]} interval={3000} background="#000000" />);

    expect(screen.getByRole("region", { name: "NFT slideshow" })).toHaveStyle({ backgroundColor: "#000000" });
    expect(screen.getByText("Night Piece")).toHaveClass("text-neutral-100");
  });

  test("uses dark text on light backgrounds", () => {
    render(<Slideshow items={[item("Day Piece")]} interval={3000} background="#e5e5e5" />);
    expect(screen.getByText("Day Piece")).toHaveClass("text-neutral-800");
  });

  test("shows the collection name with the position inside the collection", () => {
    const night = { id: "n", name: "Night Series" };
    const day = { id: "d", name: "Day" };
    render(
      <Slideshow
        items={[
          { ...item("One"), collection: night },
          { ...item("Two"), collection: night },
          { ...item("Three"), collection: day },
        ]}
        interval={3000}
      />
    );
    expect(screen.getByText("Night Series · 1 / 2")).toBeInTheDocument();
  });

  test("a collection with a single NFT shows just its name", () => {
    render(<Slideshow items={[{ ...item("Solo"), collection: { id: "s", name: "Solo Show" } }]} interval={3000} />);
    expect(screen.getByText("Solo Show")).toBeInTheDocument();
  });

  test("hides the corner text when asked", () => {
    render(<Slideshow items={[item("One"), item("Two")]} interval={3000} paused showPosition={false} />);
    expect(screen.queryByText(/1 \/ 2/)).not.toBeInTheDocument();
  });

  test("a single NFT outside collections shows no counter", () => {
    render(<Slideshow items={[item("Only")]} interval={3000} />);
    expect(screen.queryByText(/\//)).not.toBeInTheDocument();
  });

  test("uses a custom empty message", () => {
    render(<Slideshow items={[]} interval={3000} emptyMessage="Nothing in your collections." />);
    expect(screen.getByText("Nothing in your collections.")).toBeInTheDocument();
  });

  test("downloads full-quality originals only for the slide on screen and the next one", () => {
    const downloads = [];
    clearPreloadCache();
    const RealImage = global.Image;
    global.Image = class {
      constructor() {
        downloads.push(this);
      }
    };
    try {
      const items = ["A", "B", "C", "D"].map((name) =>
        item(name, { original_image_url: `https://arweave.net/${name}` })
      );
      render(<Slideshow items={items} interval={3000} />);
      expect(downloads.map((d) => d.src).sort()).toEqual(["https://arweave.net/A", "https://arweave.net/B"]);
    } finally {
      global.Image = RealImage;
    }
  });

  describe("moving around the playlist", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());
    const wait = (ms) => act(() => jest.advanceTimersByTime(ms));
    const onScreen = (container) => container.querySelector(".slick-current h3").textContent;
    const items = ["A", "B", "C", "D"].map((name) => item(name));

    test("jumps to the chosen NFT, keeps it a full interval and continues from it", () => {
      const { container, rerender } = render(<Slideshow items={items} interval={3000} />);
      wait(2500); // almost time for the next slide
      rerender(<Slideshow items={items} interval={3000} jump={{ id: "1", key: "0x1:C", collection: null }} />);
      wait(10);
      expect(onScreen(container)).toBe("C");
      expect(screen.getByText("3 / 4")).toBeInTheDocument();
      wait(2900);
      expect(onScreen(container)).toBe("C");
      wait(800);
      expect(onScreen(container)).toBe("D");
    });

    test("stays on the NFT while paused, then gives it a full interval", () => {
      const { container, rerender } = render(<Slideshow items={items} interval={3000} />);
      wait(2500);
      rerender(<Slideshow items={items} interval={3000} paused />);
      wait(10000);
      expect(onScreen(container)).toBe("A");
      expect(screen.getByText("1 / 4 · Paused")).toBeInTheDocument();

      rerender(<Slideshow items={items} interval={3000} paused jump={{ id: "1", key: "0x1:C", collection: null }} />);
      wait(10000);
      expect(onScreen(container)).toBe("C");

      rerender(<Slideshow items={items} interval={3000} />);
      wait(2900);
      expect(onScreen(container)).toBe("C");
      expect(screen.getByText("3 / 4")).toBeInTheDocument();
      wait(800);
      expect(onScreen(container)).toBe("D");
    });

    test("ignores an NFT that isn't being played", () => {
      const { container, rerender } = render(<Slideshow items={items} interval={3000} />);
      rerender(<Slideshow items={items} interval={3000} jump={{ id: "1", key: "0x1:Z", collection: null }} />);
      wait(10);
      expect(onScreen(container)).toBe("A");
    });

    test("stays on the same NFT when the playlist changes, or starts over if it's gone", () => {
      const { container, rerender } = render(<Slideshow items={items} interval={3000} />);
      wait(3700);
      expect(onScreen(container)).toBe("B");

      rerender(<Slideshow items={[items[3], items[2], items[1]]} interval={3000} />);
      wait(600);
      expect(onScreen(container)).toBe("B");
      expect(screen.getByText("3 / 3")).toBeInTheDocument();

      rerender(<Slideshow items={[items[3], items[2]]} interval={3000} />);
      wait(600);
      expect(onScreen(container)).toBe("D");
      expect(screen.getByText("1 / 2")).toBeInTheDocument();
    });
  });

  describe("videos", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });
    const wait = (ms) => act(() => jest.advanceTimersByTime(ms));
    const onScreen = (container) => container.querySelector(".slick-current h3").textContent;
    // The video of the slide on screen; react-slick's copies of slides are left out.
    const playingVideo = (container) => container.querySelector(".slick-current video");
    const video = (name) => item(name, { video_url: `https://raw2.seadn.io/${name}.mp4` });
    const items = [video("V"), item("A"), item("B")];

    test("loads only the videos of the slide on screen and the next one, and plays the first", () => {
      const play = jest.spyOn(HTMLMediaElement.prototype, "play");
      const { container } = render(<Slideshow items={[video("V"), video("W"), video("X"), item("I")]} interval={3000} />);
      const loading = [...container.querySelectorAll(".slick-slide:not(.slick-cloned) video")];
      expect(loading.map((v) => v.getAttribute("src"))).toEqual(["https://raw2.seadn.io/V.mp4", "https://raw2.seadn.io/W.mp4"]);
      expect(loading.map((v) => v.getAttribute("preload"))).toEqual(["auto", "auto"]);
      expect(loading[0]).toHaveAttribute("data-playing", "true");
      expect(loading[1]).not.toHaveAttribute("data-playing");
      expect(play).toHaveBeenCalledTimes(1);
      // The third video waits for its turn as a still image; copies never load theirs.
      expect(screen.getAllByAltText("X")[0]).toHaveAttribute("src", "X.png");
      container.querySelectorAll(".slick-cloned video").forEach((v) => expect(v).toHaveAttribute("preload", "none"));
    });

    test("stays on a video until it ends, then gives the next slide a full interval", () => {
      const { container } = render(<Slideshow items={items} interval={3000} />);
      fireEvent.playing(playingVideo(container));
      wait(10000);
      expect(onScreen(container)).toBe("V");

      fireEvent.ended(playingVideo(container));
      wait(600);
      expect(onScreen(container)).toBe("A");
      wait(2800);
      expect(onScreen(container)).toBe("A");
      wait(800);
      expect(onScreen(container)).toBe("B");
    });

    test("plays a short video again until the interval is up, then moves on at its end", () => {
      const play = jest.spyOn(HTMLMediaElement.prototype, "play");
      const { container } = render(<Slideshow items={items} interval={3000} />);
      const v = playingVideo(container);
      fireEvent.playing(v);
      wait(1000);
      v.currentTime = 1;
      fireEvent.ended(v);
      expect(v.currentTime).toBe(0);
      expect(play).toHaveBeenCalledTimes(2);
      wait(2500); // the interval is up, but the video plays to its end
      expect(onScreen(container)).toBe("V");

      fireEvent.ended(v);
      wait(600);
      expect(onScreen(container)).toBe("A");
    });

    test("skips a video that hasn't started by the end of the interval, or stalls", () => {
      const { container } = render(<Slideshow items={[video("V"), video("W"), item("A")]} interval={3000} />);
      wait(3100);
      wait(600);
      expect(onScreen(container)).toBe("W");

      fireEvent.playing(playingVideo(container));
      wait(VIDEO_STALL_MS - 1000);
      fireEvent.timeUpdate(playingVideo(container));
      wait(VIDEO_STALL_MS - 1000);
      expect(onScreen(container)).toBe("W");
      wait(1600);
      expect(onScreen(container)).toBe("A");
    });

    test("shows the still image of a video that fails, and moves on after the interval", () => {
      const { container } = render(<Slideshow items={items} interval={3000} />);
      fireEvent.error(playingVideo(container));
      expect(playingVideo(container)).toBeNull();
      expect(container.querySelector(".slick-current img")).toHaveAttribute("src", "V.png");
      wait(3700);
      expect(onScreen(container)).toBe("A");
    });

    test("keeps playing the video while paused, and waits for its end once playing again", () => {
      const { container, rerender } = render(<Slideshow items={items} interval={3000} paused />);
      const v = playingVideo(container);
      fireEvent.playing(v);
      wait(5000);
      fireEvent.ended(v);
      wait(600);
      expect(onScreen(container)).toBe("V");

      rerender(<Slideshow items={items} interval={3000} />);
      wait(1000);
      fireEvent.ended(v); // too soon: a full interval first
      wait(2500);
      expect(onScreen(container)).toBe("V");
      fireEvent.ended(v);
      wait(600);
      expect(onScreen(container)).toBe("A");
    });

    test("shows still images when videos are off", () => {
      const { container } = render(<Slideshow items={items} interval={3000} videos={false} />);
      expect(container.querySelector("video")).toBeNull();
      expect(container.querySelector(".slick-current img")).toHaveAttribute("src", "V.png");
      wait(3700);
      expect(onScreen(container)).toBe("A");
    });
  });
});
