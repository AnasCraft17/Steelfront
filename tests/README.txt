Headless logic tests (Node 18+). three-stub/ is a minimal math-accurate stand-in for Three.js used only for these tests.
Setup: copy three-stub to <parent of project>/node_modules/three and add {"type":"module"} package.json in that parent folder.
Run: node tests/t2.js (driving), t4.js (steering/stabilizer), t5.js (armor duels), t6.js (AI, collapse, bridge), smoke.js (all modes via main.js).
