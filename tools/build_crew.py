# The crew's soldier: MakeHuman's base mesh and rig (CC0 1.0, https://github.com/makehumancommunity/makehuman, folder makehuman/data) dressed by these
# scripts (no other source): uniform cut and draped by cloth simulation, helmets, caps, webbing, vest; colour, relief and gloss baked on one sheet.
# Needs a Python with Blender as a module (bpy), numpy, scipy, Pillow. About ten minutes.
# Usage: bpyenv/bin/python -I tools/build_crew.py <makehuman/data dir> assets/models [work dir]     (sheet size: RES=2048)
# Writes crew.glb, crew_c.webp (colour), crew_n.webp (relief), crew_r.webp (gloss). The steps are in tools/crew/: sim (cloth), bake, export; look = pictures.
import os, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); data, out = map(os.path.abspath, sys.argv[1:3]); W = os.path.abspath(sys.argv[3]) if len(sys.argv) > 3 else tempfile.mkdtemp(prefix='crew')
os.makedirs(W, exist_ok=True)
for f in os.listdir(HERE + '/crew'):
    if f.endswith('.py'): shutil.copy(HERE + '/crew/' + f, W)
def step(f, *a): print('-', f, *a, flush=True); subprocess.run([sys.executable, '-I', f, *a], cwd=W, check=True, env={'RES': '2048', **os.environ})
step('sim.py', data, 'x.glb', 'tunic'); step('sim.py', data, 'x.glb', 'trous'); step('bake.py', data, 'x.glb'); step('export.py', W, out)
