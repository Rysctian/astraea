import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { setThemePreference } from "@/lib/theme";
import { ThemeToggle } from "./theme-toggle";

afterEach(() => {
  cleanup();
  setThemePreference("light");
  window.localStorage.removeItem("astraea-theme");
});

describe("ThemeToggle", () => {
  it("toggles between light and dark mode on 1-click and persists preference", () => {
    setThemePreference("light");
    render(<ThemeToggle />);

    expect(document.documentElement.classList.contains("dark")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: /switch to dark mode/i }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("astraea-theme")).toBe("dark");

    fireEvent.click(screen.getByRole("button", { name: /switch to light mode/i }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(window.localStorage.getItem("astraea-theme")).toBe("light");
  });

  it("opens Appearance menu to pick Dark, Light, or System", async () => {
    setThemePreference("light");
    render(<ThemeToggle />);

    const trigger = screen.getByRole("button", { name: /appearance settings/i });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });

    const darkOption = await screen.findByRole("menuitem", { name: /^dark$/i });
    fireEvent.click(darkOption);

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("astraea-theme")).toBe("dark");
  });
});
