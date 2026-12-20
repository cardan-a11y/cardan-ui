/**
 * The first letters of the first and the last word that start with a
 * letter: "Jan van Dam" is "JD", "Gemeente Duinhaven (demo)" is "GD".
 */
export function nameInitials(name: string | null | undefined) {
  const letters = (name ?? '')
    .split(/\s+/)
    .map((word) => word.match(/^\p{L}/u)?.[0])
    .filter((letter): letter is string => letter !== undefined);
  if (!letters.length) return undefined;

  return letters.length > 1 ? letters[0]! + letters.at(-1)! : letters[0]!;
}
