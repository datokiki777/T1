import { describe, it, expect } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { useBackToClose } from "./useBackToClose";

function Panel({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  useBackToClose(open, () => setOpen(false));
  return (
    <div>
      <button onClick={() => setOpen((v) => !v)}>{label}</button>
      {open && <p>{label} is open</p>}
    </div>
  );
}

async function pressBack() {
  await act(async () => {
    window.history.back();
    await new Promise((r) => setTimeout(r, 20));
  });
}

describe("useBackToClose", () => {
  it("Back closes an open panel", async () => {
    const user = userEvent.setup();
    render(<Panel label="A" />);
    await user.click(screen.getByText("A"));
    expect(screen.getByText("A is open")).toBeInTheDocument();
    await pressBack();
    expect(screen.queryByText("A is open")).toBeNull();
  });

  it("closing from the UI does not leave a history entry behind", async () => {
    const user = userEvent.setup();
    render(<Panel label="B" />);
    const before = window.history.length;
    await user.click(screen.getByText("B"));
    await user.click(screen.getByText("B"));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(screen.queryByText("B is open")).toBeNull();
    // A later Back must not reopen or break anything.
    await pressBack();
    expect(screen.queryByText("B is open")).toBeNull();
    expect(window.history.length).toBeGreaterThanOrEqual(before);
  });

  it("nested panels unwind one Back press at a time (topmost first)", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Panel label="Outer" />
        <Panel label="Inner" />
      </>,
    );
    await user.click(screen.getByText("Outer"));
    await user.click(screen.getByText("Inner"));
    await pressBack();
    expect(screen.queryByText("Inner is open")).toBeNull();
    expect(screen.getByText("Outer is open")).toBeInTheDocument();
    await pressBack();
    expect(screen.queryByText("Outer is open")).toBeNull();
  });
});
