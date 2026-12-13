import React, { useRef, useState } from "react";
import { GridIcon, PencilIcon, PlusIcon, TrashIcon } from "./icons";
import { MAX_NAME_LENGTH } from "../utils/collections";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * Lists collections: enable/disable, rename inline, delete (with confirmation).
 * Creating a collection and choosing its NFTs happen in the editor (onNew / onEdit).
 */
function CollectionsTab({ collections, onNew, onEdit, onRename, onToggle, onDelete }) {
  const [editingId, setEditingId] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const enabledCount = collections.filter((c) => c.enabled).length;

  return (
    <div className="flex flex-col items-center">
      <p className="text-center text-sm text-white/70">
        {enabledCount === 0
          ? "No collection is enabled, so all NFTs are shown."
          : `Showing ${enabledCount} enabled collection${enabledCount === 1 ? "" : "s"}, in this order.`}
      </p>

      {collections.length > 0 ? (
        <ul className="mt-5 max-h-[40vh] w-full space-y-2 overflow-y-auto px-1 py-1">
          {collections.map((collection) =>
            confirmingId === collection.id ? (
              <ConfirmDeleteRow
                key={collection.id}
                collection={collection}
                onConfirm={() => {
                  onDelete(collection.id);
                  setConfirmingId(null);
                }}
                onCancel={() => setConfirmingId(null)}
              />
            ) : (
              <CollectionRow
                key={collection.id}
                collection={collection}
                editing={editingId === collection.id}
                onStartEditing={() => setEditingId(collection.id)}
                onFinishEditing={(name) => {
                  if (name !== undefined) onRename(collection.id, name);
                  setEditingId(null);
                }}
                onToggle={(enabled) => onToggle(collection.id, enabled)}
                onEdit={() => onEdit(collection.id)}
                onDelete={() => setConfirmingId(collection.id)}
              />
            )
          )}
        </ul>
      ) : (
        <p className="mt-5 text-white/70">No collections yet.</p>
      )}

      <button
        type="button"
        onClick={onNew}
        className={`mt-6 flex items-center gap-2 rounded-full border-2 border-chrome px-5 py-1 text-lg text-chrome transition hover:bg-chrome hover:text-panel ${focusRing}`}
      >
        <PlusIcon className="h-5 w-5" />
        New collection
      </button>
    </div>
  );
}

function CollectionRow({ collection, editing, onStartEditing, onFinishEditing, onToggle, onEdit, onDelete }) {
  const { name, enabled, items } = collection;
  const empty = items.length === 0;

  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-2.5">
      <Switch
        checked={enabled}
        disabled={empty}
        label={`Show ${name}`}
        title={empty ? "Add NFTs to this collection to enable it" : enabled ? "Shown" : "Hidden"}
        onChange={onToggle}
      />

      <div className="min-w-0 flex-1">
        {editing ? (
          <NameInput name={name} onDone={onFinishEditing} />
        ) : (
          <button
            type="button"
            onClick={onStartEditing}
            aria-label={`Rename ${name}`}
            className={`group flex max-w-full items-center gap-2 rounded text-left text-lg ${focusRing}`}
          >
            <span className="truncate">{name}</span>
            <PencilIcon className="h-4 w-4 shrink-0 text-white/50 group-hover:text-white" />
          </button>
        )}
      </div>

      <span className="shrink-0 text-sm tabular-nums text-white/60">
        {items.length} NFT{items.length === 1 ? "" : "s"}
      </span>

      <button
        type="button"
        onClick={onEdit}
        aria-label={`Choose NFTs for ${name}`}
        title="Choose NFTs"
        className={`shrink-0 rounded p-1 text-white/60 transition hover:text-white ${focusRing}`}
      >
        <GridIcon className="h-5 w-5" />
      </button>

      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete ${name}`}
        className={`shrink-0 rounded p-1 text-white/60 transition hover:text-red-300 ${focusRing}`}
      >
        <TrashIcon className="h-5 w-5" />
      </button>
    </li>
  );
}

function NameInput({ name, onDone }) {
  const [value, setValue] = useState(name);
  // Finish only once: removing the input can fire a blur after Enter/Escape,
  // which would otherwise save a rename the user just cancelled.
  const done = useRef(false);
  const finish = (result) => {
    if (done.current) return;
    done.current = true;
    onDone(result);
  };

  return (
    <input
      type="text"
      value={value}
      autoFocus
      maxLength={MAX_NAME_LENGTH}
      aria-label="Collection name"
      onFocus={(e) => e.target.select()}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => finish(value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          finish(value);
        } else if (e.key === "Escape") {
          // Cancel the rename without also closing the Control Panel.
          e.stopPropagation();
          finish(undefined);
        }
      }}
      className="w-full rounded-full bg-chrome px-3 py-0.5 text-lg text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
    />
  );
}

function ConfirmDeleteRow({ collection, onConfirm, onCancel }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-500/15 px-4 py-2.5">
      <span className="min-w-0 truncate">Delete “{collection.name}”?</span>
      <span className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={onConfirm}
          autoFocus
          className={`rounded-full bg-red-400 px-4 py-0.5 font-medium text-panel transition hover:bg-red-300 ${focusRing}`}
        >
          Delete
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={`rounded-full border-2 border-chrome px-4 text-chrome transition hover:bg-chrome hover:text-panel ${focusRing}`}
        >
          Cancel
        </button>
      </span>
    </li>
  );
}

function Switch({ checked, disabled, label, title, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${
        checked ? "bg-emerald-400" : "bg-white/25"
      } disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
    >
      <span
        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}

export default CollectionsTab;
