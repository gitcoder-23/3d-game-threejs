export interface AudioManager {
  init: () => void;
  toggleMute: () => boolean;
  update: (speedRatio: number, driftIntensity: number, isNitro: boolean, active: boolean) => void;
  playCountdownBeep: (isGo?: boolean) => void;
  playCollision: (intensity?: number) => void;
  playLapChime: (isFinish?: boolean) => void;
  playGunshot: (isBoss?: boolean) => void;
  playExplosion: () => void;
  playCoinPickup: () => void;
  speakCheer: (text: string, speechLang?: string) => void;
}

/**
 * Functional Web Audio API procedural synthesizer for engine RPM, tire screech,
 * nitro whoosh, countdown beeps, collisions, and victory chimes.
 */
export function createAudioManager(): AudioManager {
  let ctx: AudioContext | null = null;
  let initialized = false;
  let muted = false;

  let masterGain: GainNode | null = null;
  let engineOsc1: OscillatorNode | null = null;
  let engineOsc2: OscillatorNode | null = null;
  let engineFilter: BiquadFilterNode | null = null;
  let engineGain: GainNode | null = null;
  let screechGain: GainNode | null = null;
  let nitroGain: GainNode | null = null;

  const init = (): void => {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 0.32;
    masterGain.connect(ctx.destination);

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 260;
    engineFilter.Q.value = 3.0;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0;

    engineOsc1 = ctx.createOscillator();
    engineOsc1.type = 'sawtooth';
    engineOsc1.frequency.value = 55;

    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'triangle';
    engineOsc2.frequency.value = 110;

    engineOsc1.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);

    engineOsc1.start();
    engineOsc2.start();

    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const screechSource = ctx.createBufferSource();
    screechSource.buffer = noiseBuffer;
    screechSource.loop = true;
    const screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1650;
    screechFilter.Q.value = 6.5;
    screechGain = ctx.createGain();
    screechGain.gain.value = 0;
    screechSource.connect(screechFilter);
    screechFilter.connect(screechGain);
    screechGain.connect(masterGain);
    screechSource.start();

    const nitroSource = ctx.createBufferSource();
    nitroSource.buffer = noiseBuffer;
    nitroSource.loop = true;
    const nitroFilter = ctx.createBiquadFilter();
    nitroFilter.type = 'bandpass';
    nitroFilter.frequency.value = 420;
    nitroFilter.Q.value = 1.2;
    nitroGain = ctx.createGain();
    nitroGain.gain.value = 0;
    nitroSource.connect(nitroFilter);
    nitroFilter.connect(nitroGain);
    nitroGain.connect(masterGain);
    nitroSource.start();

    initialized = true;
  };

  const toggleMute = (): boolean => {
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.32, ctx.currentTime, 0.04);
    }
    return muted;
  };

  const update = (speedRatio: number, driftIntensity: number, isNitro: boolean, active: boolean): void => {
    if (!initialized || !ctx || !engineGain || !screechGain || !nitroGain || !engineOsc1 || !engineOsc2 || !engineFilter) return;

    const now = ctx.currentTime;
    if (!active) {
      engineGain.gain.setTargetAtTime(0, now, 0.08);
      screechGain.gain.setTargetAtTime(0, now, 0.05);
      nitroGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const clamped = Math.max(0, Math.min(1.25, speedRatio));
    const gearCycle = (clamped * 4.2) % 1;
    const baseFreq = 52 + clamped * 95 + gearCycle * 28 + (isNitro ? 26 : 0);

    engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    engineOsc2.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.04);
    engineFilter.frequency.setTargetAtTime(220 + clamped * 950 + (isNitro ? 400 : 0), now, 0.05);
    engineGain.gain.setTargetAtTime(0.14 + clamped * 0.12, now, 0.06);

    const targetScreech = driftIntensity > 0.15 ? Math.min(0.16, driftIntensity * 0.18) : 0;
    screechGain.gain.setTargetAtTime(targetScreech, now, 0.04);
    nitroGain.gain.setTargetAtTime(isNitro ? 0.22 : 0, now, 0.05);
  };

  const playCountdownBeep = (isGo = false): void => {
    if (!initialized || !ctx || !masterGain || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.45 : 0.2));
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.46 : 0.21));
  };

  const playCollision = (intensity = 0.6): void => {
    if (!initialized || !ctx || !masterGain || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.16);
    gain.gain.setValueAtTime(0.35 * Math.min(1, intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  };

  const playLapChime = (isFinish = false): void => {
    if (!initialized || !ctx || !masterGain || muted) return;
    const notes = isFinish ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
    notes.forEach((freq, idx) => {
      if (!ctx || !masterGain) return;
      const start = ctx.currentTime + idx * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  };

  const playGunshot = (isBoss = false): void => {
    if (!initialized || !ctx || !masterGain || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isBoss ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(isBoss ? 240 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.08);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.095);
  };

  const playExplosion = (): void => {
    if (!initialized || !ctx || !masterGain || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.42);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.46);
  };

  let cachedFemaleVoice: SpeechSynthesisVoice | null = null;

  const pickFemaleVoice = (): SpeechSynthesisVoice | null => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) return null;

    const femaleRegex = /samantha|victoria|karen|tessa|moira|fiona|veena|zira|hazel|susan|aria|jenny|female|woman|girl|google uk english female/i;
    const enFemale = voices.find((v) => v.lang.startsWith('en') && femaleRegex.test(v.name));
    if (enFemale) return enFemale;

    const anyFemale = voices.find((v) => femaleRegex.test(v.name));
    if (anyFemale) return anyFemale;

    return voices.find((v) => v.lang.startsWith('en')) ?? voices[0];
  };

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    cachedFemaleVoice = pickFemaleVoice();
    window.speechSynthesis.addEventListener('voiceschanged', () => {
      cachedFemaleVoice = pickFemaleVoice();
    });
  }

  const playCoinPickup = (): void => {
    if (!initialized || !ctx || !masterGain || muted) return;
    const now = ctx.currentTime;
    const notes = [987.77, 1318.51];
    notes.forEach((freq, idx) => {
      if (!ctx || !masterGain) return;
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.22, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(start);
      osc.stop(start + 0.17);
    });
  };

  const speakCheer = (text: string, speechLang = 'en-US'): void => {
    if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = speechLang;
      utter.rate = 0.98;
      utter.pitch = 1.32;
      utter.volume = 0.9;
      if (speechLang.startsWith('en')) {
        const voice = cachedFemaleVoice ?? pickFemaleVoice();
        if (voice) utter.voice = voice;
      }
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on unsupported browsers
    }
  };

  return {
    init,
    toggleMute,
    update,
    playCountdownBeep,
    playCollision,
    playLapChime,
    playGunshot,
    playExplosion,
    playCoinPickup,
    speakCheer,
  };
}
