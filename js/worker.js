import { analyze } from './dsp.js';
self.onmessage = (e) => {
  const { samples, sr, opts } = e.data;
  try { self.postMessage(analyze(samples, sr, opts)); } catch (err) { self.postMessage({ ok: false, error: String(err) }); }
};
