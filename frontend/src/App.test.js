import React from "react";
import { act, render, fireEvent, screen, waitFor } from "@testing-library/react";
import App, { HEADER_INTRO_MS } from "./App";
import { fetchWalletsAPI, fetchNFTsAPI, removeWalletAPI } from "./services/api";

jest.mock("./services/api", () => ({
  fetchWalletsAPI: jest.fn(),
  fetchNFTsAPI: jest.fn(),
  removeWalletAPI: jest.fn(),
}));

global.alert = jest.fn();

const openPanel = () => fireEvent.click(screen.getByRole("button", { name: "Open control panel" }));

const addWallet = (address) => {
  fireEvent.change(screen.getByPlaceholderText("Enter wallet address"), {
    target: { value: address },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
};

const removeButtons = () => screen.queryAllByRole("button", { name: /^Remove / });

describe("App Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchWalletsAPI.mockResolvedValue([]);
    fetchNFTsAPI.mockResolvedValue([]);
    removeWalletAPI.mockResolvedValue({ status: 204 });
  });

  test("loads tracked wallets from the backend on start", async () => {
    fetchWalletsAPI.mockResolvedValue(["0xAAA", "0xBBB"]);
    render(<App />);
    openPanel();

    expect(await screen.findByText("0xAAA")).toBeInTheDocument();
    expect(screen.getByText("0xBBB")).toBeInTheDocument();
  });

  test("starts empty if the backend is unreachable", async () => {
    fetchWalletsAPI.mockRejectedValue(new Error("Network Error"));
    render(<App />);
    openPanel();

    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());
    expect(removeButtons()).toHaveLength(0);
  });

  test("adds and removes wallets via ControlPanel", async () => {
    render(<App />);
    openPanel();
    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());

    addWallet("0x123");
    expect(screen.getByText("0x123")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove 0x123" }));
    expect(screen.queryByText("0x123")).not.toBeInTheDocument();
    await waitFor(() => expect(removeWalletAPI).toHaveBeenCalledWith("0x123"));
    expect(global.alert).not.toHaveBeenCalled();
  });

  test("rejects duplicate wallets, ignoring case", async () => {
    render(<App />);
    openPanel();
    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());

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
    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());

    addWallet("0x123");
    fireEvent.click(screen.getByRole("button", { name: "Remove 0x123" }));

    await waitFor(() => expect(removeWalletAPI).toHaveBeenCalled());
    expect(screen.queryByText("0x123")).not.toBeInTheDocument();
    expect(global.alert).not.toHaveBeenCalled();
  });

  test("restores a wallet at its position when removal fails", async () => {
    fetchWalletsAPI.mockResolvedValue(["0xA", "0xB", "0xC"]);
    removeWalletAPI.mockRejectedValue({ response: { status: 500 } });
    render(<App />);
    openPanel();
    await screen.findByText("0xB");

    fireEvent.click(screen.getByRole("button", { name: "Remove 0xB" }));

    await waitFor(() => expect(global.alert).toHaveBeenCalled());
    const items = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual(["0xA", "0xB", "0xC"]);
  });

  test("updates slideshow interval via ControlPanel", async () => {
    render(<App />);
    openPanel();
    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("tab", { name: "Display" }));
    const intervalInput = screen.getByLabelText("Interval:");
    expect(intervalInput).toHaveValue(3);
    fireEvent.change(intervalInput, { target: { value: "5" } });

    // Close and reopen: the panel shows the saved interval.
    fireEvent.click(screen.getByRole("button", { name: "Close control panel" }));
    openPanel();
    fireEvent.click(screen.getByRole("tab", { name: "Display" }));
    expect(screen.getByLabelText("Interval:")).toHaveValue(5);
  });

  test("opens and closes the control panel from the header", async () => {
    render(<App />);
    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());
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
    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());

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

  test("creates, renames and deletes a collection from the Control Panel", async () => {
    render(<App />);
    openPanel();
    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("tab", { name: "Collections" }));

    fireEvent.click(screen.getByRole("button", { name: "New collection" }));
    const input = screen.getByRole("textbox", { name: "Collection name" });
    expect(input).toHaveValue("Collection 1");
    fireEvent.change(input, { target: { value: "Night Series" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(screen.getByText("Night Series")).toBeInTheDocument();
    expect(screen.getByText("0 NFTs")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Show Night Series" })).toBeDisabled();

    // The second one gets the next free default name.
    fireEvent.click(screen.getByRole("button", { name: "New collection" }));
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Collection name" }), { key: "Enter" });
    expect(screen.getByText("Collection 1")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete Night Series" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.queryByText("Night Series")).not.toBeInTheDocument();
    expect(screen.getByText("Collection 1")).toBeInTheDocument();
  });

  describe("header auto-hide", () => {
    const header = () => screen.getByRole("banner");
    const endIntro = () => act(() => jest.advanceTimersByTime(HEADER_INTRO_MS));

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    test("is visible on load, then auto-hides once wallets are shown", async () => {
      fetchWalletsAPI.mockResolvedValue(["0xAAA"]);
      render(<App />);
      await waitFor(() => expect(fetchNFTsAPI).toHaveBeenCalled());

      expect(header()).toHaveAttribute("data-autohide", "false");
      endIntro();
      expect(header()).toHaveAttribute("data-autohide", "true");
      expect(header().className).toContain("hover:opacity-100");
    });

    test("stays visible while there are no wallets", async () => {
      render(<App />);
      await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());

      endIntro();
      expect(header()).toHaveAttribute("data-autohide", "false");
    });

    test("stays visible while the control panel is open", async () => {
      fetchWalletsAPI.mockResolvedValue(["0xAAA"]);
      render(<App />);
      await waitFor(() => expect(fetchNFTsAPI).toHaveBeenCalled());
      endIntro();

      fireEvent.click(screen.getByRole("button", { name: "Open control panel" }));
      expect(header()).toHaveAttribute("data-autohide", "false");

      fireEvent.click(screen.getByRole("button", { name: "Close control panel" }));
      expect(header()).toHaveAttribute("data-autohide", "true");
    });
  });
});
