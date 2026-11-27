import React, { useCallback, useEffect, useRef, useState } from 'react';

const asset = (file) => `${import.meta.env.BASE_URL}${file}`;

const COLOR = {
  ink: '#1b1530',
  light: '#f1eff8',
  muted: '#a7a2c2',
  disease: '#8b80d9',
  health: '#e04a7f',
};

const SPEAR_RESULTS = [
  { dataset: 'ComboSciPlex', perturbation: 'Drug combinations, A549', prior: 0.8289, priorModel: 'scDFM', value: 0.8962 },
  { dataset: 'Norman single holdout', perturbation: 'CRISPRa, K562', prior: 0.6957, priorModel: 'scDFM', value: 0.8119 },
  { dataset: 'Norman double holdout', perturbation: 'CRISPRa, K562', prior: 0.5676, priorModel: 'scDFM', value: 0.7651 },
  { dataset: 'Norman additive', perturbation: 'CRISPRa, unseen combinations', prior: 0.5705, priorModel: 'scDFM', value: 0.8665 },
  { dataset: 'Parse-PBMC', perturbation: 'Cytokines, human PBMC', prior: 0.6071, priorModel: 'STATE', value: 0.6777 }
];

const SPEAR_LEADS = SPEAR_RESULTS.filter((row) => row.value > row.prior).length;
const SPEAR_BEST = SPEAR_RESULTS.reduce((best, row) => (row.value - row.prior > best.value - best.prior ? row : best));

const PRODUCTS = {
  spear: {
    product: 'SPEAR',
    capability: 'Simulate',
    title: 'Out-of-distribution response prediction',
    description: 'Predicts how whole cell populations respond to perturbations never seen in training. Genes are placed on their co-expression graph, and those positions move as the perturbation rewires the cell.',
    venue: 'NeurIPS 2026',
    url: 'https://openreview.net/forum?id=VsHXKYG0Sq',
    code: 'https://github.com/shouryaverma/SPEAR',
    cover: 'spear_title.png',
    highlights: [
      { name: 'Spectral encoding', text: 'Genes are placed by the eigenvectors of the co-expression graph.' },
      { name: 'Adaptive repositioning', text: 'Positions shift at every layer in response to the perturbation.' },
      { name: 'Flow matching', text: 'Source populations flow to target states, sampled with RK4 and guidance.' }
    ],
    results: SPEAR_RESULTS,
    figures: [
      { slot: 'spear_title.png', caption: 'A knockout rewires gene positions; SPEAR flows cells from one state to another.' },
      { slot: 'spear_main.png', caption: 'Spectral and adaptive positions combine into one rotary angle at every attention layer.' }
    ]
  },
  pertflow: {
    product: 'PertFlow',
    capability: 'Simulate',
    title: 'Whole-cell response',
    description: 'Simulates how a drug changes both the transcriptome and the morphology of a cell, so the model sees the full response, not one readout.',
    venue: 'ISMB 2026',
    url: 'https://www.biorxiv.org/content/10.64898/2026.02.02.703189v3',
    cover: 'pertflow_main.png',
    figures: [
      { slot: 'pertflow_main.png', caption: 'Untreated RNA-seq and image in, predicted treated RNA-seq and image out.' },
      { slot: 'pertflow_arch.png', caption: 'Modality encoders feed a shared encoder conditioned on the drug.' },
      { slot: 'pertflow_results.png', caption: 'Generated vs. real treated cells across three cell types.' }
    ]
  },
  pert2mol: {
    product: 'Pert2Mol',
    capability: 'Design',
    title: 'Inverse drug design',
    description: 'Starts from the cellular response you want and generates the molecule that produces it.',
    venue: 'ISMB 2026',
    url: 'https://www.biorxiv.org/content/10.64898/2026.02.02.703193v1',
    cover: 'pert2mol_main.png',
    figures: [
      { slot: 'pert2mol_main.png', caption: 'Expression and morphology features drive a transformer that writes the drug as SMILES.' },
      { slot: 'pert2mol_mols.png', caption: 'Generated molecules across mechanisms of action, against diffusion and single-modality baselines.' }
    ]
  },
  geneflow: {
    product: 'GeneFlow',
    capability: 'Translate',
    title: 'Expression to histology',
    description: 'Renders single-cell gene expression as the H&E images pathologists read, linking molecular state to visible disease.',
    venue: 'NeurIPS 2025',
    url: 'https://arxiv.org/abs/2511.00119',
    cover: 'geneflow_main.png',
    figures: [
      { slot: 'geneflow_main.png', caption: 'Cell morphology generated from expression profiles.' },
      { slot: 'geneflow_arch.png', caption: 'Transcriptome-to-image architecture built on rectified flow.' },
      { slot: 'geneflow_diagnosis.png', caption: 'Generated images keep the diagnostic features seen in ground truth.' }
    ]
  },
  annotate: {
    product: 'AnnotateAnyCell',
    capability: 'Observe',
    title: 'Reading disease in tissue',
    description: 'Open-source, cell-level annotation of whole-slide histology, turning diseased tissue into labeled data for the model.',
    venue: 'bioRxiv 2025',
    url: 'https://www.biorxiv.org/content/10.1101/2025.11.02.686114v3',
    cover: 'annotate_main.png',
    figures: [
      { slot: 'annotate_arch.png', caption: 'From image pre-processing to the annotation interface.' },
      { slot: 'annotate_main.png', caption: 'Explore slides and embedding space at cellular resolution, and label cells.' },
      { slot: 'annotate_output.png', caption: 'Exported cell labels and tissue-composition analysis.' }
    ]
  }
};

