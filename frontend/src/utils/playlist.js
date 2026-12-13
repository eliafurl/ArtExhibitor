// Builds the ordered list of NFTs the slideshow rotates through.
//
// Data shapes:
//   walletNFTs:  [{ wallet: "0x…", nfts: [nft, …], failed: boolean }, …]  (wallet order)
//   collection:  { id: string, name: string, enabled: boolean, items: [nftKey, …] }
//   playlist:    [{ key: nftKey, nft, collection: { id, name } | null }, …]
//
// Collections are plain, serializable data so they can be stored by the backend as-is.

/**
 * Stable identity for an NFT: contract address + token id. The same artwork can be
 * owned by more than one wallet (ERC-1155), so the wallet is deliberately not part of it.
 */
export function nftKey(nft) {
  return `${String(nft.contract_address || "").toLowerCase()}:${nft.token_id ?? ""}`;
}

/** Map of nftKey -> nft across all wallets (first wallet that owns it wins). */
export function indexNFTs(walletNFTs) {
  const index = new Map();
  for (const { nfts } of walletNFTs) {
    for (const nft of nfts) {
      const key = nftKey(nft);
      if (!index.has(key)) index.set(key, nft);
    }
  }
  return index;
}

/**
 * Returns the slideshow playlist.
 *
 * - No enabled collection: every NFT of every wallet, in wallet order (the default view).
 * - Otherwise: each enabled collection in list order, its items in their saved order.
 *   An NFT in two enabled collections appears once in each collection's block.
 *   Items that are no longer available (sold, wallet removed or failed to load) are skipped.
 */
export function buildPlaylist(walletNFTs, collections = []) {
  const enabled = collections.filter((c) => c.enabled);

  if (enabled.length === 0) {
    return walletNFTs.flatMap(({ nfts }) =>
      nfts.map((nft) => ({ key: nftKey(nft), nft, collection: null }))
    );
  }

  const index = indexNFTs(walletNFTs);
  return enabled.flatMap(({ id, name, items }) => {
    const collection = { id, name };
    const seen = new Set();
    return items
      .filter((key) => {
        // Guard against a key listed twice inside the same collection.
        if (seen.has(key) || !index.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((key) => ({ key, nft: index.get(key), collection }));
  });
}

/**
 * Orders a selection of NFT keys for saving: available NFTs in grid order (wallet
 * order, then each wallet's NFT order), followed by selected keys that aren't
 * currently available (kept, in their previous order, so they return if the NFT does).
 */
export function orderSelection(selected, walletNFTs, previousItems = []) {
  const ordered = [];
  const seen = new Set();
  for (const { nfts } of walletNFTs) {
    for (const nft of nfts) {
      const key = nftKey(nft);
      if (selected.has(key) && !seen.has(key)) {
        seen.add(key);
        ordered.push(key);
      }
    }
  }
  for (const key of previousItems) {
    if (selected.has(key) && !seen.has(key)) {
      seen.add(key);
      ordered.push(key);
    }
  }
  return ordered;
}
