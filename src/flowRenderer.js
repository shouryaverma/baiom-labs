const FLOW = {
  surface: '#1b1530',
  start: -0.7,
  end: 1.7,
  tail: 0.1,
  tailSteps: 4,
  steps: 16,
  sizes: [0.95, 1.3, 1.7],
  labelTop: 104,
  labelGap: 16,
  labelBottom: 12,
  maxCount: 850,
  minCount: 220,
  density: 1700,
  maxRatio: 2,
  pixelBudget: 3000000,
  frameBudget: 1 / 40,
  vsyncSlack: 1.25,
  sampleFrames: 90,
  warmupFrames: 45,
  floorShare: 0.5,
  beatInterval: 500,
  reducedPace: 0.3,
  travelBase: 5,
  travelSpread: 3,
  pointerRadius: 36,
  bounce: 28,
  detour: 2.4,
  clearance: 1.4,
  immunity: 0.3,
  rerouteBase: 2.2,
  rerouteSpread: 1.2
};

const TAU = Math.PI * 2;
const DISEASE_RGB = [139, 128, 217];
const HEALTH_RGB = [224, 74, 127];

function ramp(alpha) {
  return Array.from({ length: FLOW.steps }, (_, i) => {
    const k = i / (FLOW.steps - 1);
    const [r, g, b] = DISEASE_RGB.map((value, c) => Math.round(value + (HEALTH_RGB[c] - value) * k));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  });
}

const DOT_COLORS = ramp(0.9);
const TAIL_COLORS = ramp(0.3);
const TAIL_OFFSETS = Float32Array.from({ length: FLOW.tailSteps }, (_, s) => (FLOW.tail * (s + 1)) / FLOW.tailSteps);

/*
  x of sources and target is a share of the free span to the right of the hero copy.
  floor: the span never starts left of this share of the width.
  gap: px kept between the copy and the span.
  span: the span is never narrower than this share of the width.
*/
const LAYOUT = {
  wide: {
    sources: [
      { x: 0.14, y: 0.28, sx: 0.018, sy: 0.045, bend: -0.06, weight: 0.3 },
      { x: 0.08, y: 0.52, sx: 0.02, sy: 0.05, bend: 0, weight: 0.4 },
      { x: 0.18, y: 0.76, sx: 0.017, sy: 0.04, bend: 0.06, weight: 0.3 }
    ],
    target: { x: 0.8, y: 0.5, sx: 0.014, sy: 0.04 },
    jitter: 0.025,
    top: FLOW.labelTop,
    floor: 0.5,
    gap: 48,
    span: 0.32
  },
  band: {
    sources: [
      { x: 0.14, y: 0.26, sx: 0.03, sy: 0.07, bend: -0.12, weight: 0.3 },
      { x: 0.2, y: 0.53, sx: 0.032, sy: 0.08, bend: 0, weight: 0.4 },
      { x: 0.13, y: 0.8, sx: 0.028, sy: 0.065, bend: 0.12, weight: 0.3 }
    ],
    target: { x: 0.85, y: 0.5, sx: 0.022, sy: 0.07 },
    jitter: 0.04,
    top: 14,
    floor: 0,
    gap: 0,
    span: 1
  }
};

export function flowLayout(width, height, band, clear = 0) {
  const spec = band ? LAYOUT.band : LAYOUT.wide;
  const left = Math.min(Math.max(clear + spec.gap, width * spec.floor), width * (1 - spec.span));
  const span = width - left;
  const sources = spec.sources.map((s) => ({
    x: left + s.x * span,
    y: s.y * height,
    sx: s.sx * width,
    sy: s.sy * height,
    bend: s.bend * height,
    weight: s.weight
  }));
  const target = {
    x: left + spec.target.x * span,
    y: spec.target.y * height,
    sx: spec.target.sx * width,
    sy: spec.target.sy * height
  };
  const lead = sources[0];
  return {
    sources,
    target,
    jitter: spec.jitter * height,
    labels: [
      { x: lead.x, y: Math.max(lead.y - lead.sy * 2.6 - FLOW.labelGap, spec.top) },
      { x: target.x, y: Math.min(target.y + target.sy * 2.6 + FLOW.labelGap, height - FLOW.labelBottom) }
    ]
  };
}

let spare = null;

function gaussian() {
  if (spare !== null) {
    const value = spare;
    spare = null;
    return value;
  }
  let u = 0;
  while (!u) u = Math.random();
  const v = Math.random();
  const m = Math.sqrt(-2 * Math.log(u));
  spare = m * Math.sin(2 * Math.PI * v);
  return m * Math.cos(2 * Math.PI * v);
}

