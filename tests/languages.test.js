import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  catalogs,
  chooseLanguage,
  direction,
  languages,
  translator,
} from "../src/i18n.js";
import { formats, presets } from "../src/competition.js";

test("language preference overrides browser defaults and supports regional codes", () => {
  assert.equal(chooseLanguage("ja", ["en-US"]), "ja");
  assert.equal(chooseLanguage(null, ["sv", "fa-IR"]), "fa");
  assert.equal(chooseLanguage("bogus", ["pt-BR"]), "pt");
  assert.equal(chooseLanguage(null, ["sv"]), "en");
  assert.deepEqual(
    Object.keys(languages).filter((lang) => direction(lang) === "rtl"),
    ["ar", "fa"],
  );
  assert.equal(translator("en")("Practice"), "Practice");
  assert.equal(translator("ja")("Group {id}", { id: "A" }), "グループA");
  assert.equal(
    translator("fa")("{name} wins", { name: "Play {name}" }),
    "Play {name} برنده شد",
  );
});

test("all interface messages and interpolation fields are in every catalog", () => {
  const keys = new Set([
    ...Object.values(formats),
    ...presets.map(([label]) => label),
    "Play",
    "Match map",
    "All rounds",
    "History",
    "Standings",
    "Join duel",
    "Join league",
    "Start league",
    "Watch",
  ]);
  const src = new URL("../src/", import.meta.url);
  for (const name of readdirSync(src).filter((f) => f.endsWith(".jsx"))) {
    const text = readFileSync(new URL(name, src), "utf8");
    for (const m of text.matchAll(/\b(?:t|show|notify)\(\s*"([^"]+)"/g))
      keys.add(m[1]);
  }
  const slots = (s) => s.match(/\{\w+\}/g)?.sort() ?? [];
  for (const lang of Object.keys(languages).filter((lang) => lang !== "en")) {
    const catalog = catalogs[lang];
    for (const key of keys) assert.ok(catalog[key], lang + " missing " + key);
    assert.deepEqual(
      Object.keys(catalog).sort(),
      Object.keys(catalogs.es).sort(),
    );
    for (const [key, value] of Object.entries(catalog)) {
      assert.ok(value.trim());
      assert.deepEqual(
        slots(value),
        slots(key),
        lang + " placeholders for " + key,
      );
    }
  }
});

test("the About page credits the creator and GPT-Codex across languages", () => {
  for (const language of Object.keys(languages)) {
    const t = translator(language);
    const creator = language === "fa" ? "محمدمهدی عرب" : "Mohammad Mahdi Arab";
    assert.equal(t("Mohammad Mahdi Arab"), creator);
    assert.ok(t("Created by {creator}", { creator }).includes(creator));
    assert.match(t("Built with help from GPT-Codex."), /GPT-Codex/);
    assert.match(t("About Weekend Chess"), /Weekend Chess/);
  }
});
