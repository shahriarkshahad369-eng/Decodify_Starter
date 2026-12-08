/**
 * True on phones and tablets (a coarse pointer such as a finger is present).
 * Add `?touch=1` to the URL to force touch mode on a desktop for testing.
 */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).get('touch') === '1') return true;
  return (
    window.matchMedia?.('(pointer: coarse)').matches === true ||
    window.matchMedia?.('(any-pointer: coarse)').matches === true
  );
}
