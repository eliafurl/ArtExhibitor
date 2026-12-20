import React from "react";
import { act, render, fireEvent, screen, waitFor, within } from "@testing-library/react";
import App, { IDLE_MS, REMOTE_QUERY } from "./App";
import {
  addWalletAPI,
  createCollectionAPI,
  deleteCollectionAPI,
  fetchNFTsAPI,
  fetchStateAPI,
  refreshNFTsAPI,
  removeWalletAPI,
  updateCollectionAPI,
  updateSettingsAPI,
} from "./services/api";

jest.mock("./services/api", () => ({
  errorMessage: jest.requireActual("./services/api").errorMessage,
  fetchStateAPI: jest.fn(),
  subscribeToChanges: () => () => {},
  showNowAPI: jest.fn(),
  fetchNFTsAPI: jest.fn(),
  refreshNFTsAPI: jest.fn(),
  addWalletAPI: jest.fn(),
  removeWalletAPI: jest.fn(),
  updateSettingsAPI: jest.fn(),
  createCollectionAPI: jest.fn(),
  updateCollectionAPI: jest.fn(),
  deleteCollectionAPI: jest.fn(),
}));

// The saved setup as GET /api/state returns it.
const state = (wallets = [], extra = {}) => ({
  wallets,
  settings: { interval: 3000, background: "#ffffff" },
  collections: [],
  ...extra,
});

const openPanel = () => fireEvent.click(screen.getByRole("button", { name: "Open control panel" }));

