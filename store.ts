/**
 * Browser storage that never throws. Private windows, full storage and strict privacy settings
 * make the plain calls fail, and one failed call used to stop the whole page.
 */
const wrap = (pick: () => Storage) => ({
  get: (key: string): string | null => { try { return pick().getItem(key); } catch { return null; } },
  set: (key: string, value: string): void => { try { pick().setItem(key, value); } catch { /* blocked or full */ } },
  del: (key: string): void => { try { pick().removeItem(key); } catch { /* blocked */ } },
});
/** Kept on this device. */
export const device = wrap(() => window.localStorage);
/** Kept until this tab is closed. */
export const tabStore = wrap(() => window.sessionStorage);

export const readJson = <T>(raw: string | null, fallback: T): T => {
  try { return raw ? (JSON.parse(raw) ?? fallback) : fallback; } catch { return fallback; }
};
