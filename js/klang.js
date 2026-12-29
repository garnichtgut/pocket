// Töne über Web Audio. Browser erlauben Ton erst nach einem Tippen, daher entsperre().
let ctx = null;

export function entsperre() {
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio) return null;
  // iPhone: auch bei Stummschalter hörbar, wo der Browser das unterstützt.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* nur Komfort */ }
  ctx ??= new Audio();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}

// Kurzer Klick zum Einzählen.
export function klick(betont) {
  const audio = entsperre();
  if (!audio) return;
  const t = audio.currentTime + 0.02;
  const osc = new OscillatorNode(audio, { frequency: betont ? 1760 : 1175 });
  const gain = new GainNode(audio, { gain: 0 });
  gain.gain.setValueAtTime(0.4, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + 0.06);
}

// Weicher Zweiklang, wenn der Countdown abgelaufen ist.
export function signalton() {
  const audio = entsperre();
  if (!audio) return;
  const t0 = audio.currentTime + 0.05;
  for (const [frequenz, versatz] of [[659.25, 0], [880, 0.22]]) {
    for (const [oberton, laut] of [[1, 0.3], [2, 0.06]]) {
      const osc = new OscillatorNode(audio, { frequency: frequenz * oberton });
      const gain = new GainNode(audio, { gain: 0 });
      const t = t0 + versatz;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(laut, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 1.9);
    }
  }
}
