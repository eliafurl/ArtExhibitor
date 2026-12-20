import { act, renderHook, waitFor } from "@testing-library/react";
import { SETTINGS_SAVE_DELAY_MS, SYNC_INTERVAL_MS, useExhibitorState } from "./useExhibitorState";
import {
  addWalletAPI,
  createCollectionAPI,
  deleteCollectionAPI,
  fetchStateAPI,
  removeWalletAPI,
  showNowAPI,
  subscribeToChanges,
  updateCollectionAPI,
  updateSettingsAPI,
} from "../services/api";
import { ALL_DETAILS } from "../utils/details";

jest.mock("../services/api", () => ({
  errorMessage: jest.requireActual("../services/api").errorMessage,
  fetchStateAPI: jest.fn(),
  subscribeToChanges: jest.fn(),
  addWalletAPI: jest.fn(),
  removeWalletAPI: jest.fn(),
  showNowAPI: jest.fn(),
  updateSettingsAPI: jest.fn(),
  createCollectionAPI: jest.fn(),
  updateCollectionAPI: jest.fn(),
  deleteCollectionAPI: jest.fn(),
}));

const MEDIUM = { panelSize: "medium", textSize: "medium", paused: false, showPosition: true, videos: true };

const serverError = (message) => ({ response: { status: 400, data: { error: message } } });

// A promise the test resolves or rejects when it chooses.
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const night = { id: "col-night", name: "Night", enabled: true, items: ["0xa:1"] };
const day = { id: "col-day", name: "Day", enabled: false, items: ["0xb:2"] };

const setup = async (saved = {}) => {
  fetchStateAPI.mockResolvedValue({
    wallets: ["0xW1"],
    settings: { interval: 5000, background: "#000000" },
    collections: [night, day],
    ...saved,
  });
  const hook = renderHook(() => useExhibitorState());
  await waitFor(() => expect(hook.result.current.collections).toHaveLength(2));
  return hook;
};

beforeEach(() => {
  jest.clearAllMocks();
  subscribeToChanges.mockReturnValue(() => {});
  addWalletAPI.mockImplementation((address) => Promise.resolve({ address }));
  removeWalletAPI.mockResolvedValue({ status: 204 });
  updateSettingsAPI.mockImplementation((changes) => Promise.resolve(changes));
  createCollectionAPI.mockImplementation((c) => Promise.resolve(c));
  updateCollectionAPI.mockResolvedValue({});
  deleteCollectionAPI.mockResolvedValue({ status: 204 });
});

describe("loading", () => {
  test("loads wallets, settings and collections", async () => {
    const { result } = await setup();
    expect(result.current.wallets).toEqual(["0xW1"]);
    expect(result.current.settings).toEqual({ interval: 5000, background: "#000000", details: ALL_DETAILS, ...MEDIUM });
    expect(result.current.collections).toEqual([night, day]);
    expect(result.current.notice).toBeNull();
  });

  test("explains when the saved setup can't be loaded", async () => {
    fetchStateAPI.mockRejectedValue({ request: {} });
    const { result } = renderHook(() => useExhibitorState());

    await waitFor(() =>
      expect(result.current.notice).toBe("Couldn't load your saved setup: The server can't be reached")
    );
    expect(result.current.settings).toEqual({ interval: 3000, background: "#ffffff", details: ALL_DETAILS, ...MEDIUM });
  });
});

describe("wallets", () => {
  test("adds a wallet through the API", async () => {
    const { result } = await setup();
    let added;
    act(() => {
      added = result.current.addWallet("0xW2");
    });
    expect(added).toBe(true);
    expect(result.current.wallets).toEqual(["0xW1", "0xW2"]);
    await waitFor(() => expect(addWalletAPI).toHaveBeenCalledWith("0xW2"));
  });

  test("refuses duplicates in any capitalization", async () => {
    const { result } = await setup();
    let added;
    act(() => {
      added = result.current.addWallet("0xw1");
    });
    expect(added).toBe(false);
    expect(addWalletAPI).not.toHaveBeenCalled();
  });

  test("takes a wallet back out when the backend can't add it", async () => {
    addWalletAPI.mockRejectedValue({ response: { status: 502, data: { error: "OpenSea is down" } } });
    const { result } = await setup();
    act(() => {
      result.current.addWallet("0xW2");
    });

    await waitFor(() => expect(result.current.wallets).toEqual(["0xW1"]));
    expect(result.current.notice).toBe("Couldn't add 0xW2: OpenSea is down");
  });

  test("puts a wallet back when removing it fails", async () => {
    removeWalletAPI.mockRejectedValue({ response: { status: 500, data: { error: "Disk full" } } });
    const { result } = await setup({ wallets: ["0xA", "0xB", "0xC"] });
    await act(() => result.current.removeWallet("0xB"));

    expect(result.current.wallets).toEqual(["0xA", "0xB", "0xC"]);
    expect(result.current.notice).toBe("Couldn't remove 0xB: Disk full");
  });
});

