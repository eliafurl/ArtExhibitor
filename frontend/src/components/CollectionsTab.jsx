import React, { useRef, useState } from "react";
import { GridIcon, PencilIcon, PlusIcon, TrashIcon } from "./icons";
import { Button, ConfirmRow, focusRing, IconButton, Row, RowList, StatusLine, Switch, textField } from "./ui";
import { MAX_NAME_LENGTH } from "../utils/collections";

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
      <StatusLine>
        {enabledCount === 0
          ? "No collection is enabled, so all NFTs are shown."
          : `Showing ${enabledCount} enabled collection${enabledCount === 1 ? "" : "s"}, in this order.`}
      </StatusLine>

      {collections.length > 0 ? (
        <RowList>
          {collections.map((collection) =>
            confirmingId === collection.id ? (
              <ConfirmRow
                key={collection.id}
                question={`Delete “${collection.name}”?`}
                confirmLabel="Delete"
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
        </RowList>
      ) : (
        <p className="mt-5 text-white/70">No collections yet.</p>
      )}

      <Button icon={PlusIcon} onClick={onNew} className="mt-6">
        New collection
      </Button>
    </div>
  );
}

function CollectionRow({ collection, editing, onStartEditing, onFinishEditing, onToggle, onEdit, onDelete }) {
  const { name, enabled, items } = collection;
  const empty = items.length === 0;

  return (
    <Row>
      <Switch
        checked={enabled}
        disabled={empty}
        label={`Show ${name}`}
        title={empty ? "Add NFTs to this collection to enable it" : enabled ? "Shown" : "Hidden"}
        onChange={onToggle}
      />

      {/* On narrow screens the count goes under the name, leaving the name the
          row's full width; on wider ones it sits on the right. */}
      <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3">
        <div className="min-w-0 sm:flex-1">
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
      </div>

      <IconButton icon={GridIcon} label={`Choose NFTs for ${name}`} title="Choose NFTs" onClick={onEdit} />
      <IconButton icon={TrashIcon} label={`Delete ${name}`} title="Delete" danger onClick={onDelete} />
    </Row>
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
      className={`w-full !px-3 !py-0.5 ${textField}`}
    />
  );
}

export default CollectionsTab;
