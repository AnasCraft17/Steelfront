#!/usr/bin/env python3
"""Bakes the tree textures from CC0 photos of ambientCG.
  make_tree_atlas.py near <LeafSet024> <LeafSet019> <Bark004> <Bark002> assets/tex/tree.webp      (the unpacked 1K-JPG downloads)
  make_tree_atlas.py far <folder with v0_0.png .. v3_1.png from tools/bake_trees.mjs> assets/tex/tree_far.webp
tree.webp, 2x2 cells of 512: 0 and 1 leafy branch, 2 conifer bough (base at the left edge, tip at the right), 3: bark of the
conifer (top left quarter), bark of the broadleaf tree (top right), small conifer bough (lower half).
tree_far.webp: 4 trees (columns: conifer 0, 1, broadleaf 0, 1) seen from 2 sides (rows), 256 x 512 each;
tree_far6.webp (map 'danau'): two tall pines more."""
import sys, glob, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from make_bush_atlas import pieces, tint, put, shade, beech, conifer, clean, small, C, MID, SS

def branch(sprays, rnd, n):
    """a leafy branch: sprays on a forking bough"""
    cv = Image.new('RGBA', (C, C), (0, 0, 0, 0)); L = C * .66
    for layer in range(3):
        if layer: cv = shade(cv, .38)
        if layer == 1: ImageDraw.Draw(cv).line([(0, MID), (L * .5, MID + 5 * SS), (L, MID - 3 * SS)], fill=(70, 58, 44, 255), width=6 * SS)
        for i in range(n):
            t = (i + rnd.random()) / n; s = 1 if (i + layer) % 2 else -1; w = .5 + .5 * math.sin(math.pi * min(1, t * 1.1 + .1))
            put(cv, tint(rnd.choice(sprays), rnd.uniform(.85, 1.05), rnd.uniform(.72, 1.0) * (.85 + .1 * layer), rnd.uniform(-.02, .06)), L * (.06 + t * .94), MID + rnd.uniform(-8, 8) * SS, s * rnd.uniform(.25, 1.25) * (1 - .45 * t), C * rnd.uniform(.3, .42) * w, rnd.uniform(.7, 1))
    return cv

def bough(sprigs, rnd, n, hang):
    cv = Image.new('RGBA', (C, C), (0, 0, 0, 0)); L = C * .84
    for layer in range(3):
        if layer: cv = shade(cv, .42)
        for i in range(n):
            t = .02 + .96 * (i + rnd.random() * .7) / n; s = 1 if (i + layer) % 2 else -1
            put(cv, tint(rnd.choice(sprigs), rnd.uniform(.8, 1), rnd.uniform(.7, 1.0) * (.8 + .1 * layer), rnd.uniform(0, .07)), L * t, MID, s * rnd.uniform(.6, 1.0) * (1 - .35 * t), C * (.44 * (1 - t) ** .8 + .13) * rnd.uniform(.8, 1.1), hang)
        put(cv, tint(sprigs[0], .9, .9, .05), L * .84, MID, 0, C * .2, .8)
    ImageDraw.Draw(cv).line([(0, MID), (L * .6, MID)], fill=(66, 52, 40, 255), width=4 * SS); return cv

def save(rgb, a, out, q): Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.clip(a, 0, 255)]).astype('uint8'), 'RGBA').save(out, quality=q, method=6, exact=True); print(out)

def near(leaf, tw, bc, bl, out):
    rnd = random.Random(5); leaves = pieces(leaf, -90); twigs = [t.transpose(Image.FLIP_LEFT_RIGHT) for t in pieces(tw, 0) if t.width > 200]
    sp = [beech(leaves, rnd, .95, .01), beech(leaves, rnd, .8, .03), beech(leaves, rnd, .9, 0)]; sg = [conifer(twigs, rnd, 11), conifer(twigs, rnd, 9)]
    at = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)); at.paste(small(branch(sp, rnd, 9), (512, 512)), (0, 0)); at.paste(small(branch(sp, rnd, 7), (512, 512)), (512, 0))
    at.paste(small(bough(sg, rnd, 17, .8), (512, 512)), (0, 512)); at.paste(small(bough(sg, rnd, 13, .8), (512, 256)), (512, 768))
    rgb, a = clean(at, 60); a = np.minimum(255, a * 1.5)
    for d, x, val, warm in ((bc, 512, .62, .06), (bl, 768, .62, .02)):
        b = Image.open(glob.glob(d + '/*_Color.jpg')[0]).convert('RGBA').resize((256, 256), Image.LANCZOS); rgb[512:768, x:x + 256] = np.asarray(tint(b, .6, val, warm))[..., :3]; a[512:768, x:x + 256] = 255
    save(rgb, a, out, 84)

def far(d, out):
    n = len(glob.glob(d + '/v*_0.png')); at = Image.new('RGBA', (n * 256, 1024), (0, 0, 0, 0))
    for v in range(n):
        for s in range(2): at.paste(small(Image.open('%s/v%d_%d.png' % (d, v, s)).convert('RGBA'), (256, 512)), (v * 256, s * 512))
    rgb, a = clean(at, 205); save(rgb, a * 1.25, out, 86) # the soft rim takes the colour of the solid part (it was a pale outline)

near(*sys.argv[2:]) if sys.argv[1] == 'near' else far(*sys.argv[2:])