describe("pausing", () => {
  test("is saved straight away, and undone if saving fails", async () => {
    jest.useFakeTimers();
    try {
      const { result } = await setup();
      act(() => result.current.setPaused(true));
      expect(result.current.settings.paused).toBe(true);
      await act(async () => {}); // saves are queued, so sent a moment later, not after the delay
      expect(updateSettingsAPI).toHaveBeenCalledWith({ paused: true });

      updateSettingsAPI.mockRejectedValue(serverError("down"));
      act(() => result.current.setPaused(false));
      await act(async () => {});
      expect(result.current.settings.paused).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("settings", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test("saves once the user pauses, merging quick changes", async () => {
    const { result } = await setup();
    act(() => result.current.updateSettings({ interval: 6000 }));
    act(() => result.current.updateSettings({ background: "#111111" }));
    act(() => result.current.updateSettings({ interval: 7000 }));

    expect(result.current.settings).toEqual({ interval: 7000, background: "#111111", details: ALL_DETAILS, ...MEDIUM });
    expect(updateSettingsAPI).not.toHaveBeenCalled();

    await act(async () => jest.advanceTimersByTime(SETTINGS_SAVE_DELAY_MS));
    expect(updateSettingsAPI).toHaveBeenCalledTimes(1);
    expect(updateSettingsAPI).toHaveBeenCalledWith({ interval: 7000, background: "#111111" });
  });

  test("goes back to the saved values when saving fails", async () => {
    updateSettingsAPI.mockRejectedValue(serverError("interval must be between 1000 and 3600000 ms"));
    const { result } = await setup();
    act(() => result.current.updateSettings({ interval: 999999999 }));

    await act(async () => jest.advanceTimersByTime(SETTINGS_SAVE_DELAY_MS));
    expect(result.current.settings.interval).toBe(5000); // the value loaded from the backend
    expect(result.current.notice).toBe(
      "Couldn't save the display settings: interval must be between 1000 and 3600000 ms"
    );
  });

  test("a failed save doesn't undo a newer change still waiting to be saved", async () => {
    const save = deferred();
    updateSettingsAPI.mockReturnValueOnce(save.promise);
    const { result } = await setup();
    act(() => result.current.updateSettings({ background: "#222222" }));
    await act(async () => jest.advanceTimersByTime(SETTINGS_SAVE_DELAY_MS));

    act(() => result.current.updateSettings({ background: "#333333" }));
    await act(async () => save.reject(serverError("nope")));

    expect(result.current.settings.background).toBe("#333333");
  });
});

describe("collections", () => {
  test("creates a collection and saves it", async () => {
    const { result } = await setup();
    act(() => result.current.createCollection({ name: "Dawn", items: ["0xc:3"] }));

    const created = result.current.collections[2];
    expect(created).toMatchObject({ name: "Dawn", enabled: false, items: ["0xc:3"] });
    await waitFor(() => expect(createCollectionAPI).toHaveBeenCalledWith(created));
  });

  test("removes a collection the backend refused to create", async () => {
    createCollectionAPI.mockRejectedValue(serverError("Invalid NFT key"));
    const { result } = await setup();
    act(() => result.current.createCollection({ name: "Dawn", items: ["0xc:3"] }));

    await waitFor(() => expect(result.current.collections).toHaveLength(2));
    expect(result.current.notice).toBe("Couldn't create “Dawn”: Invalid NFT key");
  });

  test("changes to a new collection wait until it has been created", async () => {
    const create = deferred();
    createCollectionAPI.mockReturnValue(create.promise);
    const { result } = await setup();
    act(() => result.current.createCollection({ name: "Dawn", items: ["0xc:3"] }));
    const { id } = result.current.collections[2];

    act(() => result.current.toggleCollection(id, true));
    expect(result.current.collections[2].enabled).toBe(true);
    expect(updateCollectionAPI).not.toHaveBeenCalled();

    // The create's (older) response doesn't undo the toggle.
    await act(async () => create.resolve({ id, name: "Dawn", enabled: false, items: ["0xc:3"] }));
    expect(updateCollectionAPI).toHaveBeenCalledWith(id, { enabled: true });
    expect(result.current.collections[2].enabled).toBe(true);
  });

  test("saves renames, selections and toggles", async () => {
    const { result } = await setup();
    act(() => result.current.renameCollection("col-day", "  Daylight "));
    act(() => result.current.updateCollection("col-day", { name: "Daylight", items: ["0xb:2", "0xa:1"] }));
    act(() => result.current.toggleCollection("col-day", true));

    await waitFor(() => expect(updateCollectionAPI).toHaveBeenCalledTimes(3));
    expect(updateCollectionAPI.mock.calls).toEqual([
      ["col-day", { name: "Daylight" }],
      ["col-day", { name: "Daylight", items: ["0xb:2", "0xa:1"] }],
      ["col-day", { enabled: true }],
    ]);
  });

  test("does nothing for changes that change nothing", async () => {
    const { result } = await setup();
    act(() => result.current.renameCollection("col-day", "Day"));
    act(() => result.current.toggleCollection("col-night", true));
    act(() => result.current.toggleCollection("missing", true));
    expect(updateCollectionAPI).not.toHaveBeenCalled();
  });

  test("restores a collection when saving a change fails", async () => {
    updateCollectionAPI.mockRejectedValue(serverError("name must be a non-empty string"));
    const { result } = await setup();
    act(() => result.current.toggleCollection("col-night", false));
    expect(result.current.collections[0].enabled).toBe(false);

    await waitFor(() => expect(result.current.collections[0].enabled).toBe(true));
    expect(result.current.notice).toBe("Couldn't disable “Night”: name must be a non-empty string");
  });

  test("puts a collection back in place when deleting it fails", async () => {
    deleteCollectionAPI.mockRejectedValue({ request: {} });
    const { result } = await setup();
    act(() => result.current.deleteCollection("col-night"));
    expect(result.current.collections).toEqual([day]);

    await waitFor(() => expect(result.current.collections).toEqual([night, day]));
    expect(result.current.notice).toBe("Couldn't delete “Night”: The server can't be reached");
  });

  test("a collection already deleted on the backend stays deleted", async () => {
    deleteCollectionAPI.mockRejectedValue({ response: { status: 404 } });
    const { result } = await setup();
    act(() => result.current.deleteCollection("col-night"));

    await waitFor(() => expect(deleteCollectionAPI).toHaveBeenCalled());
    await act(async () => {});
    expect(result.current.collections).toEqual([day]);
    expect(result.current.notice).toBeNull();
  });

  test("the notice can be dismissed", async () => {
    deleteCollectionAPI.mockRejectedValue({ request: {} });
    const { result } = await setup();
    act(() => result.current.deleteCollection("col-night"));
    await waitFor(() => expect(result.current.notice).not.toBeNull());

    act(() => result.current.dismissNotice());
    expect(result.current.notice).toBeNull();
  });
});

describe("syncing with other devices", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const nextCheck = () => act(async () => jest.advanceTimersByTime(SYNC_INTERVAL_MS));
  const remote = (changes) =>
    fetchStateAPI.mockResolvedValue({
      wallets: ["0xW1"],
      settings: { interval: 5000, background: "#000000" },
      collections: [night, day],
      ...changes,
    });

  test("picks up changes made elsewhere", async () => {
    const { result } = await setup();
    remote({
      wallets: ["0xW1", "0xW2"],
      settings: { interval: 9000, background: "#ffffff" },
      collections: [{ ...day, enabled: true }],
    });

    await nextCheck();
    expect(result.current.wallets).toEqual(["0xW1", "0xW2"]);
    expect(result.current.settings).toEqual({ interval: 9000, background: "#ffffff", details: ALL_DETAILS, ...MEDIUM });
    expect(result.current.collections).toEqual([{ ...day, enabled: true }]);
  });

  test("jumps for a new request, but not for one made before the page opened", async () => {
    const { result } = await setup({ showNow: { id: "old", key: "0xa:1", collection: null } });
    await nextCheck();
    expect(result.current.jump).toBeNull();

    const request = { id: "new", key: "0xb:2", collection: "col-day" };
    remote({ showNow: request });
    await nextCheck();
    expect(result.current.jump).toEqual(request);
    const { jump } = result.current;
    remote({ showNow: { ...request } });
    await nextCheck();
    expect(result.current.jump).toBe(jump); // once only
  });

  test("asks the backend to show an NFT, and says when that fails", async () => {
    const { result } = await setup();
    showNowAPI.mockResolvedValue({});
    let ok;
    await act(async () => (ok = await result.current.showNow("0xa:1", "col-night")));
    expect(ok).toBe(true);
    expect(showNowAPI).toHaveBeenCalledWith("0xa:1", "col-night");

    showNowAPI.mockRejectedValue({ request: {} });
    await act(async () => (ok = await result.current.showNow("0xa:1", null)));
    expect(ok).toBe(false);
    expect(result.current.notice).toBe("Couldn't show the NFT: The server can't be reached");
  });

  test("picks up a change as soon as the backend announces it", async () => {
    const { result } = await setup();
    remote({ settings: { interval: 9000, background: "#ffffff" } });

    const announce = subscribeToChanges.mock.calls[0][0];
    await act(async () => announce());
    expect(result.current.settings.interval).toBe(9000);
  });

  test("ignores an older answer that arrives after a newer one", async () => {
    const { result } = await setup();
    const older = deferred();
    const announce = subscribeToChanges.mock.calls[0][0];
    fetchStateAPI.mockReturnValueOnce(older.promise);
    act(() => announce());
    remote({ settings: { interval: 9000 } });
    await act(async () => announce());

    await act(async () => older.resolve({ settings: { interval: 5000 } }));
    expect(result.current.settings.interval).toBe(9000);
  });

  test("stops listening when the page goes away", async () => {
    const unsubscribe = jest.fn();
    subscribeToChanges.mockReturnValue(unsubscribe);
    const { unmount } = await setup();
    unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  test("keeps the same objects when nothing changed, so the slideshow isn't restarted", async () => {
    const { result } = await setup();
    const before = { ...result.current };

    await nextCheck();
    expect(fetchStateAPI).toHaveBeenCalledTimes(2);
    expect(result.current.wallets).toBe(before.wallets);
    expect(result.current.settings).toBe(before.settings);
    expect(result.current.collections).toBe(before.collections);
  });

  test("doesn't overwrite a change that is still being saved", async () => {
    const save = deferred();
    updateCollectionAPI.mockReturnValue(save.promise);
    const { result } = await setup();
    act(() => result.current.toggleCollection("col-day", true));

    await nextCheck(); // the backend still says "disabled"
    expect(result.current.collections[1].enabled).toBe(true);

    await act(async () => save.resolve({}));
    remote({ collections: [night, { ...day, enabled: true }] });
    await nextCheck();
    expect(result.current.collections[1].enabled).toBe(true);
  });

  test("ignores a check that started before a local change", async () => {
    const check = deferred();
    const { result } = await setup();
    fetchStateAPI.mockReturnValueOnce(check.promise);
    await nextCheck();

    act(() => result.current.renameCollection("col-day", "Daylight"));
    await act(async () => check.resolve({ wallets: ["0xW1"], settings: {}, collections: [night, day] }));
    expect(result.current.collections[1].name).toBe("Daylight");
  });

  test("waits for a pending settings save", async () => {
    const { result } = await setup();
    await act(async () => jest.advanceTimersByTime(SYNC_INTERVAL_MS - 100));
    fetchStateAPI.mockClear();

    // A change made just before the check, whose save hasn't been sent yet.
    act(() => result.current.updateSettings({ interval: 4000 }));
    await act(async () => jest.advanceTimersByTime(100));
    expect(fetchStateAPI).toHaveBeenCalledTimes(1); // the backend still says 5000
    expect(result.current.settings.interval).toBe(4000);
  });

  test("keeps the current setup when the backend can't be reached", async () => {
    const { result } = await setup();
    fetchStateAPI.mockRejectedValue({ request: {} });

    await nextCheck();
    expect(result.current.collections).toEqual([night, day]);
    expect(result.current.notice).toBeNull();
  });

  test("checks straight away when the page becomes visible again", async () => {
    await setup();
    fetchStateAPI.mockClear();
    await act(async () => document.dispatchEvent(new Event("visibilitychange")));
    expect(fetchStateAPI).toHaveBeenCalledTimes(1);
  });
});
