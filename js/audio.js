import { clamp } from "./util.js";

// Aufnahmen laden unabhängig vom Rendern.
export class Sound {
  constructor(light) {
    this.light = light;
    this.on = true;
    try {
      this.on = localStorage.getItem("huhn-ton") !== "0";
    } catch {}
    this.impactData = fetch("squish.mp3")
      .then((r) => r.arrayBuffer())
      .catch(() => null);
    this.sample = fetch("hen.mp3")
      .then((r) => r.arrayBuffer())
      .catch(() => null);
  }
  start() {
    if (!this.on) return;
    if (this.ctx) return this.sleep(false);
    try {
      const c = (this.ctx = new AudioContext({ latencyHint: "interactive" }));
      this.out = c.createGain();
      this.out.gain.value = 0.52;
      this.out.connect(c.createDynamicsCompressor()).connect(c.destination);
      const noise = (this.noise = c.createBuffer(
        1,
        c.sampleRate,
        c.sampleRate,
      ));
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.hen = this.sample
        .then((b) => b && c.decodeAudioData(b))
        .catch(() => null);
      this.impactData
        .then((b) => b && c.decodeAudioData(b))
        .then((b) => (this.impact = b))
        .catch(() => {});
      this.wet = this.loop(2300);
      this.road = this.loop(180);
      if (!this.light) {
        const delay = c.createDelay(),
          echo = (this.echo = c.createGain());
        delay.delayTime.value = 0.113;
        echo.gain.value = 0;
        this.out.connect(delay).connect(echo).connect(c.destination);
      }
      this.sleep(false);
    } catch {
      this.ctx = null;
    }
  }
  toggle() {
    this.on = !this.on;
    try {
      localStorage.setItem("huhn-ton", this.on ? "1" : "0");
    } catch {}
    if (this.on) this.start();
    else this.sleep(true);
  }
  sleep(p) {
    if (this.ctx)
      (p || !this.on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
  }
  loop(hz) {
    const c = this.ctx,
      source = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      gain = c.createGain();
    source.buffer = this.noise;
    source.loop = true;
    filter.type = "bandpass";
    filter.frequency.value = hz;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.out);
    source.start();
    return gain.gain;
  }
  // Die Tonhöhe folgt der Relativgeschwindigkeit beim Vorbeifahren.
  siren(game) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx,
      t = c.currentTime;
    let car = null,
      distance = 100;
    if (game.mode === "run")
      for (const v of game.cars) {
        if ((v.kind !== "polizei" && v.kind !== "ambulanz") || v.v < 3) continue;
        const d = Math.hypot(game.z - v.z, game.x - v.x, 2);
        if (d < distance) {
          distance = d;
          car = v;
        }
      }
    if (!car) {
      if (this.alert) {
        this.alert.level.gain.setTargetAtTime(0, t, 0.055);
        this.alert.tone.stop(t + 0.36);
        this.alert = null;
      }
      return;
    }
    if (!this.alert) {
      const tone = c.createOscillator(),
        level = c.createGain(),
        pan = c.createStereoPanner?.();
      tone.setPeriodicWave(c.createPeriodicWave(
        new Float32Array(9), new Float32Array([0,1,.62,.46,.21,.13,.11,.065,.04])
      ));
      level.gain.value = 0;
      tone.connect(level);
      if (pan) level.connect(pan).connect(this.out);
      else level.connect(this.out);
      tone.start();
      this.alert = { tone, level, pan, start:t };
    }
    const { tone, level, pan } = this.alert,
      dz = game.z - car.z;
    // Schweizer Wechselklanghorn: zwei Tonpaare und eine kurze Pause.
    const rescue = car.kind === "ambulanz";
    const beat = rescue ? .64 : .7;
    const phase = (t - this.alert.start) % (4*beat + .24);
    const low = rescue ? 450 : 405;
    const pitch = Math.floor(phase / beat) % 2 ? low * 4/3 : low;
    const envelope = phase >= beat*4 ? 0 : Math.min(1,(beat-phase%beat)/.065);
    const doppler = 343 / (343 - ((car.v - game.vz) * dz) / distance);
    tone.frequency.setTargetAtTime(pitch * doppler, t, 0.003);
    const volume =
      0.23 * envelope * (1 - distance / 100) ** 2 * (dz < 0 ? Math.exp(dz / 7) : 1);
    level.gain.setTargetAtTime(volume, t, 0.016);
    pan?.pan.setTargetAtTime(
      clamp((car.x - game.x) / distance, -0.94, 0.94),
      t,
      0.04,
    );
  }
  ambience(traffic, rain, tunnel) {
    if (!this.ctx || !this.on || this.next > this.ctx.currentTime) return;
    const t = this.ctx.currentTime;
    this.next = t + 0.08;
    this.wet.setTargetAtTime(0.009 * rain, t, 0.15);
    this.road.setTargetAtTime(0.018 + 0.13 * clamp(traffic), t, 0.09);
    this.echo?.gain.setTargetAtTime(0.14 * tunnel, t, 0.15);
  }
  async cluck() {
    if (!this.ctx || !this.on) return;
    const b = await this.hen;
    if (!b || !this.on) return;
    const s = this.ctx.createBufferSource();
    s.buffer = b;
    s.playbackRate.value = 0.94 + Math.random() * 0.13;
    s.connect(this.out);
    s.start();
  }
  // Ein kurzer Filter- oder Tonverlauf, räumlich an der Fahrspur ausgerichtet.
  cue(type, from, to, duration, volume, pan = 0, offset = 0, attack = 0.008) {
    const c = this.ctx;
    if (!c || !this.on || c.state === "closed") return;
    const t = c.currentTime + offset,
      gain = c.createGain();
    let source, node;
    if (type === "air") {
      source = c.createBufferSource();
      source.buffer = this.noise;
      source.loop = true;
      node = c.createBiquadFilter();
      node.type = "bandpass";
      source.connect(node);
    } else {
      node = source = c.createOscillator();
      source.type = type;
    }
    node.frequency.setValueAtTime(from, t);
    node.frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    node.connect(gain);
    if (pan && c.createStereoPanner) {
      const pos = c.createStereoPanner();
      pos.pan.value = clamp(pan, -1, 1);
      gain.connect(pos).connect(this.out);
    } else gain.connect(this.out);
    source.start(t);
    source.stop(t + duration);
  }
  pass(v, pan, gap) {
    const level = clamp(1 - gap / 6);
    if (level < 0.12) return;
    this.cue(
      "air",
      1850,
      165,
      v.truck ? 0.94 : 0.6,
      level * 0.22,
      pan,
      0,
      0.074,
    );
    if (!this.light || gap < 1)
      this.cue(
        "triangle",
        v.truck ? 109 : 235,
        54,
        0.53,
        0.32 * level,
        pan,
        0,
        0.06,
      );
  }
  horn(v, x) {
    const f = v.truck ? 174 : 415;
    for (const k of [1, 1.19])
      this.cue("sawtooth", f * k, f * k * 0.94, 0.49, 0.125, x / 4, 0, 0.036);
  }
  step() {
    this.cue("air", 2100 + Math.random() * 900, 430, 0.055, 0.045);
  }
  flap() {
    for (let i = 0; i < 3; i++)
      this.cue("air", 970, 130, 0.16, 0.26, 0, i * 0.107, 0.036);
  }
  bonus() {
    this.cue("sine", 740, 1480, 0.17, 0.33);
  }
  goal() {
    this.cue("triangle", 490, 990, 0.38, 0.31);
    this.cue("sine", 1470, 1480, 0.52, 0.17, 0, 0.13);
  }
  bump() {
    this.cue("triangle", 175, 62, 0.17, 0.65);
  }
  thud() {
    this.cue("sine", 135, 36, 0.25, 0.68);
  }
  crash(truck) {
    if (!this.ctx || !this.on) return;
    if (this.impact) {
      const hit = this.ctx.createBufferSource();
      hit.buffer = this.impact;
      hit.playbackRate.value = truck ? 0.72 : 0.87 + Math.random() * 0.06;
      const gain = this.ctx.createGain();
      gain.gain.value = 1.65;
      hit.connect(gain).connect(this.out);
      hit.start();
    }
    this.cue("triangle", 255, 64, 0.09, 0.26, 0, 0, 0.002);
    this.cue("sine", 165, truck ? 39 : 54, truck ? 0.34 : 0.21, 0.56, 0, 0.009);
    this.cue("triangle", 430, 85, 0.14, 0.16, 0, 0.095);
  }
  thunder(tunnel) {
    this.cue("air", 310, 48, 2.8, 1.5 - tunnel, 0, 0.14);
  }
}
