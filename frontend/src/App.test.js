import React from "react";
import { render, fireEvent, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { fetchWalletsAPI, fetchNFTsAPI, removeWalletAPI } from "./services/api";

jest.mock("./services/api", () => ({
  fetchWalletsAPI: jest.fn(),
  fetchNFTsAPI: jest.fn(),
  removeWalletAPI: jest.fn(),
}));

global.alert = jest.fn();

const addWallet = (address) => {
  fireEvent.change(screen.getByPlaceholderText("Enter wallet address"), {
    target: { value: address },
  });
  fireEvent.click(screen.getByText("Add Wallet"));
};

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

    expect(await screen.findByText("0xAAA")).toBeInTheDocument();
    expect(screen.getByText("0xBBB")).toBeInTheDocument();
  });

  test("starts empty if the backend is unreachable", async () => {
    fetchWalletsAPI.mockRejectedValue(new Error("Network Error"));
    render(<App />);

    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());
    expect(screen.queryByText("Remove")).not.toBeInTheDocument();
  });

  test("adds and removes wallets via ControlPanel", async () => {
    render(<App />);
    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());

    addWallet("0x123");
    expect(screen.getByText("0x123")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Remove"));
    expect(screen.queryByText("0x123")).not.toBeInTheDocument();
    await waitFor(() => expect(removeWalletAPI).toHaveBeenCalledWith("0x123"));
    expect(global.alert).not.toHaveBeenCalled();
  });

  test("rejects duplicate wallets, ignoring case", async () => {
    render(<App />);
    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());

    addWallet("0xAbC");
    addWallet("0xabc");

    expect(screen.getAllByText("Remove")).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveTextContent("already in the list");
    // Let the slideshow's NFT fetch settle before the test ends.
    await waitFor(() => expect(screen.queryByText("Loading NFTs...")).not.toBeInTheDocument());
  });

  test("keeps a wallet removed when the backend says it wasn't tracked (404)", async () => {
    removeWalletAPI.mockRejectedValue({ response: { status: 404 } });
    render(<App />);
    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());

    addWallet("0x123");
    fireEvent.click(screen.getByText("Remove"));

    await waitFor(() => expect(removeWalletAPI).toHaveBeenCalled());
    expect(screen.queryByText("0x123")).not.toBeInTheDocument();
    expect(global.alert).not.toHaveBeenCalled();
  });

  test("restores a wallet at its position when removal fails", async () => {
    fetchWalletsAPI.mockResolvedValue(["0xA", "0xB", "0xC"]);
    removeWalletAPI.mockRejectedValue({ response: { status: 500 } });
    render(<App />);
    await screen.findByText("0xB");

    fireEvent.click(screen.getAllByText("Remove")[1]);

    await waitFor(() => expect(global.alert).toHaveBeenCalled());
    const items = screen.getAllByRole("listitem").map((li) => li.textContent.replace("Remove", ""));
    expect(items).toEqual(["0xA", "0xB", "0xC"]);
  });

  test("updates slideshow interval via ControlPanel", async () => {
    render(<App />);
    await waitFor(() => expect(fetchWalletsAPI).toHaveBeenCalled());

    const intervalInput = screen.getByLabelText("Interval (ms):");
    fireEvent.change(intervalInput, { target: { value: "5000" } });
    expect(intervalInput.value).toBe("5000");
  });
});
