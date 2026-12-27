// A dead crew member is silent at once: the line he is speaking stops, his waiting lines are dropped, the others go on. Run: node tests/t37_voice.mjs
import './harness.js'; const { Audio, VOICE } = await import('../js/audio.js'); const { S } = await import('../js/config.js'); S.voice = 1;
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const par = () => ({ value: 1, cancelScheduledValues() {}, setTargetAtTime(v) { this.value = v; }, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v) { this.value = v; } });
const mk = () => { const a = Object.create(Audio.prototype), said = []; let now = 100; Object.assign(a, { ready: true, buf: new Proxy({}, { get: () => ({ duration: 2 }) }), mood: 't', voiceBus: { gain: par() }, duck: { gain: par() }, musicDuck: { gain: par() }, master: {}, said,
    ctx: { get currentTime() { return now; }, createBufferSource: () => ({ connect() {}, start() {}, stop(t) { this.stopped = t; } }), createGain: () => ({ gain: par(), connect() {} }) } }); a.at = t => { now = t; }; return a; };
{ const a = mk(); ok(a.voice('clk3') && a.vState.end > 101, 'the commander speaks'); const s = a.vState.cur.s; a.voice('enemy'); a.vState.q.push({ k: 'trackL', t: 100 }, { k: 'dir_l', t: 100 }); a.at(100.5); a.silence('C');
  ok(s.stopped <= 100.7, 'his line stops in the middle'); ok(a.vState.q.length === 1 && a.vState.q[0].k === 'trackL', "his waiting lines are dropped, the driver's stays"); ok(a.duck.gain.value === 1, 'the battle is loud again'); a.mute = k => k === 'clk3' || k === 'kill';
  a.at(110); ok(a.voice('kill') === false, 'he starts nothing new'); ok(a.voice('d_commander') === true, 'the gunner reports him'); }
{ const a = mk(); a.voiceSeq(['clk2', 'rng_800']); a.silence('C'); ok(!a.vState.seq, 'the rest of his report is dropped'); }
{ const a = mk(); a.voice('trackL'); const s = a.vState.cur.s; a.silence('C'); ok(s.stopped === undefined, "the driver's line goes on"); }
{ const src = (await import('node:fs')).readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'); ok(/audio\.mute = k => this\.deadVoice\(k\)/.test(src) && VOICE.d_commander, 'wired into the game'); }
