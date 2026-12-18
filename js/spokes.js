const SVG = 'http://www.w3.org/2000/svg';

/** The point on the rect's edge nearest to `center` (center itself if inside). */
export function spokeEnd(center, rect) {
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  return { x: clamp(center.x, rect.left, rect.left + rect.width), y: clamp(center.y, rect.top, rect.top + rect.height) };
}

export function computeSpokes(center, rects) {
  const out = {};
  for (const [id, r] of Object.entries(rects)) {
    const e = spokeEnd(center, r);
    out[id] = { x1: center.x, y1: center.y, x2: e.x, y2: e.y };
  }
  return out;
}

/**
 * Draws one spoke, one outward pulse line and one end node per module. Spokes sit under the hub.
 * Existing elements are updated in place so a running pulse animation survives a redraw.
 */
export function drawSpokes(svg, spokes, activeId) {
  let layer = svg.querySelector('#spokes');
  if (!layer) { layer = document.createElementNS(SVG, 'g'); layer.id = 'spokes'; svg.append(layer); }
  const get = (tag, cls, id) => {
    let el = layer.querySelector(`${tag}.${cls}[data-spoke="${id}"]`);
    if (!el) { el = document.createElementNS(SVG, tag); el.classList.add(cls); el.setAttribute('data-spoke', id); layer.append(el); }
    return el;
  };
  const set = (el, attrs) => { for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); };
  for (const [id, s] of Object.entries(spokes)) {
    const on = id === activeId;
    const line = get('line', 'spoke', id);
    set(line, { x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 });
    line.classList.toggle('active', on);
    set(get('line', 'pulse', id), { x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 });
    const node = get('circle', 'node', id);
    set(node, { cx: s.x2, cy: s.y2, r: 6 });
    node.classList.toggle('active', on);
  }
}

/** Module rectangles in scene coordinates (unaffected by the scene's scale transform). */
export function moduleRects(root) {
  const rects = {};
  for (const el of root.querySelectorAll('#scene > .module')) {
    const id = el.dataset.module || 'BT';
    rects[id] = { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
  }
  return rects;
}
