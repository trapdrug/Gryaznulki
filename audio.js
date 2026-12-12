// One context per session. A gesture starts the audio, no external samples.
const sound = (() => {
  let audio, noise;

  function envelope(node, now, gain, attack, length) {
    const level = audio.createGain();
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(gain, now + attack);
    level.gain.exponentialRampToValueAtTime(0.0001, now + length);
    node.connect(level).connect(audio.destination);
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
    band.connect(level).connect(audio.destination);
    source.start(now, Math.random() * (1 - length), length);
  }

  return function sound(freq, duration = 0.08) {
    if (!volume || !window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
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
  };
})();
