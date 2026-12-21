import { useEffect, useState } from "react";
import { fetchNFTsAPI } from "../services/api";

// Can't appear in a wallet address.
const SEPARATOR = "\u0000";

/**
 * Loads the NFTs of every wallet, grouped by wallet, for both the slideshow and
 * (later) the collection editor.
 *
 * Returns { walletNFTs: [{ wallet, nfts, failed }], loading, error }.
 * The backend caches each wallet, so refetching on list changes is cheap.
 * A new `version` means the backend has different NFTs: they're loaded again, and a
 * wallet that fails to load this time keeps the NFTs it had.
 */
export function useWalletNFTs(wallets, version = null) {
  const [state, setState] = useState({ walletNFTs: [], loading: false, error: null });

  // Depend on the addresses, not the array instance: callers may pass a new array
  // with the same wallets on every render, which must not trigger a refetch.
  const walletsKey = wallets.join(SEPARATOR);

  useEffect(() => {
    const wallets = walletsKey ? walletsKey.split(SEPARATOR) : [];
    if (wallets.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the last wallet was removed: clear its NFTs
      setState({ walletNFTs: [], loading: false, error: null });
      return;
    }

    // Ignore results from a fetch that was superseded by a newer wallet list.
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true, error: null }));

    // allSettled: one failing wallet shouldn't hide the NFTs of the others.
    Promise.allSettled(wallets.map(fetchNFTsAPI)).then((results) => {
      if (cancelled) return;

      setState((prev) => {
        const walletNFTs = wallets.map((wallet, i) => {
          if (results[i].status === "fulfilled" && Array.isArray(results[i].value)) {
            return { wallet, nfts: results[i].value, failed: false };
          }
          const loaded = prev.walletNFTs.find((w) => w.wallet === wallet && !w.failed);
          return loaded || { wallet, nfts: [], failed: true };
        });
        const failed = walletNFTs.filter((w) => w.failed).map((w) => w.wallet);

        let error = null;
        if (failed.length === wallets.length) {
          error = "Failed to load NFTs. Please try again.";
        } else if (failed.length > 0) {
          error = `Failed to load NFTs for: ${failed.join(", ")}`;
        }
        return { walletNFTs, loading: false, error };
      });
    });

    return () => {
      cancelled = true;
    };
  }, [walletsKey, version]);

  return state;
}
