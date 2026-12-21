import { useContext, useMemo, useState } from "react";
import ArtworkImage from "./ArtworkImage";
import { PauseIcon, PlayIcon } from "./icons";
import { FullScreenContext } from "./FullScreenContext";
import { Button, focusRing, StatusLine } from "./ui";

const THUMBNAIL = { widths: [256, 512], defaultWidth: 256, sizes: "176px" };

/** The playlist as blocks, one per collection, each NFT once per block. */
function groupPlaylist(playlist) {
  const groups = new Map();
  for (const { key, nft, collection } of playlist) {
    const id = collection?.id ?? null;
    if (!groups.has(id)) groups.set(id, { id, name: collection?.name ?? null, nfts: new Map() });
    const { nfts } = groups.get(id);
    if (!nfts.has(key)) nfts.set(key, nft);
  }
  return [...groups.values()];
}

/**
 * Plays or pauses the slideshow, and lists the NFTs being played: choosing one shows
 * it on the display right away (and keeps it there while paused).
 */
function PlayTab({ playlist, loading, paused = false, onSetPaused, onShowNow }) {
  const fullScreen = useContext(FullScreenContext);
  const groups = useMemo(() => groupPlaylist(playlist), [playlist]);
  const [sent, setSent] = useState(null); // name of the NFT last sent to the display

  const choose = async (key, collectionId, name) => {
    setSent(null);
    if (await onShowNow(key, collectionId)) setSent(name);
  };

  if (playlist.length === 0) {
    return <StatusLine>{loading ? "Loading NFTs..." : "No NFTs are being played right now."}</StatusLine>;
  }

  return (
    <div>
      <div className="flex justify-center">
        <Button variant="primary" icon={paused ? PlayIcon : PauseIcon} onClick={() => onSetPaused(!paused)}>
          {paused ? "Play" : "Pause"}
        </Button>
      </div>
      <div aria-live="polite" className="mt-4">
        <StatusLine>
          {sent
            ? paused
              ? `“${sent}” is on the display. The show is paused.`
              : `“${sent}” sent to the display. The show continues from there.`
            : paused
              ? "Paused. Choose an NFT to show it."
              : "Choose an NFT to show it now."}
        </StatusLine>
      </div>
      <div className={`mt-5 px-1 py-1 ${fullScreen ? "" : "max-h-[50vh] overflow-y-auto"}`}>
        {groups.map(({ id, name, nfts }) => (
          <section key={id ?? "all"} aria-label={name ?? "All NFTs"} className="mb-6 last:mb-0">
            {name && <h3 className="mb-2 truncate text-lg font-medium">{name}</h3>}
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-3">
              {[...nfts].map(([key, nft]) => {
                const title = nft.name || "Untitled NFT";
                return (
                  <li key={key}>
                    <button
                      type="button"
                      aria-label={`Show ${title} now`}
                      onClick={() => choose(key, id, title)}
                      className={`block w-full overflow-hidden rounded-xl bg-black/25 text-left ring-2 ring-transparent transition hover:ring-white/40 active:ring-emerald-400 ${focusRing}`}
                    >
                      <ArtworkImage
                        nft={nft}
                        alt=""
                        sizing={THUMBNAIL}
                        loading="lazy"
                        dark
                        compact
                        className="aspect-square w-full object-contain"
                        placeholderClassName="aspect-square w-full rounded-none"
                      />
                      <span className="block truncate px-2 py-1.5 text-sm text-white/90">{title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

export default PlayTab;
