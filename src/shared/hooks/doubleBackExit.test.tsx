import { describe, expect, it, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { resetBackToCloseForTests, useBackToClose, useDoubleBackToExit } from "./useBackToClose";

function Harness({ onHint, panelOpen = false, onClose = () => {} }: { onHint: () => void; panelOpen?: boolean; onClose?: () => void }) {
  useDoubleBackToExit(true, onHint);
  useBackToClose(panelOpen, onClose);
  return null;
}

const back = async () => {
  window.dispatchEvent(new PopStateEvent("popstate"));
  await Promise.resolve();
};

describe("double Back to exit", () => {
  beforeEach(() => {
    resetBackToCloseForTests();
    vi.restoreAllMocks();
  });

  it("first Back only shows the hint and keeps the guard; second Back within 2s leaves", async () => {
    const hint = vi.fn();
    const push = vi.spyOn(window.history, "pushState");
    const backSpy = vi.spyOn(window.history, "back").mockImplementation(() => {});
    render(<Harness onHint={hint} />);
    expect(push).not.toHaveBeenCalled(); // no guard before the person touches the page
    window.dispatchEvent(new Event("pointerup"));
    expect(push).toHaveBeenCalledTimes(1); // the guard, added on the first tap
    window.dispatchEvent(new Event("pointerup"));
    expect(push).toHaveBeenCalledTimes(1); // only once
    await back();
    expect(hint).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledTimes(2); // guard put back
    expect(backSpy).not.toHaveBeenCalled();
    await back();
    expect(backSpy).toHaveBeenCalledTimes(1); // really leaves
    expect(hint).toHaveBeenCalledTimes(1);
  });

  it("a Back after the 2s window is a first Back again", async () => {
    vi.useFakeTimers();
    const hint = vi.fn();
    const backSpy = vi.spyOn(window.history, "back").mockImplementation(() => {});
    render(<Harness onHint={hint} />);
    await back();
    vi.advanceTimersByTime(2100);
    await back();
    expect(hint).toHaveBeenCalledTimes(2);
    expect(backSpy).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("an open panel closes first and does not trigger the hint", async () => {
    const hint = vi.fn();
    const onClose = vi.fn();
    vi.spyOn(window.history, "back").mockImplementation(() => {});
    render(<Harness onHint={hint} panelOpen onClose={onClose} />);
    await back();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(hint).not.toHaveBeenCalled();
  });
});
