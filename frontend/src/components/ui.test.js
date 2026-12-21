import React from "react";
import { render, screen } from "@testing-library/react";
import { MiddleEllipsis } from "./ui";

const ADDRESS = "0x23C3a9b1D04E5f6a7B8c9D0e1F2a3B4c5D6F857DE";

describe("MiddleEllipsis", () => {
  it("keeps the end of a long text in its own part that never shrinks", () => {
    const { container } = render(<MiddleEllipsis text={ADDRESS} />);
    const [head, tail] = container.querySelectorAll('[aria-hidden="true"]');
    expect(head).toHaveTextContent(ADDRESS.slice(0, -6));
    expect(head).toHaveClass("truncate");
    expect(tail).toHaveTextContent("F857DE");
    expect(tail).toHaveClass("shrink-0");
  });

  it("gives screen readers and the tooltip the whole text", () => {
    render(<MiddleEllipsis text={ADDRESS} />);
    expect(screen.getByText(ADDRESS)).toHaveClass("sr-only");
    expect(screen.getByTitle(ADDRESS)).toBeInTheDocument();
  });

  it("shows a short text in one piece", () => {
    const { container } = render(<MiddleEllipsis text="0x123" />);
    expect(screen.getByText("0x123")).toHaveAttribute("title", "0x123");
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
  });
});
