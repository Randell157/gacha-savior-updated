// The Profile page's hidden email: the first letter and the domain, with always five dots between,
// so the name's length isn't given away. Pure and unit-tested (maskEmail.test.ts), so no `@/` imports.

export const EMAIL_DOTS = "•••••";

/** `traveler@gmail.com` → `t•••••@gmail.com`; no email → "—". */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return "—";
  const at = email.lastIndexOf("@");
  const name = at === -1 ? email : email.slice(0, at);
  const domain = at === -1 ? "" : email.slice(at);
  // Array.from keeps a first letter outside the basic plane (an emoji, say) whole.
  const first = Array.from(name)[0] ?? "";
  return first + EMAIL_DOTS + domain;
}
