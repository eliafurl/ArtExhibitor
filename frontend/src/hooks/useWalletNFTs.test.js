import { renderHook, waitFor } from "@testing-library/react";
import { useWalletNFTs } from "./useWalletNFTs";
import { fetchNFTsAPI } from "../services/api";

vi.mock("../services/api", async (importOriginal) => ({
  fetchNFTsAPI: vi.fn(),
}));

const deferred = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};

describe("useWalletNFTs", () => {
  beforeEach(() => vi.resetAllMocks());

  test("does nothing without wallets", () => {
    const { result } = renderHook(() => useWalletNFTs([]));

    expect(result.current).toEqual({ walletNFTs: [], loading: false, error: null });
    expect(fetchNFTsAPI).not.toHaveBeenCalled();
  });

  test("loads NFTs grouped by wallet, in wallet order", async () => {
    fetchNFTsAPI.mockImplementation((wallet) => Promise.resolve([{ name: `${wallet}-art` }]));
    const wallets = ["0xW1", "0xW2"];

    const { result } = renderHook(() => useWalletNFTs(wallets));
    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.walletNFTs).toEqual([
      { wallet: "0xW1", nfts: [{ name: "0xW1-art" }], failed: false },
      { wallet: "0xW2", nfts: [{ name: "0xW2-art" }], failed: false },
    ]);
    expect(result.current.error).toBeNull();
  });

  test("keeps the wallets that loaded when another fails", async () => {
    fetchNFTsAPI.mockImplementation((wallet) =>
      wallet === "0xBad" ? Promise.reject(new Error("500")) : Promise.resolve([{ name: "ok" }])
    );
    const wallets = ["0xGood", "0xBad"];

    const { result } = renderHook(() => useWalletNFTs(wallets));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.walletNFTs).toEqual([
      { wallet: "0xGood", nfts: [{ name: "ok" }], failed: false },
      { wallet: "0xBad", nfts: [], failed: true },
    ]);
    expect(result.current.error).toBe("Failed to load NFTs for: 0xBad");
  });

  test("reports a general error when every wallet fails", async () => {
    fetchNFTsAPI.mockRejectedValue(new Error("down"));
    const wallets = ["0xW1"];

    const { result } = renderHook(() => useWalletNFTs(wallets));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe("Failed to load NFTs. Please try again.");
  });

  test("ignores a slow response for a wallet list that has since changed", async () => {
    const slow = deferred();
    fetchNFTsAPI.mockImplementation((wallet) =>
      wallet === "0xOld" ? slow.promise : Promise.resolve([{ name: "new" }])
    );

    const { result, rerender } = renderHook(({ wallets }) => useWalletNFTs(wallets), {
      initialProps: { wallets: ["0xOld"] },
    });
    rerender({ wallets: ["0xNew"] });
    await waitFor(() => expect(result.current.loading).toBe(false));

    slow.resolve([{ name: "stale" }]);
    await new Promise((r) => setTimeout(r, 0));

    expect(result.current.walletNFTs).toEqual([{ wallet: "0xNew", nfts: [{ name: "new" }], failed: false }]);
  });

  test("does not refetch when given a new array with the same wallets", async () => {
    fetchNFTsAPI.mockResolvedValue([{ name: "art" }]);
    const { result, rerender } = renderHook(({ wallets }) => useWalletNFTs(wallets), {
      initialProps: { wallets: ["0xW1"] },
    });
    await waitFor(() => expect(result.current.loading).toBe(false));

    rerender({ wallets: ["0xW1"] });
    rerender({ wallets: ["0xW1"] });
    expect(fetchNFTsAPI).toHaveBeenCalledTimes(1);
  });

  test("loads the NFTs again for a new version, keeping a wallet's NFTs if that fails", async () => {
    fetchNFTsAPI.mockResolvedValue([{ name: "old" }]);
    const wallets = ["0xW1", "0xW2"];
    const { result, rerender } = renderHook(({ version }) => useWalletNFTs(wallets, version), {
      initialProps: { version: "v1" },
    });
    await waitFor(() => expect(result.current.loading).toBe(false));

    fetchNFTsAPI.mockImplementation((wallet) =>
      wallet === "0xW1" ? Promise.resolve([{ name: "new" }]) : Promise.reject(new Error("500"))
    );
    rerender({ version: "v2" });
    await waitFor(() => expect(result.current.walletNFTs[0].nfts).toEqual([{ name: "new" }]));
    expect(result.current.walletNFTs[1]).toEqual({ wallet: "0xW2", nfts: [{ name: "old" }], failed: false });
    expect(result.current.error).toBeNull();
  });

  test("clears the data when all wallets are removed", async () => {
    fetchNFTsAPI.mockResolvedValue([{ name: "art" }]);
    const { result, rerender } = renderHook(({ wallets }) => useWalletNFTs(wallets), {
      initialProps: { wallets: ["0xW1"] },
    });
    await waitFor(() => expect(result.current.walletNFTs).toHaveLength(1));

    rerender({ wallets: [] });
    expect(result.current).toEqual({ walletNFTs: [], loading: false, error: null });
  });
});
