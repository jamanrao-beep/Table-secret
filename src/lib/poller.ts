import { AppState } from "react-native";

// Checking for news on a timer, without wasting requests (the same helper the website uses).
//   - It asks again after `base` ms. When nothing changed it waits a little longer each time (up to `max`), and goes
//     back to `base` the moment something does change.
//   - It does nothing while the app is in the background, and asks straight away when the app comes back.
// `run` returns false when the answer was the same as last time; anything else counts as a change.
export function poll(run: () => Promise<boolean | void>, opts: { base?: number; max?: number } = {}) {
  const base = opts.base ?? 8000;
  const max = opts.max ?? 20000;
  let delay = base;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const schedule = () => {
    clearTimeout(timer);
    if (stopped || AppState.currentState !== "active") return;
    timer = setTimeout(tick, delay);
  };
  const tick = async () => {
    let changed = true;
    try {
      changed = (await run()) !== false;
    } catch {
      // A failed check counts as a change, so it is retried at the normal pace.
    }
    delay = changed ? base : Math.min(max, Math.round(delay * 1.5));
    schedule();
  };
  const sub = AppState.addEventListener("change", (s) => {
    if (stopped || s !== "active") return;
    delay = base;
    clearTimeout(timer);
    tick();
  });

  schedule();
  return () => {
    stopped = true;
    clearTimeout(timer);
    sub.remove();
  };
}
