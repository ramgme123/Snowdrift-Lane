// Procedural Web Audio API engine:
// 1. Multi-station procedural Lo-Fi radio soundtrack + 8D Spatial Stereo Auto-Pan
// 2. Dynamic Ambient Sounds layer: wind gusts, distant sleigh bells, cracking ice, snow crunch footsteps
// 3. Cozy synth SFX (snow crunch, golden flake chime, combo chimes, gift crates, hearth, boost)

import {
  AmbientProfile,
  RADIO_STATIONS,
  RadioStationId,
  WeatherPhase,
  WorldTheme,
} from '../types/game';

class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private panner8dNode: StereoPannerNode | null = null;
  private panLfo: OscillatorNode | null = null;
  private panLfoDepth: GainNode | null = null;

  private musicEnabled = true;
  private sfxEnabled = true;
  private ambientEnabled = true;
  private weatherAudioEnabled = true;
  private wildlifeEnabled = true;
  private volumeMixer = { wind: 0.85, piano: 0.85, chatter: 0.75 };
  private ambientProfile: AmbientProfile = 'balanced';
  private feverMode = false;

  // Lo-Fi Radio & 8D Audio state
  private radioStation: RadioStationId = 'winter_chill';
  private radioPlaying = true;
  private spatial8dEnabled = true;
  private weatherPhase: WeatherPhase = 'morning';
  private heavyBlizzard = false;
  private worldTheme: WorldTheme = 'winter';

  private pianoTimer: number | null = null;
  private sleighTimer: number | null = null;
  private cottageLifeTimer: number | null = null;
  private wildlifeTimer: number | null = null;
  private profileTimer: number | null = null;
  private chordIndex = 0;
  private melodyStep = 0;
  private percussionStep = 0;

  // Dynamic ambient nodes & multi-layer wind-tunnel nodes
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windLowGain: GainNode | null = null;
  private windLowFilter: BiquadFilterNode | null = null;
  private windMidGain: GainNode | null = null;
  private windMidFilter: BiquadFilterNode | null = null;
  private windHighGain: GainNode | null = null;
  private windHighFilter: BiquadFilterNode | null = null;
  private lastFrostCreakMs = 0;
  private crunchGain: GainNode | null = null;
  private crunchFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private lastPlowChimeMs = 0;
  private lastPowderCrunchMs = 0;
  private lastIceCrackMs = 0;
  private lastFootstepMs = 0;
  private lastGustWhooshMs = 0;
  private currentCombo = 1;
  private currentClearedPct = 0;
  private currentGustStrength = 0.35;
  private currentCottageRatio = 0;
  private gustEnvelope = 0.5;

  private readonly progressions: number[][] = [
    [53, 57, 60, 64, 67], // Fmaj9
    [52, 55, 59, 62, 67], // Em7(add11)
    [50, 53, 57, 60, 64], // Dm9
    [48, 55, 60, 64, 67], // Cmaj7
    [46, 53, 58, 62, 65], // Bbmaj7
    [45, 52, 57, 60, 64], // Am7
    [43, 50, 55, 58, 62], // Gm7
    [48, 53, 55, 60, 64], // C9sus4
  ];

  private readonly pentatonicTop = [72, 74, 76, 79, 81, 84, 86];

  public unlock() {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.85;
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value =
          this.musicEnabled && this.radioPlaying ? 0.34 * this.volumeMixer.piano : 0;

        // 8D Spatial Stereo Auto-Pan node + sinusoidal LFO
        if (typeof this.ctx.createStereoPanner === 'function') {
          this.panner8dNode = this.ctx.createStereoPanner();
          this.panner8dNode.pan.value = 0;
          this.musicGain.connect(this.panner8dNode);
          this.panner8dNode.connect(this.masterGain);

          this.panLfo = this.ctx.createOscillator();
          this.panLfo.type = 'sine';
          this.panLfo.frequency.value = 0.14;
          this.panLfoDepth = this.ctx.createGain();
          this.panLfoDepth.gain.value = this.spatial8dEnabled
            ? this.radioStation === 'aurora_8d'
              ? 0.9
              : 0.58
            : 0;
          this.panLfo.connect(this.panLfoDepth);
          this.panLfoDepth.connect(this.panner8dNode.pan);
          this.panLfo.start();
        } else {
          this.musicGain.connect(this.masterGain);
        }

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxEnabled ? 0.48 : 0;
        this.sfxGain.connect(this.masterGain);

        this.ambientGain = this.ctx.createGain();
        this.ambientGain.gain.value = this.ambientEnabled ? 0.34 : 0;
        this.ambientGain.connect(this.masterGain);

        // Shared pink-tinted noise buffer
        const bufferSize = this.ctx.sampleRate * 3;
        this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let b0 = 0,
          b1 = 0,
          b2 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.95 * b2 + white * 0.048;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
        }

        // Soft delay tail for felt-piano warmth
        this.delayNode = this.ctx.createDelay(1.0);
        this.delayNode.delayTime.value = 0.34;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.28;
        const delayFilter = this.ctx.createBiquadFilter();
        delayFilter.type = 'lowpass';
        delayFilter.frequency.value = 1150;
        this.delayNode.connect(delayFilter);
        delayFilter.connect(fb);
        fb.connect(this.delayNode);
        delayFilter.connect(this.musicGain);

        this.setupSnowCrunch();
        this.setupWindLayer();
        this.startPianoLoop();
        this.startSleighBellLoop();
        this.startCottageLifeLoop();
        this.startWildlifeLoop();
        this.startAmbientProfileLoop();
      }

      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore Web Audio restriction errors on locked mobile WebViews
    }
  }

  private syncMusicGain() {
    if (this.musicGain && this.ctx) {
      const target =
        this.musicEnabled && this.radioPlaying ? 0.34 * this.volumeMixer.piano : 0;
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  private sync8dDepth() {
    if (this.panLfoDepth && this.ctx) {
      const target = this.spatial8dEnabled
        ? this.radioStation === 'aurora_8d'
          ? 0.92
          : 0.58
        : 0;
      this.panLfoDepth.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
    }
    if (this.panLfo && this.ctx) {
      const rate = this.radioStation === 'aurora_8d' ? 0.18 : 0.12;
      this.panLfo.frequency.setTargetAtTime(rate, this.ctx.currentTime, 0.2);
    }
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    this.syncMusicGain();
  }

  public setRadioStation(station: RadioStationId) {
    this.radioStation = station;
    this.sync8dDepth();
  }

  public setRadioPlaying(playing: boolean) {
    this.radioPlaying = playing;
    this.syncMusicGain();
  }

  public setSpatial8dEnabled(enabled: boolean) {
    this.spatial8dEnabled = enabled;
    this.sync8dDepth();
  }

  public setWeatherMood(phase: WeatherPhase, heavyBlizzard: boolean, theme: WorldTheme) {
    this.weatherPhase = phase;
    this.heavyBlizzard = heavyBlizzard;
    this.worldTheme = theme;
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.48 : 0, this.ctx.currentTime, 0.05);
    }
  }

  public setAmbientEnabled(enabled: boolean) {
    this.ambientEnabled = enabled;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(enabled ? 0.34 : 0, this.ctx.currentTime, 0.08);
    }
  }

  public setWeatherAudioEnabled(enabled: boolean) {
    this.weatherAudioEnabled = enabled;
    if (!enabled && this.ctx) {
      const now = this.ctx.currentTime;
      this.windGain?.gain.setTargetAtTime(0, now, 0.08);
      this.windLowGain?.gain.setTargetAtTime(0, now, 0.08);
      this.windMidGain?.gain.setTargetAtTime(0, now, 0.08);
      this.windHighGain?.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  public setVolumeMixer(vols: { wind: number; piano: number; chatter: number }) {
    this.volumeMixer = {
      wind: Math.max(0, Math.min(1, vols.wind)),
      piano: Math.max(0, Math.min(1, vols.piano)),
      chatter: Math.max(0, Math.min(1, vols.chatter)),
    };
    this.syncMusicGain();
  }

  public setWildlifeEnabled(enabled: boolean) {
    this.wildlifeEnabled = enabled;
  }

  public setAmbientProfile(profile: AmbientProfile) {
    this.ambientProfile = profile;
  }

  public setFeverMode(active: boolean) {
    this.feverMode = active;
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private playFeltPianoNote(midi: number, durationSec: number, velocity = 0.25, delayOffset = 0) {
    if (!this.ctx || !this.musicGain || !this.delayNode || !this.musicEnabled || !this.radioPlaying) return;
    const station = RADIO_STATIONS.find((s) => s.id === this.radioStation) || RADIO_STATIONS[0];
    const themeShift =
      this.worldTheme === 'sakura'
        ? 2
        : this.worldTheme === 'desert'
        ? -2
        : this.worldTheme === 'ocean'
        ? 1
        : this.worldTheme === 'morning_fog'
        ? -1
        : 0;
    const now = this.ctx.currentTime + delayOffset;
    const freq = this.midiToFreq(midi + station.baseMidiOffset + themeShift);

    const osc1 = this.ctx.createOscillator();
    osc1.type = station.wave;
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const weatherCutoffBoost = this.heavyBlizzard
      ? -280
      : this.weatherPhase === 'morning'
      ? 240
      : this.weatherPhase === 'morning_fog'
      ? -150
      : 0;
    const baseHz = Math.max(650, (this.feverMode ? station.filterHz + 550 : station.filterHz) + weatherCutoffBoost);
    filter.frequency.setValueAtTime(baseHz, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + durationSec);

    const noteGain = this.ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(velocity, now + 0.022);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    const harmonicGain = this.ctx.createGain();
    harmonicGain.gain.value = this.feverMode ? 0.26 : 0.16;

    osc1.connect(filter);
    osc2.connect(harmonicGain);
    harmonicGain.connect(filter);

    filter.connect(noteGain);
    noteGain.connect(this.musicGain);
    noteGain.connect(this.delayNode);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.05);
    osc2.stop(now + durationSec + 0.05);
  }

  private playAdaptivePercussion(combo: number, step: number) {
    if (!this.ctx || !this.musicGain || !this.musicEnabled || !this.radioPlaying || combo <= 10) {
      return;
    }
    const now = this.ctx.currentTime;
    const intensity = Math.min(1, (combo - 10) / 20); // scales 10 -> 30+

    // Cozy lo-fi kick on downbeats (step % 4 === 0 or syncopated at high combo)
    if (step % 4 === 0 || (intensity > 0.45 && step % 4 === 2 && Math.random() < 0.55)) {
      const kickOsc = this.ctx.createOscillator();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(118 + intensity * 24, now);
      kickOsc.frequency.exponentialRampToValueAtTime(44, now + 0.14);

      const kg = this.ctx.createGain();
      kg.gain.setValueAtTime(0.001, now);
      kg.gain.linearRampToValueAtTime(0.16 + intensity * 0.16, now + 0.008);
      kg.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
      kickOsc.connect(kg);
      kg.connect(this.musicGain);
      kickOsc.start(now);
      kickOsc.stop(now + 0.21);
    }

    // Soft brushed snare on offbeats (step % 4 === 2 or 3)
    if (this.noiseBuffer && (step % 4 === 2 || (intensity > 0.65 && step % 4 === 3))) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600 + intensity * 600, now);
      bp.Q.value = 1.8;

      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.001, now);
      sg.gain.linearRampToValueAtTime(0.065 + intensity * 0.09, now + 0.006);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(bp);
      bp.connect(sg);
      sg.connect(this.musicGain);
      src.start(now, Math.random() * 1.5, 0.12);
    }

    // Crisp rim-click / shaker subdivision as combo scales
    if (this.noiseBuffer && (step % 2 === 1 || intensity > 0.35)) {
      const tickAt = now + (intensity > 0.5 ? 0.18 : 0);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4200, tickAt);
      const hg = this.ctx.createGain();
      hg.gain.setValueAtTime(0.001, tickAt);
      hg.gain.linearRampToValueAtTime(0.03 + intensity * 0.05, tickAt + 0.004);
      hg.gain.exponentialRampToValueAtTime(0.0001, tickAt + 0.055);
      src.connect(hp);
      hp.connect(hg);
      hg.connect(this.musicGain);
      src.start(tickAt, Math.random() * 1.5, 0.06);
    }
  }

  private startPianoLoop() {
    if (this.pianoTimer !== null) return;
    const tickPiano = () => {
      const station = RADIO_STATIONS.find((s) => s.id === this.radioStation) || RADIO_STATIONS[0];
      if (this.ctx && this.ctx.state === 'running' && this.musicEnabled && this.radioPlaying) {
        const chord = this.progressions[this.chordIndex % this.progressions.length];
        if (this.melodyStep % 4 === 0) {
          chord.forEach((note, idx) => {
            const octaveLift = this.feverMode && idx >= 2 ? 12 : 0;
            this.playFeltPianoNote(
              note + octaveLift,
              2.6,
              idx === 0 ? 0.2 : 0.12,
              idx * (this.feverMode ? 0.04 : 0.055)
            );
          });
          this.chordIndex = (this.chordIndex + 1) % this.progressions.length;
        }
        if (Math.random() < (this.feverMode ? 0.95 : 0.78)) {
          const melIdx =
            (this.melodyStep * 2 + Math.floor(Math.random() * 3)) % this.pentatonicTop.length;
          this.playFeltPianoNote(
            this.pentatonicTop[melIdx] + (this.feverMode ? 12 : 0),
            1.4,
            this.feverMode ? 0.17 : 0.13,
            0.08
          );
        }
        // Adaptive percussion layer kicks in automatically above x10 combo
        if (this.currentCombo > 10) {
          this.playAdaptivePercussion(this.currentCombo, this.percussionStep++);
        }
        this.melodyStep++;
      }
      const comboTempoBoost =
        this.currentCombo > 10 ? Math.max(0.76, 1 - (this.currentCombo - 10) * 0.009) : 1;
      const nextInterval = this.feverMode
        ? Math.max(420, Math.round(station.tempoMs * 0.72 * comboTempoBoost))
        : Math.max(460, Math.round(station.tempoMs * comboTempoBoost));
      this.pianoTimer = window.setTimeout(tickPiano, nextInterval);
    };
    tickPiano();
  }

  // Distant Sleigh Bells reacting to gameplay progress & combo heat
  private startSleighBellLoop() {
    if (this.sleighTimer !== null) return;
    const tickBells = () => {
      if (this.ctx && this.ctx.state === 'running' && this.ambientEnabled && this.ambientGain) {
        const chance = 0.28 + Math.min(0.5, this.currentCombo * 0.05 + this.currentClearedPct * 0.003);
        if (Math.random() < chance) {
          this.playDistantSleighBells(this.feverMode ? 0.14 : 0.075);
        }
      }
      const nextMs = this.feverMode ? 1400 : 2800 + Math.random() * 2200;
      this.sleighTimer = window.setTimeout(tickBells, nextMs);
    };
    tickBells();
  }

  // Cottage Life layer: crackling fireplace pops + warm distant village murmurs scaling with lit cottages
  private startCottageLifeLoop() {
    if (this.cottageLifeTimer !== null) return;
    const tickLife = () => {
      if (
        this.ctx &&
        this.ctx.state === 'running' &&
        this.ambientEnabled &&
        this.ambientGain &&
        this.currentCottageRatio > 0
      ) {
        this.playHearthCrackle(0.05 + this.currentCottageRatio * 0.09);
        if (Math.random() < 0.22 + this.currentCottageRatio * 0.45) {
          this.playDistantVillageMurmur(0.035 + this.currentCottageRatio * 0.055);
        }
      }
      const intervalMs = Math.max(420, 1250 - this.currentCottageRatio * 680 + Math.random() * 450);
      this.cottageLifeTimer = window.setTimeout(tickLife, intervalMs);
    };
    tickLife();
  }

  private startWildlifeLoop() {
    if (this.wildlifeTimer !== null) return;
    const tickWildlife = () => {
      if (
        this.ctx &&
        this.ctx.state === 'running' &&
        this.ambientEnabled &&
        this.wildlifeEnabled &&
        this.ambientGain &&
        !this.heavyBlizzard
      ) {
        if (this.weatherPhase === 'aurora' || this.weatherPhase === 'sunset') {
          if (Math.random() < 0.55) this.playGentleOwlCoo();
        } else {
          if (Math.random() < 0.72) this.playSongbirdChirp();
        }
      }
      this.wildlifeTimer = window.setTimeout(tickWildlife, 3600 + Math.random() * 4200);
    };
    tickWildlife();
  }

  private playSongbirdChirp() {
    if (!this.ctx || !this.ambientGain || this.volumeMixer.chatter <= 0.01) return;
    const now = this.ctx.currentTime;
    const chirps = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < chirps; i++) {
      const t = now + i * 0.13;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const base = 2200 + Math.random() * 750;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.32, t + 0.055);
      osc.frequency.exponentialRampToValueAtTime(base * 0.92, t + 0.095);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, 0.048 * this.volumeMixer.chatter), t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      osc.connect(g);
      g.connect(this.ambientGain);
      osc.start(t);
      osc.stop(t + 0.11);
    }
  }

  private playGentleOwlCoo() {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    [0, 0.36].forEach((offset, idx) => {
      const t = now + offset;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      const freq = idx === 0 ? 460 : 395;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, t + (idx === 0 ? 0.22 : 0.44));
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (idx === 0 ? 0.25 : 0.48));
      osc.connect(g);
      g.connect(this.ambientGain!);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  private startAmbientProfileLoop() {
    if (this.profileTimer !== null) return;
    const tickProfile = () => {
      if (this.ctx && this.ctx.state === 'running' && this.ambientEnabled && this.ambientGain) {
        if (this.ambientProfile === 'wind_chimes') {
          this.playWindChimesResonance();
        } else if (this.ambientProfile === 'distant_village') {
          this.playDistantVillageMurmur(0.075);
          this.playDistantSleighBells(0.05);
        } else if (this.ambientProfile === 'train_whistle') {
          if (Math.random() < 0.55) this.playDistantTrainWhistle();
        }
      }
      const delay =
        this.ambientProfile === 'train_whistle'
          ? 7000 + Math.random() * 5000
          : this.ambientProfile === 'wind_chimes'
          ? 2400 + Math.random() * 2600
          : 4000 + Math.random() * 3500;
      this.profileTimer = window.setTimeout(tickProfile, delay);
    };
    tickProfile();
  }

  private playWindChimesResonance() {
    if (!this.ctx || !this.ambientGain) return;
    const notes = [1174.66, 1318.51, 1567.98, 1760.0, 2093.0];
    const now = this.ctx.currentTime;
    const count = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i++) {
      const t = now + i * (0.14 + Math.random() * 0.16);
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[Math.floor(Math.random() * notes.length)], t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.052, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
      osc.connect(g);
      g.connect(this.ambientGain);
      osc.start(t);
      osc.stop(t + 1.4);
    }
  }

  private playDistantTrainWhistle() {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const chord = [311.13, 392.0, 466.16];
    [0, 0.55].forEach((offset, blast) => {
      const dur = blast === 0 ? 0.36 : 0.92;
      chord.forEach((freq) => {
        const osc = this.ctx!.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + offset);
        const lp = this.ctx!.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(680, now + offset);
        const g = this.ctx!.createGain();
        g.gain.setValueAtTime(0.0001, now + offset);
        g.gain.linearRampToValueAtTime(0.032, now + offset + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.ambientGain!);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.05);
      });
    });
  }

  private playHearthCrackle(volume: number) {
    if (!this.ctx || !this.ambientGain || !this.noiseBuffer || !this.ambientEnabled || this.volumeMixer.chatter <= 0.01) return;
    const now = this.ctx.currentTime;
    const pops = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < pops; i++) {
      const startAt = now + i * (0.04 + Math.random() * 0.08);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100 + Math.random() * 1400, startAt);
      bp.Q.value = 3.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, volume * this.volumeMixer.chatter * (0.6 + Math.random() * 0.5)), startAt + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.055);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.ambientGain);
      src.start(startAt, Math.random() * 2, 0.07);
    }
  }

  private playDistantVillageMurmur(volume: number) {
    if (!this.ctx || !this.ambientGain || !this.ambientEnabled || this.volumeMixer.chatter <= 0.01) return;
    const now = this.ctx.currentTime;
    const warmNotes = [60, 64, 67, 69, 72];
    const baseMidi = warmNotes[Math.floor(Math.random() * warmNotes.length)];
    [0, 0.14].forEach((offset, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      const freq = this.midiToFreq(baseMidi + idx * 4);
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + offset + 0.25);

      const lp = this.ctx!.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(750, now + offset);

      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, volume * this.volumeMixer.chatter), now + offset + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.42);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.ambientGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.46);
    });
  }

  public playDistantSleighBells(volume = 0.08) {
    if (!this.ctx || !this.ambientGain || !this.ambientEnabled || this.volumeMixer.chatter <= 0.01) return;
    const partials = [2480, 3130, 3950, 4680];
    const clusterCount = this.feverMode ? 4 : 3;
    for (let j = 0; j < clusterCount; j++) {
      const startAt = this.ctx.currentTime + j * 0.075;
      partials.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 35, startAt);

        const g = this.ctx!.createGain();
        const peak = Math.max(0.0002, (volume * this.volumeMixer.chatter / (idx + 1.5)) * (0.7 + Math.random() * 0.3));
        g.gain.setValueAtTime(0.0001, startAt);
        g.gain.linearRampToValueAtTime(peak, startAt + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.42);

        osc.connect(g);
        g.connect(this.ambientGain!);
        osc.start(startAt);
        osc.stop(startAt + 0.45);
      });
    }
  }

  private setupWindLayer() {
    if (!this.ctx || !this.ambientGain || !this.noiseBuffer) return;

    // 1. Base ambient wind loop
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 320;
    this.windFilter.Q.value = 1.8;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.06;

    src.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.ambientGain);
    src.start();

    // 2. Multi-layer wind-tunnel: Low subterranean cavern breeze
    const srcLow = this.ctx.createBufferSource();
    srcLow.buffer = this.noiseBuffer;
    srcLow.loop = true;
    this.windLowFilter = this.ctx.createBiquadFilter();
    this.windLowFilter.type = 'lowpass';
    this.windLowFilter.frequency.value = 220;
    this.windLowGain = this.ctx.createGain();
    this.windLowGain.gain.value = 0.05;
    srcLow.connect(this.windLowFilter);
    this.windLowFilter.connect(this.windLowGain);
    this.windLowGain.connect(this.ambientGain);
    srcLow.start();

    // 3. Multi-layer wind-tunnel: Mid resonant howling tunnel
    const srcMid = this.ctx.createBufferSource();
    srcMid.buffer = this.noiseBuffer;
    srcMid.loop = true;
    this.windMidFilter = this.ctx.createBiquadFilter();
    this.windMidFilter.type = 'bandpass';
    this.windMidFilter.frequency.value = 540;
    this.windMidFilter.Q.value = 2.8;
    this.windMidGain = this.ctx.createGain();
    this.windMidGain.gain.value = 0.04;
    srcMid.connect(this.windMidFilter);
    this.windMidFilter.connect(this.windMidGain);
    this.windMidGain.connect(this.ambientGain);
    srcMid.start();

    // 4. Multi-layer wind-tunnel: High shrieking blizzard gale
    const srcHigh = this.ctx.createBufferSource();
    srcHigh.buffer = this.noiseBuffer;
    srcHigh.loop = true;
    this.windHighFilter = this.ctx.createBiquadFilter();
    this.windHighFilter.type = 'highpass';
    this.windHighFilter.frequency.value = 1250;
    this.windHighGain = this.ctx.createGain();
    this.windHighGain.gain.value = 0.0;
    srcHigh.connect(this.windHighFilter);
    this.windHighFilter.connect(this.windHighGain);
    this.windHighGain.connect(this.ambientGain);
    srcHigh.start();
  }

  /**
   * Crossfades between different wind-tunnel sound layers based on blizzardIntensity
   * and triggers subtle creaking sounds as intensity approaches 1.0.
   */
  public crossfadeWindTunnel(blizzardIntensity: number) {
    if (!this.ctx || !this.ambientEnabled || !this.weatherAudioEnabled) {
      if (this.ctx) {
        const now = this.ctx.currentTime;
        this.windLowGain?.gain.setTargetAtTime(0, now, 0.12);
        this.windMidGain?.gain.setTargetAtTime(0, now, 0.12);
        this.windHighGain?.gain.setTargetAtTime(0, now, 0.12);
      }
      return;
    }
    const now = this.ctx.currentTime;
    const intensity = Math.max(0.1, Math.min(2.5, blizzardIntensity));
    const windMix = this.volumeMixer.wind;

    // Dynamic layer weights:
    // Low breeze dominates at low intensity < 0.6
    // Mid howling wind-tunnel peaks around 0.7 - 1.2
    // High gale shrieking takes over at intense blizzard > 1.0
    const lowWeight = Math.max(0, 1 - intensity * 0.7);
    const midWeight = Math.min(1, Math.max(0, 1 - Math.abs(intensity - 1.0) * 0.8));
    const highWeight = Math.min(1, Math.max(0, (intensity - 0.72) * 0.95));

    if (this.windLowGain) {
      this.windLowGain.gain.setTargetAtTime(lowWeight * 0.2 * windMix, now, 0.12);
    }
    if (this.windMidGain) {
      this.windMidGain.gain.setTargetAtTime(midWeight * 0.26 * windMix, now, 0.12);
      if (this.windMidFilter) {
        this.windMidFilter.frequency.setTargetAtTime(420 + intensity * 260, now, 0.12);
      }
    }
    if (this.windHighGain) {
      this.windHighGain.gain.setTargetAtTime(highWeight * 0.22 * windMix, now, 0.12);
    }

    // Subtle frost / timber creaking sounds as intensity approaches 1.0 (0.82 to 1.35)
    if (intensity >= 0.82 && this.ambientEnabled && this.weatherAudioEnabled && windMix > 0.05) {
      const nowMs = performance.now();
      const creakCooldown = Math.max(2200, 6500 - (intensity - 0.82) * 3800);
      if (nowMs - this.lastFrostCreakMs > creakCooldown && Math.random() < 0.38) {
        this.lastFrostCreakMs = nowMs;
        this.playFrostCreak(intensity * windMix);
      }
    }
  }

  private playFrostCreak(intensity = 1.0) {
    if (!this.ctx || !this.ambientGain || !this.ambientEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const startFreq = 85 + Math.random() * 45;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, startFreq * 0.38), now + 0.24);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320 + Math.random() * 220, now);
    bp.Q.value = 5.8;

    const g = this.ctx.createGain();
    const peak = Math.min(0.09, 0.02 + Math.max(0, intensity - 0.8) * 0.07);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.ambientGain);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  private setupSnowCrunch() {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    this.crunchFilter = this.ctx.createBiquadFilter();
    this.crunchFilter.type = 'bandpass';
    this.crunchFilter.frequency.value = 650;
    this.crunchFilter.Q.value = 1.4;

    this.crunchGain = this.ctx.createGain();
    this.crunchGain.gain.value = 0;

    noise.connect(this.crunchFilter);
    this.crunchFilter.connect(this.crunchGain);
    this.crunchGain.connect(this.sfxGain);
    noise.start();
  }

  private playSnowCrunchStep(speedRatio: number, blizzardLevel: number) {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520 + speedRatio * 480 + Math.random() * 180, now);
    bp.Q.value = 1.9;

    const g = this.ctx.createGain();
    const peak = Math.min(0.16, 0.045 + speedRatio * 0.08 + blizzardLevel * 0.018);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 2.2, 0.14);
  }

  private playWindGustWhoosh(gustStrength: number) {
    if (!this.ctx || !this.ambientGain || !this.noiseBuffer || !this.ambientEnabled || !this.weatherAudioEnabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(220, now);
    bp.frequency.exponentialRampToValueAtTime(620 + gustStrength * 340, now + 0.75);
    bp.frequency.exponentialRampToValueAtTime(240, now + 1.8);
    bp.Q.value = 2.4;

    const g = this.ctx.createGain();
    const peak = Math.min(0.18, 0.045 + gustStrength * 0.11) * this.volumeMixer.wind;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(Math.max(0.0001, peak), now + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.ambientGain);
    src.start(now, Math.random() * 1.0, 2.0);
  }

  public updateDynamicAmbience(
    speedRatio: number,
    plowingActive: boolean,
    gustStrength: number,
    combo: number,
    clearedPct: number,
    elapsed: number,
    cottageRatio = 0,
    blizzardIntensity = 1.0
  ) {
    this.currentCombo = combo;
    this.currentClearedPct = clearedPct;
    this.currentGustStrength = gustStrength;
    this.currentCottageRatio = Math.max(0, Math.min(1, cottageRatio));

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const nowMs = performance.now();

    if (this.crunchGain && this.crunchFilter) {
      const targetGain = this.sfxEnabled && plowingActive ? Math.min(0.24, speedRatio * 0.18) : 0;
      this.crunchGain.gain.setTargetAtTime(targetGain, now, 0.06);
      this.crunchFilter.frequency.setTargetAtTime(480 + speedRatio * 560, now, 0.08);
    }

    // Rhythmic crunching snow footstep / tread bursts while moving
    if (this.sfxEnabled && speedRatio > 0.14) {
      const stepCooldownMs = Math.max(150, 340 - speedRatio * 170);
      if (nowMs - this.lastFootstepMs >= stepCooldownMs) {
        this.lastFootstepMs = nowMs;
        this.playSnowCrunchStep(speedRatio, blizzardIntensity);
      }
    }

    // Procedural wind gust swells scaling with blizzardIntensity & heavyBlizzard
    const blizzardFactor = blizzardIntensity * (this.heavyBlizzard ? 1.45 : 1.0);
    this.gustEnvelope =
      0.5 + 0.5 * Math.sin(elapsed * 0.45) * 0.7 + 0.3 * Math.sin(elapsed * 1.13);

    const weatherOn = this.ambientEnabled && this.weatherAudioEnabled;
    if (this.windGain && this.windFilter) {
      const windLevel = weatherOn
        ? Math.min(
            0.38,
            (0.05 + this.currentGustStrength * 0.18 * this.gustEnvelope + speedRatio * 0.06) *
              Math.min(1.6, 0.65 + blizzardFactor * 0.35)
          ) * this.volumeMixer.wind
        : 0;
      this.windGain.gain.setTargetAtTime(windLevel, now, 0.25);
      this.windFilter.frequency.setTargetAtTime(
        240 + this.currentGustStrength * 420 * this.gustEnvelope + speedRatio * 140,
        now,
        0.25
      );
    }

    if (weatherOn && blizzardFactor > 0.85 && this.volumeMixer.wind > 0.05) {
      const gustInterval = Math.max(2400, 6200 - blizzardFactor * 1600);
      if (nowMs - this.lastGustWhooshMs > gustInterval && Math.random() < 0.25) {
        this.lastGustWhooshMs = nowMs;
        this.playWindGustWhoosh(Math.min(1.4, this.currentGustStrength * blizzardFactor));
      }
    }

    // Crossfade multi-layer wind-tunnel and trigger creaks near 1.0 intensity
    this.crossfadeWindTunnel(blizzardIntensity);
  }

  public playIceCrack() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled || !this.noiseBuffer) return;
    const nowMs = performance.now();
    if (nowMs - this.lastIceCrackMs < 140) return;
    this.lastIceCrackMs = nowMs;

    const now = this.ctx.currentTime;
    // Crisp dual impulse snap + icy ring
    [0, 0.045].forEach((offset, idx) => {
      const src = this.ctx!.createBufferSource();
      src.buffer = this.noiseBuffer!;

      const hp = this.ctx!.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1800 + idx * 600, now + offset);

      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.22, now + offset + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.09);

      src.connect(hp);
      hp.connect(g);
      g.connect(this.sfxGain!);
      src.start(now + offset, Math.random() * 1.5, 0.11);
    });
  }

  public playPowderCrunch(depth: number, speedRatio: number) {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled || !this.noiseBuffer) return;
    const nowMs = performance.now();
    if (nowMs - this.lastPowderCrunchMs < 88) return;
    this.lastPowderCrunchMs = nowMs;

    const now = this.ctx.currentTime;
    const intensity = Math.max(0.35, Math.min(1.25, 0.45 + speedRatio * 0.6 + (depth - 1) * 0.18));

    // Layer 1: Cozy deep-powder compression crunch
    const crunchSrc = this.ctx.createBufferSource();
    crunchSrc.buffer = this.noiseBuffer;
    const crunchBp = this.ctx.createBiquadFilter();
    crunchBp.type = 'bandpass';
    crunchBp.frequency.setValueAtTime(680 + depth * 180 + speedRatio * 280, now);
    crunchBp.Q.value = 1.4;
    const crunchG = this.ctx.createGain();
    crunchG.gain.setValueAtTime(0.001, now);
    crunchG.gain.linearRampToValueAtTime(0.095 * intensity, now + 0.012);
    crunchG.gain.exponentialRampToValueAtTime(0.0002, now + 0.115);
    crunchSrc.connect(crunchBp);
    crunchBp.connect(crunchG);
    crunchG.connect(this.sfxGain);
    crunchSrc.start(now, Math.random() * 1.4, 0.125);

    // Layer 2: Crisp blade-on-snow scrape hiss + subtle resonant blade glide
    const scrapeSrc = this.ctx.createBufferSource();
    scrapeSrc.buffer = this.noiseBuffer;
    const scrapeBp = this.ctx.createBiquadFilter();
    scrapeBp.type = 'bandpass';
    scrapeBp.frequency.setValueAtTime(2150 + speedRatio * 950, now);
    scrapeBp.Q.value = 2.8;
    const scrapeG = this.ctx.createGain();
    scrapeG.gain.setValueAtTime(0.0005, now);
    scrapeG.gain.linearRampToValueAtTime(0.042 * intensity, now + 0.018);
    scrapeG.gain.exponentialRampToValueAtTime(0.0002, now + 0.105);
    scrapeSrc.connect(scrapeBp);
    scrapeBp.connect(scrapeG);
    scrapeG.connect(this.sfxGain);
    scrapeSrc.start(now, Math.random() * 1.4, 0.11);

    const bladeOsc = this.ctx.createOscillator();
    bladeOsc.type = 'triangle';
    bladeOsc.frequency.setValueAtTime(195 + speedRatio * 65, now);
    bladeOsc.frequency.exponentialRampToValueAtTime(125, now + 0.09);
    const bladeG = this.ctx.createGain();
    bladeG.gain.setValueAtTime(0.0005, now);
    bladeG.gain.linearRampToValueAtTime(0.024 * intensity, now + 0.008);
    bladeG.gain.exponentialRampToValueAtTime(0.0002, now + 0.095);
    bladeOsc.connect(bladeG);
    bladeG.connect(this.sfxGain);
    bladeOsc.start(now);
    bladeOsc.stop(now + 0.105);
  }

  public playHeavyDriftBreak() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;

    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(118, now);
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    const thudG = this.ctx.createGain();
    thudG.gain.setValueAtTime(0.001, now);
    thudG.gain.linearRampToValueAtTime(0.26, now + 0.014);
    thudG.gain.exponentialRampToValueAtTime(0.0002, now + 0.26);
    thud.connect(thudG);
    thudG.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.28);

    if (this.noiseBuffer) {
      const burst = this.ctx.createBufferSource();
      burst.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1350, now);
      bp.Q.value = 1.1;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.001, now);
      bg.gain.linearRampToValueAtTime(0.24, now + 0.02);
      bg.gain.exponentialRampToValueAtTime(0.0002, now + 0.23);
      burst.connect(bp);
      bp.connect(bg);
      bg.connect(this.sfxGain);
      burst.start(now, Math.random() * 1.2, 0.24);
    }

    [72, 79, 84].forEach((m, i) => {
      const tAt = now + 0.03 + i * 0.035;
      const chime = this.ctx!.createOscillator();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(this.midiToFreq(m), tAt);
      const cg = this.ctx!.createGain();
      cg.gain.setValueAtTime(0.0005, tAt);
      cg.gain.linearRampToValueAtTime(0.11, tAt + 0.01);
      cg.gain.exponentialRampToValueAtTime(0.0002, tAt + 0.28);
      chime.connect(cg);
      cg.connect(this.sfxGain!);
      chime.start(tAt);
      chime.stop(tAt + 0.3);
    });
  }

  public playHeavyDriftBump() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(86, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0002, now + 0.18);
    thud.connect(g);
    g.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.2);
  }

  public playSnowClearChime(combo: number) {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastPlowChimeMs < 75) return;
    this.lastPlowChimeMs = nowMs;

    const scale = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
    const midi = scale[Math.min(scale.length - 1, Math.max(0, combo - 1))];
    const freq = this.midiToFreq(midi);
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.13, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playGoldChime() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    [72, 76, 79, 84, 88].forEach((m, i) => {
      const now = this.ctx!.currentTime + i * 0.042;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.midiToFreq(m), now);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  public playGiftOpen() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    [64, 67, 72, 76, 84].forEach((m, i) => {
      const now = this.ctx!.currentTime + i * 0.04;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.midiToFreq(m), now);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.2, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.45);
    });
    this.playDistantSleighBells(0.12);
  }

  public playFeverStart() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => {
      const now = this.ctx!.currentTime + i * 0.045;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.midiToFreq(m), now);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.7);
    });
    this.playDistantSleighBells(0.16);
  }

  public playCottageLit() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const notes = [67, 72, 76, 79];
    notes.forEach((m, i) => {
      const now = this.ctx!.currentTime + i * 0.06;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.midiToFreq(m), now);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.6);
    });
    this.playDistantSleighBells(0.09);
  }

  public playSnowmanWave() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  public playBoost() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.25);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playUpgrade() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    [60, 64, 67, 72, 76].forEach((m, i) => {
      const now = this.ctx!.currentTime + i * 0.045;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.midiToFreq(m), now);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.38);
    });
  }

  public playVictory() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    [60, 64, 67, 71, 74, 79].forEach((m, i) => {
      const now = this.ctx!.currentTime + i * 0.08;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.midiToFreq(m), now);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.9);
    });
    this.playDistantSleighBells(0.15);
  }

  public playLevelMilestoneSound() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    [60, 64, 67, 72, 76, 84].forEach((m, i) => {
      const now = this.ctx!.currentTime + i * 0.06;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.midiToFreq(m), now);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.7);
    });
    this.playDistantSleighBells(0.14);
  }

  public playPreBlizzardAlertSound() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    [64, 60].forEach((m, i) => {
      const now = this.ctx!.currentTime + i * 0.14;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.midiToFreq(m), now);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.28);
    });
  }

  public playUiClick() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playCratePickup() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const notes = [659.25, 880, 1174.66];
    notes.forEach((freq, i) => {
      const now = this.ctx!.currentTime + i * 0.045;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  public playFrozenCratePickup() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const notes = [1046.5, 1318.51, 1567.98, 2093];
    notes.forEach((freq, i) => {
      const now = this.ctx!.currentTime + i * 0.036;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  public playBonusGate() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const now = this.ctx!.currentTime + i * 0.04;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.34);
    });
  }

  public playRampJump() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playCoinChime(chainIndex = 0) {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const freq = pentatonic[Math.max(0, chainIndex) % pentatonic.length];
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    const overtone = this.ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.001, now);
    og.gain.linearRampToValueAtTime(0.05, now + 0.006);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    overtone.connect(og);
    g.connect(this.sfxGain);
    og.connect(this.sfxGain);
    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.26);
    overtone.stop(now + 0.16);
  }

  public playBassBoostPunch() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    sub.connect(g);
    g.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.24);
  }

  public playBossHit() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(128, now);
    thump.frequency.exponentialRampToValueAtTime(44, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    thump.connect(g);
    g.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.22);

    const crunch = this.ctx.createOscillator();
    crunch.type = 'triangle';
    crunch.frequency.setValueAtTime(760, now);
    crunch.frequency.exponentialRampToValueAtTime(320, now + 0.1);
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.09, now + 0.005);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    crunch.connect(cg);
    cg.connect(this.sfxGain);
    crunch.start(now);
    crunch.stop(now + 0.14);
  }

  public playBossShatter() {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    // Deep bass drop punch
    const drop = this.ctx.createOscillator();
    drop.type = 'sine';
    drop.frequency.setValueAtTime(180, now);
    drop.frequency.exponentialRampToValueAtTime(38, now + 0.34);
    const dg = this.ctx.createGain();
    dg.gain.setValueAtTime(0.001, now);
    dg.gain.linearRampToValueAtTime(0.32, now + 0.015);
    dg.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    drop.connect(dg);
    dg.connect(this.sfxGain);
    drop.start(now);
    drop.stop(now + 0.4);

    // Sparkling chord arpeggio
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
      const t = now + i * 0.042;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public dispose() {
    if (this.pianoTimer !== null) {
      clearTimeout(this.pianoTimer);
      this.pianoTimer = null;
    }
    if (this.sleighTimer !== null) {
      clearTimeout(this.sleighTimer);
      this.sleighTimer = null;
    }
    if (this.cottageLifeTimer !== null) {
      clearTimeout(this.cottageLifeTimer);
      this.cottageLifeTimer = null;
    }
    if (this.wildlifeTimer !== null) {
      clearTimeout(this.wildlifeTimer);
      this.wildlifeTimer = null;
    }
    if (this.profileTimer !== null) {
      clearTimeout(this.profileTimer);
      this.profileTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const cozyAudio = new CozyAudioEngine();
