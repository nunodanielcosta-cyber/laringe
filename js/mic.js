// Captura de áudio bruto do microfone (sem processamento automático)
export class Mic {
  constructor() { this.chunks = []; this.ctx = null; }
  static supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  async start(onChunk) {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.sr = this.ctx.sampleRate;
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.proc = this.ctx.createScriptProcessor(4096, 1, 1);
    this.chunks = [];
    this.proc.onaudioprocess = (e) => {
      const c = new Float32Array(e.inputBuffer.getChannelData(0));
      if (this.keep !== false) this.chunks.push(c);
      onChunk && onChunk(c, this.sr);
    };
    this.src.connect(this.proc);
    const mute = this.ctx.createGain();
    mute.gain.value = 0;
    this.proc.connect(mute); mute.connect(this.ctx.destination);
    return this.sr;
  }
  stop() {
    try { this.proc && (this.proc.onaudioprocess = null); this.src && this.src.disconnect(); this.proc && this.proc.disconnect(); } catch (_) {}
    this.stream && this.stream.getTracks().forEach((t) => t.stop());
    this.ctx && this.ctx.close();
    const len = this.chunks.reduce((s, c) => s + c.length, 0);
    const out = new Float32Array(len);
    let o = 0;
    for (const c of this.chunks) { out.set(c, o); o += c.length; }
    this.chunks = [];
    return { samples: out, sr: this.sr };
  }
}
