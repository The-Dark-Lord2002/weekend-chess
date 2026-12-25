import es from "./locales/es.json" with { type: "json" };
import fr from "./locales/fr.json" with { type: "json" };
import pt from "./locales/pt.json" with { type: "json" };
import zh from "./locales/zh.json" with { type: "json" };
import hi from "./locales/hi.json" with { type: "json" };
import ar from "./locales/ar.json" with { type: "json" };
import fa from "./locales/fa.json" with { type: "json" };
import ja from "./locales/ja.json" with { type: "json" };

export const languages = {
  en: "English",
  es: "Español",
  fr: "Français",
  pt: "Português",
  zh: "简体中文",
  hi: "हिन्दी",
  ar: "العربية",
  fa: "فارسی",
  ja: "日本語",
};
export const catalogs = { es, fr, pt, zh, hi, ar, fa, ja };
export const direction = (code) =>
  ["fa", "ar"].includes(code) ? "rtl" : "ltr";
export const preferenceKey = "wc2:language";
export function chooseLanguage(saved, preferred = []) {
  for (const candidate of [saved, ...preferred]) {
    const code = candidate?.toLowerCase().split("-")[0];
    if (Object.hasOwn(languages, code)) return code;
  }
  return "en";
}

// Message IDs are also the English fallback. Player input is interpolated as
// plain text after lookup and never used as a message ID.
export function translator(code) {
  const messages = catalogs[code] || {};
  return function t(key, params) {
    const text = Object.hasOwn(messages, key) ? messages[key] : key;
    return params
      ? text.replace(/\{(\w+)\}/g, (match, name) =>
          Object.hasOwn(params, name) ? params[name] : match,
        )
      : text;
  };
}
