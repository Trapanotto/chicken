// Die Bildzeiten messen, ohne über readPixels auf die GPU zu warten.
export class Quality {
  constructor(renderer, store, touch) {
    this.r = renderer;
    this.store = store;
    const gl = renderer.gl,
      ext = gl.getExtension("WEBGL_debug_renderer_info");
    const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "";
    const low =
      /swiftshader|llvmpipe|software|intel.*(uhd|hd graphics)|mali-g5|adreno.*[45]\d\d/i.test(
        gpu,
      ) || navigator.deviceMemory <= 3;
    const fast = /rtx|radeon rx|apple m[2345]/i.test(gpu);
    this.cap = !renderer.canHDR ? 0 : touch ? 2 : 3;
    this.base = low ? 0 : touch ? 1 : fast ? 3 : 2;
    this.auto = store.get("stufe") === null;
    const saved = store.get(this.auto ? "passt" : "stufe");
    this.initial = this.limit(saved === null ? this.base : Number(saved));
    this.reset();
  }
  limit(n) {
    return this.r.canHDR
      ? Math.min(this.auto ? this.cap : 3, Math.max(0, n | 0))
      : 0;
  }
  reset() {
    this.elapsed = this.frames = this.slow = this.fast = 0;
  }
  choose(n) {
    this.auto = n < 0;
    if (this.auto) {
      try {
        localStorage.removeItem("huhn-stufe");
      } catch {}
    } else this.store.set("stufe", n);
    this.apply(this.auto ? this.base : n);
  }
  apply(n) {
    const tier = this.limit(n);
    this.r.scale = 1;
    this.r.setTier(tier);
    if (this.auto) this.store.set("passt", tier);
    this.reset();
  }
  frame(dt) {
    if (!this.auto || dt <= 0 || dt > 0.3) return;
    this.elapsed += dt;
    this.frames++;
    if (this.elapsed < 0.85) return;
    const fps = this.frames / this.elapsed,
      r = this.r;
    this.elapsed = this.frames = 0;
    this.slow = fps < 49 ? this.slow + 1 : 0;
    this.fast = fps > 56 ? this.fast + 1 : 0;
    if (this.slow >= 2 || (this.slow && fps < 28)) {
      this.promoted = true;
      if (r.scale > 0.72) {
        r.scale = Math.max(0.72, r.scale * 0.85);
        r.resize();
        this.reset();
      } else if (r.tier && r.ready(r.tier - 1)) this.apply(r.tier - 1);
    } else if (this.fast >= 6) {
      if (r.scale < 1) {
        r.scale = Math.min(1, r.scale + 0.08);
        r.resize();
        this.reset();
      } else if (r.tier < this.cap && !this.promoted && r.ready(r.tier + 1)) {
        this.apply(r.tier + 1);
        this.promoted = true; // nur ein automatischer Aufstieg je Sitzung
      }
    }
  }
}
