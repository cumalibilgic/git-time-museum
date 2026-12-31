const WELCOME = 'gtm-welcome';

/** Remembers in this browser only that the introduction was offered. */
export function wasWelcomed(): boolean {
  try {
    return window.localStorage.getItem(WELCOME) === 'done';
  } catch {
    // Blocked storage: the offer is small, so showing it again does no harm.
    return false;
  }
}

export function rememberWelcome(): void {
  try {
    window.localStorage.setItem(WELCOME, 'done');
  } catch {
    // Nothing else depends on it.
  }
}
