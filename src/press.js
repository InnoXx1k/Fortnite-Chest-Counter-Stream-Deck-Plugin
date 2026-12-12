/**
 * Tap vs. hold detection. A tap fires onTap when the key is released,
 * a hold (>= holdMs) fires onHold while the key is still down and then
 * swallows the release.
 */
export class PressTracker {
  constructor(holdMs = 700) {
    this.holdMs = holdMs;
    this.map = new Map();
  }

  down(src, onTap, onHold) {
    const old = this.map.get(src);
    if (old) {
      // a lost "up" event must never block the key forever
      if (Date.now() - old.at < 5000) return;
      clearTimeout(old.timer);
    }
    const p = { held: false, onTap, at: Date.now() };
    p.timer = setTimeout(() => {
      p.held = true;
      if (onHold) onHold();
    }, this.holdMs);
    this.map.set(src, p);
  }

  up(src) {
    const p = this.map.get(src);
    if (!p) return;
    clearTimeout(p.timer);
    this.map.delete(src);
    if (!p.held && p.onTap) p.onTap();
  }

  clear() {
    for (const p of this.map.values()) clearTimeout(p.timer);
    this.map.clear();
  }
}
