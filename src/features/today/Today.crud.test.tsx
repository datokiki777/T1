import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../App";
import { useAppStore } from "../../app/store";
import { resetAppForTest } from "../../test/resetAppForTest";

function iso(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

async function seed() {
  const base = { createdAt: 1, updatedAt: 1 };
  act(() => {
    useAppStore.setState({
      groups: [
        { id: "g1", name: "Alpha", archived: false, defaultSalary: 0, currentCarNumber: null, ...base },
        { id: "g2", name: "Beta", archived: false, defaultSalary: 0, currentCarNumber: null, ...base },
      ],
      periods: [
        { id: "p1", groupId: "g1", fromDate: iso(-3), toDate: iso(4), paidWeeks: null, carNumber: null, ...base },
        { id: "p2", groupId: "g2", fromDate: iso(-3), toDate: iso(4), paidWeeks: null, carNumber: null, ...base },
      ],
      clientRows: [
        { id: "r1", periodId: "p1", customer: "Acme Today", amount: "", expense: "", city: "https://maps.example/x", status: "done", comment: "", visitDate: iso(0), visitDays: 1, ...base },
        { id: "r2", periodId: "p2", customer: "Beta Today", amount: "", expense: "", city: "Riga", status: "none", comment: "", visitDate: iso(0), visitDays: 1, ...base },
        { id: "r3", periodId: "p1", customer: "Tomorrow Co", amount: "", expense: "", city: "", status: "none", comment: "", visitDate: iso(1), visitDays: 1, ...base },
      ],
      activeGroupId: "g1",
    });
  });
}

describe("Today screen", () => {
  beforeEach(async () => {
    await resetAppForTest();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("button shows only in Review mode and hides while a text field has focus", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Select group");
    await seed();
    expect(screen.queryByRole("button", { name: "Today" })).toBeNull(); // Edit mode
    await user.click(screen.getByRole("tab", { name: "Review" }));
    expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument();

    const search = screen.getByPlaceholderText(/Search/);
    act(() => search.focus());
    await waitFor(() => expect(screen.queryByRole("button", { name: "Today" })).toBeNull());
    act(() => search.blur());
    await waitFor(() => expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument());

    await user.click(screen.getByRole("tab", { name: "Edit" }));
    expect(screen.queryByRole("button", { name: "Today" })).toBeNull();
  });

  it("button is hidden in the Archive workspace and back in Active", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Select group");
    await seed();
    await user.click(screen.getByRole("tab", { name: "Review" }));
    expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Archive/ }));
    expect(screen.queryByRole("button", { name: "Today" })).toBeNull();

    await user.click(screen.getByRole("tab", { name: /Active/ }));
    expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument();
  });

  it("lists today's clients per group, and the arrows move between days", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Select group");
    await seed();
    await user.click(screen.getByRole("tab", { name: "Review" }));
    await user.click(screen.getByRole("button", { name: "Today" }));

    const panel = screen.getByRole("dialog", { name: "Today" });
    expect(within(panel).getByText("Today")).toBeInTheDocument();
    expect(within(panel).getByText("Alpha")).toBeInTheDocument();
    expect(within(panel).getByText("Beta")).toBeInTheDocument();
    expect(within(panel).getByText("Acme Today")).toBeInTheDocument();
    expect(within(panel).getByText("Beta Today")).toBeInTheDocument();
    expect(within(panel).queryByText("Tomorrow Co")).toBeNull();
    expect(within(panel).getByRole("link", { name: "Open location in Maps" })).toBeInTheDocument();

    await user.click(within(panel).getByRole("button", { name: "Next day" }));
    expect(within(panel).getByText("Tomorrow")).toBeInTheDocument();
    expect(within(panel).getByText("Tomorrow Co")).toBeInTheDocument();
    expect(within(panel).queryByText("Acme Today")).toBeNull();
    expect(within(panel).queryByText("Beta")).toBeNull();

    await user.click(within(panel).getByRole("button", { name: "Previous day" }));
    await user.click(within(panel).getByRole("button", { name: "Previous day" }));
    expect(within(panel).getByText("Yesterday")).toBeInTheDocument();
    expect(within(panel).getByText("No visits on this day")).toBeInTheDocument();

    await user.click(within(panel).getByRole("button", { name: "Back to today" }));
    expect(within(panel).getByText("Acme Today")).toBeInTheDocument();
  });

  it("Edit jumps to that client in Edit mode and closes the screen; Back/✕ close it", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Select group");
    await seed();
    await user.click(screen.getByRole("tab", { name: "Review" }));

    await user.click(screen.getByRole("button", { name: "Today" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog", { name: "Today" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Today" }));
    act(() => {
      window.history.back();
    });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Today" })).toBeNull());

    await user.click(screen.getByRole("button", { name: "Today" }));
    const panel = screen.getByRole("dialog", { name: "Today" });
    const betaCard = within(panel).getByText("Beta Today").closest("div")!.parentElement!;
    fireEvent.click(within(betaCard).getByRole("button", { name: /Edit/ }));
    await waitFor(() => expect(useAppStore.getState().mode).toBe("edit"));
    expect(useAppStore.getState().activeGroupId).toBe("g2");
    expect(screen.queryByRole("dialog", { name: "Today" })).toBeNull();
  });
});
