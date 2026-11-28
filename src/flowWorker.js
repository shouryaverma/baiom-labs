import { createFlowRenderer } from './flowRenderer.js';

let renderer = null;

self.onmessage = ({ data }) => {
  if (data.type === 'init') {
    try {
      renderer = createFlowRenderer(data.canvas);
    } catch {
      renderer = null;
    }
    self.postMessage({ type: renderer ? 'ready' : 'failed' });
    return;
  }
  if (renderer) renderer.handle(data);
};