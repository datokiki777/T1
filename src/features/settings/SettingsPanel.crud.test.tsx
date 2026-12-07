import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../App";
import { db } from "../../db/database";
import { resetAppForTest, openGroupMenu, expandFirstPeriod, mockModalPrompt, mockModalConfirm, getModalOpenCount, resetModalOpenCount } from "../../test/resetAppForTest";

async function openSettings(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("tab", { name: /Settings/ }));
  await screen.findByRole("heading", { name: "Delete all data" });
}

describe("Settings — defaults, currency display, destructive-action confirmation, clear data", () => {
  beforeEach(async () => {
    await resetAppForTest();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("uses the configured default salary for newly created groups", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Select group");
    await openSettings(user);

    const salaryInput = screen.getByLabelText("Default salary / month");
    await user.clear(salaryInput);
    await user.type(salaryInput, "500");

    await waitFor(async () => {
      const stored = await db.settings.get("app");
      expect(stored?.defaultSalary).toBe(500);
    });

    // Go back to Edit and create a group — it should pick up the new defaults.
    await user.click(screen.getByRole("tab", { name: "Edit" }));
    mockModalPrompt("New Defaults Group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));

    await waitFor(async () => {
      const groups = await db.groups.toArray();
      expect(groups).toHaveLength(1);
      expect(groups[0].defaultSalary).toBe(500);
    });
  });

  it("changing the currency display symbol never touches stored numeric values", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Currency Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await screen.findByRole("button", { name: "+ New period" });
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
    await screen.findByRole("button", { name: "+ Add client" });
    await user.click(screen.getByRole("button", { name: "+ Add client" }));

    const table = screen.getByRole("table");
    await user.type(within(table).getAllByPlaceholderText("0")[0], "1234");

    await openSettings(user);
    await user.click(screen.getByRole("button", { name: "€ Euro" }));
    await user.click(screen.getByRole("button", { name: "$ US Dollar" }));

    await waitFor(async () => {
      const stored = await db.settings.get("app");
      expect(stored?.currencySymbol).toBe("$");
    });

    // The Overview KPI should now show the new symbol as a prefix — it
    // starts collapsed by default now, so open it first.
    await user.click(screen.getByRole("tab", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: /Overview/ }));
    await waitFor(() => {
      expect(screen.getAllByText("$1234").length).toBeGreaterThan(0);
    });

    // The underlying stored Amount value must be completely unchanged.
    const rows = await db.clientRows.toArray();
    expect(rows[0].amount).toBe("1234");
  });

  it("the currency picker is our own modal (not a native <select>), and closes on Cancel or tapping outside without changing anything", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Select group");
    await openSettings(user);

    const currencyBtn = screen.getByRole("button", { name: "€ Euro" });
    await user.click(currencyBtn);

    // All 5 options listed inside the modal, current one visually
    // distinguished. Scoped to the modal card to avoid ambiguity with
    // the trigger button behind it (also showing "€ Euro").
    const modalCard = screen.getByText("Choose currency").closest('[class*="currencyModalCard"]') as HTMLElement;
    const activeOption = within(modalCard).getByRole("button", { name: "€ Euro" });
    expect(activeOption.className).toMatch(/currencyOptionActive/);
    expect(within(modalCard).getAllByText(/Euro|US Dollar|British Pound|Georgian Lari|Russian Ruble/)).toHaveLength(5);

    // Cancel closes it without changing the selection.
    await user.click(within(modalCard).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Choose currency")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "€ Euro" })).toBeInTheDocument();

    // Reopen, then tap the overlay (outside the card) — also closes,
    // also no change.
    await user.click(screen.getByRole("button", { name: "€ Euro" }));
    const overlay = screen.getByText("Choose currency").closest('[class*="currencyModalOverlay"]') as HTMLElement;
    await user.click(overlay);
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "€ Euro" })).toBeInTheDocument();
  });

  it("skips the confirmation dialog for destructive actions when the setting is turned off", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Group To Delete");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await screen.findByRole("button", { name: /Group To Delete/ });

    await openSettings(user);
    await user.click(screen.getByLabelText(/Confirm destructive actions/));

    resetModalOpenCount();
    await user.click(screen.getByRole("tab", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(getModalOpenCount()).toBe(0);
    await waitFor(async () => {
      expect(await db.groups.count()).toBe(0);
    });
  });

  it("still confirms destructive actions by default (setting left on)", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Group Kept");
    mockModalConfirm(false); // decline

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await screen.findByRole("button", { name: /Group Kept/ });

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(getModalOpenCount()).toBeGreaterThan(0);
    expect(await db.groups.count()).toBe(1); // declined -> still there
  });

  it("requires typing the exact confirmation phrase before 'clear all data' is enabled", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Group X");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await screen.findByRole("button", { name: /Group X/ });

    await openSettings(user);
    const clearBtn = screen.getByRole("button", { name: "Delete all data" });
    expect(clearBtn).toBeDisabled();

    const confirmInput = screen.getByPlaceholderText("DELETE");
    await user.type(confirmInput, "wrong phrase");
    expect(clearBtn).toBeDisabled();

    await user.clear(confirmInput);
    await user.type(confirmInput, "DELETE");
    expect(clearBtn).toBeEnabled();

    await user.click(clearBtn);

    await waitFor(async () => {
      expect(await db.groups.count()).toBe(0);
    });
    expect(screen.getByText("All data deleted.")).toBeInTheDocument();
  });

  it("the Theme setting switches the page theme and remembers it; classic is the default", async () => {
    const user = userEvent.setup();
    window.localStorage.removeItem("app-theme");
    render(<App />);
    await screen.findByText("Select group");
    await openSettings(user);

    const classic = screen.getByRole("radio", { name: "Classic (blue)" });
    const teal = screen.getByRole("radio", { name: "Teal" });
    expect(classic).toHaveAttribute("aria-checked", "true");

    await user.click(teal);
    expect(document.documentElement.dataset.theme).toBe("teal");
    expect(window.localStorage.getItem("app-theme")).toBe("teal");
    expect(teal).toHaveAttribute("aria-checked", "true");

    await user.click(classic);
    expect(document.documentElement.dataset.theme).toBe("classic");
    expect(window.localStorage.getItem("app-theme")).toBe("classic");
  });
});
