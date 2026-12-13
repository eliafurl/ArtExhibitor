import React from "react";
import { render, fireEvent, screen } from "@testing-library/react";
import ControlPanel from "./ControlPanel";

const renderPanel = (props = {}) => {
  const handlers = {
    onAddWallet: jest.fn(),
    onRemoveWallet: jest.fn(),
    onUpdateSettings: jest.fn(),
    onClose: jest.fn(),
  };
  render(<ControlPanel wallets={[]} interval={3000} {...handlers} {...props} />);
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
    expect(onRemoveWallet).toHaveBeenCalledWith("0x456");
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
    expect(screen.getByLabelText("Interval:")).toHaveValue(4);
  });

  test("updates the interval in milliseconds", () => {
    const { onUpdateSettings } = renderPanel();
    openDisplayTab();

    fireEvent.change(screen.getByLabelText("Interval:"), { target: { value: "5" } });
    expect(onUpdateSettings).toHaveBeenCalledWith({ interval: 5000 });
  });

  test("rejects intervals below 1 second", () => {
    const { onUpdateSettings } = renderPanel();
    openDisplayTab();
    const input = screen.getByLabelText("Interval:");

    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.change(input, { target: { value: "-2" } });
    fireEvent.change(input, { target: { value: "" } });

    expect(onUpdateSettings).not.toHaveBeenCalled();
    expect(input).toHaveAttribute("aria-invalid", "true");
  });
});
