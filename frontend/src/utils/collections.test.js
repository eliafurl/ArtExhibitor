import {
  MAX_NAME_LENGTH,
  createCollection,
  deleteCollection,
  moveItem,
  nextCollectionName,
  normalizeName,
  renameCollection,
  setCollectionEnabled,
  updateCollection,
} from "./collections";

const col = (id, extra = {}) => ({ id, name: `Name ${id}`, enabled: false, items: ["0xa:1"], ...extra });

describe("nextCollectionName", () => {
  test("starts at 1 and fills the lowest free number", () => {
    expect(nextCollectionName([])).toBe("Collection 1");
    expect(nextCollectionName([{ name: "Collection 1" }, { name: "Collection 3" }])).toBe("Collection 2");
  });
});

describe("createCollection", () => {
  test("appends a disabled collection with a default name and unique id", () => {
    const [list, created] = createCollection([col("a")]);
    expect(list).toHaveLength(2);
    expect(list[1]).toBe(created);
    expect(created).toMatchObject({ name: "Collection 1", enabled: false, items: [] });
    expect(created.id).toMatch(/^col-/);

    const [, other] = createCollection(list);
    expect(other.id).not.toBe(created.id);
  });

  test("accepts a name and items, removing duplicate items", () => {
    const [, created] = createCollection([], { name: "  Night  ", items: ["0xa:1", "0xa:1", "0xb:2"] });
    expect(created.name).toBe("Night");
    expect(created.items).toEqual(["0xa:1", "0xb:2"]);
  });
});

describe("normalizeName", () => {
  test("trims and caps the length", () => {
    expect(normalizeName("  hi ")).toBe("hi");
    expect(normalizeName("x".repeat(100))).toHaveLength(MAX_NAME_LENGTH);
    expect(normalizeName(undefined)).toBe("");
  });
});

describe("renameCollection", () => {
  test("renames only the matching collection", () => {
    const list = [col("a"), col("b")];
    const next = renameCollection(list, "b", " New ");
    expect(next.map((c) => c.name)).toEqual(["Name a", "New"]);
    expect(list[1].name).toBe("Name b"); // not mutated
  });

  test("ignores blank names", () => {
    const list = [col("a")];
    expect(renameCollection(list, "a", "   ")).toBe(list);
  });
});

describe("setCollectionEnabled", () => {
  test("enables and disables a collection", () => {
    const on = setCollectionEnabled([col("a")], "a", true);
    expect(on[0].enabled).toBe(true);
    expect(setCollectionEnabled(on, "a", false)[0].enabled).toBe(false);
  });

  test("won't enable an empty collection", () => {
    const next = setCollectionEnabled([col("a", { items: [] })], "a", true);
    expect(next[0].enabled).toBe(false);
  });
});

describe("updateCollection", () => {
  test("replaces name and items, keeping the enabled state", () => {
    const next = updateCollection([col("a", { enabled: true })], "a", { name: "New", items: ["0xb:1", "0xb:1"] });
    expect(next[0]).toMatchObject({ name: "New", items: ["0xb:1"], enabled: true });
  });

  test("keeps the old name when the new one is blank", () => {
    expect(updateCollection([col("a")], "a", { name: " ", items: ["0xa:1"] })[0].name).toBe("Name a");
  });

  test("disables a collection left without items", () => {
    expect(updateCollection([col("a", { enabled: true })], "a", { name: "x", items: [] })[0].enabled).toBe(false);
  });
});

describe("deleteCollection", () => {
  test("removes the matching collection", () => {
    expect(deleteCollection([col("a"), col("b")], "a").map((c) => c.id)).toEqual(["b"]);
  });
});

describe("moveItem", () => {
  test("moves an item up or down without changing the original", () => {
    const items = ["a", "b", "c", "d"];
    expect(moveItem(items, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(items, 3, 1)).toEqual(["a", "d", "b", "c"]);
    expect(items).toEqual(["a", "b", "c", "d"]);
  });
});
