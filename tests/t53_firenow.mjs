// "Fire now!": the recordings exist, the shot itself breaks it off, a dead commander stays silent; and every tank can lay its gun on a
// target on level ground straight ahead (the T-72's was held 3 degrees up by its driver's hatch). Run: node tests/t53_firenow.mjs
import fs from 'node:fs'; import { setup } from './harness.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const { game } = await setup(), B = await import('../js/builder.js'), { Tank } = await import('../js/tank.js'), { Audio, MOODS, VOICE, VROLE } = await import('../js/audio.js'), { S } = await import('../js/config.js'); S.voice = 1;
for (const m of 'ctp') for (let i = 1; i <= MOODS[m].now; i++) ok(fs.existsSync(new URL(`../assets/audio/crew/${m}_now_${i}.ogg`, import.meta.url)), `recording ${m}_now_${i}`);
ok(VOICE.now && VROLE.now === 'C', 'the commander says it');
const par = () => ({ value: 1, cancelScheduledValues() {}, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }), a = Object.create(Audio.prototype); let now = 100;
Object.assign(a, { ready: true, buf: new Proxy({}, { get: () => ({ duration: 2, getChannelData: () => new Float32Array(8) }) }), mood: 't', voiceBus: { gain: par() }, duck: { gain: par() }, musicDuck: { gain: par() }, master: {}, ctx: { get currentTime() { return now; }, createBufferSource: () => ({ playbackRate: par(), connect() {}, start() {}, stop() {} }), createGain: () => ({ gain: par(), connect() {} }) } });
a.voice('dir_l'); now += 0.3; a.voice('now'); ok(a.vState.kind === 'now', 'it breaks into a laying call'); now += 0.3; a.voice('fire'); ok(a.vState.kind === 'fire', 'and the shot breaks it off');
now += 9; a.mute = k => VROLE[k] === 'C'; ok(a.voice('now') === false, 'a dead commander says nothing');
for (const id of Object.keys(B.PRESETS)) { if (B.LORRIES.includes(id)) continue; const t = new Tank(game, B.builderModel(B.sanitizeBP(B.newBlueprint(id))), { team: 0, x: 0, z: 0, yaw: 0, load: { APFSDS: 9, HE: 9 } }); if (t.sp) t.deploy = 1; if (t.bed) t.fold = 1; const d = t.depressionAt(t.M.yaw0 || 0) * 57.3; /* (yaw0: the gun of the Sd.Kfz. 9 points to the rear, its cab is higher than the barrel; the 149/40 starts at 0 degrees) */ ok(t.M.noGun || t.M.mgun || d < -1.5 || t.M.howitzer && t.M.elev[0] === 0 && d < 1, `${id} dips to ${d.toFixed(1)} degrees`); }
