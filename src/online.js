const key = "wc2:seats";
export const saved = () => JSON.parse(localStorage.getItem(key) || "{}");
export function remember(code, seat) {
  const seats = saved();
  if (seat) seats[code] = seat;
  else delete seats[code];
  localStorage.setItem(key, JSON.stringify(seats));
}
export function generateKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function send(data) {
  const sent = Date.now();
  const response = await fetch("./api/league", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error("Network problem.");
  const result = await response.json();
  result.offset = result.serverTime - (sent + Date.now()) / 2;
  return result;
}
