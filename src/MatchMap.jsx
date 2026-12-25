import React from "react";
import {
  Crown,
  Eye,
  Radio,
  CalendarDays,
  UserRound,
  Swords,
  Trophy,
  History,
  Network,
} from "lucide-react";
import { useLanguage } from "./Language";
import { stageLabel } from "./Tournament";
import { winner, onMove } from "./competition";
import { gameStatus, matchSchedule } from "./matchSchedule";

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
  const { t, language } = useLanguage();
  const { player = "", round = "all", status = "all" } = filter;
  const arena = league.format === "arena";
  const { options, visible, counts, weekly } = matchSchedule(
    league,
    filter,
    language,
  );
  const label = (group) =>
    group.stage
      ? stageLabel(t, group.stage)
      : t(arena ? "Game {n}" : "Round {n}", { n: group.number });
  const tabs = [
    ["all", t("All")],
    ["upcoming", t("Upcoming")],
    ["live", t("Live")],
    ["finished", t("Finished")],
  ];
  const filterPlayer = (id) => setFilter({ ...filter, player: id });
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
    const live = gameStatus(g) === "live";
    const turn = live && g[onMove(g)] === me;
    const action = g.result
      ? t("Replay")
      : turn
        ? t("Your turn")
        : mine
          ? t("Play")
          : t("Watch");
    const Icon = g.result ? History : mine ? Swords : Eye;
    return (
      <button
        key={g.id}
        data-board={g.id}
        className={"mapPair" + (turn ? " myturn" : "")}
        onClick={() => openGame(g)}
      >
        {person(g, "white")}
        <span className="mapCenter">
          <strong dir="ltr">{g.result || t("vs")}</strong>
          <small className={live ? "onAir" : ""}>
            {live
              ? t("Live")
              : g.ready
                ? t("Ready")
                : g.replayOf
                  ? t("Replay")
                  : null}
          </small>
          {g.group != null && (
            <small>
              {t("Group {id}", { id: String.fromCharCode(65 + g.group) })}
            </small>
          )}
          {arena && g.reason && <small>{t(g.reason)}</small>}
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
          {me && (
            <button
              className="mineToggle"
              aria-pressed={player === me}
              onClick={() => filterPlayer(player === me ? "" : me)}
            >
              <UserRound />
              {t("My matches")}
            </button>
          )}
        </div>
        <div className="mapTabs" role="group" aria-label={t("Match map")}>
          {tabs.map(([id, text]) => (
            <button
              key={id}
              className={id === "live" ? "liveOnly" : ""}
              aria-pressed={status === id}
              onClick={() =>
                setFilter({ ...filter, status: status === id ? "all" : id })
              }
            >
              {id === "live" && <Radio />}
              {text} <span>{counts[id]}</span>
            </button>
          ))}
        </div>
        <div className="mapFilters">
          <label>
            {t("Player")}
            <select
              value={player}
              onChange={(e) => filterPlayer(e.target.value)}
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
              onChange={(e) => setFilter({ ...filter, round: e.target.value })}
            >
              <option value="all">
                {t(arena ? "All games" : "All rounds")}
              </option>
              {options.map((group) => (
                <option key={group.number} value={group.number}>
                  {label(group)}
                  {group.date ? " · " + group.date : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
        {weekly && (
          <p className="dateNote">
            <CalendarDays />
            {t("Dates are suggestions.")}
          </p>
        )}
        <div className="pairList" key={[player, round, status].join(":")}>
          {!visible.length && (
            <p className="foot">
              {t(league.games.length ? "No matching games." : "No games yet.")}
            </p>
          )}
          {visible.map((group) => (
            <section className="roundBlock" key={group.number}>
              <h4>
                <span>
                  {label(group)}
                  {group.date && (
                    <span className="roundDate">
                      <CalendarDays />
                      {group.date}
                    </span>
                  )}
                </span>
                <small>
                  {t("{n} of {total} played", {
                    n: group.played,
                    total: group.total,
                  })}
                </small>
              </h4>
              {group.games.map(board)}
              {group.byes.map((id) => (
                <p className="roundBye" key={id}>
                  {league.format === "swiss"
                    ? t("Bye · {name} gets a win’s points", {
                        name: who(id).name,
                      })
                    : (group.stage ? t("Advance by bye") : t("Bye")) +
                      " · " +
                      who(id).name}
                </p>
              ))}
            </section>
          ))}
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
              onClick={() => filterPlayer(p.id === player ? "" : p.id)}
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
