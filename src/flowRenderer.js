const FLOW = {
  surface: '#1b1530',
  start: -0.7,
  end: 1.7,
  tail: 0.1,
  tailSteps: 4,
  steps: 16,
  sizes: [0.95, 1.3, 1.7],
  labelTop: 104,
  maxCount: 850,
  minCount: 220,
  density: 1700,
  maxRatio: 2,
  pixelBudget: 3000000,
  frameBudget: 1 / 40,
  sampleFrames: 90,
  floorShare: 0.5,
  pointerRadius: 36,
  bounce: 28,
  detour: 2.4,
  clearance: 1.4,
  immunity: 0.3,
  rerouteBase: 2.2,
  rerouteSpread: 1.2
};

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

const LAYOUT = {
  wide: {
    sources: [
      { x: 0.64, y: 0.28, sx: 0.018, sy: 0.045, bend: -0.06, weight: 0.3 },
      { x: 0.6, y: 0.52, sx: 0.02, sy: 0.05, bend: 0, weight: 0.4 },
      { x: 0.66, y: 0.76, sx: 0.017, sy: 0.04, bend: 0.06, weight: 0.3 }
    ],
    target: { x: 0.9, y: 0.5, sx: 0.014, sy: 0.04 },
    jitter: 0.025,
    top: FLOW.labelTop
  },
  band: {
    sources: [
      { x: 0.14, y: 0.26, sx: 0.03, sy: 0.07, bend: -0.12, weight: 0.3 },
      { x: 0.2, y: 0.53, sx: 0.032, sy: 0.08, bend: 0, weight: 0.4 },
      { x: 0.13, y: 0.8, sx: 0.028, sy: 0.065, bend: 0.12, weight: 0.3 }
    ],
    target: { x: 0.85, y: 0.5, sx: 0.022, sy: 0.07 },
    jitter: 0.04,
    top: 14
  }
};

