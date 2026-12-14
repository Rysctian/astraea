import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Toaster, toast } from "./sonner";

describe("shadcn Toaster (sonner)", () => {
  it("renders success and error toast notifications", async () => {
    render(<Toaster />);

    act(() => {
      toast.success("Record saved", { description: "Changes synced to server." });
      toast.error("Save failed", { description: "Validation error." });
    });

    expect(await screen.findByText("Record saved")).toBeInTheDocument();
    expect(await screen.findByText("Changes synced to server.")).toBeInTheDocument();
    expect(await screen.findByText("Save failed")).toBeInTheDocument();
  });
});
