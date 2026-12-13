import { buildPlaylist, indexNFTs, nftKey, orderSelection, slidePosition } from "./playlist";

const nft = (contract, token, name = `${contract}#${token}`) => ({
  name,
  image_url: `${name}.png`,
  contract_address: contract,
  token_id: token,
});

const A1 = nft("0xA", "1");
const A2 = nft("0xA", "2");
const B1 = nft("0xB", "1");
const C7 = nft("0xC", "7");

const walletNFTs = [
  { wallet: "0xW1", nfts: [A1, A2], failed: false },
  { wallet: "0xW2", nfts: [B1, C7], failed: false },
];

const collection = (id, items, enabled = true) => ({ id, name: `Col ${id}`, enabled, items });
const names = (playlist) => playlist.map((e) => e.nft.name);

describe("nftKey", () => {
  test("uses lowercased contract and token id, not the wallet", () => {
    expect(nftKey({ contract_address: "0xAbC", token_id: "42" })).toBe("0xabc:42");
  });

  test("tolerates missing fields", () => {
    expect(nftKey({})).toBe(":");
  });
});

describe("indexNFTs", () => {
  test("keeps the first wallet's copy of an NFT owned by two wallets", () => {
    const shared = nft("0xS", "1", "first");
    const copy = nft("0xs", "1", "second");
    const index = indexNFTs([
      { wallet: "w1", nfts: [shared] },
      { wallet: "w2", nfts: [copy] },
    ]);
    expect(index.size).toBe(1);
    expect(index.get("0xs:1").name).toBe("first");
  });
});

describe("buildPlaylist", () => {
  test("with no collections, shows every NFT in wallet order", () => {
    const playlist = buildPlaylist(walletNFTs);
    expect(names(playlist)).toEqual(["0xA#1", "0xA#2", "0xB#1", "0xC#7"]);
    expect(playlist.every((e) => e.collection === null)).toBe(true);
    expect(playlist[0].key).toBe("0xa:1");
  });

  test("ignores disabled collections", () => {
    const playlist = buildPlaylist(walletNFTs, [collection("x", ["0xa:1"], false)]);
    expect(names(playlist)).toEqual(["0xA#1", "0xA#2", "0xB#1", "0xC#7"]);
  });

  test("shows only the enabled collection's items, in the collection's order", () => {
    const playlist = buildPlaylist(walletNFTs, [collection("x", ["0xc:7", "0xa:1"])]);
    expect(names(playlist)).toEqual(["0xC#7", "0xA#1"]);
    expect(playlist[0].collection).toEqual({ id: "x", name: "Col x" });
  });

  test("plays enabled collections one after the other, in list order", () => {
    const playlist = buildPlaylist(walletNFTs, [
      collection("first", ["0xb:1"]),
      collection("off", ["0xa:2"], false),
      collection("second", ["0xa:1", "0xc:7"]),
    ]);
    expect(names(playlist)).toEqual(["0xB#1", "0xA#1", "0xC#7"]);
    expect(playlist.map((e) => e.collection.id)).toEqual(["first", "second", "second"]);
  });

  test("an NFT in two enabled collections appears once in each", () => {
    const playlist = buildPlaylist(walletNFTs, [
      collection("x", ["0xa:1", "0xb:1"]),
      collection("y", ["0xa:1"]),
    ]);
    expect(names(playlist)).toEqual(["0xA#1", "0xB#1", "0xA#1"]);
  });

  test("an NFT listed twice inside one collection appears once", () => {
    const playlist = buildPlaylist(walletNFTs, [collection("x", ["0xa:1", "0xa:1"])]);
    expect(names(playlist)).toEqual(["0xA#1"]);
  });

  test("combines NFTs from different wallets in one collection", () => {
    const playlist = buildPlaylist(walletNFTs, [collection("x", ["0xa:2", "0xc:7"])]);
    expect(names(playlist)).toEqual(["0xA#2", "0xC#7"]);
  });

  test("skips items that are no longer available", () => {
    const withFailed = [
      { wallet: "0xW1", nfts: [A1], failed: false },
      { wallet: "0xW2", nfts: [], failed: true },
    ];
    const playlist = buildPlaylist(withFailed, [collection("x", ["0xb:1", "0xa:1", "0xgone:9"])]);
    expect(names(playlist)).toEqual(["0xA#1"]);
  });

  test("returns an empty playlist when enabled collections have nothing available", () => {
    expect(buildPlaylist(walletNFTs, [collection("x", ["0xgone:1"])])).toEqual([]);
  });

  test("handles no wallets", () => {
    expect(buildPlaylist([])).toEqual([]);
    expect(buildPlaylist([], [collection("x", ["0xa:1"])])).toEqual([]);
  });
});

describe("orderSelection", () => {
  test("orders selected NFTs as they appear in the grid", () => {
    const selected = new Set(["0xc:7", "0xa:1"]);
    expect(orderSelection(selected, walletNFTs)).toEqual(["0xa:1", "0xc:7"]);
  });

  test("keeps selected keys that are currently unavailable, after the available ones", () => {
    const selected = new Set(["0xgone:2", "0xb:1", "0xgone:1"]);
    expect(orderSelection(selected, walletNFTs, ["0xgone:1", "0xb:1", "0xgone:2"])).toEqual([
      "0xb:1",
      "0xgone:1",
      "0xgone:2",
    ]);
  });

  test("drops previous items that were deselected", () => {
    expect(orderSelection(new Set(["0xa:1"]), walletNFTs, ["0xgone:1", "0xa:1"])).toEqual(["0xa:1"]);
  });

  test("lists an NFT owned by two wallets once", () => {
    const shared = [
      { wallet: "w1", nfts: [A1] },
      { wallet: "w2", nfts: [A1, B1] },
    ];
    expect(orderSelection(new Set(["0xa:1", "0xb:1"]), shared)).toEqual(["0xa:1", "0xb:1"]);
  });
});

describe("slidePosition", () => {
  test("counts across the whole playlist when no collection is enabled", () => {
    const playlist = buildPlaylist(walletNFTs);
    expect(slidePosition(playlist, 2)).toEqual({ collectionName: null, position: 3, total: 4 });
  });

  test("counts within each collection's block", () => {
    const playlist = buildPlaylist(walletNFTs, [
      collection("x", ["0xa:1", "0xa:2"]),
      collection("y", ["0xb:1", "0xc:7", "0xa:1"]),
    ]);
    expect(slidePosition(playlist, 0)).toEqual({ collectionName: "Col x", position: 1, total: 2 });
    expect(slidePosition(playlist, 1)).toEqual({ collectionName: "Col x", position: 2, total: 2 });
    expect(slidePosition(playlist, 2)).toEqual({ collectionName: "Col y", position: 1, total: 3 });
    expect(slidePosition(playlist, 4)).toEqual({ collectionName: "Col y", position: 3, total: 3 });
  });

  test("handles an index past the end", () => {
    expect(slidePosition([], 0)).toEqual({ collectionName: null, position: 0, total: 0 });
  });
});
