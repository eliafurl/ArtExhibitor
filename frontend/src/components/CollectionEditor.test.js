import React from "react";
import { render, fireEvent, screen, within } from "@testing-library/react";
import CollectionEditor from "./CollectionEditor";

const art = (contract, token, name) => ({
  name,
  image_url: `https://i2c.seadn.io/ethereum/${contract}/${token}.png`,
  contract_address: contract,
  token_id: token,
});

const walletNFTs = [
  { wallet: "0xW1", nfts: [art("0xa", "1", "Dawn"), art("0xa", "2", "Noon")], failed: false },
  { wallet: "0xW2", nfts: [art("0xb", "1", "Dusk"), art("0xa", "1", "Dawn")], failed: false }, // Dawn owned by both
  { wallet: "0xW3", nfts: [], failed: true },
];

const renderEditor = (props = {}) => {
  const handlers = { onSave: jest.fn(), onCancel: jest.fn() };
  render(
    <CollectionEditor isNew initialName="Collection 1" walletNFTs={walletNFTs} loading={false} {...handlers} {...props} />
  );
  return handlers;
};

const group = (wallet) => screen.getByRole("region", { name: `NFTs in ${wallet}` });
const tile = (wallet, name) => within(group(wallet)).getByRole("button", { name });

describe("CollectionEditor", () => {
  test("shows every wallet's NFTs grouped by wallet, unselected", () => {
    renderEditor();

    expect(within(group("0xW1")).getAllByRole("button", { pressed: false })).toHaveLength(2);
    expect(tile("0xW2", "Dusk")).toHaveAttribute("aria-pressed", "false");
    expect(within(group("0xW3")).getByText("Couldn't load the NFTs of this wallet.")).toBeInTheDocument();
    expect(screen.getByText("0 selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create" })).toBeDisabled();
  });

  test("uses small thumbnails, loaded lazily", () => {
    renderEditor();
    const img = tile("0xW1", "Noon").querySelector("img");
    expect(img).toHaveAttribute("src", "https://i2c.seadn.io/ethereum/0xa/2.png?w=256");
    expect(img).toHaveAttribute("loading", "lazy");
  });

  test("toggles selection and marks it with the badge state", () => {
    renderEditor();

    fireEvent.click(tile("0xW1", "Noon"));
    expect(tile("0xW1", "Noon")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 selected")).toBeInTheDocument();

    fireEvent.click(tile("0xW1", "Noon"));
    expect(tile("0xW1", "Noon")).toHaveAttribute("aria-pressed", "false");
  });

  test("an NFT owned by two wallets is selected in both groups and counted once", () => {
    renderEditor();

    fireEvent.click(tile("0xW1", "Dawn"));
    expect(tile("0xW2", "Dawn")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 selected")).toBeInTheDocument();
  });

  test("selects and clears a whole wallet", () => {
    renderEditor();

    fireEvent.click(within(group("0xW1")).getByRole("button", { name: "Select all" }));
    expect(within(group("0xW1")).getByText("2 / 2")).toBeInTheDocument();
    expect(screen.getByText("2 selected")).toBeInTheDocument();

    fireEvent.click(within(group("0xW1")).getByRole("button", { name: "Clear" }));
    expect(screen.getByText("0 selected")).toBeInTheDocument();
  });

  test("saves the name and the selection in the order chosen, mixing wallets", () => {
    const { onSave } = renderEditor();

    fireEvent.click(tile("0xW2", "Dusk"));
    fireEvent.click(tile("0xW1", "Noon"));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Mix" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(onSave).toHaveBeenCalledWith({ name: "Mix", items: ["0xb:1", "0xa:2"] });
  });

  test("starts from the existing items when editing", () => {
    const { onSave } = renderEditor({ isNew: false, initialName: "Old", initialItems: ["0xb:1"] });

    expect(tile("0xW2", "Dusk")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith({ name: "Old", items: ["0xb:1"] });
  });

  test("keeps unavailable items unless the user removes them", () => {
    const { onSave } = renderEditor({ isNew: false, initialName: "Old", initialItems: ["0xgone:1", "0xa:1"] });

    expect(screen.getByText(/1 NFT is no longer in your wallets/)).toBeInTheDocument();
    expect(screen.getByText("2 selected")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenLastCalledWith({ name: "Old", items: ["0xgone:1", "0xa:1"] });

    fireEvent.click(screen.getByRole("button", { name: "Remove them" }));
    expect(screen.queryByText(/no longer in your wallets/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenLastCalledWith({ name: "Old", items: ["0xa:1"] });
  });

  test("keeps the saved order on later edits, adding new NFTs at the end", () => {
    const { onSave } = renderEditor({ isNew: false, initialName: "Old", initialItems: ["0xb:1", "0xa:2"] });

    fireEvent.click(within(group("0xW1")).getByRole("button", { name: "Select all" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith({ name: "Old", items: ["0xb:1", "0xa:2", "0xa:1"] });
  });

  describe("Order view", () => {
    const ROW = 60; // px, the height given to each row below
    const openOrder = (initialItems = ["0xb:1", "0xa:1", "0xa:2"], props = {}) => {
      const handlers = renderEditor({ isNew: false, initialName: "Old", initialItems, ...props });
      fireEvent.click(screen.getByRole("radio", { name: "Order" }));
      return handlers;
    };
    const rows = () => within(screen.getByRole("list", { name: "Playing order" })).getAllByRole("listitem");
    const order = () => rows().map((row) => row.textContent);
    const move = (name, direction) => screen.getByRole("button", { name: `Move ${name} ${direction}` });

    test("lists the NFTs in playing order, with their position", () => {
      openOrder();
      expect(order()).toEqual(["1Dusk", "2Dawn", "3Noon"]);
    });

    test("moves an NFT with the buttons, announces it and saves the new order", () => {
      const { onSave } = openOrder();

      fireEvent.click(move("Noon", "up"));
      expect(order()).toEqual(["1Dusk", "2Noon", "3Dawn"]);
      expect(screen.getByRole("status")).toHaveTextContent("Noon moved to position 2 of 3");

      fireEvent.click(move("Dusk", "down"));
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      expect(onSave).toHaveBeenCalledWith({ name: "Old", items: ["0xa:2", "0xb:1", "0xa:1"] });
    });

    test("a button keeps the focus when its NFT reaches the end of the list", () => {
      openOrder();
      move("Dawn", "down").focus();
      fireEvent.click(move("Dawn", "down"));

      expect(order()).toEqual(["1Dusk", "2Noon", "3Dawn"]);
      expect(move("Dawn", "down")).toHaveFocus();
      expect(move("Dawn", "down")).toHaveAttribute("aria-disabled", "true");
      expect(move("Dusk", "up")).toHaveAttribute("aria-disabled", "true");

      fireEvent.click(move("Dawn", "down"));
      expect(order()).toEqual(["1Dusk", "2Noon", "3Dawn"]);
    });

    test("keeps the order when going back to choose more NFTs", () => {
      openOrder(["0xb:1", "0xa:2"]);
      fireEvent.click(move("Noon", "up"));
      fireEvent.click(screen.getByRole("radio", { name: "Choose" }));
      fireEvent.click(tile("0xW1", "Dawn"));
      fireEvent.click(screen.getByRole("radio", { name: "Order" }));

      expect(order()).toEqual(["1Noon", "2Dusk", "3Dawn"]);
    });

    test("lists NFTs no longer in the wallets, in their place", () => {
      openOrder(["0xa:1", "0xgone:1", "0xb:1"]);
      expect(order()).toEqual(["1Dawn", "2Not in your wallets", "3Dusk"]);
    });

    test("says what to do when nothing is chosen yet", () => {
      openOrder([]);
      expect(screen.getByText(/Choose some NFTs first/)).toBeInTheDocument();
    });

    describe("dragging", () => {
      // jsdom has no layout and no PointerEvent: give the rows a position, and
      // send mouse events under the pointer events' names.
      beforeEach(() => {
        jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function rect() {
          if (this.tagName !== "LI") return { top: -1000, bottom: 1000, height: 2000 };
          const top = [...this.parentNode.children].indexOf(this) * ROW;
          return { top, bottom: top + ROW, height: ROW };
        });
      });
      afterEach(() => jest.restoreAllMocks());

      const send = (element, type, clientY, pointerId = 1) => {
        const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY, button: 0 });
        Object.defineProperty(event, "pointerId", { value: pointerId });
        fireEvent(element, event);
      };
      const handle = (i) => screen.getAllByTestId("drag-handle")[i];
      const middle = (i) => i * ROW + ROW / 2;

      test("moves the NFT only on release, showing where it will land", () => {
        const { onSave } = openOrder();
        const grip = handle(0);

        send(grip, "pointerdown", middle(0));
        send(grip, "pointermove", middle(1) + 5);
        expect(order()).toEqual(["1Dusk", "2Dawn", "3Noon"]);
        expect(within(rows()[2]).getByTestId("drop-line")).toBeInTheDocument();

        send(grip, "pointerup", middle(1) + 5);
        expect(order()).toEqual(["1Dawn", "2Dusk", "3Noon"]);
        expect(screen.queryByTestId("drop-line")).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Save" }));
        expect(onSave).toHaveBeenCalledWith({ name: "Old", items: ["0xa:1", "0xb:1", "0xa:2"] });
      });

      test("moves to either end of the list", () => {
        openOrder();
        send(handle(2), "pointerdown", middle(2));
        send(handle(2), "pointerup", -20);
        expect(order()).toEqual(["1Noon", "2Dusk", "3Dawn"]);

        send(handle(0), "pointerdown", middle(0));
        send(handle(0), "pointerup", 500);
        expect(order()).toEqual(["1Dusk", "2Dawn", "3Noon"]);
      });

      test("released in its own place, the NFT stays there", () => {
        openOrder();
        send(handle(1), "pointerdown", middle(1));
        send(handle(1), "pointermove", middle(1) + 10);
        expect(screen.queryByTestId("drop-line")).not.toBeInTheDocument();
        send(handle(1), "pointerup", middle(1) + 10);
        expect(order()).toEqual(["1Dusk", "2Dawn", "3Noon"]);
      });

      test("ignores a second finger", () => {
        openOrder();
        send(handle(0), "pointerdown", middle(0), 1);
        send(handle(2), "pointerdown", middle(2), 2);
        send(handle(2), "pointerup", -20, 2);
        expect(order()).toEqual(["1Dusk", "2Dawn", "3Noon"]);
      });

      test("is cancelled by the browser or with Escape, without moving anything", () => {
        openOrder();
        const onDocumentKey = jest.fn();
        document.addEventListener("keydown", onDocumentKey);

        send(handle(0), "pointerdown", middle(0));
        send(handle(0), "pointermove", 500);
        send(handle(0), "pointercancel", 500);
        send(handle(0), "pointerup", 500);
        expect(order()).toEqual(["1Dusk", "2Dawn", "3Noon"]);

        send(handle(0), "pointerdown", middle(0));
        send(handle(0), "pointermove", 500);
        fireEvent.keyDown(document.body, { key: "Escape" });
        send(handle(0), "pointerup", 500);
        expect(order()).toEqual(["1Dusk", "2Dawn", "3Noon"]);
        // The Control Panel listens on the document: it must not leave the editor.
        expect(onDocumentKey).not.toHaveBeenCalled();
        document.removeEventListener("keydown", onDocumentKey);
      });
    });
  });

  test("Cancel calls onCancel without saving", () => {
    const { onSave, onCancel } = renderEditor();
    fireEvent.click(tile("0xW1", "Noon"));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  test("explains what to do when there are no wallets", () => {
    renderEditor({ walletNFTs: [] });
    expect(screen.getByText("Add a wallet in the Wallets tab to pick NFTs.")).toBeInTheDocument();
  });
});
