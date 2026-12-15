export const rows = 12,
  columns = 18,
  blocks = 24;
export const sections = Array.from({ length: 48 }, (_, i) => {
  const upper = i >= blocks,
    side = i % blocks;
  const stand =
    side < 3 || side >= 21
      ? "Main Stand"
      : side < 9
        ? "South End"
        : side < 15
          ? "East Stand"
          : "North End";
  const id = (upper ? 301 : 101) + ((side + 1) % 24);
  return {
    id,
    side,
    upper,
    stand,
    tier: upper ? "Upper tier" : "Lower tier",
    price: (upper ? 55 : 85) - (stand.endsWith("End") ? 15 : 0),
  };
});
export type Section = (typeof sections)[number];
export type Mode = "overview" | "section" | "seat";
export type Choice = {
  mode: Mode;
  section: Section;
  row: number;
  seat: number;
};
export const initial: Choice = {
  mode: "overview",
  section: sections.find((s) => s.id === 303)!,
  row: 6,
  seat: 11,
};
export function available(s: Section, row: number, seat: number) {
  return (
    (row === 6 && seat === 11) ||
    (s.id * 13 + row * 37 + seat * 19 + row * seat * 7) % 23 > 7
  );
}
