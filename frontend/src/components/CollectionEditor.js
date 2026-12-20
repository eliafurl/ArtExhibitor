import React, { useMemo, useRef, useState } from "react";
import { MAX_NAME_LENGTH } from "../utils/collections";
import { indexNFTs, nftKey } from "../utils/playlist";
import ArtworkImage from "./ArtworkImage";
import OrderList from "./OrderList";
import { Button, ChoicePills, focusRing, textField } from "./ui";

const THUMBNAIL = { widths: [256, 512], defaultWidth: 256, sizes: "176px" };

const VIEWS = [
  { value: "choose", label: "Choose" },
  { value: "order", label: "Order" },
];

/**
 * Edits a collection in two views: "Choose" picks its NFTs from a grid of every
 * wallet's NFTs, grouped by wallet, and "Order" sets the order they play in.
 * Selection is by NFT identity, so an NFT owned by two wallets shows as selected
 * in both groups.
 */
function CollectionEditor({ initialName, initialItems = [], isNew, walletNFTs, loading, onSave, onCancel }) {
  const [name, setName] = useState(initialName);
  // In playing order: a Set keeps insertion order, so newly chosen NFTs go last.
  const [selected, setSelected] = useState(() => new Set(initialItems));
  const [view, setView] = useState("choose");
  const scrollRef = useRef(null);

  // Items already in the collection that no wallet currently holds.
  const available = useMemo(() => indexNFTs(walletNFTs), [walletNFTs]);
  const unavailable = initialItems.filter((key) => selected.has(key) && !available.has(key));

  const toggle = (key) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const setMany = (keys, on) =>
    setSelected((prev) => {
      const next = new Set(prev);
      keys.forEach((key) => (on ? next.add(key) : next.delete(key)));
      return next;
    });

  const handleSave = (e) => {
    e.preventDefault();
    if (selected.size === 0) return;
    onSave({ name, items: [...selected] });
  };

  return (
    <form onSubmit={handleSave} aria-label={isNew ? "New collection" : `Edit ${initialName}`} className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
        <span className="flex max-w-full items-center gap-3">
          <label htmlFor="collection-name" className="text-lg">
            Name
          </label>
          <input
            id="collection-name"
            type="text"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => setName(e.target.value)}
            className={`w-72 min-w-0 ${textField}`}
          />
        </span>
        <ChoicePills name="collection-view" label="View" options={VIEWS} value={view} onChange={setView} />
      </div>

      {/* Keyed by view, so each one opens scrolled to the top. */}
      <div
        key={view}
        ref={scrollRef}
        className={`mt-5 min-h-0 flex-1 overflow-y-auto rounded-2xl bg-white/5 ${view === "order" ? "px-2 py-2 sm:px-4" : "px-4 pb-4"}`}
      >
        {view === "order" ? (
          <OrderList
            items={[...selected]}
            available={available}
            loading={loading}
            scrollRef={scrollRef}
            onReorder={(items) => setSelected(new Set(items))}
          />
        ) : loading && walletNFTs.length === 0 ? (
          <p className="py-10 text-center text-white/70">Loading NFTs...</p>
        ) : walletNFTs.length === 0 ? (
          <p className="py-10 text-center text-white/70">Add a wallet in the Wallets tab to pick NFTs.</p>
        ) : (
          walletNFTs.map((group) => (
            <WalletGroup
              key={group.wallet}
              group={group}
              selected={selected}
              onToggle={toggle}
              onSetMany={setMany}
            />
          ))
        )}

        {view === "choose" && unavailable.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            <span>
              {unavailable.length} NFT{unavailable.length === 1 ? " is" : "s are"} no longer in your wallets. Kept in
              the collection, they'll show again if they come back.
            </span>
            <button
              type="button"
              onClick={() => setMany(unavailable, false)}
              className={`rounded-full border border-amber-100/60 px-4 py-0.5 transition hover:bg-amber-100/10 ${focusRing}`}
            >
              Remove them
            </button>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm tabular-nums text-white/70" aria-live="polite">
          {selected.size} selected
        </span>
        <span className="flex gap-3">
          <Button onClick={onCancel}>Cancel</Button>
          <Button
            type="submit"
            variant="primary"
            disabled={selected.size === 0}
            title={selected.size === 0 ? "Select at least one NFT" : undefined}
          >
            {isNew ? "Create" : "Save"}
          </Button>
        </span>
      </div>
    </form>
  );
}

function WalletGroup({ group, selected, onToggle, onSetMany }) {
  const { wallet, nfts, failed } = group;
  const keys = nfts.map(nftKey);
  const count = keys.filter((k) => selected.has(k)).length;
  const allSelected = keys.length > 0 && count === keys.length;

  return (
    <section aria-label={`NFTs in ${wallet}`} className="pt-1">
      {/* Sticky so the wallet stays visible while scrolling its NFTs. */}
      <header className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 bg-[#4f4f4f] px-4 py-2.5">
        <span className="min-w-0 truncate font-mono text-sm text-white/90" title={wallet}>
          {wallet}
        </span>
        <span className="flex shrink-0 items-center gap-3 text-sm">
          <span className="tabular-nums text-white/60">
            {count} / {keys.length}
          </span>
          {keys.length > 0 && (
            <button
              type="button"
              onClick={() => onSetMany(keys, !allSelected)}
              className={`rounded-full border border-white/40 px-4 py-0.5 transition hover:bg-white/10 ${focusRing}`}
            >
              {allSelected ? "Clear" : "Select all"}
            </button>
          )}
        </span>
      </header>

      {failed ? (
        <p className="py-4 text-sm text-red-300">Couldn't load the NFTs of this wallet.</p>
      ) : nfts.length === 0 ? (
        <p className="py-4 text-sm text-white/60">This wallet has no NFTs.</p>
      ) : (
        // Smaller tiles on narrow screens: 2–3 per row on a phone instead of one.
        <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]">
          {nfts.map((nft, i) => {
            const key = keys[i];
            return (
              <li key={`${key}:${i}`}>
                <NFTTile nft={nft} selected={selected.has(key)} onToggle={() => onToggle(key)} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function NFTTile({ nft, selected, onToggle }) {
  const title = nft.name || "Untitled NFT";
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={title}
      onClick={onToggle}
      className={`group relative block w-full overflow-hidden rounded-xl bg-black/25 text-left ring-2 transition ${
        selected ? "ring-emerald-400" : "ring-transparent hover:ring-white/40"
      } ${focusRing}`}
    >
      {/* Whole artwork, letterboxed in a square tile (never cropped). */}
      <ArtworkImage
        nft={nft}
        alt=""
        sizing={THUMBNAIL}
        loading="lazy"
        dark
        compact
        className={`aspect-square w-full object-contain transition ${selected ? "" : "opacity-80 group-hover:opacity-100"}`}
        placeholderClassName="aspect-square w-full rounded-none"
      />
      <span className="block truncate px-2 py-1.5 text-sm text-white/90">{title}</span>
      <SelectionBadge selected={selected} />
    </button>
  );
}

/** Check badge in the tile's corner: filled when selected, an empty ring when not. */
function SelectionBadge({ selected }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 shadow ${
        selected ? "border-emerald-400 bg-emerald-400 text-panel" : "border-white/80 bg-black/30"
      }`}
    >
      {selected && (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3"
          strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      )}
    </span>
  );
}

export default CollectionEditor;