export function flowLayout(width, height) {
  const spec = height < 420 ? LAYOUT.band : LAYOUT.wide;
  const sources = spec.sources.map((s) => ({
    x: s.x * width,
    y: s.y * height,
    sx: s.sx * width,
    sy: s.sy * height,
    bend: s.bend * height,
    weight: s.weight
  }));
  const target = {
    x: spec.target.x * width,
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
      { x: lead.x, y: Math.max(lead.y - lead.sy * 2.6 - 16, spec.top) },
      { x: target.x, y: Math.min(target.y + target.sy * 2.6 + 16, height - 12) }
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

function makeSprite(diameter, radius, color) {
  let surface = null;
  let g = null;
  if (typeof OffscreenCanvas === 'function') {
    surface = new OffscreenCanvas(diameter, diameter);
    g = surface.getContext('2d');
  }
  if (!g && typeof document !== 'undefined') {
    surface = document.createElement('canvas');
    surface.width = diameter;
    surface.height = diameter;
    g = surface.getContext('2d');
  }
  if (!g) throw new Error('sprite context unavailable');
  g.fillStyle = color;
  g.beginPath();
  g.arc(diameter / 2, diameter / 2, radius, 0, Math.PI * 2);
  g.fill();
  return surface;
}

export function createFlowRenderer(canvas) {
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return null;

  const schedule = typeof globalThis.requestAnimationFrame === 'function'
    ? (callback) => globalThis.requestAnimationFrame(callback)
    : (callback) => setTimeout(() => callback(performance.now()), 1000 / 60);
  const unschedule = typeof globalThis.cancelAnimationFrame === 'function'
    ? (id) => globalThis.cancelAnimationFrame(id)
    : (id) => clearTimeout(id);

  const capacity = FLOW.maxCount;
  const kinds = FLOW.sizes.length;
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
  const mode = new Uint8Array(capacity);
  const size = new Uint8Array(capacity);
  const bucket = new Uint8Array(capacity);
  const order = new Uint16Array(capacity);
  const counts = new Uint16Array(steps);
  const ends = new Uint16Array(steps);
  const extent = new Float32Array(kinds);
  const half = new Float32Array(kinds);

  let sprites = [];
  let weights = new Float32Array(0);
  let layout = null;
  let width = 0;
  let height = 0;
  let ratio = 0;
  let active = 0;
  let floor = 0;
  let running = false;
  let reduce = false;
  let frame = 0;
  let last = 0;
  let ema = 0;
  let sampled = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerOn = false;

  for (let i = 0; i < capacity; i += 1) {
    phase[i] = FLOW.start + Math.random() * (FLOW.end - FLOW.start);
    speed[i] = 1 / (5 + Math.random() * 3);
    size[i] = Math.floor(Math.random() * kinds);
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
    const radius = FLOW.pointerRadius;

    let nx = x - pointerX;
    let ny = y - pointerY;
    let distance = Math.hypot(nx, ny);
    if (distance < 1e-3) {
      const angle = Math.random() * Math.PI * 2;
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
      pointerX + mx * radius * FLOW.detour + tx * radius,
      pointerY + my * radius * FLOW.detour + ty * radius,
      x3,
      y3
    );
    tint[i] += (1 - tint[i]) * k;
    mode[i] = 1;
    phase[i] = 0;
    speed[i] = 1 / (FLOW.rerouteBase + Math.random() * FLOW.rerouteSpread);
    immune[i] = FLOW.immunity;
  };

  const buildSprites = () => {
    sprites = new Array(steps * kinds);
    for (let k = 0; k < kinds; k += 1) {
      const radius = FLOW.sizes[k] * ratio;
      const diameter = Math.ceil(radius * 2) + 2;
      extent[k] = diameter / ratio;
      half[k] = extent[k] / 2;
      for (let b = 0; b < steps; b += 1) {
        sprites[b * kinds + k] = makeSprite(diameter, radius, DOT_COLORS[b]);
      }
    }
  };

  const draw = (dt) => {
    if (!layout) return;
    const hit = pointerOn && dt > 0;

    counts.fill(0);
    for (let i = 0; i < active; i += 1) {
      let t = phase[i] + speed[i] * dt;
      if (t > FLOW.end) {
        t = FLOW.start;
        speed[i] = 1 / (5 + Math.random() * 3);
        spawnPath(i);
      }
      phase[i] = t;
      if (immune[i] > 0) immune[i] -= dt;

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

      let moving = false;
      context.beginPath();
      for (let j = begin; j < end; j += 1) {
        const i = order[j];
        const t = phase[i];
        if (t <= 0 || t - FLOW.tail >= 1) continue;
        const m = mode[i];
        moving = true;
        context.moveTo(headX[i], headY[i]);
        for (let s = 0; s < FLOW.tailSteps; s += 1) {
          const k = ease(t - TAIL_OFFSETS[s], m);
          context.lineTo(
            ((c3x[i] * k + c2x[i]) * k + c1x[i]) * k + c0x[i],
            ((c3y[i] * k + c2y[i]) * k + c1y[i]) * k + c0y[i]
          );
        }
      }
      if (moving) {
        context.strokeStyle = TAIL_COLORS[b];
        context.stroke();
      }

      const base = b * kinds;
      for (let j = begin; j < end; j += 1) {
        const i = order[j];
        const k = size[i];
        context.drawImage(sprites[base + k], headX[i] - half[k], headY[i] - half[k], extent[k], extent[k]);
      }
    }
  };

  const adapt = (interval) => {
    if (!interval || interval > 0.25) return;
    ema = ema ? ema * 0.9 + interval * 0.1 : interval;
    sampled += 1;
    if (sampled < FLOW.sampleFrames) return;
    sampled = 0;
    if (ema > FLOW.frameBudget && active > floor) active = Math.max(floor, Math.round(active * 0.8));
  };

  const tick = (now) => {
    frame = schedule(tick);
    const interval = last ? (now - last) / 1000 : 0;
    last = now;
    draw(Math.min(interval, 0.05));
    adapt(interval);
  };

  const sync = () => {
    const live = running && !reduce && layout !== null;
    if (live && !frame) {
      last = 0;
      frame = schedule(tick);
    } else if (!live && frame) {
      unschedule(frame);
      frame = 0;
    }
  };

  const resize = (nextWidth, nextHeight, dpr) => {
    if (!nextWidth || !nextHeight) return;
    const budget = Math.max(1, Math.sqrt(FLOW.pixelBudget / (nextWidth * nextHeight)));
    const nextRatio = Math.min(dpr || 1, FLOW.maxRatio, budget);
    if (nextWidth === width && nextHeight === height && nextRatio === ratio) return;
    const ratioChanged = nextRatio !== ratio;
    width = nextWidth;
    height = nextHeight;
    ratio = nextRatio;

    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineWidth = 1;
    context.lineCap = 'butt';
    context.lineJoin = 'bevel';
    if (ratioChanged) buildSprites();

    layout = flowLayout(width, height);
    weights = new Float32Array(layout.sources.length);
    let total = 0;
    layout.sources.forEach((source, s) => {
      total += source.weight;
      weights[s] = total;
    });
    for (let s = 0; s < weights.length; s += 1) weights[s] /= total;

    const count = Math.round(Math.min(Math.max((width * height) / FLOW.density, FLOW.minCount), FLOW.maxCount));
    active = count;
    floor = Math.round(count * FLOW.floorShare);
    ema = 0;
    sampled = 0;
    for (let i = 0; i < capacity; i += 1) spawnPath(i);

    draw(0);
    sync();
  };

  const handle = (message) => {
    if (message.type === 'resize') {
      resize(message.width, message.height, message.dpr);
    } else if (message.type === 'run') {
      running = Boolean(message.value);
      sync();
    } else if (message.type === 'motion') {
      reduce = Boolean(message.reduce);
      if (layout) draw(0);
      sync();
    } else if (message.type === 'pointer') {
      pointerX = message.x;
      pointerY = message.y;
      pointerOn = Boolean(message.active);
    }
  };

  const destroy = () => {
    running = false;
    sync();
  };

  return { handle, destroy };
}