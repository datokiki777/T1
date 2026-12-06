import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../App";
import { useAppStore } from "../../app/store";
import {
  resetAppForTest,
  openGroupMenu,
  expandFirstPeriod,
  mockModalPrompt,
  mockModalConfirm,
  getModalOpenCount,
  resetModalOpenCount,
} from "../../test/resetAppForTest";

async function setupClientInPeriod(user: ReturnType<typeof userEvent.setup>) {
  mockModalPrompt("Visit Group");
  render(<App />);
  await screen.findByText("Select group");
  await openGroupMenu();
  await user.click(screen.getByRole("button", { name: "+ Group" }));
  await user.click(screen.getByRole("button", { name: "+ New period" }));
  await expandFirstPeriod(user);
  fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-01-01" } });
  fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-01-07" } });
  await user.click(screen.getByRole("button", { name: "+ Add client" }));
  await user.click(screen.getByRole("button", { name: "Set visit date and days" }));
}

describe("client days vs. period dates", () => {
  beforeEach(async () => {
    await resetAppForTest();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("stays silent when the client's days fit inside the period", async () => {
    const user = userEvent.setup();
    await setupClientInPeriod(user);
    resetModalOpenCount();

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-03" } });
    await user.click(screen.getByRole("button", { name: "Set number of days" }));
    await user.click(screen.getByRole("button", { name: "3" })); // Jan 3-5, inside Jan 1-7

    expect(getModalOpenCount()).toBe(0);
    expect(useAppStore.getState().highlightedPeriodId).toBeNull();
  });

  it("warns when the days run past the period; 'Edit period' flashes the period dates and DOES save the out-of-range value", async () => {
    const user = userEvent.setup();
    await setupClientInPeriod(user);
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-06" } });

    resetModalOpenCount();
    mockModalConfirm(true); // "Edit period"
    await user.click(screen.getByRole("button", { name: "Set number of days" }));
    await user.click(screen.getByRole("button", { name: "3" })); // Jan 6-8 > period end Jan 7

    expect(getModalOpenCount()).toBe(1);
    const periodId = useAppStore.getState().periods[0].id;
    await waitFor(() => expect(useAppStore.getState().highlightedPeriodId).toBe(periodId));
    // The visit panel closes so the period dates are in view.
    await waitFor(() => expect(screen.queryByLabelText("Date")).not.toBeInTheDocument());
    // "Edit period" is correcting FOR this value, so it's the one kept.
    expect(useAppStore.getState().clientRows[0].visitDays).toBe(3);
  });

  it("'Keep as is' means keep the PERIOD as is — the out-of-range day count is discarded, never saved at all", async () => {
    const user = userEvent.setup();
    await setupClientInPeriod(user);
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-06" } });

    mockModalConfirm(false); // "Keep as is"
    await user.click(screen.getByRole("button", { name: "Set number of days" }));
    await user.click(screen.getByRole("button", { name: "3" }));

    expect(useAppStore.getState().highlightedPeriodId).toBeNull();
    // Not 3 — the problematic value was checked BEFORE saving, so
    // declining "Edit period" means it was never written in the first
    // place, not written-then-silently-kept. It stays at the 1 day that
    // picking the date marked automatically.
    expect(useAppStore.getState().clientRows[0].visitDays).toBe(1);
    expect(screen.getByRole("button", { name: "Set number of days" })).toHaveTextContent("1");
  });

  it("more days than the whole period (no date): warns; 'Keep as is' discards the day count entirely", async () => {
    const user = userEvent.setup();
    await setupClientInPeriod(user); // period Jan 1-7 = 7 days
    resetModalOpenCount();
    mockModalConfirm(false); // "Keep as is"

    await user.click(screen.getByRole("button", { name: "Set number of days" }));
    await user.click(screen.getByRole("button", { name: "8" }));

    expect(getModalOpenCount()).toBe(1);
    expect(useAppStore.getState().clientRows[0].visitDays).toBeNull();
    expect(screen.getByRole("button", { name: "Set number of days" })).toHaveTextContent("—");
  });

  it("a date past the period: 'Keep as is' discards the date entirely, input reverts to empty", async () => {
    const user = userEvent.setup();
    await setupClientInPeriod(user);
    mockModalConfirm(false);

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-02-10" } });

    await waitFor(() => expect(getModalOpenCount()).toBeGreaterThan(0));
    await waitFor(() => expect(useAppStore.getState().clientRows[0].visitDate).toBeNull());
    expect(screen.getByLabelText("Date")).toHaveValue("");
  });

  it("picking a date marks one day automatically; a days value already chosen is kept", async () => {
    const user = userEvent.setup();
    await setupClientInPeriod(user);

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-03" } });
    expect(useAppStore.getState().clientRows[0].visitDays).toBe(1);
    expect(screen.getByRole("button", { name: "Set number of days" })).toHaveTextContent("1");

    await user.click(screen.getByRole("button", { name: "Set number of days" }));
    await user.click(screen.getByRole("button", { name: "3" }));
    expect(useAppStore.getState().clientRows[0].visitDays).toBe(3);

    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-02" } });
    expect(useAppStore.getState().clientRows[0].visitDays).toBe(3); // not reset to 1
  });
});
