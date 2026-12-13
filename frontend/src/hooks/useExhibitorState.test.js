import { act, renderHook, waitFor } from "@testing-library/react";
import { SETTINGS_SAVE_DELAY_MS, useExhibitorState } from "./useExhibitorState";
import {
  addWalletAPI,
  createCollectionAPI,
  deleteCollectionAPI,
  fetchStateAPI,
  removeWalletAPI,
  updateCollectionAPI,
  updateSettingsAPI,
} from "../services/api";

jest.mock("../services/api", () => ({
  errorMessage: jest.requireActual("../services/api").errorMessage,
  fetchStateAPI: jest.fn(),
  addWalletAPI: jest.fn(),
  removeWalletAPI: jest.fn(),
  updateSettingsAPI: jest.fn(),
  createCollectionAPI: jest.fn(),
  updateCollectionAPI: jest.fn(),
  deleteCollectionAPI: jest.fn(),
}));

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
    expect(result.current.settings).toEqual({ interval: 5000, background: "#000000" });
    expect(result.current.collections).toEqual([night, day]);
    expect(result.current.notice).toBeNull();
  });

  test("explains when the saved setup can't be loaded", async () => {
    fetchStateAPI.mockRejectedValue({ request: {} });
    const { result } = renderHook(() => useExhibitorState());

    await waitFor(() =>
      expect(result.current.notice).toBe("Couldn't load your saved setup: The server can't be reached")
    );
    expect(result.current.settings).toEqual({ interval: 3000, background: "#ffffff" });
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
    expect(addWalletAPI).toHaveBeenCalledWith("0xW2");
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

describe("settings", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test("saves once the user pauses, merging quick changes", async () => {
    const { result } = await setup();
    act(() => result.current.updateSettings({ interval: 6000 }));
    act(() => result.current.updateSettings({ background: "#111111" }));
    act(() => result.current.updateSettings({ interval: 7000 }));

    expect(result.current.settings).toEqual({ interval: 7000, background: "#111111" });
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
