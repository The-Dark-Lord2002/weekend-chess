import { test } from "node:test";
import assert from "node:assert/strict";
import {
  boards,
  preferences,
  pieces,
  themeFor,
  themes,
} from "../src/preferences.js";

test("all combinations of board, piece set and theme survive device storage", () => {
  assert.equal(Object.keys(boards).length, 6);
  assert.equal(pieces.length, 4);
  for (const board of Object.keys(boards)) {
    assert.notEqual(...boards[board]);
    for (const style of pieces)
      for (const theme of themes) {
        const selected = { theme, board, style, animate: false };
        assert.deepEqual(
          preferences(JSON.parse(JSON.stringify(selected))),
          selected,
        );
      }
  }
});

test("unknown stored choices fall back to the original board independently", () => {
  const defaults = {
    theme: "auto",
    board: "green",
    style: "classic",
    animate: true,
  };
  assert.deepEqual(preferences(), defaults);
  for (const board of [
    "constructor",
    "toString",
    ["ocean"],
    { toString: null },
    null,
    "",
  ]) {
    assert.deepEqual(
      preferences({ theme: "blue", board, style: "invalid" }),
      defaults,
    );
  }
  assert.deepEqual(
    preferences({
      theme: "dark",
      board: "old",
      style: "minimal",
      animate: false,
    }),
    { ...defaults, theme: "dark", style: "minimal", animate: false },
  );
});
test("automatic theme follows the device, explicit themes stay fixed", () => {
  for (const dark of [true, false]) {
    assert.equal(themeFor("auto", dark), dark ? "dark" : "light");
    assert.equal(themeFor("dark", dark), "dark");
    assert.equal(themeFor("light", dark), "light");
  }
});
