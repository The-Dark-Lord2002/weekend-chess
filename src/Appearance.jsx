import React, {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
} from "react";
import { boards, preferences, appearanceKey, themeFor } from "./preferences";

const Appearance = createContext(preferences());
export const useAppearance = () => useContext(Appearance);

function initial() {
  try {
    return preferences(JSON.parse(localStorage.getItem(appearanceKey)));
  } catch {
    return preferences();
  }
}

export function AppearanceProvider({ children }) {
  const [values, set] = useState(initial);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const dark = window.matchMedia?.("(prefers-color-scheme: dark)");
    const refresh = () => {
      root.dataset.theme = themeFor(values.theme, dark?.matches);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute(
          "content",
          root.dataset.theme === "dark" ? "#101c19" : "#fafbf5",
        );
    };
    refresh();
    root.dataset.motion = values.animate ? "on" : "off";
    root.dataset.board = values.board;
    const [light, deep] = boards[values.board];
    root.style.setProperty("--square-light", light);
    root.style.setProperty("--square-dark", deep);
    try {
      localStorage.setItem(appearanceKey, JSON.stringify(values));
    } catch {
      /* use session state */
    }
    dark?.addEventListener?.("change", refresh);
    return () => dark?.removeEventListener?.("change", refresh);
  }, [values]);
  return (
    <Appearance.Provider
      value={{
        ...values,
        change: (patch) => set((old) => preferences({ ...old, ...patch })),
      }}
    >
      {children}
    </Appearance.Provider>
  );
}
