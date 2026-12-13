import React from "react";
import { render, fireEvent, screen } from "@testing-library/react";
import CollectionsTab from "./CollectionsTab";

const col = (id, extra = {}) => ({ id, name: `Col ${id}`, enabled: false, items: ["0xa:1", "0xb:2"], ...extra });

const renderTab = (collections = [], overrides = {}) => {
  const handlers = {
    onCreate: jest.fn(() => "new-id"),
    onRename: jest.fn(),
    onToggle: jest.fn(),
    onDelete: jest.fn(),
    ...overrides,
  };
  const utils = render(<CollectionsTab collections={collections} {...handlers} />);
  return { ...handlers, ...utils };
};

describe("CollectionsTab", () => {
  test("explains that all NFTs are shown when there are no collections", () => {
    renderTab();
    expect(screen.getByText("No collections yet.")).toBeInTheDocument();
    expect(screen.getByText("No collection is enabled, so all NFTs are shown.")).toBeInTheDocument();
  });

  test("lists collections with their NFT counts and how many are enabled", () => {
    renderTab([col("a", { enabled: true }), col("b", { items: ["0xa:1"] })]);

    expect(screen.getByText("Col a")).toBeInTheDocument();
    expect(screen.getByText("2 NFTs")).toBeInTheDocument();
    expect(screen.getByText("1 NFT")).toBeInTheDocument();
    expect(screen.getByText("Showing 1 enabled collection, in this order.")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Show Col a" })).toHaveAttribute("aria-checked", "true");
  });

  test("creates a collection and starts renaming it", () => {
    const collections = [];
    const { onCreate, rerender, ...h } = renderTab(collections);

    fireEvent.click(screen.getByRole("button", { name: "New collection" }));
    expect(onCreate).toHaveBeenCalled();

    // The parent adds the new collection; the tab then shows its name field.
    rerender(<CollectionsTab collections={[col("new-id", { name: "Collection 1", items: [] })]} onCreate={onCreate} {...h} />);
    const input = screen.getByRole("textbox", { name: "Collection name" });
    expect(input).toHaveValue("Collection 1");
    expect(input).toHaveFocus();
  });

  test("renames with Enter", () => {
    const { onRename } = renderTab([col("a")]);

    fireEvent.click(screen.getByRole("button", { name: "Rename Col a" }));
    const input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.change(input, { target: { value: "Night Series" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onRename).toHaveBeenCalledWith("a", "Night Series");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  test("saves the rename when the field loses focus", () => {
    const { onRename } = renderTab([col("a")]);

    fireEvent.click(screen.getByRole("button", { name: "Rename Col a" }));
    const input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.change(input, { target: { value: "Blurred" } });
    fireEvent.blur(input);

    expect(onRename).toHaveBeenCalledWith("a", "Blurred");
  });

  test("Escape cancels the rename, even if a blur follows", () => {
    const { onRename } = renderTab([col("a")]);

    fireEvent.click(screen.getByRole("button", { name: "Rename Col a" }));
    const input = screen.getByRole("textbox", { name: "Collection name" });
    fireEvent.change(input, { target: { value: "Discard me" } });
    fireEvent.keyDown(input, { key: "Escape" });
    fireEvent.blur(input);

    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByText("Col a")).toBeInTheDocument();
  });

  test("toggles a collection on and off", () => {
    const { onToggle } = renderTab([col("a"), col("b", { enabled: true })]);

    fireEvent.click(screen.getByRole("switch", { name: "Show Col a" }));
    fireEvent.click(screen.getByRole("switch", { name: "Show Col b" }));

    expect(onToggle).toHaveBeenNthCalledWith(1, "a", true);
    expect(onToggle).toHaveBeenNthCalledWith(2, "b", false);
  });

  test("an empty collection can't be enabled", () => {
    renderTab([col("a", { items: [] })]);

    const toggle = screen.getByRole("switch", { name: "Show Col a" });
    expect(toggle).toBeDisabled();
    expect(toggle).toHaveAttribute("title", "Add NFTs to this collection to enable it");
  });

  test("asks for confirmation before deleting", () => {
    const { onDelete } = renderTab([col("a")]);

    fireEvent.click(screen.getByRole("button", { name: "Delete Col a" }));
    expect(screen.getByText("Delete “Col a”?")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByText("Col a")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete Col a" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith("a");
  });
});
