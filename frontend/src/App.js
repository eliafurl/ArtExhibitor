import React, { useEffect, useState } from "react";
import Slideshow from "./components/Slideshow";
import ControlPanel from "./components/ControlPanel";
import { fetchWalletsAPI, removeWalletAPI } from "./services/api";

// Ethereum addresses are case-insensitive, so compare them lowercased.
const sameWallet = (a, b) => a.toLowerCase() === b.toLowerCase();

function App() {
  const [wallets, setWallets] = useState([]);
  const [settings, setSettings] = useState({ interval: 3000 });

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
    <div>
      <header>
        <h1>Art Exhibitor</h1>
      </header>
      <ControlPanel
        onAddWallet={addWallet}
        onRemoveWallet={removeWallet}
        onUpdateSettings={updateSettings}
        wallets={wallets}
      />
      <Slideshow wallets={wallets} interval={settings.interval} />
    </div>
  );
}

export default App;