const addWallet = (address) => {
  fireEvent.change(screen.getByPlaceholderText("Enter wallet address"), {
    target: { value: address },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
};

// Removing a wallet asks for confirmation first.
const removeWallet = (address) => {
  fireEvent.click(screen.getByRole("button", { name: `Remove ${address}` }));
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
};

const removeButtons = () => screen.queryAllByRole("button", { name: /^Remove / });

describe("App Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchStateAPI.mockResolvedValue(state([]));
    fetchNFTsAPI.mockResolvedValue([]);
    removeWalletAPI.mockResolvedValue({ status: 204 });
    addWalletAPI.mockImplementation((address) => Promise.resolve({ address }));
    updateSettingsAPI.mockImplementation((changes) => Promise.resolve({ interval: 3000, background: "#ffffff", ...changes }));
    createCollectionAPI.mockImplementation((collection) => Promise.resolve(collection));
    updateCollectionAPI.mockResolvedValue(undefined);
    deleteCollectionAPI.mockResolvedValue({ status: 204 });
  });

  test("loads tracked wallets from the backend on start", async () => {
    fetchStateAPI.mockResolvedValue(state(["0xAAA", "0xBBB"]));
    render(<App />);
    openPanel();

    expect(await screen.findByText("0xAAA")).toBeInTheDocument();
    expect(screen.getByText("0xBBB")).toBeInTheDocument();
  });

  test("starts empty if the backend is unreachable", async () => {
    fetchStateAPI.mockRejectedValue(new Error("Network Error"));
    render(<App />);
    openPanel();

    await waitFor(() => expect(fetchStateAPI).toHaveBeenCalled());
    expect(removeButtons()).toHaveLength(0);
  });

  test("adds and removes wallets via ControlPanel", async () => {
    render(<App />);
    openPanel();
    await waitFor(() => expect(fetchStateAPI).toHaveBeenCalled());

    addWallet("0x123");
    expect(screen.getByText("0x123")).toBeInTheDocument();

    removeWallet("0x123");
    expect(screen.queryByText("0x123")).not.toBeInTheDocument();
    await waitFor(() => expect(removeWalletAPI).toHaveBeenCalledWith("0x123"));
    expect(screen.queryByText(/Couldn't remove/)).not.toBeInTheDocument();
  });

  test("rejects duplicate wallets, ignoring case", async () => {
    render(<App />);
    openPanel();
    await waitFor(() => expect(fetchStateAPI).toHaveBeenCalled());

    addWallet("0xAbC");
    addWallet("0xabc");

    expect(removeButtons()).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveTextContent("already in the list");
    // Let the slideshow's NFT fetch settle before the test ends.
    await waitFor(() => expect(screen.queryByText("Loading NFTs...")).not.toBeInTheDocument());
  });

  test("keeps a wallet removed when the backend says it wasn't tracked (404)", async () => {
    removeWalletAPI.mockRejectedValue({ response: { status: 404 } });
    render(<App />);
    openPanel();
    await waitFor(() => expect(fetchStateAPI).toHaveBeenCalled());

    addWallet("0x123");
    removeWallet("0x123");

    await waitFor(() => expect(removeWalletAPI).toHaveBeenCalled());
    expect(screen.queryByText("0x123")).not.toBeInTheDocument();
    expect(screen.queryByText(/Couldn't remove/)).not.toBeInTheDocument();
  });

  test("restores a wallet at its position when removal fails", async () => {
    fetchStateAPI.mockResolvedValue(state(["0xA", "0xB", "0xC"]));
    removeWalletAPI.mockRejectedValue({ response: { status: 500 } });
    render(<App />);
    openPanel();
    await screen.findByText("0xB");

    removeWallet("0xB");

    expect(await screen.findByText(/Couldn't remove 0xB/)).toBeInTheDocument();
    const items = screen.getAllByRole("listitem").map((li) => li.querySelector(".font-mono").textContent);
    expect(items).toEqual(["0xA", "0xB", "0xC"]);
  });

  test("updates slideshow interval via ControlPanel", async () => {
    render(<App />);
    openPanel();
    await waitFor(() => expect(fetchStateAPI).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("tab", { name: "Display" }));
    const intervalInput = screen.getByLabelText("Interval");
    expect(intervalInput).toHaveValue(3);
    fireEvent.change(intervalInput, { target: { value: "5" } });

    // Close and reopen: the panel shows the saved interval.
    fireEvent.click(screen.getByRole("button", { name: "Close control panel" }));
    openPanel();
    fireEvent.click(screen.getByRole("tab", { name: "Display" }));
    expect(screen.getByLabelText("Interval")).toHaveValue(5);
  });

  test("opens and closes the control panel from the header", async () => {
    render(<App />);
    await waitFor(() => expect(fetchStateAPI).toHaveBeenCalled());
    const gear = screen.getByRole("button", { name: "Open control panel" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(gear);
    expect(screen.getByRole("dialog", { name: "Control Panel" })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(gear).toHaveFocus();
  });

  test("changes the slideshow background from the Display tab", async () => {
    render(<App />);
    openPanel();
    await waitFor(() => expect(fetchStateAPI).toHaveBeenCalled());

    const slideshow = screen.getByRole("region", { name: "NFT slideshow" });
    expect(slideshow).toHaveStyle({ backgroundColor: "#ffffff" });

    fireEvent.click(screen.getByRole("tab", { name: "Display" }));
    fireEvent.click(screen.getByRole("radio", { name: "Black" }));
    expect(slideshow).toHaveStyle({ backgroundColor: "#000000" });

    // Reopening the panel keeps the choice.
    fireEvent.click(screen.getByRole("button", { name: "Close control panel" }));
    openPanel();
    fireEvent.click(screen.getByRole("tab", { name: "Display" }));
    expect(screen.getByRole("radio", { name: "Black" })).toHaveAttribute("aria-checked", "true");
  });

  test("creates a collection, enables it, and the slideshow plays only its NFTs", async () => {
    const art = (contract, token, name) => ({ name, image_url: `${name}.png`, contract_address: contract, token_id: token });
    fetchStateAPI.mockResolvedValue(state(["0xW1", "0xW2"]));
    fetchNFTsAPI.mockImplementation((wallet) =>
      Promise.resolve(
        wallet === "0xW1"
          ? [art("0xa", "1", "Dawn"), art("0xa", "2", "Noon")]
          : [art("0xb", "1", "Dusk")]
      )
    );
    render(<App />);
    const slideshow = screen.getByRole("region", { name: "NFT slideshow" });
    await within(slideshow).findByText("1 / 3");

    openPanel();
    fireEvent.click(screen.getByRole("tab", { name: "Collections" }));
    fireEvent.click(screen.getByRole("button", { name: "New collection" }));

    // Pick one NFT from each wallet and name the collection.
    const editor = screen.getByRole("form", { name: "New collection" });
    fireEvent.click(within(editor).getByRole("button", { name: "Dusk" }));
    fireEvent.click(within(editor).getByRole("button", { name: "Dawn" }));
    fireEvent.change(within(editor).getByLabelText("Name"), { target: { value: "Twilight" } });
    fireEvent.click(within(editor).getByRole("button", { name: "Create" }));

    // Back on the list: the new collection is there, disabled, so everything still plays.
    expect(screen.getByText("Twilight")).toBeInTheDocument();
    expect(screen.getByText("2 NFTs")).toBeInTheDocument();
    expect(within(slideshow).getByText("1 / 3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch", { name: "Show Twilight" }));
    // The display stays on Dawn, which it was showing: second, after Dusk.
    expect(within(slideshow).getByText("Twilight · 2 / 2")).toBeInTheDocument();
    // Saved in the order they were chosen, not in wallet order.
    // Read the real slides in order; the carousel also renders looping copies (.slick-cloned).
    const titles = [...slideshow.querySelectorAll(".slick-slide:not(.slick-cloned) h3")].map((h) => h.textContent);
    expect(titles).toEqual(["Dusk", "Dawn"]);

    // Edit it: drop Dusk.
    fireEvent.click(screen.getByRole("button", { name: "Choose NFTs for Twilight" }));
    const edit = screen.getByRole("form", { name: "Edit Twilight" });
    expect(within(edit).getByRole("button", { name: "Dawn" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(edit).getByRole("button", { name: "Dusk" }));
    fireEvent.click(within(edit).getByRole("button", { name: "Save" }));
    expect(screen.getByText("1 NFT")).toBeInTheDocument();
    // A single NFT: the counter shows just the collection name.
    expect(within(slideshow).getByText("Twilight")).toBeInTheDocument();
    expect(within(slideshow).getByText("Dawn")).toBeInTheDocument();

    // Deleting it brings back every NFT.
    fireEvent.click(screen.getByRole("button", { name: "Delete Twilight" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(within(slideshow).getByText("1 / 3")).toBeInTheDocument();
  });

  test("pauses the slideshow from the Play tab", async () => {
    fetchStateAPI.mockResolvedValue(state(["0xW1"]));
    fetchNFTsAPI.mockResolvedValue([
      { name: "Dawn", image_url: "d.png", contract_address: "0xa", token_id: "1" },
      { name: "Dusk", image_url: "k.png", contract_address: "0xa", token_id: "2" },
    ]);
    render(<App />);
    const slideshow = screen.getByRole("region", { name: "NFT slideshow" });
    await within(slideshow).findByText("1 / 2");

    openPanel();
    fireEvent.click(screen.getByRole("tab", { name: "Play" }));
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));

    expect(within(slideshow).getByText("1 / 2 · Paused")).toBeInTheDocument();
    await waitFor(() => expect(updateSettingsAPI).toHaveBeenCalledWith({ paused: true }));
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(within(slideshow).getByText("1 / 2")).toBeInTheDocument();
  });

  test("hides the corner text from the Display tab", async () => {
    fetchStateAPI.mockResolvedValue(state(["0xW1"]));
    fetchNFTsAPI.mockResolvedValue([
      { name: "Dawn", image_url: "d.png", contract_address: "0xa", token_id: "1" },
      { name: "Dusk", image_url: "k.png", contract_address: "0xa", token_id: "2" },
    ]);
    render(<App />);
    const slideshow = screen.getByRole("region", { name: "NFT slideshow" });
    await within(slideshow).findByText("1 / 2");

    openPanel();
    fireEvent.click(screen.getByRole("tab", { name: "Display" }));
    fireEvent.click(screen.getByRole("switch", { name: /Corner text/ }));
    expect(within(slideshow).queryByText("1 / 2")).not.toBeInTheDocument();
  });

  test("shows animated NFTs as still images when videos are off", async () => {
    fetchStateAPI.mockResolvedValue(state(["0xW1"]));
    fetchNFTsAPI.mockResolvedValue([
      { name: "Loop", image_url: "l.png", video_url: "https://raw2.seadn.io/l.mp4", contract_address: "0xa", token_id: "1" },
    ]);
    render(<App />);
    const slideshow = screen.getByRole("region", { name: "NFT slideshow" });
    expect(await within(slideshow).findByLabelText("Loop")).toHaveAttribute("src", "https://raw2.seadn.io/l.mp4");

    openPanel();
    fireEvent.click(screen.getByRole("tab", { name: "Display" }));
    fireEvent.click(screen.getByRole("switch", { name: /Videos/ }));
    expect(within(slideshow).getByAltText("Loop")).toHaveAttribute("src", "l.png");
    expect(slideshow.querySelector("video")).toBeNull();
  });

  describe("Refresh", () => {
    const start = async () => {
      fetchStateAPI.mockResolvedValue(state(["0xW1"], { nftsVersion: "v1" }));
      fetchNFTsAPI.mockResolvedValue([{ name: "Dawn", image_url: "d.png", contract_address: "0xa", token_id: "1" }]);
      render(<App />);
      openPanel();
      await screen.findByText("1 NFT");
    };

    test("shows the new NFTs", async () => {
      await start();
      refreshNFTsAPI.mockImplementation(async () => {
        fetchStateAPI.mockResolvedValue(state(["0xW1"], { nftsVersion: "v2" }));
        fetchNFTsAPI.mockResolvedValue([
          { name: "Dusk", image_url: "k.png", contract_address: "0xa", token_id: "2" },
          { name: "Dawn", image_url: "d.png", contract_address: "0xa", token_id: "1" },
        ]);
        return { failed: [] };
      });

      fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
      expect(await screen.findByText("2 NFTs")).toBeInTheDocument();
      expect(screen.getByText("The NFTs are up to date.")).toBeInTheDocument();
      // The display stays on Dawn, which now comes second.
      const slideshow = screen.getByRole("region", { name: "NFT slideshow" });
      expect(await within(slideshow).findByText("2 / 2")).toBeInTheDocument();
    });

    test("doesn't load the NFTs again when nothing changed", async () => {
      await start();
      refreshNFTsAPI.mockResolvedValue({ failed: [] });
      fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
      await screen.findByText("The NFTs are up to date.");
      expect(fetchNFTsAPI).toHaveBeenCalledTimes(1);
    });

    test("names the wallets that couldn't be refreshed", async () => {
      await start();
      refreshNFTsAPI.mockResolvedValue({ failed: ["0xW1"] });
      fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
      expect(await screen.findByText("Couldn't refresh the NFTs of 0xW1")).toBeInTheDocument();
      expect(screen.queryByText("The NFTs are up to date.")).not.toBeInTheDocument();
    });
  });

  test("explains when the enabled collections have nothing left to show", async () => {
    const art = (contract, token, name) => ({ name, image_url: `${name}.png`, contract_address: contract, token_id: token });
    fetchStateAPI.mockResolvedValue(state(["0xW1", "0xW2"]));
    fetchNFTsAPI.mockImplementation((wallet) =>
      Promise.resolve(wallet === "0xW1" ? [art("0xa", "1", "Dawn")] : [art("0xb", "1", "Dusk")])
    );
    render(<App />);
    const slideshow = screen.getByRole("region", { name: "NFT slideshow" });
    await within(slideshow).findByText("1 / 2");

    // A collection holding only the second wallet's NFT, enabled.
    openPanel();
    fireEvent.click(screen.getByRole("tab", { name: "Collections" }));
    fireEvent.click(screen.getByRole("button", { name: "New collection" }));
    fireEvent.click(screen.getByRole("button", { name: "Dusk" }));
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    fireEvent.click(screen.getByRole("switch", { name: "Show Collection 1" }));
    expect(within(slideshow).getByText("Collection 1")).toBeInTheDocument();

    // Removing that wallet leaves the collection with nothing available.
    fireEvent.click(screen.getByRole("tab", { name: "Wallets" }));
    removeWallet("0xW2");

    expect(
      await within(slideshow).findByText("The enabled collections have no NFTs available right now.")
    ).toBeInTheDocument();
    expect(within(slideshow).queryByText(/Add a wallet/)).not.toBeInTheDocument();
  });

  describe("settings button", () => {
    const button = () => screen.getByRole("button", { name: "Open control panel" });
    const idle = () => act(() => jest.advanceTimersByTime(IDLE_MS));

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const renderWithWallet = async () => {
      fetchStateAPI.mockResolvedValue(state(["0xAAA"]));
      render(<App />);
      await waitFor(() => expect(fetchNFTsAPI).toHaveBeenCalled());
    };

    test("is visible on load, then fades out when the user is idle", async () => {
      await renderWithWallet();

      expect(button()).toHaveAttribute("data-visible", "true");
      idle();
      expect(button()).toHaveAttribute("data-visible", "false");
      expect(button().className).toContain("pointer-events-none");
    });

    test("comes back on mouse movement, touch or key presses", async () => {
      await renderWithWallet();
      for (const activity of [
        () => fireEvent.mouseMove(window),
        () => fireEvent.pointerDown(window),
        () => fireEvent.keyDown(window, { key: "Shift" }),
      ]) {
        idle();
        expect(button()).toHaveAttribute("data-visible", "false");
        act(activity);
        expect(button()).toHaveAttribute("data-visible", "true");
      }
    });

    test("hides the cursor together with the button", async () => {
      await renderWithWallet();
      const appRoot = button().parentElement;
      idle();
      expect(appRoot).toHaveClass("cursor-none");
      act(() => fireEvent.mouseMove(window));
      expect(appRoot).not.toHaveClass("cursor-none");
    });

    test("stays visible while there are no wallets", async () => {
      render(<App />);
      await waitFor(() => expect(fetchStateAPI).toHaveBeenCalled());

      idle();
      expect(button()).toHaveAttribute("data-visible", "true");
    });

    test("S opens the Control Panel, but not while typing", async () => {
      await renderWithWallet();
      fireEvent.keyDown(document.body, { key: "s" });
      expect(screen.getByRole("dialog")).toBeInTheDocument();

      // Typing an "s" in the wallet field doesn't reopen or close anything.
      fireEvent.keyDown(screen.getByLabelText("Wallet address"), { key: "s" });
      expect(screen.getByRole("dialog")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Close control panel" }));
      fireEvent.keyDown(document.body, { key: "s", metaKey: true });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  describe("on a phone (remote)", () => {
    const original = window.matchMedia;
    beforeEach(() => {
      window.matchMedia = jest.fn((query) => ({
        matches: query === REMOTE_QUERY,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }));
    });
    afterEach(() => {
      window.matchMedia = original;
    });

    test("shows the Control Panel as the page, without the slideshow", async () => {
      fetchStateAPI.mockResolvedValue(state(["0xAAA"]));
      fetchNFTsAPI.mockResolvedValue([{ name: "Art", image_url: "https://example.com/a.png", contract_address: "0x1", token_id: "1" }]);
      render(<App />);

      expect(screen.getByRole("region", { name: "Control Panel" })).toBeInTheDocument();
      expect(await screen.findByText("0xAAA")).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "NFT slideshow" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Open control panel" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Close control panel" })).not.toBeInTheDocument();
      // No artwork is downloaded on the phone, only the NFT lists for the editor.
      await waitFor(() => expect(fetchNFTsAPI.mock.calls.map((call) => call[0])).toEqual(["0xAAA"]));
      expect(document.querySelector("img")).toBeNull();
    });

    test("still edits the setup", async () => {
      render(<App />);
      await waitFor(() => expect(fetchStateAPI).toHaveBeenCalled());

      addWallet("0xNEW");
      await waitFor(() => expect(addWalletAPI).toHaveBeenCalledWith("0xNEW"));
    });
  });
});
