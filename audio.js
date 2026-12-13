// One context, three independent controls: tools, background loop and voice.
const sound = (() => {
  let audio,
    noise,
    output,
    musicBus,
    songBuffer,
    song,
    songRequest = 0,
    musicVolume = 1;
  let voiceBuffer,
    voiceGain,
    voice,
    request = 0;

  function decode(base64) {
    // Local file URLs cannot be fetched reliably from file://.
    const bytes = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(base64)
      : Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    return audio.decodeAudioData(bytes.buffer);
  }

  function mix() {
    const gain = musicVolume * 0.48 * (voice ? 0.12 : 1);
    musicBus.gain.setTargetAtTime(
      gain,
      audio.currentTime,
      voice ? 0.012 : 0.06,
    );
  }

  function syncPlayback() {
    if (navigator.mediaSession)
      navigator.mediaSession.playbackState = song || voice ? "playing" : "none";
  }

  // Keep the existing sources and their positions when the game loses focus.
  function resumePlayback() {
    if (song || voice) unlock();
  }
  document.addEventListener("visibilitychange", resumePlayback);
  window.addEventListener("pageshow", resumePlayback);
  window.addEventListener("focus", resumePlayback);

  async function setSong(enabled) {
    const token = ++songRequest;
    song?.stop();
    song = null;
    syncPlayback();
    if (!enabled) return;
    try {
      if (!unlock()) throw Error("Web Audio unavailable");
      songBuffer ??= decode(songMp3);
      const buffer = await songBuffer;
      if (token !== songRequest) return;
      const loop = audio.createBufferSource();
      loop.buffer = buffer;
      loop.loop = true;
      loop.loopStart = 36;
      loop.loopEnd = buffer.duration;
      loop.connect(musicBus);
      loop.start(0, loop.loopStart);
      song = loop;
      syncPlayback();
    } catch (error) {
      songBuffer = null;
      if (token === songRequest) throw error;
    }
  }

  function unlock() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    if (!audio) {
      if (navigator.audioSession) {
        try {
          navigator.audioSession.type = "playback";
        } catch {
          // A browser may expose the session but restrict changing its type.
        }
      }
      audio = new Context();
      // Leave the mix linear below 0.8. Smoothly catch peaks that get
      // through the compressor's attack, even during overlapping chimes.
      output = audio.createWaveShaper();
      output.curve = Float32Array.from({ length: 2049 }, (_, i) => {
        const x = i / 1024 - 1;
        const peak = Math.abs(x) - 0.8;
        return peak <= 0
          ? x
          : Math.sign(x) * (0.8 + 0.14 * Math.tanh(peak / 0.14));
      });
      output.connect(audio.destination);
      musicBus = audio.createGain();
      musicBus.gain.value = 0;
      musicBus.connect(output);
      mix();
    }
    if (audio.state === "suspended" || audio.state === "interrupted")
      audio.resume().catch(() => {}); // Retry on the next gesture.
    return true;
  }

  for (const event of ["pointerdown", "pointerup", "keydown"])
    window.addEventListener(event, unlock, { capture: true, passive: true });

  function music(value) {
    if (!Number.isFinite(value)) return;
    musicVolume = Math.max(0, Math.min(1, value));
    if (audio && unlock()) mix();
  }

  function voiceChanged() {
    syncPlayback();
    mix();
    document.dispatchEvent(new CustomEvent("voicechange", { detail: !!voice }));
  }

  function stopVoice() {
    request++;
    if (!voice) return;
    voice.onended = null;
    voice.stop();
    voice.disconnect();
    voice = null;
    voiceChanged();
  }

  async function playVoice() {
    const current = ++request;
    try {
      if (!unlock()) return false;
      // Share a pending decode across rapid taps. Only the last one may start.
      voiceBuffer ??= decode(voiceMp3);
      const buffer = await voiceBuffer;
      if (current !== request) return true;
      if (!voiceGain) {
        voiceGain = audio.createGain();
        voiceGain.gain.value = 5;
        const limiter = audio.createDynamicsCompressor();
        limiter.threshold.value = -8;
        limiter.knee.value = 5;
        limiter.ratio.value = 20;
        limiter.attack.value = 0.001;
        limiter.release.value = 0.16;
        voiceGain.connect(limiter).connect(output);
      }
      if (voice) {
        voice.onended = null;
        voice.stop();
        voice.disconnect();
      }
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(voiceGain);
      source.onended = () => {
        if (voice !== source) return;
        voice = null;
        voiceBuffer = null; // Release the three-minute PCM after natural playback.
        voiceChanged();
      };
      source.start(0, 0);
      voice = source;
      voiceChanged();
      return true;
    } catch (error) {
      if (current !== request) return true;
      voiceBuffer = null;
      console.warn("Не удалось воспроизвести запись", error);
      return false;
    }
  }

  function envelope(node, now, gain, attack, length) {
    const level = audio.createGain();
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(gain, now + attack);
    level.gain.exponentialRampToValueAtTime(0.0001, now + length);
    node.connect(level).connect(output);
  }

  function note(now, start, end, gain, length) {
    const tone = audio.createOscillator();
    tone.frequency.setValueAtTime(start, now);
    tone.frequency.exponentialRampToValueAtTime(end, now + length);
    envelope(tone, now, gain, 0.003, length);
    tone.start(now);
    tone.stop(now + length);
  }

  // An 83 ms input cadence overlaps the tails to avoid per-stroke clicks.
  function friction(now, cutoff, resonance, gain, length, sweep = 1) {
    if (!noise) {
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const sample = noise.getChannelData(0);
      for (let i = 0; i < sample.length; i++) sample[i] = Math.random() * 2 - 1;
    }
    const source = audio.createBufferSource();
    const band = audio.createBiquadFilter();
    source.buffer = noise;
    band.type = "bandpass";
    band.frequency.setValueAtTime(cutoff, now);
    band.frequency.exponentialRampToValueAtTime(cutoff * sweep, now + length);
    band.Q.value = resonance;
    source.connect(band);
    const level = audio.createGain();
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(gain, now + length * 0.25);
    level.gain.linearRampToValueAtTime(0, now + length);
    band.connect(level).connect(output);
    source.start(now, Math.random() * (1 - length), length);
  }

  function zone(combo = 1) {
    if (!volume || !unlock()) return;
    const now = audio.currentTime;
    const pitch = [587, 698, 784, 932, 1175, 1397][
      Math.min(5, Math.max(0, combo - 1))
    ];
    note(now, pitch * 0.8, pitch, 0.07, 0.096);
    note(now + 0.06, pitch * 1.5, pitch * 1.5, 0.082, 0.43);
    note(now + 0.065, pitch * 3, pitch * 3, 0.025, 0.21);
  }

  function celebrate() {
    if (!volume || !unlock()) return;
    const now = audio.currentTime;
    [392, 466, 587, 784, 1175, 1568].forEach((pitch, i) => {
      note(now + i * 0.108, pitch, pitch, 0.096, 0.68);
      note(now + i * 0.108, pitch * 2, pitch * 2, 0.025, 0.4);
    });
  }

  function effect(freq, duration = 0.08) {
    if (!volume || !unlock()) return;
    const now = audio.currentTime;
    if (freq) {
      note(now, freq, freq, 0.06, duration);
      if (duration > 0.25) {
        note(now + 0.09, freq * 1.25, freq * 1.25, 0.038, duration);
        note(now + 0.18, freq * 1.5, freq * 1.5, 0.03, duration);
      }
      return;
    }
    const pitch = 0.88 + Math.random() * 0.24;
    switch (selected) {
      case 0: // Shower hiss with scattered droplets.
        friction(now, 4600, 0.65, 0.065, 0.19);
        friction(
          now + Math.random() * 0.07,
          1300 * pitch,
          3,
          0.13,
          0.032,
          0.52,
        );
        break;
      case 1: // Wet sponge squeak.
        friction(now, 860 * pitch, 1.3, 0.16, 0.13, 1.45);
        friction(now + 0.02, 560 * pitch, 6, 0.1, 0.08, 1.38);
        break;
      case 2: // Bubbles popping through foam.
        friction(now, 3100, 1, 0.045, 0.13);
        note(
          now + Math.random() * 0.05,
          490 * pitch,
          1250 * pitch,
          0.036,
          0.046,
        );
        note(now + 0.065, 760 * pitch, 1780 * pitch, 0.018, 0.028);
        break;
      case 3: // Stiff bristles scraping in clusters.
        for (let i = 0; i < 4; i++) {
          friction(now + i * 0.021, 2850 * pitch, 1.25, 0.11, 0.027, 0.54);
        }
        break;
      case 4: // Lower, liquid shampoo squelch.
        friction(now, 1160 * pitch, 2, 0.13, 0.145, 0.34);
        note(now + 0.03, 270 * pitch, 510 * pitch, 0.032, 0.091);
        break;
      case 5: // Muffled towel.
        friction(now, 420 * pitch, 0.6, 0.19, 0.16, 0.75);
        break;
      case 6: // Stable motor with layered airflow.
        friction(now, 330, 0.55, 0.19, 0.23);
        friction(now, 1550, 0.7, 0.06, 0.23);
        break;
      case 7: // Comb teeth.
        for (let i = 0; i < 5; i++) {
          note(now + i * 0.016, (1350 - i * 120) * pitch, 400, 0.042, 0.018);
        }
        break;
    }
  }

  return Object.assign(effect, {
    music,
    setSong,
    voice: playVoice,
    stopVoice,
    zone,
    celebrate,
  });
})();
