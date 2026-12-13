import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import Slideshow from "./Slideshow";
import { fetchNFTsAPI } from "../services/api";

// Mock fetchNFTsAPI function
jest.mock("../services/api", () => ({
  fetchNFTsAPI: jest.fn(),
}));

describe("Slideshow Component", () => {
  test("renders loading state when fetching NFTs", async () => {
    fetchNFTsAPI.mockResolvedValueOnce([]); // Mock empty response
    render(<Slideshow wallets={["0x123"]} interval={3000} />);

    expect(screen.getByText("Loading NFTs...")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Loading NFTs...")).not.toBeInTheDocument());
  });

  test("displays NFTs when fetched successfully", async () => {
    fetchNFTsAPI.mockResolvedValueOnce([
      { name: "Artwork 1", artist: "Artist 1", image_url: "https://arweave.net/KQJhmrTn_N6aWZy90NF476BC2n4qVoOu85df6yiL2lI" },
    ]);

    render(<Slideshow wallets={["0x123"]} interval={3000} />);

    // A single NFT isn't looped, so the carousel doesn't clone it.
    expect(await screen.findByText("Artwork 1")).toBeInTheDocument();
    expect(screen.getByText("Artist 1")).toBeInTheDocument();
    expect(screen.getByAltText("Artwork 1")).toHaveAttribute(
      "src",
      "https://arweave.net/KQJhmrTn_N6aWZy90NF476BC2n4qVoOu85df6yiL2lI"
    );
  });

  test("shows error message when API fails", async () => {
    fetchNFTsAPI.mockRejectedValueOnce(new Error("Network error"));

    render(<Slideshow wallets={["0x123"]} interval={3000} />);

    await waitFor(() => expect(screen.getByText("Failed to load NFTs. Please try again.")).toBeInTheDocument());
  });

  test("displays 'No NFTs found' when wallet has no NFTs", async () => {
    fetchNFTsAPI.mockResolvedValueOnce([]);

    render(<Slideshow wallets={["0x123"]} interval={3000} />);

    await waitFor(() => expect(screen.getByText("No NFTs found. Add a wallet to get started.")).toBeInTheDocument());
  });

  test("still shows NFTs from wallets that loaded when another wallet fails", async () => {
    fetchNFTsAPI.mockImplementation((wallet) =>
      wallet === "0xBad"
        ? Promise.reject(new Error("500"))
        : Promise.resolve([{ name: "Good Art", image_url: "x.png", contract_address: "0x1", token_id: "1" }])
    );

    render(<Slideshow wallets={["0xGood", "0xBad"]} interval={3000} />);

    await waitFor(() => expect(screen.getAllByText("Good Art").length).toBeGreaterThanOrEqual(1));
    expect(screen.getByText("Failed to load NFTs for: 0xBad")).toBeInTheDocument();
    fetchNFTsAPI.mockReset();
  });

  test("shows a position counter when there is more than one NFT", async () => {
    fetchNFTsAPI.mockResolvedValueOnce([
      { name: "One", image_url: "1.png", contract_address: "0x1", token_id: "1" },
      { name: "Two", image_url: "2.png", contract_address: "0x1", token_id: "2" },
    ]);

    render(<Slideshow wallets={["0x123"]} interval={3000} />);

    expect(await screen.findByText("1 / 2")).toBeInTheDocument();
  });

  test("fills the slideshow with the background and uses light text on dark colors", async () => {
    fetchNFTsAPI.mockResolvedValueOnce([
      { name: "Night Piece", image_url: "1.png", contract_address: "0x1", token_id: "1" },
    ]);

    render(<Slideshow wallets={["0x123"]} interval={3000} background="#000000" />);

    const title = await screen.findByText("Night Piece");
    expect(screen.getByRole("region", { name: "NFT slideshow" })).toHaveStyle({ backgroundColor: "#000000" });
    expect(title).toHaveClass("text-neutral-100");
  });

  test("uses dark text on light backgrounds", async () => {
    fetchNFTsAPI.mockResolvedValueOnce([
      { name: "Day Piece", image_url: "1.png", contract_address: "0x1", token_id: "1" },
    ]);

    render(<Slideshow wallets={["0x123"]} interval={3000} background="#e5e5e5" />);

    expect(await screen.findByText("Day Piece")).toHaveClass("text-neutral-800");
  });
});
