"use client";

import { useEffect } from "react";

/** What a link is called on its label, and where it goes. What stands in
 *  brackets after the name is there for screen readers. A link to another
 *  part of this page has nowhere else to name. */
function words(a: HTMLAnchorElement): [name: string, where: string] {
  const name = (a.dataset.drag || a.getAttribute("aria-label") || a.textContent || "")
    .replace(/\s+/g, " ")
    .replace(/ ?\([^)]*\) ?$/, "")
    .trim();
  const url = new URL(a.href);
  if (url.protocol === "mailto:") return [name, url.pathname];
  if (url.origin === window.location.origin) return [name, url.hash ? "" : (url.pathname.split("/").pop() ?? "")];
  return [name, (url.host + url.pathname).replace(/^www\./, "").replace(/\/$/, "")];
}

/**
 * The label that goes with the pointer when a link, or a picture that is one,
 * is dragged. It is framed like the page's pictures, in place of the
 * browser's own grey box. Only the look changes: what is dragged is still the
 * link, to drop on a tab, a chat or a note.
 *
 * It listens to the whole page, so it goes on it once, anywhere. A link whose
 * own words don't name it says what to call it in data-drag.
 */
export default function DragLabel() {
  useEffect(() => {
    let label: HTMLDivElement | null = null;
    const start = (e: DragEvent) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!a || !e.dataTransfer) return;
      if (!label) {
        // The browser takes its picture of this, so it has to be laid out,
        // though out of sight.
        label = document.createElement("div");
        label.className = "m-drag";
        label.setAttribute("aria-hidden", "true");
        label.innerHTML = "<div><b></b><span></span></div>";
        document.body.append(label);
      }
      const [name, where] = words(a);
      const [first, second] = [label.querySelector("b"), label.querySelector("span")];
      if (!first || !second) return;
      first.textContent = name || where;
      second.textContent = name && where !== name ? where : "";
      second.hidden = !second.textContent;
      e.dataTransfer.setDragImage(label, 0, 0);
    };
    document.addEventListener("dragstart", start);
    return () => {
      document.removeEventListener("dragstart", start);
      label?.remove();
    };
  }, []);
  return null;
}
