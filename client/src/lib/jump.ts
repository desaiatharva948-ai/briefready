// client/src/lib/jump.ts
// Scrolls to and flashes an item's quote in the original text, or its card in the list.
// DOM only, no React. The ids it looks for are set by OriginalText (data-item) and StatusList (id="item-...").

export type JumpTarget = "text" | "card";

function reducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** A short ring pulse. Skipped when the person asked for less motion. */
function flash(el: HTMLElement): void {
  if (reducedMotion() || typeof el.animate !== "function") return;
  el.animate(
    [{ boxShadow: "0 0 0 0 rgba(37, 99, 235, 0.75)" }, { boxShadow: "0 0 0 10px rgba(37, 99, 235, 0)" }],
    { duration: 900, easing: "ease-out" }
  );
}

/**
 * target "text": show the quote(s) of `itemId` inside the original text box.
 * target "card": show the item's card in the list.
 * Returns false when nothing was found (for example, a Missing item has no quote).
 */
export function jumpToItem(itemId: string, target: JumpTarget): boolean {
  const behavior: ScrollBehavior = reducedMotion() ? "auto" : "smooth";

  if (target === "card") {
    const card = document.getElementById(`item-${itemId}`);
    if (!card) return false;
    card.scrollIntoView({ block: "center", behavior });
    flash(card);
    return true;
  }

  const box = document.getElementById("original-text");
  if (!box) return false;
  const marks = Array.from(box.querySelectorAll<HTMLElement>("[data-item]")).filter((el) =>
    (el.dataset.item ?? "").split(" ").includes(itemId)
  );
  if (marks.length === 0) return false;

  // 1. Centre the first quote inside the (scrollable) text box.
  const first = marks[0];
  const b = box.getBoundingClientRect();
  const r = first.getBoundingClientRect();
  const top = box.scrollTop + (r.top - b.top) - b.height / 2 + r.height / 2;
  box.scrollTo({ top: Math.max(0, top), behavior });
  // 2. Make sure the text box itself is on screen (matters on phones, where it sits above the list).
  box.scrollIntoView({ block: "nearest", behavior });

  marks.forEach(flash);
  return true;
}