const PROGRAM_KEYS = Object.keys(PRODUCTS);

const LATEST = ['spear', 'pertflow', 'pert2mol', 'geneflow'];

const DEVELOPMENT = [
  { title: '3D medical imaging', summary: 'Aligning tomographic volumes to carry the model from cells to organs.' }
];

const PAPERS = [
  {
    venue: 'NeurIPS 2026',
    title: 'Spectral Adaptive Repositioning for Flow-Based Single-Cell Perturbation Modeling',
    authors: 'S Verma, M Wang, S Kadadi et al.',
    url: 'https://openreview.net/forum?id=VsHXKYG0Sq'
  },
  {
    venue: 'ISMB 2026',
    title: 'Joint Modeling of Transcriptomic and Morphological Phenotypes for Generative Molecular Design',
    authors: 'M Wang, S Verma et al.',
    url: 'https://www.biorxiv.org/content/10.64898/2026.02.02.703193v1'
  },
  {
    venue: 'ISMB 2026',
    title: 'Generating Joint Transcriptomic and Morphological Responses to Drug Perturbations via Rectified Flow',
    authors: 'S Verma, M Wang et al.',
    url: 'https://www.biorxiv.org/content/10.64898/2026.02.02.703189v3'
  },
  {
    venue: 'bioRxiv 2025',
    title: 'AnnotateAnyCell: Open-Source AI Framework for Efficient Annotation in Digital Pathology',
    authors: 'S Verma, A Malusare et al.',
    url: 'https://www.biorxiv.org/content/10.1101/2025.11.02.686114v3'
  },
  {
    venue: 'NeurIPS 2025',
    title: 'GeneFlow: Translation of Single-cell Gene Expression to Histopathological Images via Rectified Flow',
    authors: 'M Wang, S Verma et al.',
    url: 'https://arxiv.org/abs/2511.00119'
  }
];

const PRINCIPLES = [
  { title: 'Outcome first', text: 'Define the healthy state. The model finds the intervention that reaches it.' },
  { title: 'Out of distribution', text: 'Built for drugs, genes and combinations no experiment has tested.' },
  { title: 'Closed loop', text: 'Simulate, design, test, learn. Every result sharpens the next cycle.' }
];

const MODALITIES = [
  { kind: 'cell', name: 'Cell images', note: 'Morphology' },
  { kind: 'expression', name: 'Gene expression', note: 'Expression profile' },
  { kind: 'spatial', name: 'Spatial transcriptomics', note: 'Expression map' }
];

const TARGETS = [
  { kind: 'cell', name: 'Healthy reference', note: 'Matched cell type and tissue' },
  { kind: 'expression', name: 'Target signature', note: 'Programs to restore' }
];

const INTERVENTION_TYPES = ['Drug', 'Genetic', 'Cytokine'];

const ICON_OPACITY = {
  disease: {
    expression: [0.8, 0.32, 0.6, 0.42, 0.72, 0.28],
    spatial: [0.85, 0.35, 0.65, 0.5, 0.9, 0.25, 0.6, 0.8, 0.45]
  },
  health: {
    expression: [0.35, 0.8, 0.28, 0.72, 0.4, 0.62],
    spatial: [0.5, 0.85, 0.3, 0.9, 0.45, 0.7, 0.35, 0.6, 0.8]
  }
};

const GRID_ORIGINS = [[1, 6], [9.5, 6], [18, 6], [1, 14.5], [9.5, 14.5], [18, 14.5]];
const DOT_ORIGINS = [[4, 4], [13, 4], [22, 4], [4, 13], [13, 13], [22, 13], [4, 22], [13, 22], [22, 22]];
const NET_ROWS = [12, 36, 60, 84];

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([tabindex="-1"]):not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const programFromHash = () => {
  const match = window.location.hash.match(/^#research\/([\w-]+)$/);
  return match && PRODUCTS[match[1]] ? match[1] : null;
};

function useDialog(onClose) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const initial = panel.querySelector('[data-autofocus]') || panel.querySelector(FOCUSABLE);
    if (initial) initial.focus();

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = panel.querySelectorAll(FOCUSABLE);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  return panelRef;
}

/* ---------- flow field: diseased population flowing to healthy states ---------- */

const FLOW = {
  surface: COLOR.ink,
  label: 'rgba(167, 162, 194, 0.9)',
  font: '500 13px "Hanken Grotesk", system-ui, sans-serif',
  start: -0.7,
  end: 1.7,
  tail: 0.1,
  tailSteps: 6,
  steps: 24,
  labelTop: 104
};

function flowRamp(alpha) {
  return Array.from({ length: FLOW.steps }, (_, i) => {
    const k = i / (FLOW.steps - 1);
    const r = Math.round(139 + (224 - 139) * k);
    const g = Math.round(128 + (74 - 128) * k);
    const b = Math.round(217 + (127 - 217) * k);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  });
}

