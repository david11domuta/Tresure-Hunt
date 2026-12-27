// Emergency-alert style tone (853 Hz + 960 Hz, the standard wireless alert attention signal),
// synthesized with WebAudio so there is no audio file to load. Must be started from a user gesture.

let ctx = null;
let master = null;
let timer = null;
let running = false;

const PATTERN = [
  // [durationSec, on]
  [2.0, true],
  [0.5, false],
  [1.0, true],
  [0.5, false],
  [1.0, true],
  [0.5, false],
];

function beep(start, dur) {
  [853, 960].forEach((freq) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(0.35, start + 0.02);
    g.gain.setValueAtTime(0.35, start + dur - 0.03);
    g.gain.linearRampToValueAtTime(0, start + dur);
    osc.connect(g).connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  });
}

function scheduleCycle() {
  if (!running) return;
  let t = ctx.currentTime + 0.05;
  let total = 0;
  PATTERN.forEach(([dur, on]) => {
    if (on) beep(t, dur);
    t += dur;
    total += dur;
  });
  if (navigator.vibrate) navigator.vibrate([2000, 500, 1000, 500, 1000]);
  timer = setTimeout(scheduleCycle, total * 1000);
}

export async function startAlarm() {
  if (running) return;
  // iOS 16.4+: play even when the ringer switch is on silent.
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch {
    /* not supported */
  }
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') await ctx.resume();
  running = true;
  scheduleCycle();
}

export function stopAlarm() {
  running = false;
  clearTimeout(timer);
  timer = null;
  if (navigator.vibrate) navigator.vibrate(0);
  if (ctx) {
    // Cut any oscillators already scheduled.
    master.disconnect();
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
  }
}

export const isAlarmRunning = () => running;
