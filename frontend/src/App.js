import React, { useCallback, useEffect, useRef, useState } from "react";
import Slideshow from "./components/Slideshow";
import ControlPanel from "./components/ControlPanel";
import { GearIcon } from "./components/icons";
import { fetchWalletsAPI, removeWalletAPI } from "./services/api";

// Ethereum addresses are case-insensitive, so compare them lowercased.
const sameWallet = (a, b) => a.toLowerCase() === b.toLowerCase();

function App() {
  const [wallets, setWallets] = useState([]);
  const [settings, setSettings] = useState({ interval: 3000, background: "#ffffff" });
  const [panelOpen, setPanelOpen] = useState(false);
  const gearRef = useRef(null);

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
      <header className="flex h-16 shrink-0 items-center justify-between bg-chrome px-6 sm:px-16">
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
        <Slideshow wallets={wallets} interval={settings.interval} background={settings.background} />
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
        />
      )}
    </div>
  );
}

export default App;