const FLOW_DOTS = flowRamp(0.9);
const FLOW_TAILS = flowRamp(0.3);

function gaussian() {
  let u = 0;
  let v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function pickTarget(targets) {
  let r = Math.random();
  for (const target of targets) {
    r -= target.weight;
    if (r <= 0) return target;
  }
  return targets[targets.length - 1];
}

function smoothstep(t) {
  const k = Math.min(Math.max(t, 0), 1);
  return k * k * (3 - 2 * k);
}

function bezier(p, e, out) {
  const u = 1 - e;
  const a = u * u * u;
  const b = 3 * u * u * e;
  const c = 3 * u * e * e;
  const d = e * e * e;
  out.x = a * p.x0 + b * p.x1 + c * p.x2 + d * p.x3;
  out.y = a * p.y0 + b * p.y1 + c * p.y2 + d * p.y3;
  return out;
}

function flowLayout(width, height) {
  const band = height < 420;
  const source = band
    ? { x: width * 0.16, y: height * 0.5, sx: width * 0.035, sy: height * 0.1 }
    : { x: width * 0.64, y: height * 0.5, sx: width * 0.026, sy: height * 0.07 };
  const targets = band
    ? [
        { x: width * 0.8, y: height * 0.26, sx: width * 0.025, sy: height * 0.06, bend: -0.22 * height, weight: 0.4 },
        { x: width * 0.86, y: height * 0.55, sx: width * 0.022, sy: height * 0.055, bend: -0.04 * height, weight: 0.35 },
        { x: width * 0.74, y: height * 0.8, sx: width * 0.02, sy: height * 0.045, bend: 0.14 * height, weight: 0.25 }
      ]
    : [
        { x: width * 0.87, y: height * 0.3, sx: width * 0.018, sy: height * 0.045, bend: -0.12 * height, weight: 0.4 },
        { x: width * 0.91, y: height * 0.55, sx: width * 0.016, sy: height * 0.04, bend: -0.02 * height, weight: 0.35 },
        { x: width * 0.82, y: height * 0.76, sx: width * 0.016, sy: height * 0.035, bend: 0.09 * height, weight: 0.25 }
      ];
  const top = band ? 14 : FLOW.labelTop;
  return {
    source,
    targets,
    jitter: height * (band ? 0.04 : 0.025),
    labels: [
      { text: 'Diseased State', x: source.x, y: Math.min(source.y + source.sy * 2.6 + 16, height - 12) },
      { text: 'Healthy State', x: targets[0].x, y: Math.max(targets[0].y - targets[0].sy * 2.6 - 16, top) }
    ]
  };
}

function FlowField() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let layout = null;
    let particles = [];
    let frame = 0;
    let last = 0;
    let onScreen = true;
    const buckets = Array.from({ length: FLOW.steps }, () => []);
    const point = { x: 0, y: 0 };

    const spawn = (particle, t) => {
      const target = pickTarget(layout.targets);
      const x0 = layout.source.x + gaussian() * layout.source.sx;
      const y0 = layout.source.y + gaussian() * layout.source.sy;
      const x3 = target.x + gaussian() * target.sx;
      const y3 = target.y + gaussian() * target.sy;
      const reach = (x3 - x0) * 0.38;
      particle.x0 = x0;
      particle.y0 = y0;
      particle.x1 = x0 + reach;
      particle.y1 = y0 + target.bend + gaussian() * layout.jitter;
      particle.x2 = x3 - reach;
      particle.y2 = y3 + target.bend * 0.5 + gaussian() * layout.jitter;
      particle.x3 = x3;
      particle.y3 = y3;
      particle.speed = 1 / (5 + Math.random() * 3);
      particle.radius = 0.9 + Math.random() * 0.9;
      particle.t = t;
      return particle;
    };

    const draw = (dt) => {
      context.fillStyle = FLOW.surface;
      context.fillRect(0, 0, width, height);
      context.lineWidth = 1;
      context.lineCap = 'round';
      context.lineJoin = 'round';

      buckets.forEach((group) => { group.length = 0; });
      for (const p of particles) {
        p.t += p.speed * dt;
        if (p.t > FLOW.end) spawn(p, FLOW.start);
        buckets[Math.round(smoothstep(p.t) * (FLOW.steps - 1))].push(p);
      }

      for (let b = 0; b < FLOW.steps; b += 1) {
        const group = buckets[b];
        if (!group.length) continue;

        context.beginPath();
        for (const p of group) {
          if (p.t <= 0 || p.t - FLOW.tail >= 1) continue;
          for (let s = 0; s <= FLOW.tailSteps; s += 1) {
            bezier(p, smoothstep(p.t - (FLOW.tail * s) / FLOW.tailSteps), point);
            if (s === 0) context.moveTo(point.x, point.y);
            else context.lineTo(point.x, point.y);
          }
        }
        context.strokeStyle = FLOW_TAILS[b];
        context.stroke();

        context.beginPath();
        for (const p of group) {
          bezier(p, smoothstep(p.t), point);
          context.moveTo(point.x + p.radius, point.y);
          context.arc(point.x, point.y, p.radius, 0, Math.PI * 2);
        }
        context.fillStyle = FLOW_DOTS[b];
        context.fill();
      }

      context.font = FLOW.font;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillStyle = FLOW.label;
      layout.labels.forEach((label) => context.fillText(label.text, label.x, label.y));
    };

    const resize = () => {
      const nextWidth = canvas.clientWidth;
      const nextHeight = canvas.clientHeight;
      if (!nextWidth || !nextHeight || (nextWidth === width && nextHeight === height)) return;
      width = nextWidth;
      height = nextHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      layout = flowLayout(width, height);
      const count = Math.round(Math.min(Math.max((width * height) / 1700, 220), 850));
      particles = Array.from({ length: count }, () => spawn({}, FLOW.start + Math.random() * (FLOW.end - FLOW.start)));
      draw(0);
    };

    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      draw(dt);
    };

    const start = () => {
      if (reduceMotion || frame || !onScreen || document.hidden || !layout) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };

    resize();
    start();

    const sizeObserver = new ResizeObserver(() => {
      resize();
      start();
    });
    sizeObserver.observe(canvas);

    const viewObserver = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start();
      else stop();
    });
    viewObserver.observe(canvas);

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      sizeObserver.disconnect();
      viewObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="flow-field" aria-hidden="true" />;
}

