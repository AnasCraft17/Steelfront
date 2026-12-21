Headless logic tests (Node 18+). three-stub/ is a minimal math-accurate stand-in for Three.js used only for these tests.
Setup: copy three-stub to <parent of project>/node_modules/three and add {"type":"module"} package.json in that parent folder.
Run: node tests/t2.js (driving), t4.js (steering/stabilizer), t5.js (armor duels), t6.js (AI, collapse, bridge), smoke.js (all modes via main.js).

Update: world.js now uses gfx.js (instanced cells, procedural textures), which the stub cannot run.
Run t1-t8 against the real three@0.160.0 instead: `npm pack three@0.160.0`, extract it to <parent of project>/node_modules/three.
smoke.js still targets the stub and is superseded by browser testing.
