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

  test("saves the name and the selection in grid order, mixing wallets", () => {
    const { onSave } = renderEditor();

    fireEvent.click(tile("0xW2", "Dusk"));
    fireEvent.click(tile("0xW1", "Noon"));
    fireEvent.change(screen.getByLabelText("Name:"), { target: { value: "Mix" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(onSave).toHaveBeenCalledWith({ name: "Mix", items: ["0xa:2", "0xb:1"] });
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
    expect(onSave).toHaveBeenLastCalledWith({ name: "Old", items: ["0xa:1", "0xgone:1"] });

    fireEvent.click(screen.getByRole("button", { name: "Remove them" }));
    expect(screen.queryByText(/no longer in your wallets/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenLastCalledWith({ name: "Old", items: ["0xa:1"] });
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
