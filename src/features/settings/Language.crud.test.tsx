import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../App";
import { getLocale } from "../../i18n";
import { resetAppForTest } from "../../test/resetAppForTest";

describe("Language setting", () => {
  beforeEach(async () => {
    await resetAppForTest();
    window.localStorage.removeItem("app-language");
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("English is the default and the picker lists both languages", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Select group");
    await user.click(screen.getByRole("tab", { name: /Settings/ }));
    expect(screen.getByRole("radio", { name: "English" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "ქართული" })).toHaveAttribute("aria-checked", "false");
  });

  it("switching to Georgian re-renders the whole UI, is remembered, and switching back restores English", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Select group");
    await user.click(screen.getByRole("tab", { name: /Settings/ }));

    await user.click(screen.getByRole("radio", { name: "ქართული" }));
    expect(getLocale()).toBe("ka");
    expect(window.localStorage.getItem("app-language")).toBe("ka");
    expect(document.documentElement.lang).toBe("ka");
    // Top bar, group switcher and the settings page itself all changed.
    expect(screen.getByRole("tab", { name: "რედ." })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "ნახვა" })).toBeInTheDocument();
    expect(screen.getByText("აირჩიე ჯგუფი")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "ყველა მონაცემის წაშლა" })).toBeInTheDocument();
    expect(screen.queryByText("Select group")).toBeNull();

    // Review mode + Today screen in Georgian.
    await user.click(screen.getByRole("tab", { name: "ნახვა" }));
    await user.click(screen.getByRole("button", { name: "დღეს" }));
    const panel = screen.getByRole("dialog", { name: "დღეს" });
    expect(panel).toBeInTheDocument();
    expect(screen.getByText("ამ დღეს ვიზიტები არ არის")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "დახურვა" }));

    await user.click(screen.getByRole("tab", { name: /პარამეტრები/ }));
    await user.click(screen.getByRole("radio", { name: "English" }));
    expect(getLocale()).toBe("en");
    expect(screen.getByRole("tab", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Delete all data" })).toBeInTheDocument();
  });

  it("a remembered Georgian choice is used by translations made outside React too", async () => {
    const { t, setLocale } = await import("../../i18n");
    act(() => setLocale("ka"));
    expect(t("common.cancel")).toBe("გაუქმება");
    expect(t("common.days", { count: 3 })).toBe("3 დღე");
    act(() => setLocale("en"));
    await waitFor(() => expect(t("common.cancel")).toBe("Cancel"));
  });

  it("Georgian shows an explanation window with short form and full word; English has no such button", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Select group");
    await user.click(screen.getByRole("tab", { name: /Settings/ }));
    expect(screen.queryByRole("button", { name: "განმარტება" })).toBeNull();

    await user.click(screen.getByRole("radio", { name: "ქართული" }));
    await user.click(screen.getByRole("button", { name: "განმარტება" }));
    const dialog = screen.getByRole("dialog", { name: "შემოკლებების განმარტება" });
    expect(dialog).toHaveTextContent("მიმოხ.");
    expect(dialog).toHaveTextContent("მიმოხილვა");
    await user.click(screen.getByRole("button", { name: "დახურვა" }));
    expect(screen.queryByRole("dialog", { name: "შემოკლებების განმარტება" })).toBeNull();
  });
});
