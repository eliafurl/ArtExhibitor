import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Notice, { NOTICE_TIMEOUT_MS } from "./Notice";

describe("Notice", () => {
  test("renders nothing without a message", () => {
    const { container } = render(<Notice message={null} onDismiss={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  test("shows the message as an alert and can be dismissed", () => {
    const onDismiss = vi.fn();
    render(<Notice message="Couldn't save" onDismiss={onDismiss} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalled();
  });

  test("hides itself after a while", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<Notice message="Couldn't save" onDismiss={onDismiss} />);

    act(() => vi.advanceTimersByTime(NOTICE_TIMEOUT_MS - 1));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalled();
    vi.useRealTimers();
  });
});
