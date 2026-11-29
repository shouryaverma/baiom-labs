import { createFlowRenderer } from './flowRenderer.js';

let renderer = null;

const fail = () => {
  if (renderer) renderer.destroy();
  renderer = null;
  self.postMessage({ type: 'failed' });
};

self.onmessage = ({ data }) => {
  if (data.type === 'init') {
    if (typeof self.requestAnimationFrame !== 'function') {
      fail();
      return;
    }
    try {
      renderer = createFlowRenderer(data.canvas, {
        onBeat: () => self.postMessage({ type: 'beat' }),
        onFail: fail
      });
    } catch {
      renderer = null;
    }
    if (!renderer) fail();
    return;
  }
  if (!renderer) return;
  try {
    renderer.handle(data);
  } catch {
    fail();
  }
};