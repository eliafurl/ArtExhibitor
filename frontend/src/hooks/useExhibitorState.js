import { useCallback, useEffect, useRef, useState } from "react";
import {
  addWalletAPI,
  createCollectionAPI,
  deleteCollectionAPI,
  errorMessage,
  fetchStateAPI,
  refreshNFTsAPI,
  removeWalletAPI,
  showNowAPI,
  subscribeToChanges,
  updateCollectionAPI,
  updateSettingsAPI,
} from "../services/api";
import {
  createCollection as createCollectionLocal,
  deleteCollection as deleteCollectionLocal,
  renameCollection as renameCollectionLocal,
  setCollectionEnabled,
  updateCollection as updateCollectionLocal,
} from "../utils/collections";
import { ALL_DETAILS, DEFAULT_SIZE } from "../utils/details";

export const DEFAULT_SETTINGS = {
  interval: 3000,
  background: "#ffffff",
  details: ALL_DETAILS,
  panelSize: DEFAULT_SIZE,
  textSize: DEFAULT_SIZE,
  paused: false,
  showPosition: true,
  videos: true,
};
// Typing an interval or dragging the color picker saves once the user pauses.
export const SETTINGS_SAVE_DELAY_MS = 500;
// Changes made on another device (e.g. a phone) are announced by the backend. This check
// is the fallback for when that connection is down.
export const SYNC_INTERVAL_MS = 15000;

// Ethereum addresses are case-insensitive, so compare them lowercased.
const sameWallet = (a, b) => a.toLowerCase() === b.toLowerCase();

const replaceById = (list, item) => list.map((c) => (c.id === item.id ? item : c));

// Server data is plain JSON, so comparing serializations is enough. Keeping the old
// object when nothing changed avoids restarting the slideshow on every check.
const keepIfSame = (next) => (prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next);

/**
 * The user's setup (wallets, display settings, collections), saved on the backend.
 *
 * Every change shows immediately and is saved in the background. If saving fails,
 * only that change is undone and `notice` explains why.
 */
