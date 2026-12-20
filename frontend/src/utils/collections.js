// Pure operations on the collections list. Each returns a new array, so they work
// directly with React state and can later be mirrored to the backend.
//
// collection: { id: string, name: string, enabled: boolean, items: [nftKey, …] }

export const MAX_NAME_LENGTH = 60;

const newId = () => `col-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** "Collection N" with the lowest N not already used. */
export function nextCollectionName(collections) {
  const used = new Set(collections.map((c) => c.name));
  let n = 1;
  while (used.has(`Collection ${n}`)) n += 1;
  return `Collection ${n}`;
}

/** Appends a new, disabled collection. Returns [collections, created]. */
export function createCollection(collections, { name, items = [] } = {}) {
  const created = {
    id: newId(),
    name: normalizeName(name) || nextCollectionName(collections),
    enabled: false,
    items: [...new Set(items)],
  };
  return [[...collections, created], created];
}

/** Trims and caps a name; returns "" if nothing is left. */
export function normalizeName(name) {
  return String(name ?? "").trim().slice(0, MAX_NAME_LENGTH);
}

/** Renames a collection. A blank name is ignored. */
export function renameCollection(collections, id, name) {
  const clean = normalizeName(name);
  if (!clean) return collections;
  return collections.map((c) => (c.id === id ? { ...c, name: clean } : c));
}

/** Enables or disables a collection. An empty collection can't be enabled. */
export function setCollectionEnabled(collections, id, enabled) {
  return collections.map((c) =>
    c.id === id ? { ...c, enabled: Boolean(enabled) && c.items.length > 0 } : c
  );
}

/**
 * Replaces a collection's name and items. A blank name keeps the old one; a
 * collection left without items is disabled (it would have nothing to show).
 */
export function updateCollection(collections, id, { name, items }) {
  return collections.map((c) => {
    if (c.id !== id) return c;
    const next = { ...c, name: normalizeName(name) || c.name, items: [...new Set(items)] };
    if (next.items.length === 0) next.enabled = false;
    return next;
  });
}

export function deleteCollection(collections, id) {
  return collections.filter((c) => c.id !== id);
}

/** A copy of `items` with the one at index `from` moved to index `to`. */
export function moveItem(items, from, to) {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
