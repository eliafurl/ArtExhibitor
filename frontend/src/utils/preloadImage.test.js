import { clearPreloadCache, markImageFailed, preloadImage, preloadStatus } from "./preloadImage";

// jsdom never loads images: each created Image is recorded and settled by the test.
let created;
beforeEach(() => {
  created = [];
  clearPreloadCache();
  global.Image = class {
    constructor() {
      created.push(this);
    }
    decode() {
      return Promise.resolve();
    }
  };
});

describe("preloadImage", () => {
  test("downloads each URL once and remembers the result", async () => {
    const first = preloadImage("https://arweave.net/a");
    const second = preloadImage("https://arweave.net/a");
    expect(created).toHaveLength(1);
    expect(created[0].src).toBe("https://arweave.net/a");
    expect(preloadStatus("https://arweave.net/a")).toBe("loading");

    created[0].onload();
    await Promise.all([first, second]);
    expect(preloadStatus("https://arweave.net/a")).toBe("loaded");

    await preloadImage("https://arweave.net/a");
    expect(created).toHaveLength(1);
  });

  test("reports failures", async () => {
    const promise = preloadImage("https://arweave.net/bad");
    created[0].onerror(new Event("error"));
    await expect(promise).rejects.toBeTruthy();
    expect(preloadStatus("https://arweave.net/bad")).toBe("failed");
  });

  test("an image can be marked as failed after loading", async () => {
    const promise = preloadImage("https://arweave.net/a");
    created[0].onload();
    await promise;
    markImageFailed("https://arweave.net/a");
    expect(preloadStatus("https://arweave.net/a")).toBe("failed");
    await expect(preloadImage("https://arweave.net/a")).rejects.toBeTruthy();
  });

  test("is unknown before being requested", () => {
    expect(preloadStatus("https://arweave.net/never")).toBeUndefined();
  });
});
