import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DatePicker } from "./calendar";

afterEach(() => {
  cleanup();
});

describe("DatePicker", () => {
  it("opens compact single-month calendar with Today shortcut and selects a date", () => {
    const onChange = vi.fn();
    render(<DatePicker value="2026-12-18" onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: /dec 18, 2026/i }));
    expect(screen.getByText("December 2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "December 25, 2026" }));
    expect(onChange).toHaveBeenCalledWith("2026-12-25");
  });
});
