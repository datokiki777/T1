import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../App";
import { resetAppForTest } from "../../test/resetAppForTest";

// Own file on purpose: useBackToClose keeps module-level history bookkeeping,
// and other test files' unmounts (history.back() with no entry to pop in
// jsdom) can leave it out of step. A fresh module per file avoids that.
describe("Settings — Android Back", () => {
  beforeEach(async () => {
    await resetAppForTest();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  async function openSettings(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("tab", { name: /Settings/ }));
    await screen.findByRole("heading", { name: "Delete all data" });
  }

  it("Android Back closes Settings and returns to the mode it was opened from", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Select group");
    await user.click(screen.getByRole("tab", { name: "Review" }));
    await openSettings(user);

    act(() => {
      window.history.back();
    });
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Delete all data" })).toBeNull());
    expect(screen.getByRole("tab", { name: "Review" })).toHaveAttribute("aria-selected", "true");

    // Closing with the gear button again leaves no stray history entry behind.
    await openSettings(user);
    await user.click(screen.getByRole("tab", { name: /Settings/ }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Delete all data" })).toBeNull());
  });
});