/* ---------- icons ---------- */

function BrandMark() {
  return (
    <svg className="brand-mark" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <circle cx="11" cy="11" r="9.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="13.2" cy="12.4" r="3.6" fill={COLOR.health} />
    </svg>
  );
}

function ExternalIcon() {
  return (
    <svg className="icon" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M3.5 2.5h6v6M9.5 2.5l-7 7" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M2 2l10 10M12 2L2 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function MoleculeIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <g transform="translate(13 13) rotate(-45)">
        <rect x="-11" y="-5.5" width="22" height="11" rx="5.5" fill="none" stroke={COLOR.health} strokeWidth="1.4" />
        <path d="M0,-5.5 L-5.5,-5.5 A5.5,5.5 0 0,0 -5.5,5.5 L0,5.5 Z" fill={COLOR.health} />
      </g>
    </svg>
  );
}

function NewTab() {
  return <span className="sr-only"> (opens in a new tab)</span>;
}

/* ---------- world model diagram: diseased state to healthy state ---------- */

function StateIcon({ kind, side }) {
  const color = side === 'disease' ? COLOR.disease : COLOR.health;

  if (kind === 'cell') {
    const shifted = side === 'health';
    return (
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <circle cx="13" cy="13" r="10.5" fill="none" stroke={COLOR.light} strokeOpacity="0.85" strokeWidth="1.2" />
        <circle cx={shifted ? 15 : 13} cy={shifted ? 14.6 : 13} r="3.4" fill={color} />
      </svg>
    );
  }

  const opacities = ICON_OPACITY[side][kind];

  if (kind === 'expression') {
    return (
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <g fill={color}>
          {GRID_ORIGINS.map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="7" height="7" opacity={opacities[i]} />
          ))}
        </g>
      </svg>
    );
  }

  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <g fill={color}>
        {DOT_ORIGINS.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.6" opacity={opacities[i]} />
        ))}
      </g>
    </svg>
  );
}

