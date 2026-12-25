// One shared highlight per menu. Read layout only when changing items, never
// on pointer movement or scroll. Physical offsets also work in RTL layouts.
function highlight(menu, item) {
  if (!item) {
    delete menu.dataset.highlight;
    return;
  }
  const x = item.offsetLeft;
  const width = item.offsetWidth;
  menu.style.setProperty("--item-x", x + "px");
  menu.style.setProperty("--item-width", width + "px");
  menu.dataset.highlight = menu.dataset.highlight ? "slide" : "enter";
}

export const menuHighlight = {
  onPointerOver({ currentTarget, target, relatedTarget, pointerType }) {
    if (pointerType === "touch") return;
    const item = target.closest("a, button");
    if (
      item &&
      !(relatedTarget instanceof Node && item.contains(relatedTarget))
    )
      highlight(currentTarget, item);
  },
  onPointerLeave({ currentTarget }) {
    highlight(currentTarget, currentTarget.querySelector(":focus-visible"));
  },
  onFocus({ currentTarget, target }) {
    if (target.matches(":focus-visible")) highlight(currentTarget, target);
  },
  onBlur({ currentTarget, relatedTarget }) {
    if (!(
      relatedTarget instanceof Node && currentTarget.contains(relatedTarget)
    ))
      highlight(
        currentTarget,
        currentTarget.querySelector("a:hover, button:hover"),
      );
  },
};
