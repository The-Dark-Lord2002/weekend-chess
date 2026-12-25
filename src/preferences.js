export const boards = {
  green: ["#f2efd8", "#799e74"],
  ocean: ["#e1f1f8", "#6892b3"],
  walnut: ["#f4dbb5", "#a8714c"],
  midnight: ["#a6b6ce", "#435371"],
  purple: ["#eee4fa", "#9375b2"],
  gray: ["#efefed", "#949995"],
};
export const pieces = ["classic", "modern", "minimal", "traditional"];
export const themes = ["auto", "light", "dark"];
export const appearanceKey = "wc2:appearance";
export function preferences(value) {
  return {
    theme: themes.includes(value?.theme) ? value.theme : "auto",
    board:
      typeof value?.board === "string" && Object.hasOwn(boards, value.board)
        ? value.board
        : "green",
    style: pieces.includes(value?.style) ? value.style : "classic",
    animate: value?.animate !== false,
  };
}
export function themeFor(theme, dark) {
  return theme === "auto" ? (dark ? "dark" : "light") : theme;
}
