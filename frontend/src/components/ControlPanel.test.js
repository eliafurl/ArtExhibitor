import React from "react";
import { render, fireEvent, screen, within } from "@testing-library/react";
import ControlPanel from "./ControlPanel";

const renderPanel = (props = {}) => {
  const handlers = {
    onAddWallet: jest.fn(),
    onRemoveWallet: jest.fn(),
    onUpdateSettings: jest.fn(),
    onClose: jest.fn(),
  };
  render(<ControlPanel wallets={[]} interval={3000} background="#ffffff" {...handlers} {...props} />);
  return { ...handlers, ...props };
};

const openDisplayTab = () => fireEvent.click(screen.getByRole("tab", { name: "Display" }));

describe("ControlPanel Component", () => {
  test("renders as a dialog with the Wallets tab selected", () => {
    renderPanel();

    expect(screen.getByRole("dialog", { name: "Control Panel" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Wallets" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Display" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByPlaceholderText("Enter wallet address")).toBeInTheDocument();
  });

  test("adds a wallet with the button or Enter, then clears the input", () => {
    const { onAddWallet } = renderPanel();
    const input = screen.getByPlaceholderText("Enter wallet address");

    fireEvent.change(input, { target: { value: "  0x123  " } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAddWallet).toHaveBeenCalledWith("0x123");
    expect(input.value).toBe("");

    fireEvent.change(input, { target: { value: "0x456" } });
    fireEvent.submit(input);
    expect(onAddWallet).toHaveBeenCalledWith("0x456");
  });

  test("refreshes the NFTs once at a time and says when it's done", async () => {
    let finish;
    const onRefreshNFTs = jest.fn(() => new Promise((resolve) => (finish = resolve)));
    renderPanel({ wallets: ["0x123"], onRefreshNFTs });

    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(onRefreshNFTs).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Checking for new NFTs…")).toBeInTheDocument();

    finish(true);
    expect(await screen.findByText("The NFTs are up to date.")).toBeInTheDocument();
  });

  test("has nothing to refresh without wallets", () => {
    renderPanel();
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();
  });

  test("ignores an empty wallet address", () => {
    const { onAddWallet } = renderPanel();

    fireEvent.change(screen.getByPlaceholderText("Enter wallet address"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAddWallet).not.toHaveBeenCalled();
  });

  test("shows an error and keeps the input when the wallet is a duplicate", () => {
    renderPanel({ onAddWallet: jest.fn(() => false) });
    const input = screen.getByPlaceholderText("Enter wallet address");

    fireEvent.change(input, { target: { value: "0x123" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(screen.getByRole("alert")).toHaveTextContent("already in the list");
    expect(input.value).toBe("0x123");
  });

  test("lists wallets and removes one", () => {
    const { onRemoveWallet } = renderPanel({ wallets: ["0x123", "0x456"] });

    expect(screen.getByText("0x123")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove 0x456" }));
    expect(onRemoveWallet).not.toHaveBeenCalled();
    expect(screen.getByText("Remove 0x456?")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onRemoveWallet).toHaveBeenCalledWith("0x456");
  });

  test("shows how many NFTs each wallet holds, or that it couldn't be loaded", () => {
    renderPanel({
      wallets: ["0x123", "0x456", "0x789"],
      walletNFTs: [
        { wallet: "0x123", nfts: [{}, {}], failed: false },
        { wallet: "0x456", nfts: [], failed: true },
      ],
      nftsLoading: true,
    });
    const rows = screen.getAllByRole("listitem");

    expect(rows[0]).toHaveTextContent("2 NFTs");
    expect(rows[1]).toHaveTextContent("Couldn't load");
    expect(rows[2]).toHaveTextContent("Loading…");
  });

  test("keeps a wallet when removing it is cancelled", () => {
    const { onRemoveWallet } = renderPanel({ wallets: ["0x123"] });
    fireEvent.click(screen.getByRole("button", { name: "Remove 0x123" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onRemoveWallet).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Remove 0x123" })).toBeInTheDocument();
  });

  test("closes with the close button and with Escape", () => {
    const { onClose } = renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Close control panel" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  test("closes when clicking outside the panel, not inside it", () => {
    const { onClose } = renderPanel();
    const dialog = screen.getByRole("dialog");

    fireEvent.mouseDown(dialog);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseDown(dialog.parentElement);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("shows the current interval in seconds on the Display tab", () => {
    renderPanel({ interval: 4000 });
    openDisplayTab();

    expect(screen.getByRole("tab", { name: "Display" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText("Interval")).toHaveValue(4);
  });

  test("updates the interval in milliseconds", () => {
    const { onUpdateSettings } = renderPanel();
    openDisplayTab();

    fireEvent.change(screen.getByLabelText("Interval"), { target: { value: "5" } });
    expect(onUpdateSettings).toHaveBeenCalledWith({ interval: 5000 });
  });

  test("follows an interval changed elsewhere, keeping what the user typed when it matches", () => {
    const props = { wallets: [], background: "#ffffff", onUpdateSettings: jest.fn() };
    const { rerender } = render(<ControlPanel {...props} interval={3000} />);
    openDisplayTab();
    const field = () => screen.getByLabelText("Interval");

    rerender(<ControlPanel {...props} interval={8000} />);
    expect(field()).toHaveValue(8);

    fireEvent.change(field(), { target: { value: "2.50" } });
    rerender(<ControlPanel {...props} interval={2500} />);
    expect(field()).toHaveDisplayValue("2.50");
  });

  test("rejects intervals below 1 second", () => {
    const { onUpdateSettings } = renderPanel();
    openDisplayTab();
    const input = screen.getByLabelText("Interval");

    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.change(input, { target: { value: "-2" } });
    fireEvent.change(input, { target: { value: "" } });

    expect(onUpdateSettings).not.toHaveBeenCalled();
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  test("shows the current background as the selected swatch", () => {
    renderPanel({ background: "#000000" });
    openDisplayTab();

    expect(screen.getByRole("radio", { name: "Black" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "White" })).toHaveAttribute("aria-checked", "false");
  });

  test("picks a preset background", () => {
    const { onUpdateSettings } = renderPanel();
    openDisplayTab();

    fireEvent.click(screen.getByRole("radio", { name: "Dark gray" }));
    expect(onUpdateSettings).toHaveBeenCalledWith({ background: "#262626" });
  });

  test("picks a custom background color", () => {
    const { onUpdateSettings } = renderPanel();
    openDisplayTab();

    fireEvent.input(screen.getByLabelText("Custom background color"), { target: { value: "#1E3A8A" } });
    expect(onUpdateSettings).toHaveBeenCalledWith({ background: "#1e3a8a" });
  });

  test("no preset is selected when the background is a custom color", () => {
    renderPanel({ background: "#1e3a8a" });
    openDisplayTab();

    const presets = within(screen.getByRole("radiogroup", { name: "Background" })).getAllByRole("radio");
    presets.forEach((radio) => expect(radio).toHaveAttribute("aria-checked", "false"));
    expect(screen.getByLabelText("Custom background color")).toHaveValue("#1e3a8a");
  });

  test("has a Collections tab", () => {
    renderPanel({ collections: [{ id: "a", name: "Night", enabled: false, items: [] }] });

    fireEvent.click(screen.getByRole("tab", { name: "Collections" }));
    expect(screen.getByRole("tab", { name: "Collections" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Night")).toBeInTheDocument();
  });

  test("Escape while renaming a collection doesn't close the panel", () => {
    const { onClose } = renderPanel({ collections: [{ id: "a", name: "Night", enabled: false, items: [] }] });

    fireEvent.click(screen.getByRole("tab", { name: "Collections" }));
    fireEvent.click(screen.getByRole("button", { name: "Rename Night" }));
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Collection name" }), { key: "Escape" });

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  describe("collection editor", () => {
    const walletNFTs = [
      { wallet: "0xW1", nfts: [{ name: "Dawn", image_url: "d.png", contract_address: "0xa", token_id: "1" }], failed: false },
    ];
    const openEditor = () => {
      fireEvent.click(screen.getByRole("tab", { name: "Collections" }));
      fireEvent.click(screen.getByRole("button", { name: "New collection" }));
    };

    test("New collection opens the editor with a default name, replacing the tabs", () => {
      renderPanel({ walletNFTs });
      openEditor();

      expect(screen.getByRole("form", { name: "New collection" })).toBeInTheDocument();
      expect(screen.getByLabelText("Name")).toHaveValue("Collection 1");
      expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    });

    test("Escape leaves the editor without closing the panel", () => {
      const { onClose } = renderPanel({ walletNFTs });
      openEditor();

      fireEvent.keyDown(document, { key: "Escape" });
      expect(onClose).not.toHaveBeenCalled();
      expect(screen.queryByRole("form")).not.toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Collections" })).toHaveAttribute("aria-selected", "true");

      fireEvent.keyDown(document, { key: "Escape" });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("a click outside the panel doesn't discard the editor", () => {
      const { onClose } = renderPanel({ walletNFTs });
      openEditor();

      fireEvent.mouseDown(screen.getByRole("dialog").parentElement);
      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByRole("form")).toBeInTheDocument();
    });

    test("Create passes the name and selected items", () => {
      const onCreateCollection = jest.fn();
      renderPanel({ walletNFTs, onCreateCollection });
      openEditor();

      fireEvent.click(screen.getByRole("button", { name: "Dawn" }));
      fireEvent.click(screen.getByRole("button", { name: "Create" }));

      expect(onCreateCollection).toHaveBeenCalledWith({ name: "Collection 1", items: ["0xa:1"] });
      expect(screen.queryByRole("form")).not.toBeInTheDocument();
    });

    test("editing an existing collection saves through onUpdateCollection", () => {
      const onUpdateCollection = jest.fn();
      renderPanel({
        walletNFTs,
        onUpdateCollection,
        collections: [{ id: "c1", name: "Morning", enabled: true, items: ["0xa:1"] }],
      });
      fireEvent.click(screen.getByRole("tab", { name: "Collections" }));
      fireEvent.click(screen.getByRole("button", { name: "Choose NFTs for Morning" }));

      expect(screen.getByText("Choose and order the NFTs in “Morning”")).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Early" } });
      fireEvent.click(screen.getByRole("button", { name: "Save" }));

      expect(onUpdateCollection).toHaveBeenCalledWith("c1", { name: "Early", items: ["0xa:1"] });
    });
  });

  describe("full screen (phone)", () => {
    const renderFullScreen = (props = {}) => renderPanel({ fullScreen: true, onClose: undefined, ...props });

    test("is the page's content, not a dialog, with no close button", () => {
      renderFullScreen();

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Control Panel" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Close control panel" })).not.toBeInTheDocument();
    });

    test("lets lists grow with the page instead of scrolling in a box", () => {
      renderFullScreen({ wallets: ["0x123"] });
      expect(screen.getByRole("list")).not.toHaveClass("max-h-[40vh]");
    });

    test("Escape leaves the collection editor and does nothing else", () => {
      renderFullScreen({ collections: [] });
      fireEvent.click(screen.getByRole("tab", { name: "Collections" }));
      fireEvent.click(screen.getByRole("button", { name: "New collection" }));
      expect(screen.getByRole("form", { name: "New collection" })).toBeInTheDocument();

      fireEvent.keyDown(document, { key: "Escape" });
      expect(screen.queryByRole("form", { name: "New collection" })).not.toBeInTheDocument();
      fireEvent.keyDown(document, { key: "Escape" });
      expect(screen.getByRole("region", { name: "Control Panel" })).toBeInTheDocument();
    });
  });

  test("lists scroll in a box inside the dialog", () => {
    renderPanel({ wallets: ["0x123"] });
    expect(screen.getByRole("list")).toHaveClass("max-h-[40vh]");
  });

  test("switches NFT details on and off from the Display tab", () => {
    const { onUpdateSettings } = renderPanel({
      details: { title: true, artist: true, description: false, collection: true, date: true },
    });
    openDisplayTab();

    expect(screen.getByText("Shown next to each artwork: 4 of 5.")).toBeInTheDocument();
    const description = screen.getByRole("switch", { name: "Description" });
    expect(description).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("switch", { name: "Artist" })).toHaveAttribute("aria-checked", "true");

    fireEvent.click(description);
    expect(onUpdateSettings).toHaveBeenLastCalledWith({
      details: { title: true, artist: true, description: true, collection: true, date: true },
    });
  });

  test("hides and shows the corner text from the Display tab", () => {
    const { onUpdateSettings } = renderPanel({ showPosition: true });
    openDisplayTab();

    const corner = screen.getByRole("switch", { name: /Corner text/ });
    expect(corner).toHaveAttribute("aria-checked", "true");
    fireEvent.click(corner);
    expect(onUpdateSettings).toHaveBeenLastCalledWith({ showPosition: false });
  });

  test("turns videos off and on from the Display tab", () => {
    const { onUpdateSettings } = renderPanel({ videos: false });
    openDisplayTab();

    const videos = screen.getByRole("switch", { name: /Videos/ });
    expect(videos).toHaveAttribute("aria-checked", "false");
    fireEvent.click(videos);
    expect(onUpdateSettings).toHaveBeenLastCalledWith({ videos: true });
  });

  test("sets the size of the details panel and of its text separately", () => {
    const { onUpdateSettings } = renderPanel({ panelSize: "small" });
    openDisplayTab();
    const panel = within(screen.getByRole("radiogroup", { name: "Panel size" }));
    const text = within(screen.getByRole("radiogroup", { name: "Text size" }));
    expect(panel.getByRole("radio", { name: "Small" })).toBeChecked();
    expect(text.getByRole("radio", { name: "Medium" })).toBeChecked();
    // Both sizes come before the list of details to switch on or off.
    const firstDetail = screen.getByRole("switch", { name: "Title" });
    for (const name of ["Panel size", "Text size"]) {
      const group = screen.getByRole("radiogroup", { name });
      expect(group.compareDocumentPosition(firstDetail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }

    fireEvent.click(panel.getByRole("radio", { name: "Large" }));
    expect(onUpdateSettings).toHaveBeenLastCalledWith({ panelSize: "large" });
    fireEvent.click(text.getByRole("radio", { name: "Small" }));
    expect(onUpdateSettings).toHaveBeenLastCalledWith({ textSize: "small" });
  });

  test("shows a chosen NFT from the Play tab, by collection", async () => {
    const nft = (name) => ({ name, image_url: `${name}.png`, contract_address: "0xa", token_id: "1" });
    const night = { id: "n", name: "Night" };
    const onShowNow = jest.fn().mockResolvedValue(true);
    renderPanel({
      onShowNow,
      playlist: [
        { key: "0xa:1", nft: nft("Dusk"), collection: night },
        { key: "0xa:1", nft: nft("Dusk"), collection: { id: "d", name: "Day" } },
      ],
    });
    fireEvent.click(screen.getByRole("tab", { name: "Play" }));

    const group = within(screen.getByRole("region", { name: "Day" }));
    fireEvent.click(group.getByRole("button", { name: "Show Dusk now" }));
    expect(onShowNow).toHaveBeenCalledWith("0xa:1", "d");
    expect(await screen.findByText(/“Dusk” sent to the display/)).toBeInTheDocument();
  });

  test("pauses and plays from the Play tab", () => {
    const nft = { name: "Dusk", image_url: "Dusk.png", contract_address: "0xa", token_id: "1" };
    const onSetPaused = jest.fn();
    const playlist = [{ key: "0xa:1", nft, collection: null }];
    const { rerender } = render(
      <ControlPanel wallets={[]} interval={3000} playlist={playlist} onSetPaused={onSetPaused} />
    );
    fireEvent.click(screen.getByRole("tab", { name: "Play" }));

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(onSetPaused).toHaveBeenLastCalledWith(true);

    rerender(<ControlPanel wallets={[]} interval={3000} playlist={playlist} onSetPaused={onSetPaused} paused />);
    expect(screen.getByText("Paused. Choose an NFT to show it.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(onSetPaused).toHaveBeenLastCalledWith(false);
  });

  test("the Play tab says when nothing is being played", () => {
    renderPanel();
    fireEvent.click(screen.getByRole("tab", { name: "Play" }));
    expect(screen.getByText("No NFTs are being played right now.")).toBeInTheDocument();
  });

  test("says when only the artwork is shown", () => {
    renderPanel({ details: { title: false, artist: false, description: false, collection: false, date: false } });
    openDisplayTab();
    expect(screen.getByText("Only the artwork is shown.")).toBeInTheDocument();
  });
});
