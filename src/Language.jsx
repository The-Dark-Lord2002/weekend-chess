import React, {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { Globe2, ChevronDown } from "lucide-react";
import {
  chooseLanguage,
  direction,
  languages,
  preferenceKey,
  translator,
} from "./i18n.js";

const Locale = createContext(null);
export const useLanguage = () => useContext(Locale);
export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() =>
    chooseLanguage(
      localStorage.getItem(preferenceKey),
      navigator.languages || [navigator.language],
    ),
  );
  const value = useMemo(
    () => ({ language, setLanguage, t: translator(language) }),
    [language],
  );
  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction(language);
    document.title = "Weekend Chess · " + value.t("Play chess with friends");
  }, [value, language]);
  return <Locale.Provider value={value}>{children}</Locale.Provider>;
}

export function LanguagePicker() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <label className="languagePicker" title={t("Language")}>
      <Globe2 aria-hidden="true" />
      <span aria-hidden="true">{languages[language]}</span>
      <ChevronDown aria-hidden="true" />
      <select
        value={language}
        aria-label={t("Language")}
        onChange={(event) => {
          const code = event.target.value;
          localStorage.setItem(preferenceKey, code);
          setLanguage(code);
        }}
      >
        {Object.entries(languages).map(([code, label]) => (
          <option lang={code} dir={direction(code)} value={code} key={code}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
