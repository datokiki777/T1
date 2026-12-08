import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, cleanup, within, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../App";
import { useAppStore } from "../../app/store";
import type { DoneStatus } from "../../shared/types/domain";
import { resetAppForTest, openGroupMenu, expandFirstPeriod, mockModalPrompt, mockModalConfirm } from "../../test/resetAppForTest";

async function setupOneClient(user: ReturnType<typeof userEvent.setup>) {
  await openGroupMenu();
  await user.click(screen.getByRole("button", { name: "+ Group" }));
  await screen.findByRole("button", { name: "+ New period" });
  await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
  await screen.findByRole("button", { name: "+ Add client" });
  await user.click(screen.getByRole("button", { name: "+ Add client" }));

  const table = screen.getByRole("table");
  await user.type(within(table).getByPlaceholderText("Client name"), "Acme Corp");
  await user.type(within(table).getByPlaceholderText("City"), "Tbilisi");
  await user.click(within(table).getByRole("button", { name: /Add note|Saved/ }));
  await user.type(screen.getByPlaceholderText("Private note for this client..."), "wants a discount");
}

describe("Review/Search module — matches the old app's search behavior", () => {
  beforeEach(async () => {
    await resetAppForTest();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("finds a client by partial name match, with no page reload (pure client-side filtering)", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Search Group");

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    await user.click(screen.getByRole("tab", { name: "Review" }));

    const searchInput = screen.getByPlaceholderText(/Search client/);
    await user.type(searchInput, "acme"); // partial + lowercase

    expect(await screen.findByText("Corp")).toBeInTheDocument(); // highlighted remainder of "Acme Corp"
  });

  it("finds a client by partial address/city match", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Search Group");

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    await user.click(screen.getByRole("tab", { name: "Review" }));
    await user.type(screen.getByPlaceholderText(/Search client/), "bilis");

    // Scoped to the search-result button specifically — "Acme Corp" is
    // now also always visible in the Review list body below, since
    // group cards no longer collapse.
    expect(await screen.findByRole("button", { name: /Acme Corp/ })).toBeInTheDocument();
  });

  it("finds a client by partial comment/notes match", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Search Group");

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    await user.click(screen.getByRole("tab", { name: "Review" }));
    await user.type(screen.getByPlaceholderText(/Search client/), "discount");

    expect(await screen.findByRole("button", { name: /Acme Corp/ })).toBeInTheDocument();
  });

  it("shows 'No results' for a query that matches nothing, and clears instantly as you type", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Search Group");

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    await user.click(screen.getByRole("tab", { name: "Review" }));
    const searchInput = screen.getByPlaceholderText(/Search client/);

    await user.type(searchInput, "zzz-nomatch");
    expect(await screen.findByText("No results")).toBeInTheDocument();

    await user.clear(searchInput);
    // With an empty query the results dropdown should disappear entirely.
    expect(screen.queryByText("No results")).not.toBeInTheDocument();
  });

  it("clicking a result opens the client in Edit mode and highlights its row", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Search Group");
    mockModalConfirm(true);

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    await user.click(screen.getByRole("tab", { name: "Review" }));
    await user.type(screen.getByPlaceholderText(/Search client/), "acme");

    const resultButton = (await screen.findByText("Corp")).closest("button")!;
    await user.click(resultButton);

    // Should have switched back to Edit mode automatically.
    expect(await screen.findByRole("table")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Acme Corp")).toBeInTheDocument();
  });

  it("Review browse list shows the group/period/client hierarchy read-only", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Browse Group");

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    await user.click(screen.getByRole("tab", { name: "Review" }));

    // Group cards are always expanded in Review mode now — no toggle to click.

    // Period card (native <details>) — expand to see the client list.
    const periodSummary = await screen.findByText(/\d clients?/);
    await user.click(periodSummary);

    expect(await screen.findByText("Acme Corp")).toBeInTheDocument();
    expect(screen.getByText(/wants a discount/)).toBeInTheDocument();
  });

  it("the client whose visit covers today is marked current in Review and Edit; others are not", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Today Group");

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    const rowId = useAppStore.getState().clientRows[0].id;
    const d = new Date();
    const iso = (x: Date) =>
      `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
    const yesterday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);

    act(() => {
      useAppStore.getState().updateClientRow(rowId, { visitDate: iso(d), visitDays: 1 });
    });
    expect(document.querySelector(`tr[data-row-id="${rowId}"]`)!.className).toMatch(/currentRow/);

    await user.click(screen.getByRole("tab", { name: "Review" }));
    await user.click((await screen.findByText(/\d clients?/)).closest("summary")!);
    expect((await screen.findByText("Acme Corp")).closest('[class*="clientItem"]')!.className).toMatch(
      /clientItemCurrent/,
    );

    act(() => {
      useAppStore.getState().updateClientRow(rowId, { visitDate: iso(yesterday), visitDays: 1 });
    });
    expect(screen.getByText("Acme Corp").closest('[class*="clientItem"]')!.className).not.toMatch(
      /clientItemCurrent/,
    );
  });

  it("typing a European date finds the client whose visit covers it and shows the Visit line", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Date Group");

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    const rowId = useAppStore.getState().clientRows[0].id;
    act(() => {
      useAppStore.getState().updateClientRow(rowId, { visitDate: "2026-03-10", visitDays: 3 });
    });

    await user.click(screen.getByRole("tab", { name: "Review" }));
    const input = await screen.findByPlaceholderText(/Search client/);
    await user.type(input, "11/03");

    const resultCards = () => document.querySelectorAll('[class*="resultCard"]');
    expect(resultCards()).toHaveLength(1);
    // The typed date is highlighted on the Visit line, on the day that matched.
    const mark = (await screen.findByText("11/03", { selector: "mark" })) as HTMLElement;
    expect(mark.parentElement!.textContent).toContain("11/03/2026 · 3 days from 10/03/2026");

    await user.clear(input);
    await user.type(input, "13/03");
    expect(resultCards()).toHaveLength(0);
  });

  it("Android Back folds an expanded period card in Edit mode", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Edit Back Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await screen.findByRole("button", { name: "+ New period" });
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    // Close the menu the way a user would and let its history pop settle.
    await openGroupMenu();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });

    await expandFirstPeriod(user);
    const [btn] = screen.getAllByTestId("period-collapse-btn");
    expect(screen.queryByText("Paid Weeks")).not.toBeNull();

    await act(async () => {
      window.history.back();
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(screen.queryByText("Paid Weeks")).toBeNull();
    expect(btn).toBeInTheDocument();
  });

  it("Android Back folds an open period card instead of leaving the app", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Back Group");

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    // Close the Edit menu the way a user would, and let its history pop settle
    // before going to Review (jsdom merges back-to-back history.back() calls).
    await openGroupMenu();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
    await user.click(screen.getByRole("tab", { name: "Review" }));
    const summary = (await screen.findByText(/\d clients?/)).closest("summary")!;
    const details = summary.closest("details")!;
    await user.click(summary);
    expect(details.open).toBe(true);

    await act(async () => {
      window.history.back();
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(details.open).toBe(false);

    // Folding by tapping leaves no extra history entry to trip over.
    await user.click(summary);
    expect(details.open).toBe(true);
    await user.click(summary);
    expect(details.open).toBe(false);
  });

  it("a collapsed group card shows every status color present (not just Done), matching the old app", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Multi Status Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);

    const table = screen.getByRole("table");

    // Row 1 -> Done (1 click), Row 2 -> Fail (2 clicks), Row 3 -> Fixed
    // (3 clicks), Row 4 -> Wrong (4 clicks).
    for (let i = 0; i < 4; i++) {
      await user.click(screen.getByRole("button", { name: "+ Add client" }));
    }
    const statusButtons = within(table).getAllByRole("button", { name: "—" });
    expect(statusButtons).toHaveLength(4);
    for (let row = 0; row < 4; row++) {
      for (let clicks = 0; clicks <= row; clicks++) {
        await user.click(statusButtons[row]);
      }
    }

    await user.click(screen.getByRole("tab", { name: "Review" }));

    // Group card is always expanded now — must show all four status
    // colors at once, not just a single green "total" badge. Scoped to
    // just the header row (not the whole section) since the body below
    // is always rendered too now and has its own numeric-looking text
    // (money amounts) that would otherwise pollute this count.
    const groupHeading = screen.getByRole("heading", { name: "Multi Status Group" });
    const groupHeader = groupHeading.closest("section")!.firstElementChild as HTMLElement;
    // The badge classes are hashed by CSS Modules, so assert by the
    // actual visible counts instead of a specific class name.
    const badgeTexts = within(groupHeader)
      .getAllByText(/^[0-9]+$/)
      .map((el) => el.textContent);
    expect(badgeTexts).toEqual(["1", "1", "1", "1"]); // Done, Fail, Fixed, Wrong
  });

  it("the period's paid-weeks badge is red when underpaid and turns green once fully paid", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Paid Weeks Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);

    // 14-day span = exactly 2 weeks.
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-01-01" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-01-15" } });
    fireEvent.change(screen.getByLabelText("Paid Weeks"), { target: { value: "1" } });

    await user.click(screen.getByRole("tab", { name: "Review" }));
    // Group card is always expanded now — no toggle to click.

    const badge = await screen.findByText("💰 1w / 2w");
    expect(badge.className).toMatch(/badgeUnpaid/);

    // Bump paid weeks up to fully cover the period's actual span.
    await user.click(screen.getByRole("tab", { name: "Edit" }));
    await expandFirstPeriod(user); // periods remount collapsed when leaving/returning to Edit
    fireEvent.change(screen.getByLabelText("Paid Weeks"), { target: { value: "2" } });
    await user.click(screen.getByRole("tab", { name: "Review" }));

    const paidBadge = await screen.findByText("💰 2w / 2w");
    expect(paidBadge.className).toContain("badgePaid");
    expect(paidBadge.className).not.toContain("badgeUnpaid");
  });

  it("Review mode also lists a group's periods in date order, not creation order", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Review Sort Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));

    // Create the LATER-dated period first...
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-06-01" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-06-08" } });

    // ...then the EARLIER-dated one second.
    await user.click(screen.getByRole("button", { name: "+ Add period" }));
    const collapseButtons = screen.getAllByTestId("period-collapse-btn");
    await user.click(collapseButtons[1]);
    const fromInputs = screen.getAllByLabelText("From");
    const toInputs = screen.getAllByLabelText("To");
    fireEvent.change(toInputs[1], { target: { value: "2026-01-08" } });
    fireEvent.change(fromInputs[1], { target: { value: "2026-01-01" } });

    await user.click(screen.getByRole("tab", { name: "Review" }));
    // Group card is always expanded now — no toggle to click.

    const ranges = await screen.findAllByText(/\d{2}\/\d{2}\/\d{4} → \d{2}\/\d{2}\/\d{4}/);
    expect(ranges[0]).toHaveTextContent("01/01/2026 → 08/01/2026");
    expect(ranges[1]).toHaveTextContent("01/06/2026 → 08/06/2026");
  });

  it("a manual reorder in Edit mode's sort mode shows up immediately in Review mode too, with no reload needed", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Live Sort Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);

    for (const name of ["First", "Second"]) {
      await user.click(screen.getByRole("button", { name: "+ Add client" }));
      const table = screen.getByRole("table");
      const inputs = within(table).getAllByPlaceholderText("Client name");
      await user.type(inputs[inputs.length - 1], name);
    }

    // Move "Second" above "First" using the sort-mode buttons.
    await user.click(screen.getByRole("checkbox", { name: "Sort clients" }));
    await user.click(screen.getAllByLabelText("Move client up")[1]);
    await user.click(screen.getByRole("checkbox", { name: "Sort clients" }));

    // Switch straight to Review — no reload, no remount — and confirm it
    // already reflects the new order, not the original typing order.
    await user.click(screen.getByRole("tab", { name: "Review" }));
    await screen.findByText("Second");
    const bodyText = document.body.textContent ?? "";
    expect(bodyText.indexOf("Second")).toBeLessThan(bodyText.indexOf("First"));
  });

  it("Review mode also highlights the period that contains today's date, same as Edit mode", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Review Today Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));

    const today = new Date();
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    const addDays = (base: Date, n: number) => {
      const copy = new Date(base);
      copy.setDate(copy.getDate() + n);
      return copy;
    };

    // Period spanning today.
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: iso(addDays(today, -2)) } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: iso(addDays(today, 2)) } });

    // A second period, well in the future.
    await user.click(screen.getByRole("button", { name: "+ Add period" }));
    const collapseButtons = screen.getAllByTestId("period-collapse-btn");
    await user.click(collapseButtons[1]);
    const fromInputs = screen.getAllByLabelText("From");
    const toInputs = screen.getAllByLabelText("To");
    fireEvent.change(fromInputs[1], { target: { value: iso(addDays(today, 30)) } });
    fireEvent.change(toInputs[1], { target: { value: iso(addDays(today, 37)) } });

    await user.click(screen.getByRole("tab", { name: "Review" }));

    const ranges = await screen.findAllByText(/\d{2}\/\d{2}\/\d{4} → \d{2}\/\d{2}\/\d{4}/);
    const summaries = ranges.map((el) => el.closest("summary")!);
    expect(summaries[0].className).toMatch(/periodSummaryCurrent/);
    expect(summaries[1].className).not.toMatch(/periodSummaryCurrent/);
    expect(summaries[0].closest("details")!.className).toMatch(/periodCardCurrent/);
    expect(summaries[1].closest("details")!.className).not.toMatch(/periodCardCurrent/);
  });

  it("a period's car number, if set, shows up in Review mode's period summary too (and also on the group switcher itself)", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Review Car Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));

    await user.type(screen.getByLabelText("Current car number"), "108");
    await user.click(screen.getByRole("button", { name: "+ New period" }));

    await user.click(screen.getByRole("tab", { name: "Review" }));
    // Now shows in two places: the group switcher (the group's current
    // car) and the period summary (that period's own car, inherited
    // from the group's current car at creation time) — both "108" here.
    const matches = await screen.findAllByText(/🚗 108/);
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });

  it("in Review mode, a plain tap on a client card does NOT navigate away, but a long-press jumps to it in Edit mode", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Long Press Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
    await user.click(screen.getByRole("button", { name: "+ Add client" }));

    const table = screen.getByRole("table");
    await user.type(within(table).getByPlaceholderText("Client name"), "Press Client");

    await user.click(screen.getByRole("tab", { name: "Review" }));

    // Expand the period's native <details> to reveal the client card.
    const periodSummary = await screen.findByText(/\d clients?/);
    await user.click(periodSummary);

    const clientItem = (await screen.findByText("Press Client")).closest("div")!;

    // A plain, quick tap must not navigate — still in Review.
    await user.click(clientItem);
    expect(screen.getByRole("tab", { name: "Review", selected: true })).toBeInTheDocument();

    // Holding it down past the long-press threshold jumps to Edit mode
    // and highlights it.
    fireEvent.pointerDown(clientItem);
    await new Promise((r) => setTimeout(r, 600));
    fireEvent.pointerUp(clientItem);

    expect(await screen.findByRole("tab", { name: "Edit", selected: true })).toBeInTheDocument();
    expect(screen.getByDisplayValue("Press Client")).toBeInTheDocument();
  });

  it("a City field containing a Google Maps link shows a 'Open in Maps' icon/link in Review mode instead of the raw URL text", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Maps Link Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
    await user.click(screen.getByRole("button", { name: "+ Add client" }));

    const table = screen.getByRole("table");
    await user.type(within(table).getByPlaceholderText("Client name"), "Maps Client");
    await user.type(
      within(table).getByPlaceholderText("City"),
      "https://maps.google.com/?q=41.7,44.8"
    );

    await user.click(screen.getByRole("tab", { name: "Review" }));
    const periodSummary = await screen.findByText(/\d clients?/);
    await user.click(periodSummary);

    const mapsLink = await screen.findByText("📍 Open in Maps");
    expect(mapsLink).toBeInTheDocument();
    // The raw URL text itself is not shown in its place.
    expect(screen.queryByText("https://maps.google.com/?q=41.7,44.8")).not.toBeInTheDocument();
  });

  it("an ordinary City value (postal code, city name) still shows as plain text in Review mode, unaffected", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Postal Code Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
    await user.click(screen.getByRole("button", { name: "+ Add client" }));

    const table = screen.getByRole("table");
    await user.type(within(table).getByPlaceholderText("Client name"), "Postal Client");
    await user.type(within(table).getByPlaceholderText("City"), "0179");

    await user.click(screen.getByRole("tab", { name: "Review" }));
    const periodSummary = await screen.findByText(/\d clients?/);
    await user.click(periodSummary);

    expect(await screen.findByText("0179")).toBeInTheDocument();
    expect(screen.queryByText("📍 Open in Maps")).not.toBeInTheDocument();
  });

  it("a Maps link also shows up in search results, and clicking it opens the map without also navigating to Edit mode", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Search Maps Group");
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
    await user.click(screen.getByRole("button", { name: "+ Add client" }));

    const table = screen.getByRole("table");
    await user.type(within(table).getByPlaceholderText("Client name"), "Searchable Maps Client");
    await user.type(
      within(table).getByPlaceholderText("City"),
      "https://maps.google.com/?q=41.7,44.8"
    );

    await user.click(screen.getByRole("tab", { name: "Review" }));
    await user.type(screen.getByPlaceholderText(/Search client/), "Searchable");

    // Scoped to the search-result card specifically — matching by
    // textContent rather than exact text, since <Highlighted> splits the
    // matched substring into its own element, so no single node contains
    // the whole name verbatim.
    const resultCard = await waitFor(() => {
      const card = screen
        .getAllByRole("button")
        .find((btn) => btn.textContent?.includes("Searchable Maps Client"));
      if (!card) throw new Error("search result card not found yet");
      return card;
    });
    const mapsLink = within(resultCard).getByText("📍 Open in Maps");
    await user.click(mapsLink);

    expect(openSpy).toHaveBeenCalledWith(
      "https://maps.google.com/?q=41.7,44.8",
      "_blank",
      "noopener,noreferrer"
    );
    // The result card's own click handler (navigate to Edit) must NOT
    // also have fired — still in Review.
    expect(screen.getByRole("tab", { name: "Review", selected: true })).toBeInTheDocument();

    openSpy.mockRestore();
  });

  it("in Review mode, tapping a client's calendar icon opens a modal with its visit date/days, which closes on tapping the icon again or anywhere outside", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Visit Modal Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
    await user.click(screen.getByRole("button", { name: "+ Add client" }));

    const table = screen.getByRole("table");
    await user.type(within(table).getByPlaceholderText("Client name"), "Modal Client");

    // Set a visit date + days in Edit mode first.
    await user.click(screen.getByRole("button", { name: "Set visit date and days" }));
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-10-15" } });
    await user.click(screen.getByRole("button", { name: "Set number of days" }));
    await user.click(screen.getByRole("button", { name: "2" })); // the modal's "2" (the trigger now shows the auto 1)
    await user.click(screen.getByRole("button", { name: "Done" }));

    await user.click(screen.getByRole("tab", { name: "Review" }));
    const periodSummary = await screen.findByText(/\d clients?/);
    await user.click(periodSummary);

    const calendarIcon = await screen.findByRole("button", { name: "View visit date and days" });
    expect(screen.queryByText("Close")).not.toBeInTheDocument();

    await user.click(calendarIcon);
    expect(screen.getByText("Close")).toBeInTheDocument();
    expect(screen.getByText(/2 days/)).toBeInTheDocument();

    // Tapping the icon again closes it.
    await user.click(calendarIcon);
    expect(screen.queryByText("Close")).not.toBeInTheDocument();

    // Reopen, then close by tapping outside (the overlay) instead.
    await user.click(calendarIcon);
    expect(screen.getByText("Close")).toBeInTheDocument();
    const overlay = screen.getByText("Close").closest('[class*="visitModalOverlay"]')!;
    await user.click(overlay);
    expect(screen.queryByText("Close")).not.toBeInTheDocument();
  });

  it("in Review mode, a client with no visit date/days set shows that plainly in the modal, not blank or misleading", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Empty Visit Modal Group");

    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
    await user.click(screen.getByRole("button", { name: "+ Add client" }));

    const table = screen.getByRole("table");
    await user.type(within(table).getByPlaceholderText("Client name"), "No Visit Client");

    await user.click(screen.getByRole("tab", { name: "Review" }));
    const periodSummary = await screen.findByText(/\d clients?/);
    await user.click(periodSummary);

    const calendarIcon = await screen.findByRole("button", { name: "View visit date and days" });
    await user.click(calendarIcon);
    expect(screen.getByText("No visit date set for this client.")).toBeInTheDocument();
  });
});

describe("Review/Search — typed text is also tried as a worker name (info-only summary)", () => {
  beforeEach(async () => {
    await resetAppForTest();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  async function seedGroup(name: string, statuses: DoneStatus[], archived = false) {
    await act(async () => {
      const group = await useAppStore.getState().addGroup(name);
      const period = await useAppStore.getState().addPeriod(group.id);
      for (let i = 0; i < statuses.length; i++) {
        const row = await useAppStore.getState().addClientRow(period.id);
        useAppStore.getState().updateClientRow(row.id, { status: statuses[i], customer: `Client ${name.length}-${i}` });
      }
      if (archived) useAppStore.getState().toggleArchiveGroup(group.id);
    });
  }

  async function openReviewAndType(user: ReturnType<typeof userEvent.setup>, text: string) {
    await user.click(screen.getByRole("tab", { name: "Review" }));
    await user.type(screen.getByPlaceholderText(/Search client/), text);
  }

  async function setupTwoGiorgis() {
    render(<App />);
    await screen.findByText("Select group");
    await seedGroup("Giorgi Elibo", ["done", "done", "done", "fail", "fixed"]);
    await seedGroup("Giorgi Ekima", ["done", "wrong", "wrong", "unpaid"], true); // archived
    await seedGroup("Dato Rati", ["done", "done"]);
  }

  it("shows a worker card for text matching group names — across active AND archived — and its modal lists those groups with per-group and total Done/Fail/Fixed/Wrong", async () => {
    const user = userEvent.setup();
    await setupTwoGiorgis();
    await openReviewAndType(user, "giorgi");

    const card = await screen.findByRole("button", { name: /Worker: giorgi/ });
    expect(card).toHaveTextContent("2 groups");
    await user.click(card);

    const dialog = await screen.findByRole("dialog", { name: "Worker summary" });
    const elibo = within(dialog).getByText("Giorgi Elibo").parentElement as HTMLElement;
    expect(within(elibo).getByText("Done 3")).toBeInTheDocument();
    expect(within(elibo).getByText("Fail 1")).toBeInTheDocument();
    expect(within(elibo).getByText("Fixed 1")).toBeInTheDocument();
    expect(within(elibo).getByText("Wrong 0")).toBeInTheDocument();

    // The archived group is included, and marked as archived.
    const ekima = within(dialog).getByText("📦 Giorgi Ekima").parentElement as HTMLElement;
    expect(within(ekima).getByText("Done 1")).toBeInTheDocument();
    expect(within(ekima).getByText("Wrong 2")).toBeInTheDocument();
    expect(within(ekima).getByText("Unpaid 1")).toBeInTheDocument(); // this app tracks a fifth status too
    expect(within(elibo).getByText("Unpaid 0")).toBeInTheDocument();

    // Dato Rati doesn't match, so it's not in the list or the totals.
    expect(within(dialog).queryByText("Dato Rati")).not.toBeInTheDocument();
    const totalBox = within(dialog).getByText(/^Total ·/).parentElement as HTMLElement;
    expect(within(totalBox).getByText(/9 clients/)).toBeInTheDocument();
    expect(within(totalBox).getByText("Done 4")).toBeInTheDocument();
    expect(within(totalBox).getByText("Fail 1")).toBeInTheDocument();
    expect(within(totalBox).getByText("Fixed 1")).toBeInTheDocument();
    expect(within(totalBox).getByText("Wrong 2")).toBeInTheDocument();
    expect(within(totalBox).getByText("Unpaid 1")).toBeInTheDocument();
  });

  it("a more specific name narrows it to just that worker's group", async () => {
    const user = userEvent.setup();
    await setupTwoGiorgis();
    await openReviewAndType(user, "elibo");

    const card = await screen.findByRole("button", { name: /Worker: elibo/ });
    expect(card).toHaveTextContent("1 group");
    expect(card).not.toHaveTextContent("1 groups");
    await user.click(card);
    const dialog = await screen.findByRole("dialog", { name: "Worker summary" });
    expect(within(dialog).getByText("Giorgi Elibo")).toBeInTheDocument();
    expect(within(dialog).queryByText(/Ekima/)).not.toBeInTheDocument();
  });

  it("is informational only — the modal closes via Close or tapping outside, and nothing navigates anywhere", async () => {
    const user = userEvent.setup();
    await setupTwoGiorgis();
    await openReviewAndType(user, "giorgi");
    await user.click(await screen.findByRole("button", { name: /Worker: giorgi/ }));

    const dialog = await screen.findByRole("dialog", { name: "Worker summary" });
    await user.click(within(dialog).getByText("Giorgi Elibo")); // tapping a group row does nothing
    expect(screen.getByRole("dialog", { name: "Worker summary" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Review", selected: true })).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog", { name: "Worker summary" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Worker: giorgi/ }));
    const overlay = (await screen.findByRole("dialog", { name: "Worker summary" })).parentElement as HTMLElement;
    await user.click(overlay);
    expect(screen.queryByRole("dialog", { name: "Worker summary" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Review", selected: true })).toBeInTheDocument();
  });

  it("no worker card when the text matches no group name (client search is unaffected), or when it's under 2 characters", async () => {
    const user = userEvent.setup();
    await setupTwoGiorgis();
    await user.click(screen.getByRole("tab", { name: "Review" }));
    const input = screen.getByPlaceholderText(/Search client/);

    await user.type(input, "zzzz");
    expect(await screen.findByText("No results")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Worker:/ })).not.toBeInTheDocument();

    await user.clear(input);
    await user.type(input, "g");
    expect(screen.queryByRole("button", { name: /Worker:/ })).not.toBeInTheDocument();
  });

  it("a worker match with no matching clients shows the card instead of 'No results'; changing the text closes an open summary", async () => {
    const user = userEvent.setup();
    await setupTwoGiorgis();
    await openReviewAndType(user, "giorgi"); // no client is named Giorgi

    expect(await screen.findByRole("button", { name: /Worker: giorgi/ })).toBeInTheDocument();
    expect(screen.queryByText("No results")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Worker: giorgi/ }));
    await screen.findByRole("dialog", { name: "Worker summary" });
    fireEvent.change(screen.getByPlaceholderText(/Search client/), { target: { value: "giorgi e" } });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Worker summary" })).not.toBeInTheDocument());
  });
});

describe("Search field is available in Edit mode too, with a magnifier icon while empty", () => {
  beforeEach(async () => {
    await resetAppForTest();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("the search field is shown in Edit mode as well as Review mode", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Search Group");

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    // setupOneClient leaves the app in Edit mode.
    expect(screen.getByPlaceholderText(/Search client/)).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Review" }));
    expect(screen.getByPlaceholderText(/Search client/)).toBeInTheDocument();
  });

  it("finds clients while in Edit mode; tapping the mode tab (outside the box) clears it like anywhere else", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Search Group");

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    await user.type(screen.getByPlaceholderText(/Search client/), "bilis");
    expect(await screen.findByRole("button", { name: /Acme Corp/ })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Review" }));
    expect(screen.getByPlaceholderText(/Search client/)).toHaveValue("");
  });

  it("shows a magnifier icon inside the field only while it is empty", async () => {
    const user = userEvent.setup();
    mockModalPrompt("Search Group");

    render(<App />);
    await screen.findByText("Select group");
    await setupOneClient(user);

    const input = screen.getByPlaceholderText(/Search client/);
    expect(screen.getByTestId("search-icon")).toBeInTheDocument();

    await user.type(input, "a");
    expect(screen.queryByTestId("search-icon")).not.toBeInTheDocument();

    await user.clear(input);
    expect(screen.getByTestId("search-icon")).toBeInTheDocument();
  });
});
