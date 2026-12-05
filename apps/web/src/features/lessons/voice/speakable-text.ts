/**
 * OPS-059: one normalization shared by the generator and the player.
 *
 * A clip is hashed from the text the child actually hears, so the generator and
 * the runtime must strip the same decoration. Keep this module free of React or
 * browser globals: the offline generator imports it through Vite SSR.
 */
export function speakableText(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/（第\s*\d\s*层）/g, '')
    .replace(/→/g, '，然后')
    .replace(/\s+/g, ' ')
    .trim()
}
