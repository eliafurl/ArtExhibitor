import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Slideshow from "./components/Slideshow";
import ControlPanel from "./components/ControlPanel";
import { GearIcon } from "./components/icons";
import { fetchWalletsAPI, removeWalletAPI } from "./services/api";
import { useWalletNFTs } from "./hooks/useWalletNFTs";
import { buildPlaylist } from "./utils/playlist";
import {
  createCollection,
  deleteCollection,
  renameCollection,
  setCollectionEnabled,
  updateCollection,
} from "./utils/collections";

// How long the header stays visible after the page loads, before auto-hiding.
export const HEADER_INTRO_MS = 3000;

// Ethereum addresses are case-insensitive, so compare them lowercased.
const sameWallet = (a, b) => a.toLowerCase() === b.toLowerCase();

function App() {
  const [wallets, setWallets] = useState([]);
  const [settings, setSettings] = useState({ interval: 3000, background: "#ffffff" });
  const [panelOpen, setPanelOpen] = useState(false);
  const [intro, setIntro] = useState(true);
  const gearRef = useRef(null);

  // NFT data is loaded once here and shared by the slideshow and the Control Panel.
  const { walletNFTs, loading: nftsLoading, error: nftsError } = useWalletNFTs(wallets);
  // Collections live in memory for now; they'll be stored by the backend later.
  const [collections, setCollections] = useState([]);
  // With no collection enabled, every NFT is shown.
  const playlist = useMemo(() => buildPlaylist(walletNFTs, collections), [walletNFTs, collections]);
  const collectionsEnabled = collections.some((c) => c.enabled);


  // Show the header briefly on load so it's clear where the settings are.
  useEffect(() => {
    const timer = setTimeout(() => setIntro(false), HEADER_INTRO_MS);
    return () => clearTimeout(timer);
  }, []);

  // Keep the header visible while it's needed; otherwise it shows only on hover.
  const headerPinned = intro || panelOpen || wallets.length === 0;

  const closePanel = useCallback(() => {
    setPanelOpen(false);
    gearRef.current?.focus(); // Return focus to the button that opened the panel
  }, []);

  // Load the wallets the backend is already tracking.
  useEffect(() => {
    let cancelled = false;
    fetchWalletsAPI()
      .then((tracked) => {
        if (cancelled || !Array.isArray(tracked)) return;
        // Merge, so wallets added before the request finished aren't lost.
        setWallets((prev) => [
          ...tracked,
          ...prev.filter((w) => !tracked.some((t) => sameWallet(t, w))),
        ]);
      })
      .catch(() => {
        // Backend unreachable: start with an empty list. Error already logged.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Returns false if the wallet is already in the list.
  const addWallet = (wallet) => {
    if (wallets.some((w) => sameWallet(w, wallet))) {
      return false;
    }
    setWallets((prev) => [...prev, wallet]);
    return true;
  };

  const removeWallet = async (wallet) => {
    const index = wallets.indexOf(wallet);
    setWallets((prev) => prev.filter((w) => w !== wallet)); // Optimistic update

    try {
      await removeWalletAPI(wallet);
    } catch (error) {
      // 404: the backend isn't tracking it (e.g. its NFT fetch failed), so it's already gone.
      if (error.response?.status === 404) return;

      alert("Error removing wallet. Restoring it.");
      setWallets((prev) => {
        if (prev.includes(wallet)) return prev;
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, wallet);
        return next;
      });
    }
  };

  const updateSettings = (newSettings) => {
    setSettings((prev) => ({ ...prev, ...newSettings }));
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* The header overlays the slideshow and fades out when not needed. On devices
          with a mouse it reappears while hovered (or focused from the keyboard);
          touch devices can't hover, so there it always stays visible. */}
      <header
        data-autohide={!headerPinned}
        className={`fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between bg-chrome px-6 transition-opacity duration-300 sm:px-16 ${
          headerPinned ? "opacity-100" : "[@media(hover:hover)]:opacity-0 hover:opacity-100 focus-within:opacity-100"
        }`}
      >
        <h1 className="text-xl font-bold text-white">Art Exhibitor</h1>
        <button
          ref={gearRef}
          type="button"
          onClick={() => setPanelOpen(true)}
          aria-label="Open control panel"
          aria-haspopup="dialog"
          aria-expanded={panelOpen}
          className="rounded-full p-1 text-neutral-700 transition hover:text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neutral-700"
        >
          <GearIcon className="h-9 w-9" />
        </button>
      </header>

      <main className="flex flex-1 flex-col">
        <Slideshow
          items={playlist}
          loading={nftsLoading}
          error={nftsError}
          interval={settings.interval}
          background={settings.background}
          emptyMessage={
            collectionsEnabled
              ? "The enabled collections have no NFTs available right now."
              : undefined
          }
        />
      </main>

      {panelOpen && (
        <ControlPanel
          onAddWallet={addWallet}
          onRemoveWallet={removeWallet}
          onUpdateSettings={updateSettings}
          onClose={closePanel}
          wallets={wallets}
          interval={settings.interval}
          background={settings.background}
          collections={collections}
          walletNFTs={walletNFTs}
          nftsLoading={nftsLoading}
          onCreateCollection={(data) => setCollections((prev) => createCollection(prev, data)[0])}
          onUpdateCollection={(id, data) => setCollections((prev) => updateCollection(prev, id, data))}
          onRenameCollection={(id, name) => setCollections((prev) => renameCollection(prev, id, name))}
          onToggleCollection={(id, enabled) => setCollections((prev) => setCollectionEnabled(prev, id, enabled))}
          onDeleteCollection={(id) => setCollections((prev) => deleteCollection(prev, id))}
        />
      )}
    </div>
  );
}

export default App;
