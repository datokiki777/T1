import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../App";
import { useAppStore } from "../../app/store";
import { resetAppForTest, openGroupMenu, expandFirstPeriod, mockModalPrompt } from "../../test/resetAppForTest";
import { todayIso } from "../../shared/lib/moneyEntries";

const row = () => useAppStore.getState().clientRows[0];

describe("+ buttons next to Amount and Expense (entries modal)", () => {
  beforeEach(async () => {
    await resetAppForTest();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  async function setup(user: ReturnType<typeof userEvent.setup>) {
    mockModalPrompt("Expense Group");
    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await expandFirstPeriod(user);
    await user.click(screen.getByRole("button", { name: "+ Add client" }));
    const table = screen.getByRole("table");
    const inputs = within(table).getAllByPlaceholderText("0");
    await user.type(inputs[0], "500");
    await user.type(inputs[1], "100");
    return { amountInput: inputs[0], expenseInput: inputs[1] };
  }

  async function addInModal(user: ReturnType<typeof userEvent.setup>, value: string, comment = "") {
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Value"), value);
    if (comment) await user.type(within(dialog).getByLabelText("Comment (optional)"), comment);
    await user.click(within(dialog).getByRole("button", { name: "Add" }));
    return dialog;
  }

  it("adds each entry on top of the current expense (100 + 36 + 45) with today's date", async () => {
    const user = userEvent.setup();
    const { expenseInput } = await setup(user);

    await user.click(screen.getByRole("button", { name: "Add to expense" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Date")).toHaveValue(todayIso());

    await addInModal(user, "36", "taxi");
    await waitFor(() => expect(expenseInput).toHaveValue("136"));
    await addInModal(user, "45");
    await waitFor(() => expect(expenseInput).toHaveValue("181"));

    expect(row().expense).toBe("181");
    expect(row().expenseEntries).toHaveLength(2);
    expect(row().expenseEntries![0]).toMatchObject({ value: 36, comment: "taxi", date: todayIso() });
    // The 100 typed by hand shows as the non-entry remainder, not an entry.
    expect(within(dialog).getByText("Entered by hand / earlier")).toBeInTheDocument();
  });

  it("works the same for Amount, and never touches Expense", async () => {
    const user = userEvent.setup();
    const { amountInput } = await setup(user);
    await user.click(screen.getByRole("button", { name: "Add to amount" }));
    await addInModal(user, "70");
    await waitFor(() => expect(amountInput).toHaveValue("570"));
    expect(row().amountEntries).toHaveLength(1);
    expect(row().expense).toBe("100");
    expect(row().expenseEntries).toBeUndefined();
  });

  it("a date outside the period is accepted and changes nothing but the note", async () => {
    const user = userEvent.setup();
    const { expenseInput } = await setup(user);
    await user.click(screen.getByRole("button", { name: "Add to expense" }));
    const dialog = await screen.findByRole("dialog");
    const date = within(dialog).getByLabelText("Date");
    await user.clear(date);
    await user.type(date, "1999-01-02");
    await addInModal(user, "10");
    await waitFor(() => expect(expenseInput).toHaveValue("110"));
    expect(row().expenseEntries![0].date).toBe("1999-01-02");
  });

  it("ignores empty and zero values", async () => {
    const user = userEvent.setup();
    const { expenseInput } = await setup(user);
    await user.click(screen.getByRole("button", { name: "Add to expense" }));
    await addInModal(user, "0");
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Add" }));
    expect(expenseInput).toHaveValue("100");
    expect(row().expenseEntries).toBeUndefined();
  });

  it("removing an entry lowers the total by its value", async () => {
    const user = userEvent.setup();
    const { expenseInput } = await setup(user);
    await user.click(screen.getByRole("button", { name: "Add to expense" }));
    const dialog = await addInModal(user, "36");
    await waitFor(() => expect(expenseInput).toHaveValue("136"));
    await user.click(within(dialog).getByRole("button", { name: "Remove entry" }));
    await waitFor(() => expect(expenseInput).toHaveValue("100"));
    expect(row().expenseEntries).toEqual([]);
  });

  it("Close dismisses the modal", async () => {
    const user = userEvent.setup();
    await setup(user);
    await user.click(screen.getByRole("button", { name: "Add to expense" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
