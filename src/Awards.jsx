import React, { useEffect, useState } from "react";
import { Plus, RotateCcw } from "lucide-react";
import { useLanguage } from "./Language";
import { Fireworks } from "./MatchEffects";
import { Cup, cupName } from "./Cup";
import { cupFor } from "./awardRules";

// Queue one reveal per finish. Give the last board's own result notice
// priority, and wait for any open dialog to close before changing tabs.
export function useAwardsPage(finishedRoom, blocked, setPage) {
  const [pending, setPending] = useState(null);
  useEffect(() => setPending(finishedRoom), [finishedRoom]);
  useEffect(() => {
    if (!pending || pending !== finishedRoom || blocked) return;
    setPending(null);
    setPage("Standings");
    window.scrollTo(0, 0);
  }, [pending, finishedRoom, blocked, setPage]);
}

export function Awards({ ranked, me, newSeason }) {
  const { t } = useLanguage();
  const [replay, setReplay] = useState(0);
  const own = ranked.find((p) => p.id === me);
  const places = [1, 2, 3]
    .map((rank) => ranked.filter((p) => p.rank === rank))
    .filter((group) => group.length);
  return (
    <section className="awards" aria-labelledby="awardHeading">
      <div className="awardStage" key={replay}>
        <Fireworks />
        <h2 id="awardHeading">{t("Tournament complete")}</h2>
        <div className="podium" role="status">
          {places.map((group, index) => {
            const rank = group[0].rank;
            return (
              <div
                className={"podiumPlace " + cupFor(rank)}
                key={rank}
                style={{ "--delay": index * 0.62 + 0.12 + "s" }}
              >
                <Cup rank={rank} decorative />
                <div className="podiumStep">
                  <span className="cupTitle">{cupName(t, rank)}</span>
                  <div className="podiumNames">
                    {group.map((p) => (
                      <bdi key={p.id} dir="auto">
                        {p.name}
                      </bdi>
                    ))}
                  </div>
                  <span className="placeNumber">{rank}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="awardActions">
        {own && (
          <div className="personalCup">
            <Cup rank={own.rank} decorative />
            <div>
              <span>{t("Your award")}</span>
              <strong>
                <bdi dir="ltr">#{own.rank}</bdi> · {cupName(t, own.rank)}
              </strong>
            </div>
          </div>
        )}
        <button className="link" onClick={() => setReplay((r) => r + 1)}>
          <RotateCcw /> {t("Replay ceremony")}
        </button>
        <button className="outline" onClick={newSeason}>
          <Plus />
          {t("New season")}
        </button>
      </div>
    </section>
  );
}
