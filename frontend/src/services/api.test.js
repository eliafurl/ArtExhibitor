import axios from "axios";
import {
  BASE_URL,
  addWalletAPI,
  createCollectionAPI,
  deleteCollectionAPI,
  errorMessage,
  fetchNFTsAPI,
  fetchStateAPI,
  refreshNFTsAPI,
  removeWalletAPI,
  updateCollectionAPI,
  updateSettingsAPI,
} from "./api";

jest.mock("axios");

describe("API Service", () => {
  beforeEach(() => jest.clearAllMocks());

  test("the base URL uses the page's own host on port 5001", () => {
    // jsdom serves the page from http://localhost.
    expect(BASE_URL).toBe("http://localhost:5001");
  });

  test("fetchStateAPI loads the saved setup", async () => {
    const saved = { wallets: ["0xabc"], settings: { interval: 3000 }, collections: [] };
    axios.get.mockResolvedValueOnce({ data: saved });

    expect(await fetchStateAPI()).toEqual(saved);
    expect(axios.get).toHaveBeenCalledWith("http://localhost:5001/api/state");
  });

  test("refreshNFTsAPI asks for a refresh and returns the wallets that failed", async () => {
    axios.post.mockResolvedValueOnce({ data: { failed: ["0xabc"] } });

    expect(await refreshNFTsAPI()).toEqual({ failed: ["0xabc"] });
    expect(axios.post).toHaveBeenCalledWith("http://localhost:5001/api/refresh");
  });

  test("fetchNFTsAPI makes a GET request and returns data", async () => {
    const mockData = [{ name: "Artwork 1", image_url: "http://example.com/nft1.png" }];
    axios.get.mockResolvedValueOnce({ data: mockData });

    const data = await fetchNFTsAPI("0x123");
    expect(axios.get).toHaveBeenCalledWith("http://localhost:5001/api/nfts", { params: { wallet: "0x123" } });
    expect(data).toEqual(mockData);
  });

  test("requests rethrow errors", async () => {
    axios.get.mockRejectedValueOnce(new Error("Network Error"));
    await expect(fetchNFTsAPI("0x123")).rejects.toThrow("Network Error");
  });

  test("addWalletAPI posts the address", async () => {
    axios.post.mockResolvedValueOnce({ data: { address: "0xabc" } });

    expect(await addWalletAPI("0xabc")).toEqual({ address: "0xabc" });
    expect(axios.post).toHaveBeenCalledWith("http://localhost:5001/api/wallets", { address: "0xabc" });
  });

  test("removeWalletAPI URL-encodes the wallet", async () => {
    axios.delete.mockResolvedValueOnce({ status: 204 });

    await removeWalletAPI("a/b?c");
    expect(axios.delete).toHaveBeenCalledWith("http://localhost:5001/api/wallets/a%2Fb%3Fc");
  });

  test("updateSettingsAPI patches settings", async () => {
    axios.patch.mockResolvedValueOnce({ data: { interval: 5000, background: "#ffffff" } });

    expect(await updateSettingsAPI({ interval: 5000 })).toEqual({ interval: 5000, background: "#ffffff" });
    expect(axios.patch).toHaveBeenCalledWith("http://localhost:5001/api/settings", { interval: 5000 });
  });

  test("collection requests", async () => {
    const col = { id: "col-1", name: "Night", enabled: false, items: [] };
    axios.post.mockResolvedValueOnce({ data: col });
    axios.patch.mockResolvedValueOnce({ data: { ...col, name: "Day" } });
    axios.delete.mockResolvedValueOnce({ status: 204 });

    expect(await createCollectionAPI(col)).toEqual(col);
    expect(axios.post).toHaveBeenCalledWith("http://localhost:5001/api/collections", col);

    expect((await updateCollectionAPI("col-1", { name: "Day" })).name).toBe("Day");
    expect(axios.patch).toHaveBeenCalledWith("http://localhost:5001/api/collections/col-1", { name: "Day" });

    await deleteCollectionAPI("col-1");
    expect(axios.delete).toHaveBeenCalledWith("http://localhost:5001/api/collections/col-1");
  });

  test("errorMessage prefers the backend's message, then a network hint", () => {
    expect(errorMessage({ response: { data: { error: "interval must be…" } } })).toBe("interval must be…");
    expect(errorMessage({ request: {}, message: "Network Error" })).toBe("The server can't be reached");
    expect(errorMessage(new Error("boom"))).toBe("boom");
    expect(errorMessage(undefined)).toBe("Unknown error");
  });
});
