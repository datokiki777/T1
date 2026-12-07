import { Fragment, type ReactNode } from "react";

/**
 * Renders a translated message that contains simple inline tags such as
 * `<b>…</b>` or `<code>…</code>`, mapping each tag name to a React element.
 * Only the tags you pass are recognised (anything else stays plain text), so
 * no HTML from a translation is ever injected into the page.
 *
 *   rich(t("settings.deleteHint", { phrase }), { b: (c) => <b>{c}</b> })
 */
export function rich(message: string, tags: Record<string, (children: string) => ReactNode>): ReactNode {
  const names = Object.keys(tags);
  if (names.length === 0) return message;
  const pattern = new RegExp(`<(${names.join("|")})>([\\s\\S]*?)</\\1>`, "g");
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of message.matchAll(pattern)) {
    if (m.index > last) out.push(message.slice(last, m.index));
    out.push(<Fragment key={i++}>{tags[m[1]](m[2])}</Fragment>);
    last = m.index + m[0].length;
  }
  if (last < message.length) out.push(message.slice(last));
  return <>{out}</>;
}
