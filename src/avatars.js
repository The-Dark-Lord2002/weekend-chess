// These IDs are part of saved room data. Players in older rooms keep the
// portrait they were originally assigned by seat number.
export const portraits = ["peach", "mint", "blue", "rose", "lilac", "gold"];
export const animals = ["fox", "panda", "owl", "cat", "bear", "rabbit"];
export const avatars = [...portraits, ...animals];

export function avatarId(value, seat = 0) {
  return avatars.includes(value)
    ? value
    : portraits[Math.max(0, seat) % portraits.length];
}
