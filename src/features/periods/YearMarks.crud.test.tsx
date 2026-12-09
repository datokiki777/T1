import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../App";
import { useAppStore } from "../../app/store";
import { resetAppForTest, openGroupMenu, mockModalPrompt } from "../../test/resetAppForTest";

describe("year markers in the period lists", () => {
  beforeEach(async () => {
    await resetAppForTest();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  async function setup() {
    const user = userEvent.setup();
    mockModalPrompt("Year Group");
    render(<App />);
    await screen.findByText("Select group");
    await openGroupMenu();
    await user.click(screen.getByRole("button", { name: "+ Group" }));
    await screen.findByRole("button", { name: "+ New period" });
    await user.click(screen.getByRole("button", { name: "+ New period" }));
    await screen.findByTestId("period-collapse-btn");
    return user;
  }

  /** Gives the active group one period per [from, to] pair. */
  function setDates(dates: Array<[string, string]>) {
    const groupId = useAppStore.getState().activeGroupId!;
    const count = () => useAppStore.getState().periods.filter((p) => p.groupId === groupId).length;
    while (count() < dates.length) useAppStore.getState().addPeriod(groupId);
    useAppStore
      .getState()
      .periods.filter((p) => p.groupId === groupId)
      .forEach((p, i) => {
        const d = dates[i];
        if (d) useAppStore.getState().updatePeriod(p.id, { fromDate: d[0], toDate: d[1] });
      });
  }

  it("shows a divider where a new year starts and a faint chip on older years only", async () => {
    await setup();
    const thisYear = new Date().getFullYear();
    act(() => {
      setDates([
        [`${thisYear - 1}-11-03`, `${thisYear - 1}-11-30`],
        [`${thisYear - 1}-12-15`, `${thisYear}-01-11`],
        [`${thisYear}-01-12`, `${thisYear}-02-08`],
      ]);
    });
    const dividers = await screen.findAllByTestId("year-divider");
    expect(dividers).toHaveLength(1);
    expect(dividers[0]).toHaveTextContent(String(thisYear));
    const chips = screen.getAllByTestId("year-chip");
    expect(chips).toHaveLength(2); // both periods that started last year, including the one crossing New Year
    chips.forEach((c) => expect(c).toHaveTextContent(String(thisYear - 1)));
  });

  it("shows nothing when every period is from the current year", async () => {
    await setup();
    const thisYear = new Date().getFullYear();
    act(() => {
      setDates([
        [`${thisYear}-01-05`, `${thisYear}-02-01`],
        [`${thisYear}-02-02`, `${thisYear}-03-01`],
      ]);
    });
    expect(screen.queryByTestId("year-divider")).toBeNull();
    expect(screen.queryByTestId("year-chip")).toBeNull();
  });
});
