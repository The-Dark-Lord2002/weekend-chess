import React, { useEffect, useRef, useState } from "react";
import { Download, FileText, Share2 } from "lucide-react";
import { languages } from "./i18n.js";
import { useLanguage } from "./Language";

export function ResultsPdf({ league, ranked }) {
  const { t, language } = useLanguage();
  const [locale, setLocale] = useState(language);
  const [details, setDetails] = useState(false);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const download = useRef(null);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file.pdf);
    download.current.href = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function reset() {
    setFile(null);
    setError("");
  }

  async function create() {
    setBusy(true);
    setError("");
    try {
      // Only load the PDF library after the player selects the output language.
      const { createScorecard } = await import("./scorecard.js");
      const bytes = await createScorecard(league, ranked, {
        locale,
        zone,
        details,
      });
      const pdf = new File([bytes], "Weekly-Chess-" + locale + ".pdf", {
        type: "application/pdf",
      });
      let shareable = false;
      try {
        shareable =
          !!navigator.share && !!navigator.canShare?.({ files: [pdf] });
      } catch {
        /* File sharing may be disabled by the browser. */
      }
      setFile({ pdf, shareable });
    } catch {
      setError(t("Could not create the PDF. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    try {
      setError("");
      await navigator.share({ title: "Weekly Chess", files: [file.pdf] });
    } catch (e) {
      if (e.name !== "AbortError")
        setError(t("Sharing is unavailable. Download the PDF instead."));
    }
  }

  return (
    <div className="resultsPdf">
      <p>
        {t(
          "The PDF includes every player’s name, place and points. It contains no room codes or private links.",
        )}
      </p>
      <label>
        {t("PDF language")}
        <select
          value={locale}
          disabled={busy}
          onChange={(e) => {
            reset();
            setLocale(e.target.value);
          }}
        >
          {Object.entries(languages).map(([code, label]) => (
            <option key={code} value={code} lang={code} dir="auto">
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="withMatches">
        <input
          type="checkbox"
          checked={details}
          disabled={busy}
          onChange={(e) => {
            reset();
            setDetails(e.target.checked);
          }}
        />
        {t("Include individual game results and times")}
      </label>
      <p>
        {t("Time zone")} · <bdi>{zone}</bdi>
      </p>
      {!file ? (
        <button className="primary" disabled={busy} onClick={create}>
          <FileText /> {busy ? t("Creating PDF…") : t("Create PDF")}
        </button>
      ) : (
        <>
          <a className="primary" download={file.pdf.name} ref={download}>
            <Download />
            {t("Download PDF")}
          </a>
          {file.shareable && (
            <button className="outline" onClick={share}>
              <Share2 />
              {t("Share PDF")}
            </button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
