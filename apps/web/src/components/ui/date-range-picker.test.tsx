import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateRangePicker, formatDateRangeDisplay } from "./date-range-picker";

afterEach(() => {
  cleanup();
});

describe("DateRangePicker", () => {
  it("formats same-month, cross-month, and single-day date ranges cleanly", () => {
    expect(formatDateRangeDisplay("2026-12-09", "2026-12-15")).toBe("Dec 9 – 15, 2026");
    expect(formatDateRangeDisplay("2026-11-28", "2026-12-04")).toBe("Nov 28 – Dec 4, 2026");
    expect(formatDateRangeDisplay("2026-12-15", "2026-12-15")).toBe("Dec 15, 2026");
  });

  it("opens presets and dual-month calendar, previews Last 7 days, and commits on Apply", () => {
    const onChange = vi.fn();
    render(<DateRangePicker from="" to="" placeholder="Submitted date" onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: /submitted date/i }));
    expect(screen.getByRole("button", { name: "Last 7 days" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Year to date" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Last 7 days" }));
    expect(screen.getByText("7 days")).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    const arg = onChange.mock.calls[0]?.[0] as { from: string; to: string };
    expect(arg.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(arg.to).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
