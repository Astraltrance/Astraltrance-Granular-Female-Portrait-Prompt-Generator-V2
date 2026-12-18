let flip = false;

/**
 * Restarts the Generate effect: fast counter-spins on #rings (0.9 s), outward pulses on the spokes (1 s)
 * and the scan over the hub (1.1 s). Alternating fx-a / fx-b restarts CSS animations without reflow tricks.
 * Does nothing under prefers-reduced-motion.
 */
export function playGenerateFx(root, { reducedMotion }) {
  if (reducedMotion) return;
  flip = !flip;
  const [on, off] = flip ? ['fx-a', 'fx-b'] : ['fx-b', 'fx-a'];
  const targets = [root.querySelector('#rings'), root.querySelector('#core .scan'), ...root.querySelectorAll('#reactor .pulse')];
  for (const el of targets) { if (el) { el.classList.remove(off); el.classList.add(on); } }
}
