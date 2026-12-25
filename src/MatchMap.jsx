import React from "react";
import {
  Crown,
  Eye,
  Radio,
  Swords,
  Trophy,
  History,
  Network,
} from "lucide-react";
import { useLanguage } from "./Language";
import { stageLabel } from "./Tournament";
import { winner } from "./competition";

function live(g) {
  return !g.result && !!(g.moves.length || g.clock);
}
export function MatchMap({
  league,
  ranked,
  me,
  avatar,
  who,
  openGame,
  filter,
  setFilter,
  isDemo,
}) {
  const { t } = useLanguage();
  const { player = "", round = "all" } = filter;
  const arena = league.format === "arena";
  const stages = new Map(league.playoffs?.map((stage) => [stage.round, stage]));
  const rounds = [...new Set(league.games.map((g) => g.round))];
  const label = (n) =>
    stages.has(n)
      ? stageLabel(t, stages.get(n).remaining)
      : t(arena ? "Game {n}" : "Round {n}", { n });
  const all = league.games;
  const matches = all.filter(
    (g) =>
      (!player || [g.black, g.white].includes(player)) &&
      (round === "all" ||
        (round === "live" ? live(g) : g.round === Number(round))),
  );
  const groups = new Map();
  for (const g of matches) {
    if (!groups.has(g.round)) groups.set(g.round, []);
    groups.get(g.round).push(g);
  }
  const order = Array.from(groups);
  if (arena) order.reverse();
  const rows = new Map(ranked.map((p) => [p.id, p]));
  const leader = ranked[0];
  function person(g, side) {
    const id = g[side],
      p = rows.get(id);
    return (
      <span className={"mapPerson " + (winner(g) === id ? "mapWinner" : "")}>
        {avatar(id)}
        <span>
          <b>
            <bdi>{p.name}</bdi>
            {id === me ? " " + t("(you)") : ""}
          </b>
          <small>
            <i className={"stone " + side} />
            {t(side)}
          </small>
        </span>
      </span>
    );
  }
  function board(g) {
    const mine = isDemo || [g.white, g.black].includes(me);
    const action = g.result ? t("Replay") : mine ? t("Play") : t("Watch");
    const Icon = g.result ? History : mine ? Swords : Eye;
    return (
      <button
        key={g.id}
        data-board={g.id}
        className="mapPair"
        onClick={() => openGame(g)}
      >
        {person(g, "white")}
        <span className="mapCenter">
          <strong dir="ltr">{g.result || t("vs")}</strong>
          <small className={live(g) ? "onAir" : ""}>
            {live(g)
              ? t("Live")
              : g.ready
                ? t("Ready")
                : g.group != null
                  ? t("Group {id}", { id: String.fromCharCode(65 + g.group) })
                  : null}
          </small>
        </span>
        {person(g, "black")}
        <span className="mapWatch">
          <Icon />
          {action}
        </span>
      </button>
    );
  }
  return (
    <div className="matchMap">
      <section className="pairings card">
        <div className="row cardHead">
          <h3>
            <Network />
            {t("Match map")}
          </h3>
          <button
            className="liveOnly"
            aria-pressed={round === "live"}
            onClick={() =>
              setFilter({ player, round: round === "live" ? "all" : "live" })
            }
          >
            <Radio />
            {t("Live")} ·{" "}
            {
              all.filter(
                (g) =>
                  live(g) && (!player || [g.white, g.black].includes(player)),
              ).length
            }
          </button>
        </div>
        <div className="mapFilters">
          <label>
            {t("Player")}
            <select
              value={player}
              onChange={(e) =>
                setFilter({ player: e.target.value, round: "all" })
              }
            >
              <option value="">{t("All players")}</option>
              {league.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {me === p.id ? " " + t("(you)") : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t(arena ? "Game" : "Rounds")}
            <select
              value={round}
              onChange={(e) => setFilter({ player, round: e.target.value })}
            >
              <option value="all">{t("All games")}</option>
              <option value="live">{t("Live")}</option>
              {rounds.map((n) => (
                <option key={n} value={n}>
                  {label(n)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="pairList" key={player + ":" + round}>
          {order.length === 0 && (
            <p className="foot">
              {t(all.length ? "No matching games." : "No games yet.")}
            </p>
          )}
          {order.map(([n, games]) => {
            const byes = [
              ...(league.byes || [])
                .filter((b) => b.round === n)
                .map((b) => b.id),
              ...(stages.get(n)?.automatic || []),
            ];
            if (
              !arena &&
              (!league.format ||
                ["single", "return"].includes(league.format)) &&
              league.players.length % 2
            ) {
              const paired = new Set(
                all
                  .filter((g) => g.round === n)
                  .flatMap((g) => [g.white, g.black]),
              );
              byes.push(
                ...league.players
                  .filter((p) => !paired.has(p.id))
                  .map((p) => p.id),
              );
            }
            return (
              <section className="roundBlock" key={n}>
                <h4>
                  {label(n)}
                  <small>
                    {t("{n} of {total} played", {
                      n: games.filter((g) => g.result && !g.void).length,
                      total: games.length,
                    })}
                  </small>
                </h4>
                {games.map(board)}
                {!!byes.length && !player && round !== "live" && (
                  <p>
                    {t("Bye")} · {byes.map((id) => who(id).name).join(", ")}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      </section>
      <section className="card mapRanks">
        <div className="row cardHead">
          <h3>
            <Trophy />
            {t("Total points")}
          </h3>
          <span className="muted">{t("Pts")}</span>
        </div>
        <div className="rankList">
          {ranked.map((p) => (
            <button
              key={p.id}
              className={
                "rankPick " +
                (leader.points > 0 && p.points === leader.points
                  ? "highScore"
                  : "")
              }
              aria-pressed={p.id === player}
              onClick={() =>
                setFilter({ player: p.id === player ? "" : p.id, round: "all" })
              }
            >
              <span>{p.rank}</span>
              {avatar(p.id)}
              <b>
                <bdi>{p.name}</bdi>
                {p.id === me ? " " + t("(you)") : ""}
              </b>
              {p.rank === 1 && leader.points > 0 && <Crown className="gold" />}
              <strong>{p.points}</strong>
            </button>
          ))}
        </div>
        <p className="foot">{t("Select a player to see their games.")}</p>
      </section>
    </div>
  );
}
