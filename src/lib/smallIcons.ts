/**
 * Whether a picture is a weapon, artifact, material or enemy icon. Those files are a
 * few KB each, so they're served as they are (`unoptimized`): resizing about
 * 1,870 of them would use up Vercel's free image transformations. Character
 * portraits and splash art are far bigger and still go through `/_next/image`.
 */
export function isSmallIcon(src: string): boolean {
  return /^\/(weapon|artifact|material|enemy)-icons\//.test(src);
}