export function useExhibitorState() {
  const [wallets, setWallets] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [collections, setCollections] = useState([]);
  const [notice, setNotice] = useState(null);
  // The latest request to jump to an NFT: { id, key, collection }, or null.
  const [jump, setJump] = useState(null);
  // Changes when the backend finds that a wallet's NFTs changed.
  const [nftsVersion, setNftsVersion] = useState(null);

  // Settings are saved with a short delay; these track what is saved and pending.
  const savedSettings = useRef(DEFAULT_SETTINGS); // last values the backend confirmed
  const pendingSettings = useRef({});
  const saveTimer = useRef(null);

  // Saves to the same thing (one collection, the settings, the wallets) are sent one after
  // another, so the server applies them in the order they were made.
  const queues = useRef(new Map());
  const enqueue = useCallback((key, send) => {
    const run = (queues.current.get(key) || Promise.resolve()).then(send);
    const tail = run.catch(() => {});
    queues.current.set(key, tail);
    tail.then(() => {
      if (queues.current.get(key) === tail) queues.current.delete(key);
    });
    return run;
  }, []);

  // Bumped on every local change, so a check that started before it is ignored.
  const localVersion = useRef(0);
  const touch = () => {
    localVersion.current += 1;
  };

  // Every failed save is reported here, right after its change was undone locally;
  // count the undo as a local change too.
  const report = useCallback((what, error) => {
    localVersion.current += 1;
    setNotice(`${what}: ${errorMessage(error)}`);
  }, []);
  const dismissNotice = useCallback(() => setNotice(null), []);

  // Requests made before this page opened are old news: the first id seen is only noted.
  const lastJumpId = useRef(undefined);
  const noteJump = useCallback((request) => {
    const id = request?.id ?? null;
    const isNew = lastJumpId.current !== undefined && id !== null && id !== lastJumpId.current;
    lastJumpId.current = id;
    if (isNew) setJump(request);
  }, []);

  // ---- load ----------------------------------------------------------------------

  useEffect(() => {
    let cancelled = false;
    fetchStateAPI()
      .then((state) => {
        if (cancelled || !state) return;
        if (lastJumpId.current === undefined) noteJump(state.showNow);
        setNftsVersion(state.nftsVersion ?? null);
        const tracked = Array.isArray(state.wallets) ? state.wallets : [];
        // Merge, so wallets added before the request finished aren't lost.
        setWallets((prev) => [...tracked, ...prev.filter((w) => !tracked.some((t) => sameWallet(t, w)))]);
        if (state.settings) {
          setSettings((prev) => ({ ...prev, ...state.settings }));
          savedSettings.current = { ...savedSettings.current, ...state.settings };
        }
        if (Array.isArray(state.collections)) setCollections(state.collections);
      })
      .catch((error) => {
        if (!cancelled) report("Couldn't load your saved setup", error);
      });
    return () => {
      cancelled = true;
    };
  }, [report, noteJump]);

  // ---- sync with other devices -----------------------------------------------------

  // The backend holds the truth; adopt it unless this device has unsaved changes.
  const syncCount = useRef(0);
  const lastApplied = useRef(0);
  const sync = useCallback(() => {
    const startedAt = localVersion.current;
    syncCount.current += 1;
    const number = syncCount.current;
    return fetchStateAPI()
      .then((state) => {
        // Answers can arrive out of order; never replace a newer one with an older one.
        if (!state || number < lastApplied.current) return;
        lastApplied.current = number;
        noteJump(state.showNow);
        setNftsVersion(state.nftsVersion ?? null);
        const busy =
          localVersion.current !== startedAt || queues.current.size > 0 || saveTimer.current !== null;
        if (busy) return; // the next check will catch up
        if (Array.isArray(state.wallets)) setWallets(keepIfSame(state.wallets));
        if (state.settings) {
          savedSettings.current = { ...savedSettings.current, ...state.settings };
          setSettings((prev) => keepIfSame({ ...prev, ...state.settings })(prev));
        }
        if (Array.isArray(state.collections)) setCollections(keepIfSame(state.collections));
      })
      .catch(() => {
        // Offline for a moment: keep showing what we have. Already logged.
      });
  }, [noteJump]);

  useEffect(() => {
    const syncIfVisible = () => {
      if (document.visibilityState !== "hidden") sync();
    };
    const unsubscribe = subscribeToChanges(syncIfVisible);
    const timer = setInterval(syncIfVisible, SYNC_INTERVAL_MS);
    // Catch up straight away when the page becomes visible again.
    const onVisible = () => {
      if (document.visibilityState === "visible") sync();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsubscribe();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sync]);

  // ---- show an NFT now -------------------------------------------------------------

  /** Asks every display to jump to an NFT; they hear about it from the backend. */
  const showNow = (key, collectionId) =>
    showNowAPI(key, collectionId).then(
      () => {
        sync();
        return true;
      },
      (error) => {
        report("Couldn't show the NFT", error);
        return false;
      }
    );

  // ---- wallets -------------------------------------------------------------------

  /** Returns false (synchronously) if the wallet is already in the list. */
  const addWallet = (wallet) => {
    if (wallets.some((w) => sameWallet(w, wallet))) return false;
    touch();
    setWallets((prev) => [...prev, wallet]);
    enqueue("wallets", () => addWalletAPI(wallet)).catch((error) => {
      setWallets((prev) => prev.filter((w) => w !== wallet));
      report(`Couldn't add ${wallet}`, error);
    });
    return true;
  };

  const removeWallet = async (wallet) => {
    const index = wallets.indexOf(wallet);
    touch();
    setWallets((prev) => prev.filter((w) => w !== wallet));
    try {
      await enqueue("wallets", () => removeWalletAPI(wallet));
    } catch (error) {
      // 404: the backend isn't tracking it (e.g. its NFT fetch failed), so it's already gone.
      if (error.response?.status === 404) return;
      setWallets((prev) => {
        if (prev.includes(wallet)) return prev;
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, wallet);
        return next;
      });
      report(`Couldn't remove ${wallet}`, error);
    }
  };

  /** Fetches the NFT lists again. Resolves to whether every wallet could be refreshed. */
  const refreshNFTs = async () => {
    try {
      const { failed } = await refreshNFTsAPI();
      await sync();
      if (failed.length === 0) return true;
      setNotice(`Couldn't refresh the NFTs of ${failed.join(", ")}`);
    } catch (error) {
      report("Couldn't refresh the NFTs", error);
    }
    return false;
  };

  // ---- settings (debounced) ------------------------------------------------------


  const flushSettings = useCallback(() => {
    saveTimer.current = null;
    const changes = pendingSettings.current;
    pendingSettings.current = {};
    if (Object.keys(changes).length === 0) return;
    enqueue("settings", () => updateSettingsAPI(changes))
      .then((saved) => {
        savedSettings.current = { ...savedSettings.current, ...saved };
      })
      .catch((error) => {
        // Undo only the keys this save covered, unless they've been changed again since.
        setSettings((prev) => {
          const next = { ...prev };
          for (const key of Object.keys(changes)) {
            if (!(key in pendingSettings.current)) next[key] = savedSettings.current[key];
          }
          return next;
        });
        report("Couldn't save the display settings", error);
      });
  }, [enqueue, report]);

  const updateSettings = (changes) => {
    touch();
    setSettings((prev) => ({ ...prev, ...changes }));
    pendingSettings.current = { ...pendingSettings.current, ...changes };
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flushSettings, SETTINGS_SAVE_DELAY_MS);
  };

  /** Pauses or resumes the slideshow, saved straight away so the display follows at once. */
  const setPaused = (paused) => {
    updateSettings({ paused: Boolean(paused) });
    clearTimeout(saveTimer.current);
    flushSettings();
  };

  // Don't drop a pending save when the app unmounts.
  useEffect(
    () => () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        flushSettings();
      }
    },
    [flushSettings]
  );

  // ---- collections ---------------------------------------------------------------

  // A successful save leaves local state alone: the backend normalizes collections the
  // same way, and applying its (possibly older) response could undo a newer change.

  /** Saves a change to one collection; on failure restores `previous`. */
  const saveCollection = (request, previous, what) =>
    request.catch((error) => {
      setCollections((prev) => replaceById(prev, previous));
      report(what, error);
    });

  const createCollection = (data) => {
    const [next, created] = createCollectionLocal(collections, data);
    touch();
    setCollections(next);
    enqueue(created.id, () => createCollectionAPI(created)).catch((error) => {
      setCollections((prev) => prev.filter((c) => c.id !== created.id));
      report(`Couldn't create “${created.name}”`, error);
    });
  };

  const updateCollection = (id, data) => {
    const previous = collections.find((c) => c.id === id);
    const next = updateCollectionLocal(collections, id, data);
    const updated = next.find((c) => c.id === id);
    if (!previous || !updated) return;
    touch();
    setCollections(next);
    saveCollection(
      enqueue(id, () => updateCollectionAPI(id, { name: updated.name, items: updated.items })),
      previous,
      `Couldn't save “${updated.name}”`
    );
  };

  const renameCollection = (id, name) => {
    const previous = collections.find((c) => c.id === id);
    const next = renameCollectionLocal(collections, id, name);
    const updated = next.find((c) => c.id === id);
    if (!previous || !updated || updated.name === previous.name) return;
    touch();
    setCollections(next);
    saveCollection(enqueue(id, () => updateCollectionAPI(id, { name: updated.name })), previous, `Couldn't rename “${previous.name}”`);
  };

  const toggleCollection = (id, enabled) => {
    const previous = collections.find((c) => c.id === id);
    const next = setCollectionEnabled(collections, id, enabled);
    const updated = next.find((c) => c.id === id);
    if (!previous || !updated || updated.enabled === previous.enabled) return;
    touch();
    setCollections(next);
    saveCollection(
      enqueue(id, () => updateCollectionAPI(id, { enabled: updated.enabled })),
      previous,
      `Couldn't ${updated.enabled ? "enable" : "disable"} “${previous.name}”`
    );
  };

  const deleteCollection = (id) => {
    const index = collections.findIndex((c) => c.id === id);
    if (index < 0) return;
    const previous = collections[index];
    touch();
    setCollections(deleteCollectionLocal(collections, id));
    enqueue(id, () => deleteCollectionAPI(id)).catch((error) => {
      // Already gone on the server: nothing to undo.
      if (error.response?.status === 404) return;
      setCollections((prev) => {
        if (prev.some((c) => c.id === id)) return prev;
        const restored = [...prev];
        restored.splice(Math.min(index, restored.length), 0, previous);
        return restored;
      });
      report(`Couldn't delete “${previous.name}”`, error);
    });
  };

  return {
    sync,
    wallets,
    settings,
    collections,
    nftsVersion,
    refreshNFTs,
    jump,
    showNow,
    notice,
    dismissNotice,
    addWallet,
    removeWallet,
    updateSettings,
    setPaused,
    createCollection,
    updateCollection,
    renameCollection,
    toggleCollection,
    deleteCollection,
  };
}
