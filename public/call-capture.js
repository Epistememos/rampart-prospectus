// Captures a live call's audio for transcription.
//   browser mode: the salesperson's microphone (who: 'rep') and the call's browser
//                 tab (who: 'prospect'), kept apart so every line is labelled.
//   phone mode:   the microphone only, hearing both sides (who: 'room').
// Audio is cut into chunks at natural pauses, silence is dropped, and each chunk
// is handed over as a 16 kHz mono WAV with t = ms from the start of the capture.

const RATE = 16000, BLOCK_MS = 100;
const MIN_MS = 2500, MAX_MS = 14000, END_SILENCE_MS = 700, MIN_SPEECH_MS = 400, PREROLL = 3;

export async function startCapture({ mode, onChunk, onLevel = () => {}, onEnded = () => {} }) {
  const streams = [];
  try {
    if (mode === 'browser') {
      // The call's tab first: the picker needs the click that started the call.
      const tab = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, selfBrowserSurface: 'exclude', systemAudio: 'include' });
      if (!tab.getAudioTracks().length) {
        tab.getTracks().forEach((t) => t.stop());
        throw new Error('No sound was shared. Pick the call\'s tab and tick "Also share tab audio".');
      }
      streams.push({ who: 'prospect', stream: tab });
    }
    // On a speakerphone the far voice comes from the phone, so the browser's noise
    // suppression and echo cancellation would only muffle it.
    const clean = mode === 'browser';
    const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: clean, noiseSuppression: clean, autoGainControl: true, channelCount: 1 } });
    streams.push({ who: mode === 'browser' ? 'rep' : 'room', stream: mic });
  } catch (e) {
    streams.forEach((s) => s.stream.getTracks().forEach((t) => t.stop()));
    if (e && e.name === 'NotAllowedError') throw new Error(mode === 'browser' ? 'Sharing was cancelled or the microphone was blocked. Allow both to start the call.' : 'The microphone was blocked. Allow it in the browser to start the call.');
    throw e;
  }

  const ctx = new AudioContext({ sampleRate: RATE });
  await ctx.audioWorklet.addModule('/pcm-worklet.js');
  const mute = ctx.createGain(); mute.gain.value = 0; mute.connect(ctx.destination);
  const chunkers = streams.map(({ who, stream }) => {
    const c = chunker(who, onChunk, onLevel);
    const node = new AudioWorkletNode(ctx, 'pcm-capture');
    node.port.onmessage = (e) => c.push(e.data);
    ctx.createMediaStreamSource(stream).connect(node);
    node.connect(mute);
    stream.getAudioTracks()[0].addEventListener('ended', () => onEnded(who));
    return c;
  });

  return {
    whos: streams.map((s) => s.who),
    stop() {
      chunkers.forEach((c) => c.flush());
      streams.forEach((s) => s.stream.getTracks().forEach((t) => t.stop()));
      ctx.close();
    },
  };
}

// Cuts one source into chunks of speech. A block is speech when it is clearly
// louder than the background noise, which is tracked as the call goes.
function chunker(who, onChunk, onLevel) {
  let blocks = [], pre = [], speechMs = 0, silenceMs = 0, startBlock = 0, seen = 0, floor = 0.004;
  const emit = () => {
    if (blocks.length && speechMs >= MIN_SPEECH_MS) {
      const n = blocks.reduce((s, b) => s + b.length, 0), pcm = new Float32Array(n);
      let o = 0; for (const b of blocks) { pcm.set(b, o); o += b.length; }
      onChunk(who, wav(pcm), Math.round(startBlock * BLOCK_MS));
    }
    blocks = []; speechMs = 0; silenceMs = 0;
  };
  return {
    push(b) {
      const i = seen++;
      let sum = 0; for (let k = 0; k < b.length; k++) sum += b[k] * b[k];
      const rms = Math.sqrt(sum / b.length);
      const speech = rms > Math.max(0.01, floor * 3);
      if (!speech) floor = floor * 0.95 + rms * 0.05; // follow the background noise
      onLevel(who, rms, speech);
      if (!blocks.length) {
        pre.push(b); if (pre.length > PREROLL) pre.shift();
        if (!speech) return;
        startBlock = i - pre.length + 1; blocks = pre; pre = [];
        speechMs = BLOCK_MS; silenceMs = 0;
        return;
      }
      blocks.push(b);
      if (speech) { speechMs += BLOCK_MS; silenceMs = 0; } else silenceMs += BLOCK_MS;
      const ms = blocks.length * BLOCK_MS;
      if ((ms >= MIN_MS && silenceMs >= END_SILENCE_MS) || ms >= MAX_MS) emit();
      else if (silenceMs >= 1500 && speechMs < MIN_SPEECH_MS) { blocks = []; speechMs = 0; silenceMs = 0; } // a cough or a click
    },
    flush: emit,
  };
}

// 16-bit PCM WAV, mono, 16 kHz.
function wav(pcm) {
  const buf = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) { const s = Math.max(-1, Math.min(1, pcm[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return new Blob([buf], { type: 'audio/wav' });
}
