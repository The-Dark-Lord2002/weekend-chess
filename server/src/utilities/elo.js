// Standard Elo rating update. K=32 for established players, K=40 while a
// player has fewer than 30 rated games (provisional).
const PROVISIONAL_GAMES = 30;

export function expectedScore(ratingA, ratingB) {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
}

/**
 * @param {number} ratingA
 * @param {number} ratingB
 * @param {number} scoreA 1 win | 0.5 draw | 0 loss (from A's perspective)
 * @param {number} gamesA total rated games of A
 * @param {number} gamesB total rated games of B
 * @returns {{newRatingA:number, newRatingB:number, changeA:number, changeB:number}}
 */
export function updateRatings(ratingA, ratingB, scoreA, gamesA = 100, gamesB = 100) {
  const kA = gamesA < PROVISIONAL_GAMES ? 40 : 32;
  const kB = gamesB < PROVISIONAL_GAMES ? 40 : 32;
  const expA = expectedScore(ratingA, ratingB);
  const expB = 1 - expA;
  const changeA = Math.round(kA * (scoreA - expA));
  const changeB = Math.round(kB * (1 - scoreA - expB));
  return {
    newRatingA: Math.max(100, ratingA + changeA),
    newRatingB: Math.max(100, ratingB + changeB),
    changeA,
    changeB,
  };
}
