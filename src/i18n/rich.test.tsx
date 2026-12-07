import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { rich } from "./rich";

describe("rich", () => {
  it("maps known tags to elements and keeps the text around them", () => {
    const { container } = render(<p>{rich("This is <b>final</b>. Type <code>DELETE</code> now.", { b: (c) => <b>{c}</b>, code: (c) => <code>{c}</code> })}</p>);
    expect(container.innerHTML).toBe("<p>This is <b>final</b>. Type <code>DELETE</code> now.</p>");
  });

  it("leaves unknown tags as plain text (never injects HTML)", () => {
    const { container } = render(<p>{rich("a <i>x</i> <b>y</b>", { b: (c) => <b>{c}</b> })}</p>);
    expect(container.innerHTML).toBe("<p>a &lt;i&gt;x&lt;/i&gt; <b>y</b></p>");
  });

  it("returns the message unchanged without tags", () => {
    expect(rich("plain", {})).toBe("plain");
  });
});