export function createFlowRenderer(canvas, { onBeat = null, onFail = null } = {}) {
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return null;

  const schedule = typeof globalThis.requestAnimationFrame === 'function'
    ? (callback) => globalThis.requestAnimationFrame(callback)
    : (callback) => setTimeout(() => callback(performance.now()), 1000 / 60);
  const unschedule = typeof globalThis.cancelAnimationFrame === 'function'
    ? (id) => globalThis.cancelAnimationFrame(id)
    : (id) => clearTimeout(id);
  const isLost = typeof context.isContextLost === 'function'
    ? () => context.isContextLost()
    : () => false;

  const capacity = FLOW.maxCount;
  const steps = FLOW.steps;
  const scale = steps - 1;
  const reach2 = FLOW.pointerRadius * FLOW.pointerRadius;
  const clearance2 = (FLOW.pointerRadius * FLOW.clearance) ** 2;

  const c0x = new Float32Array(capacity);
  const c1x = new Float32Array(capacity);
  const c2x = new Float32Array(capacity);
  const c3x = new Float32Array(capacity);
  const c0y = new Float32Array(capacity);
  const c1y = new Float32Array(capacity);
  const c2y = new Float32Array(capacity);
  const c3y = new Float32Array(capacity);
  const phase = new Float32Array(capacity);
  const speed = new Float32Array(capacity);
  const headX = new Float32Array(capacity);
  const headY = new Float32Array(capacity);
  const tint = new Float32Array(capacity);
  const immune = new Float32Array(capacity);
  const radius = new Float32Array(capacity);
  const mode = new Uint8Array(capacity);
  const bucket = new Uint8Array(capacity);
  const order = new Uint16Array(capacity);
  const counts = new Uint16Array(steps);
  const ends = new Uint16Array(steps);

  let weights = new Float32Array(0);
  let layout = null;
  let band = false;
  let clear = 0;
  let width = 0;
  let height = 0;
  let ratio = 0;
  let active = 0;
  let floor = 0;
  let running = false;
  let reduce = false;
  let failed = false;
  let frame = 0;
  let last = 0;
  let ema = 0;
  let vsync = 0;
  let sampled = 0;
  let warm = 0;
  let lastBeat = -Infinity;
  let pointerX = 0;
  let pointerY = 0;
  let pointerOn = false;

  const travel = () => 1 / (FLOW.travelBase + Math.random() * FLOW.travelSpread);

  for (let i = 0; i < capacity; i += 1) {
    phase[i] = FLOW.start + Math.random() * (FLOW.end - FLOW.start);
    speed[i] = travel();
    radius[i] = FLOW.sizes[Math.floor(Math.random() * FLOW.sizes.length)];
  }

  const ease = (u, m) => (u <= 0 ? 0 : u >= 1 ? 1 : m ? u * (2 - u) : u * u * (3 - 2 * u));

  const setPath = (i, x0, y0, x1, y1, x2, y2, x3, y3) => {
    c0x[i] = x0;
    c1x[i] = 3 * (x1 - x0);
    c2x[i] = 3 * (x0 - 2 * x1 + x2);
    c3x[i] = x3 - x0 + 3 * (x1 - x2);
    c0y[i] = y0;
    c1y[i] = 3 * (y1 - y0);
    c2y[i] = 3 * (y0 - 2 * y1 + y2);
    c3y[i] = y3 - y0 + 3 * (y1 - y2);
  };

  const pickSource = () => {
    const r = Math.random();
    for (let s = 0; s < weights.length; s += 1) {
      if (r <= weights[s]) return layout.sources[s];
    }
    return layout.sources[layout.sources.length - 1];
  };

  const spawnPath = (i) => {
    const source = pickSource();
    const target = layout.target;
    const x0 = source.x + gaussian() * source.sx;
    const y0 = source.y + gaussian() * source.sy;
    const x3 = target.x + gaussian() * target.sx;
    const y3 = target.y + gaussian() * target.sy;
    const reach = (x3 - x0) * 0.38;
    setPath(
      i,
      x0,
      y0,
      x0 + reach,
      y0 + source.bend + gaussian() * layout.jitter,
      x3 - reach,
      y3 + source.bend * 0.35 + gaussian() * layout.jitter,
      x3,
      y3
    );
    mode[i] = 0;
    tint[i] = 0;
    immune[i] = 0;
  };

  const reroute = (i, x, y, k) => {
    const target = layout.target;
    const reach = FLOW.pointerRadius;

    let nx = x - pointerX;
    let ny = y - pointerY;
    let distance = Math.hypot(nx, ny);
    if (distance < 1e-3) {
      const angle = Math.random() * TAU;
      nx = Math.cos(angle);
      ny = Math.sin(angle);
      distance = 1;
    }
    nx /= distance;
    ny /= distance;

    let x3 = target.x;
    let y3 = target.y;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      x3 = target.x + gaussian() * target.sx;
      y3 = target.y + gaussian() * target.sy;
      const ox = x3 - pointerX;
      const oy = y3 - pointerY;
      if (ox * ox + oy * oy > clearance2) break;
    }

    let tx = x3 - pointerX;
    let ty = y3 - pointerY;
    const span = Math.hypot(tx, ty) || 1;
    tx /= span;
    ty /= span;
    let mx = -ty;
    let my = tx;
    if (mx * nx + my * ny < 0) {
      mx = -mx;
      my = -my;
    }

    setPath(
      i,
      x,
      y,
      x + nx * FLOW.bounce,
      y + ny * FLOW.bounce,
      pointerX + mx * reach * FLOW.detour + tx * reach,
      pointerY + my * reach * FLOW.detour + ty * reach,
      x3,
      y3
    );
    tint[i] += (1 - tint[i]) * k;
    mode[i] = 1;
    phase[i] = 0;
    speed[i] = 1 / (FLOW.rerouteBase + Math.random() * FLOW.rerouteSpread);
    immune[i] = FLOW.immunity;
  };

  const remap = (previous, next, previousHeight, nextHeight) => {
    const from = previous.target.x - previous.sources[0].x;
    const bx = Math.abs(from) > 1e-3 ? (next.target.x - next.sources[0].x) / from : 1;
    const ax = next.sources[0].x - previous.sources[0].x * bx;
    const by = previousHeight ? nextHeight / previousHeight : 1;
    for (let i = 0; i < capacity; i += 1) {
      c0x[i] = ax + c0x[i] * bx;
      c1x[i] *= bx;
      c2x[i] *= bx;
      c3x[i] *= bx;
      c0y[i] *= by;
      c1y[i] *= by;
      c2y[i] *= by;
      c3y[i] *= by;
    }
  };

  const applyState = () => {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineWidth = 1;
    context.lineCap = 'butt';
    context.lineJoin = 'bevel';
  };

  const draw = (dt) => {
    if (!layout || isLost()) return;
    const step = reduce ? dt * FLOW.reducedPace : dt;
    const hit = pointerOn && !reduce && step > 0;

    counts.fill(0);
    for (let i = 0; i < active; i += 1) {
      let t = phase[i] + speed[i] * step;
      if (t > FLOW.end) {
        t = FLOW.start;
        speed[i] = travel();
        spawnPath(i);
      }
      phase[i] = t;
      if (immune[i] > 0) immune[i] -= step;

      let k = ease(t, mode[i]);
      const x = ((c3x[i] * k + c2x[i]) * k + c1x[i]) * k + c0x[i];
      const y = ((c3y[i] * k + c2y[i]) * k + c1y[i]) * k + c0y[i];

      if (hit && t > 0 && t < 1 && immune[i] <= 0) {
        const dx = x - pointerX;
        const dy = y - pointerY;
        if (dx * dx + dy * dy < reach2) {
          reroute(i, x, y, k);
          k = 0;
        }
      }

      headX[i] = x;
      headY[i] = y;
      const b = ((tint[i] + (1 - tint[i]) * k) * scale + 0.5) | 0;
      bucket[i] = b;
      counts[b] += 1;
    }

    let cursor = 0;
    for (let b = 0; b < steps; b += 1) {
      ends[b] = cursor;
      cursor += counts[b];
    }
    for (let i = 0; i < active; i += 1) {
      const b = bucket[i];
      order[ends[b]] = i;
      ends[b] += 1;
    }

    context.fillStyle = FLOW.surface;
    context.fillRect(0, 0, width, height);

    for (let b = 0; b < steps; b += 1) {
      const n = counts[b];
      if (!n) continue;
      const end = ends[b];
      const begin = end - n;

      let trails = false;
      context.beginPath();
      for (let j = begin; j < end; j += 1) {
        const i = order[j];
        const t = phase[i];
        if (t <= 0 || t - FLOW.tail >= 1) continue;
        const m = mode[i];
        trails = true;
        context.moveTo(headX[i], headY[i]);
        for (let s = 0; s < FLOW.tailSteps; s += 1) {
          const k = ease(t - TAIL_OFFSETS[s], m);
          context.lineTo(
            ((c3x[i] * k + c2x[i]) * k + c1x[i]) * k + c0x[i],
            ((c3y[i] * k + c2y[i]) * k + c1y[i]) * k + c0y[i]
          );
        }
      }
      if (trails) {
        context.strokeStyle = TAIL_COLORS[b];
        context.stroke();
      }

      context.beginPath();
      for (let j = begin; j < end; j += 1) {
        const i = order[j];
        const x = headX[i];
        const y = headY[i];
        const r = radius[i];
        context.moveTo(x + r, y);
        context.arc(x, y, r, 0, TAU);
      }
      context.fillStyle = DOT_COLORS[b];
      context.fill();
    }
  };

  const adapt = (interval) => {
    if (!interval || interval > 0.25) return;
    if (warm < FLOW.warmupFrames) {
      warm += 1;
      return;
    }
    vsync = vsync ? Math.min(vsync, interval) : interval;
    ema = ema ? ema * 0.9 + interval * 0.1 : interval;
    sampled += 1;
    if (sampled < FLOW.sampleFrames) return;
    sampled = 0;
    const budget = Math.max(FLOW.frameBudget, vsync * FLOW.vsyncSlack);
    if (active > floor && ema > budget) active = Math.max(floor, Math.round(active * 0.8));
  };

  const stop = () => {
    if (frame) unschedule(frame);
    frame = 0;
  };

  const fail = (error) => {
    failed = true;
    running = false;
    stop();
    if (onFail) onFail(error);
  };

  const tick = (time) => {
    frame = schedule(tick);
    const interval = last ? (time - last) / 1000 : 0;
    last = time;
    try {
      draw(Math.min(interval, 0.05));
    } catch (error) {
      fail(error);
      return;
    }
    adapt(interval);
    if (onBeat && time - lastBeat >= FLOW.beatInterval) {
      lastBeat = time;
      onBeat();
    }
  };

  const sync = () => {
    const live = running && !failed && layout !== null;
    if (live && !frame) {
      last = 0;
      warm = 0;
      lastBeat = -Infinity;
      frame = schedule(tick);
    } else if (!live && frame) {
      stop();
    }
  };

  const resize = (message) => {
    const nextWidth = message.width;
    const nextHeight = message.height;
    if (!nextWidth || !nextHeight) return;
    const nextBand = Boolean(message.band);
    const nextClear = message.clear || 0;
    const budget = Math.max(1, Math.sqrt(FLOW.pixelBudget / (nextWidth * nextHeight)));
    const nextRatio = Math.min(message.dpr || 1, FLOW.maxRatio, budget);
    if (
      nextWidth === width &&
      nextHeight === height &&
      nextRatio === ratio &&
      nextBand === band &&
      nextClear === clear
    ) return;

    const previous = layout;
    const previousHeight = height;
    const keep = previous !== null && nextBand === band;

    width = nextWidth;
    height = nextHeight;
    ratio = nextRatio;
    band = nextBand;
    clear = nextClear;
    layout = flowLayout(width, height, band, clear);

    weights = new Float32Array(layout.sources.length);
    let total = 0;
    layout.sources.forEach((source, s) => {
      total += source.weight;
      weights[s] = total;
    });
    for (let s = 0; s < weights.length; s += 1) weights[s] /= total;

    const pixelWidth = Math.max(1, Math.round(width * ratio));
    const pixelHeight = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    applyState();

    if (keep) remap(previous, layout, previousHeight, height);
    else for (let i = 0; i < capacity; i += 1) spawnPath(i);

    const count = Math.round(Math.min(Math.max((width * height) / FLOW.density, FLOW.minCount), FLOW.maxCount));
    active = count;
    floor = Math.round(count * FLOW.floorShare);
    ema = 0;
    vsync = 0;
    sampled = 0;
    warm = 0;

    draw(0);
    sync();
  };

  const onRestored = () => {
    applyState();
    try {
      draw(0);
    } catch (error) {
      fail(error);
    }
  };

  const listens = typeof canvas.addEventListener === 'function';
  if (listens) canvas.addEventListener('contextrestored', onRestored);

  const handle = (message) => {
    if (failed) return;
    switch (message.type) {
      case 'resize':
        resize(message);
        break;
      case 'run':
        running = Boolean(message.value);
        sync();
        break;
      case 'motion':
        reduce = Boolean(message.reduce);
        break;
      case 'pointer':
        pointerX = message.x;
        pointerY = message.y;
        pointerOn = Boolean(message.active);
        break;
      default:
        break;
    }
  };

  const destroy = () => {
    running = false;
    stop();
    if (listens) canvas.removeEventListener('contextrestored', onRestored);
  };

  return { handle, destroy };
}