function StateList({ items, side }) {
  return (
    <ul className="modalities">
      {items.map((item) => (
        <li key={item.kind} className="modality">
          <StateIcon kind={item.kind} side={side} />
          <span>
            <span className="modality-name">{item.name}</span>
            <span className="modality-note">{item.note}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Arrow() {
  return (
    <>
      <svg className="arrow-h" width="72" height="10" viewBox="0 0 72 10" aria-hidden="true">
        <circle cx="2.6" cy="5" r="2.6" fill={COLOR.health} />
        <line className="arrow-line" x1="6" y1="5" x2="62" y2="5" />
        <path d="M60,1.6 L67,5 L60,8.4" fill={COLOR.health} />
      </svg>
      <svg className="arrow-v" width="10" height="44" viewBox="0 0 10 44" aria-hidden="true">
        <circle cx="5" cy="2.6" r="2.6" fill={COLOR.health} />
        <line className="arrow-line" x1="5" y1="6" x2="5" y2="34" />
        <path d="M1.6,32 L5,39 L8.4,32" fill={COLOR.health} />
      </svg>
    </>
  );
}

function StageLink({ className, labels }) {
  return (
    <div className={`link ${className}`}>
      {labels.map((label) => (
        <div key={label} className="link-item">
          <p className="link-label">{label}</p>
          <Arrow />
        </div>
      ))}
    </div>
  );
}

function CoreCard() {
  return (
    <div className="core c-core">
      <p className="core-name">VirSCell-1</p>
      <p className="core-note">World model of biology</p>
      <svg viewBox="0 0 140 96" aria-hidden="true">
        <g className="net-rows">
          {NET_ROWS.map((y) => (
            <path key={y} d={`M22,${y} L118,${y}`} />
          ))}
        </g>
        <g className="net-cross">
          <path d="M22,12 L118,84" />
          <path d="M22,84 L118,12" />
          <path d="M22,36 L118,60" />
          <path d="M22,60 L118,36" />
        </g>
        {NET_ROWS.map((y) => (
          <circle key={`in-${y}`} cx="22" cy={y} r="3" fill={COLOR.disease} />
        ))}
        {NET_ROWS.map((y) => (
          <circle key={`out-${y}`} cx="118" cy={y} r="3" fill={COLOR.health} />
        ))}
      </svg>
    </div>
  );
}

function ModelDiagram() {
  return (
    <div className="diagram">
      <p className="col-title c-in-title">Inputs</p>
      <div className="col-body c-in">
        <div className="glass">
          <p className="glass-label">Diseased state</p>
          <StateList items={MODALITIES} side="disease" />
        </div>
        <div className="glass">
          <p className="glass-label">Healthy target</p>
          <StateList items={TARGETS} side="health" />
        </div>
      </div>

      <StageLink className="c-link-a" labels={['Observe', 'Target']} />
      <CoreCard />
      <StageLink className="c-link-b" labels={['Design', 'Verify']} />

      <p className="col-title c-out-title">Outputs</p>
      <div className="col-body c-out">
        <div className="glass">
          <p className="glass-label glass-label-perturbed">Intervention</p>
          <div className="modalities">
            <div className="modality">
              <MoleculeIcon />
              <span>
                <span className="modality-name">Candidate molecule</span>
                <span className="modality-note">Designed to close the gap to health</span>
              </span>
            </div>
            <ul className="chips">
              {INTERVENTION_TYPES.map((type) => (
                <li key={type} className="chip">{type}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="glass">
          <p className="glass-label glass-label-perturbed">Simulated response</p>
          <StateList items={MODALITIES} side="health" />
        </div>
      </div>
    </div>
  );
}

/* ---------- results ---------- */

function ResultsTable({ rows }) {
  return (
    <figure className="results">
      <table className="results-table">
        <caption className="sr-only">
          Spearman correlation between predicted and measured log fold change on differentially expressed genes, SPEAR against the best prior method on each benchmark.
        </caption>
        <thead>
          <tr>
            <th scope="col">Benchmark</th>
            <th scope="col">Spearman correlation, DE genes</th>
            <th scope="col" className="results-gain">Gain</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.dataset}>
              <th scope="row">
                <span className="results-name">{row.dataset}</span>
                <span className="results-note">{row.perturbation}</span>
              </th>
              <td className="results-bars">
                <span className="bars">
                  <span className="bar-row" title={`${row.priorModel}: ${row.prior.toFixed(4)}`}>
                    <span className="bar-track">
                      <span className="bar bar-prior" style={{ width: `${row.prior * 100}%` }} />
                    </span>
                    <span className="bar-value">
                      {row.prior.toFixed(4)} <span className="bar-model">{row.priorModel}</span>
                    </span>
                  </span>
                  <span className="bar-row" title={`SPEAR: ${row.value.toFixed(4)}`}>
                    <span className="bar-track">
                      <span className="bar bar-ours" style={{ width: `${row.value * 100}%` }} />
                    </span>
                    <span className="bar-value">
                      {row.value.toFixed(4)} <span className="bar-model">SPEAR</span>
                    </span>
                  </span>
                </span>
              </td>
              <td className="results-gain">+{(row.value - row.prior).toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="results-legend">
        <span><span className="swatch swatch-prior" />Best prior method</span>
        <span><span className="swatch swatch-ours" />SPEAR</span>
        <span className="results-scale">Scale 0 to 1</span>
      </figcaption>
    </figure>
  );
}

/* ---------- research programs ---------- */

function ProgramCard({ id, program, featured, onOpen }) {
  return (
    <button
      type="button"
      className={`program${featured ? ' program-featured' : ''}`}
      onClick={() => onOpen(id)}
    >
      <span className="program-figure">
        <img src={asset(program.cover)} alt="" loading="lazy" />
      </span>
      <span className="program-body">
        <span className="program-capability">{program.capability}</span>
        <span className="program-name">{program.product}</span>
        <span className="program-title">{program.title}</span>
        <span className="program-foot">
          <span>{program.venue}</span>
          <span className="program-open">View program</span>
        </span>
      </span>
    </button>
  );
}

function ProgramSheet({ programKey, onClose, onNavigate }) {
  const panelRef = useDialog(onClose);
  const program = PRODUCTS[programKey];
  const nextKey = PROGRAM_KEYS[(PROGRAM_KEYS.indexOf(programKey) + 1) % PROGRAM_KEYS.length];
  const next = PRODUCTS[nextKey];

  useEffect(() => {
    if (panelRef.current) panelRef.current.scrollTop = 0;
  }, [programKey, panelRef]);

  return (
    <div
      className="overlay overlay-sheet"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="sheet" ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div className="sheet-head">
          <span>Research program</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close" data-autofocus>
            <CloseIcon />
          </button>
        </div>
        <div className="sheet-body">
          <p className="sheet-capability">{program.capability}</p>
          <h2 id="sheet-title" className="sheet-name">{program.product}</h2>
          <p className="sheet-subtitle">{program.title}</p>
          <p className="sheet-desc">{program.description}</p>
          <div className="sheet-links">
            <a className="button button-solid" href={program.url} target="_blank" rel="noopener noreferrer">
              Read the paper<ExternalIcon /><NewTab />
            </a>
            {program.code && (
              <a className="button button-quiet" href={program.code} target="_blank" rel="noopener noreferrer">
                View code<ExternalIcon /><NewTab />
              </a>
            )}
            <span className="sheet-venue">{program.venue}</span>
          </div>

          {program.highlights && (
            <section className="sheet-section">
              <h3>How it works</h3>
              <dl className="highlights">
                {program.highlights.map((item) => (
                  <div key={item.name} className="highlight">
                    <dt>{item.name}</dt>
                    <dd>{item.text}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {program.results && (
            <section className="sheet-section">
              <h3>Results</h3>
              <ResultsTable rows={program.results} />
            </section>
          )}

          <section className="sheet-section">
            <div className="figures">
              {program.figures.map((fig) => (
                <figure key={fig.slot} className="figure">
                  <div className="figure-frame">
                    <img src={asset(fig.slot)} alt={`${program.product} figure`} loading="lazy" />
                  </div>
                  <figcaption>{fig.caption}</figcaption>
                </figure>
              ))}
            </div>
          </section>

          <button type="button" className="sheet-next" onClick={() => onNavigate(nextKey)}>
            <span className="sheet-next-label">Next program</span>
            <span className="sheet-next-name">{next.product}</span>
            <span className="sheet-next-title">{next.title}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- contact ---------- */

function ContactModal({ onClose }) {
  const [status, setStatus] = useState('');
  const panelRef = useDialog(onClose);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const submit = async (e) => {
    e.preventDefault();
    if (status === 'sending' || status === 'success') return;
    const f = new FormData(e.currentTarget);
    if (f.get('website')) {
      onClose();
      return;
    }
    setStatus('sending');
    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: 'service_j3yowha',
          template_id: 'template_04fa5oe',
          user_id: 'svCaDQSXgOe7BSIrP',
          template_params: {
            to_email: 'verma198@purdue.edu',
            from_name: f.get('name'),
            from_email: f.get('email'),
            affiliation: f.get('affiliation'),
            message: f.get('message'),
          },
        }),
      });
      if (!res.ok) throw new Error('send failed');
      setStatus('success');
      timer.current = setTimeout(onClose, 1800);
    } catch {
      setStatus('error');
    }
  };

  const submitLabel = status === 'sending' ? 'Sending' : status === 'success' ? 'Message sent' : 'Send message';

  return (
    <div
      className="overlay overlay-modal"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="modal" ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="contact-title">
        <button type="button" className="icon-button modal-close" onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>
        <h2 id="contact-title">Talk to us</h2>
        <p className="modal-sub">Model access, discovery partnerships or a conversation.</p>
        <form className="form" onSubmit={submit}>
          <div className="form-row">
            <label className="field">
              <span className="field-label">Name</span>
              <input name="name" type="text" autoComplete="name" required data-autofocus />
            </label>
            <label className="field">
              <span className="field-label">Organization</span>
              <input name="affiliation" type="text" autoComplete="organization" required />
            </label>
          </div>
          <label className="field">
            <span className="field-label">Email</span>
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label className="field">
            <span className="field-label">Message</span>
            <textarea name="message" rows="4" required></textarea>
          </label>
          <input className="trap" name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <button className="submit" type="submit" disabled={status === 'sending' || status === 'success'}>{submitLabel}</button>
          {status === 'success' && (
            <p className="form-status" role="status">We will reply to the email address you entered.</p>
          )}
          {status === 'error' && (
            <p className="form-error" role="alert">
              Your message was not sent. Check your connection and try again, or email verma198@purdue.edu.
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

/* ---------- navigation ---------- */

const LENS = { bezel: 24, maxDisplacement: 11 };
const XLINK = 'http://www.w3.org/1999/xlink';
const DARK_SECTIONS = '.dark';

function buildDisplacementMap(width, height) {
  const { bezel, maxDisplacement } = LENS;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  const data = image.data;
  const halfWidth = width / 2;
  const radius = height / 2;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = x + 0.5 - halfWidth;
      const dy = y + 0.5 - radius;
      const qx = Math.abs(dx) - (halfWidth - radius);
      const qy = Math.abs(dy);
      const outside = Math.hypot(Math.max(qx, 0), qy);
      const depth = radius - outside;

      let vx = 0;
      let vy = 0;
      if (depth > 0 && depth < bezel) {
        const falloff = 1 - depth / bezel;
        const magnitude = maxDisplacement * falloff * falloff;
        if (qx > 0) {
          vx = -((Math.sign(dx) * qx) / outside) * magnitude;
          vy = -(dy / outside) * magnitude;
        } else {
          vy = -Math.sign(dy) * magnitude;
        }
      }

      const i = (y * width + x) * 4;
      data[i] = Math.round(127.5 * (1 + vx / maxDisplacement));
      data[i + 1] = Math.round(127.5 * (1 + vy / maxDisplacement));
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

function Navbar({ onContact }) {
  const innerRef = useRef(null);
  const lensRef = useRef(null);
  const imageRef = useRef(null);

  useEffect(() => {
    const inner = innerRef.current;
    const lens = lensRef.current;
    const image = imageRef.current;
    const site = inner.closest('.site');
    if (!site) return undefined;

    const dark = new Set();
    const sections = Array.from(site.querySelectorAll(DARK_SECTIONS));
    let toneObserver = null;

    const observeTone = () => {
      if (toneObserver) toneObserver.disconnect();
      dark.clear();
      const probe = Math.round(inner.getBoundingClientRect().top + inner.offsetHeight / 2);
      const bottom = Math.max(window.innerHeight - probe - 1, 0);
      toneObserver = new IntersectionObserver((entries) => {
        entries.forEach(({ target, isIntersecting }) => {
          if (isIntersecting) dark.add(target);
          else dark.delete(target);
        });
        inner.dataset.tone = dark.size ? 'dark' : 'light';
      }, { rootMargin: `${-probe}px 0px ${-bottom}px 0px` });
      sections.forEach((node) => toneObserver.observe(node));
    };

    observeTone();
    window.addEventListener('resize', observeTone, { passive: true });

    const refracts =
      /\bChrome\/\d+/.test(navigator.userAgent) &&
      typeof CSS !== 'undefined' &&
      CSS.supports('backdrop-filter', 'url(#refraction-filter)');

    let frame = 0;
    let sizeObserver = null;

    if (refracts && typeof ResizeObserver !== 'undefined') {
      const rebuild = () => {
        frame = 0;
        const width = inner.offsetWidth;
        const height = inner.offsetHeight;
        if (!width || !height) return;
        const map = buildDisplacementMap(width, height);
        image.setAttribute('href', map);
        image.setAttributeNS(XLINK, 'xlink:href', map);
        lens.dataset.refract = 'true';
      };
      sizeObserver = new ResizeObserver(() => {
        if (!frame) frame = requestAnimationFrame(rebuild);
      });
      sizeObserver.observe(inner);
    }

    return () => {
      window.removeEventListener('resize', observeTone);
      if (toneObserver) toneObserver.disconnect();
      if (sizeObserver) sizeObserver.disconnect();
      cancelAnimationFrame(frame);
      delete lens.dataset.refract;
      delete inner.dataset.tone;
    };
  }, []);

  return (
    <header className="nav">
      <svg className="lens-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <filter id="refraction-filter" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
          <feImage ref={imageRef} preserveAspectRatio="none" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale={LENS.maxDisplacement * 2} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div className="nav-inner" ref={innerRef}>
        <div className="lens" ref={lensRef} aria-hidden="true" />
        <a className="brand" href="#top">
          <BrandMark />
          <span>baiom labs</span>
        </a>
        <nav className="nav-links" aria-label="Primary">
          <a className="nav-link nav-link-wide" href="#platform">Platform</a>
          <a className="nav-link" href="#research">Research</a>
          <a className="nav-link nav-link-wide" href="#publications">Publications</a>
          <button type="button" className="button button-solid nav-cta" onClick={onContact}>Contact</button>
        </nav>
      </div>
    </header>
  );
}

/* ---------- page sections ---------- */

function Hero({ onOpen, onContact }) {
  return (
    <section className="hero dark" id="top" aria-labelledby="hero-title">
      <div className="hero-veil" aria-hidden="true" />
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <h1 id="hero-title" className="hero-title">Discovering the path from disease to health.</h1>
          <p className="hero-lede">
            A world model of biology that simulates the diseased cell, finds the intervention that restores it, and designs the molecule. Autonomous discovery, beyond what any experiment has seen.
          </p>
          <div className="hero-actions">
            <a className="button button-solid" href="#platform">See the platform</a>
            <button type="button" className="button button-quiet" onClick={onContact}>Talk to us</button>
          </div>
        </div>
        <FlowField />
        <div className="hero-latest">
          <p className="hero-latest-label">Recent work</p>
          <ul className="latest-list">
            {LATEST.map((key) => {
              const program = PRODUCTS[key];
              return (
                <li key={key}>
                  <button type="button" className="latest-item" onClick={() => onOpen(key)}>
                    <span className="latest-name">{program.product}</span>
                    <span className="latest-meta">{program.venue}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Thesis() {
  return (
    <section className="band" aria-labelledby="thesis-title">
      <div className="wrap">
        <div className="thesis-grid">
          <h2 id="thesis-title" className="thesis-statement">
            Drug discovery tests one guess at a time. We start from the healthy state and work backwards to what gets the cell there.
          </h2>
          <div className="media-frame">
            <video src={asset('video.mp4')} autoPlay loop muted playsInline aria-hidden="true" />
          </div>
        </div>
        <div className="principles">
          {PRINCIPLES.map((item) => (
            <div key={item.title} className="principle">
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Platform() {
  return (
    <section id="platform" className="band dark" aria-labelledby="platform-title">
      <div className="wrap">
        <div className="section-head">
          <h2 id="platform-title" className="section-title">A world model of biology</h2>
          <p className="section-intro">
            Give it a diseased state and a healthy one. It designs the intervention between them,
            and learns from every experiment that tests it.
          </p>
        </div>
        <ModelDiagram />
      </div>
    </section>
  );
}

function Evidence() {
  const gain = SPEAR_BEST.value - SPEAR_BEST.prior;
  return (
    <section id="evidence" className="band" aria-labelledby="evidence-title">
      <div className="wrap">
        <div className="section-head section-head-stacked">
          <h2 id="evidence-title" className="section-title">Built for the unseen</h2>
          <p className="section-intro">
            Discovery happens out of distribution. SPEAR is tested on perturbations and combinations held out of training,
            against the strongest prior model on each benchmark.
          </p>
        </div>
        <div className="evidence-grid">
          <dl className="facts">
            <div className="fact">
              <dt>Benchmarks where SPEAR beats the best prior method</dt>
              <dd>{SPEAR_LEADS} of {SPEAR_RESULTS.length}</dd>
            </div>
            <div className="fact">
              <dt>Spearman gain on {SPEAR_BEST.dataset}, {SPEAR_BEST.perturbation}</dt>
              <dd>+{gain.toFixed(3)}</dd>
            </div>
            <div className="fact">
              <dt>Papers at NeurIPS, ISMB and bioRxiv since 2025</dt>
              <dd>{PAPERS.length}</dd>
            </div>
          </dl>
          <ResultsTable rows={SPEAR_RESULTS} />
        </div>
      </div>
    </section>
  );
}

function Research({ onOpen, showDevelopment }) {
  return (
    <section id="research" className="band" aria-labelledby="research-title">
      <div className="wrap">
        <div className="section-head">
          <h2 id="research-title" className="section-title">Research programs</h2>
          <p className="section-intro">
            Each program is one capability of the world model: observe disease, simulate the response, design the intervention.
          </p>
        </div>
        <div className="programs">
          {PROGRAM_KEYS.map((key, i) => (
            <ProgramCard key={key} id={key} program={PRODUCTS[key]} featured={i === 0} onOpen={onOpen} />
          ))}
        </div>
        {showDevelopment && DEVELOPMENT.length > 0 && (
          <div className="pipeline">
            <p className="pipeline-label">In development</p>
            <ul className="pipeline-list">
              {DEVELOPMENT.map((item) => (
                <li key={item.title}>
                  <span className="pipeline-title">{item.title}</span>
                  <span className="pipeline-summary">{item.summary}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

function Publications() {
  return (
    <section id="publications" className="band" aria-labelledby="publications-title">
      <div className="wrap">
        <div className="section-head">
          <h2 id="publications-title" className="section-title">Publications</h2>
        </div>
        <ul className="papers">
          {PAPERS.map((paper) => (
            <li key={paper.url}>
              <a className="paper" href={paper.url} target="_blank" rel="noopener noreferrer">
                <span className="paper-venue">{paper.venue}</span>
                <span>
                  <span className="paper-title">{paper.title}</span>
                  <span className="paper-authors">{paper.authors}</span>
                </span>
                <span className="paper-icon"><ExternalIcon /></span>
                <NewTab />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Closing({ onContact }) {
  return (
    <section className="band dark cta" aria-labelledby="cta-title">
      <div className="wrap cta-inner">
        <div>
          <h2 id="cta-title" className="cta-title">Reverse disease with us.</h2>
          <p className="cta-text">Model access, discovery partnerships and collaborations.</p>
        </div>
        <button type="button" className="button button-solid button-large" onClick={onContact}>Talk to us</button>
      </div>
    </section>
  );
}

function Footer({ onContact }) {
  return (
    <footer className="footer dark">
      <div className="wrap footer-row">
        <span className="footer-brand">
          <BrandMark />
          <span>baiom labs</span>
        </span>
        <nav className="footer-links" aria-label="Footer">
          <a href="#platform">Platform</a>
          <a href="#research">Research</a>
          <a href="#publications">Publications</a>
          <button type="button" onClick={onContact}>Contact</button>
        </nav>
        <span>&copy; 2026 baiom labs</span>
      </div>
    </footer>
  );
}

export default function App({ showDevelopment = true }) {
  const [programKey, setProgramKey] = useState(programFromHash);
  const [contactOpen, setContactOpen] = useState(false);
  const closingRef = useRef(false);

  useEffect(() => {
    const sync = () => {
      closingRef.current = false;
      setProgramKey(programFromHash());
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  const openProgram = useCallback((key) => {
    window.history.pushState({ program: key, pushed: true }, '', `#research/${key}`);
    setProgramKey(key);
  }, []);

  const switchProgram = useCallback((key) => {
    const pushed = Boolean(window.history.state && window.history.state.pushed);
    window.history.replaceState({ program: key, pushed }, '', `#research/${key}`);
    setProgramKey(key);
  }, []);

  const closeProgram = useCallback(() => {
    if (closingRef.current) return;
    if (window.history.state && window.history.state.pushed) {
      closingRef.current = true;
      window.history.back();
      return;
    }
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    setProgramKey(null);
  }, []);

  const openContact = useCallback(() => setContactOpen(true), []);
  const closeContact = useCallback(() => setContactOpen(false), []);

  return (
    <div className="site">
      <Navbar onContact={openContact} />
      <main>
        <Hero onOpen={openProgram} onContact={openContact} />
        <Thesis />
        <Platform />
        <Evidence />
        <Research onOpen={openProgram} showDevelopment={showDevelopment} />
        <Publications />
        <Closing onContact={openContact} />
      </main>
      <Footer onContact={openContact} />

      {programKey && (
        <ProgramSheet programKey={programKey} onClose={closeProgram} onNavigate={switchProgram} />
      )}
      {contactOpen && <ContactModal onClose={closeContact} />}
    </div>
  );
}