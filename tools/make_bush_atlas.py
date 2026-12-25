#!/usr/bin/env python3
"""Bakes assets/tex/bush.webp (leaf sprays for the bush camouflage) from CC0 photo leaves of ambientCG.
Usage: make_bush_atlas.py <LeafSet024 dir> <LeafSet019 dir> <out.webp>   (the unpacked 1K-JPG downloads)
2x2 cells, each a cut spray from its base (left edge) to its tip (right): 0 beech, 1 beech (thinner, some dry leaves),
2 conifer, 3 conifer (thinner). The square in the very middle is bark for the stems."""
import sys, glob, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
SS = 2; C = 512 * SS; MID = 256 * SS

def pieces(d, turn):
    col = Image.open(glob.glob(d + '/*_Color.jpg')[0]).convert('RGB'); a = Image.open(glob.glob(d + '/*_Opacity.jpg')[0]).convert('L')
    m = np.array(a) > 110; lab, n = ndimage.label(m); out = []
    for i, s in enumerate(ndimage.find_objects(lab)):
        if (lab[s] == i + 1).sum() < 4000: continue
        box = (s[1].start, s[0].start, s[1].stop, s[0].stop); al = Image.fromarray((np.where(lab[s] == i + 1, np.array(a.crop(box)), 0)).astype('uint8')).filter(ImageFilter.MinFilter(3))
        im = col.crop(box); im.putalpha(al); out.append(im.rotate(turn, expand=True))   # base at the left, tip at the right
    return out

def tint(im, sat, val, warm):
    x = np.asarray(im).astype(float); rgb = x[..., :3]; g = rgb @ [.3, .59, .11]
    rgb = (g[..., None] + (rgb - g[..., None]) * sat) * val * np.array([1 + warm, 1, 1 - warm]); x[..., :3] = np.clip(rgb, 0, 255); return Image.fromarray(x.astype('uint8'), 'RGBA')

def put(cv, im, x, y, ang, L, squash=1.0):
    """im with its base (middle of the left edge) at x, y, pointing along ang (up = -), L long; squash: seen more from its edge"""
    h = max(2, int(im.height * L / im.width * squash)); s = im.resize((max(2, int(L)), h), Image.LANCZOS); pad = Image.new('RGBA', (2 * s.width, max(h, 2)), (0, 0, 0, 0)); pad.paste(s, (s.width, 0))
    r = pad.rotate(-math.degrees(ang), expand=True, resample=Image.BICUBIC); paste(cv, r, int(x - r.width / 2), int(y - r.height / 2))

def paste(cv, r, x, y):
    x0, y0 = max(0, -x), max(0, -y); r = r.crop((x0, y0, min(r.width, cv.width - x), min(r.height, cv.height - y)))
    if r.width > 0 and r.height > 0: cv.alpha_composite(r, (x + x0, y + y0))

def shade(cv, k):
    """what lies on top darkens what is below it"""
    a = cv.getchannel('A').filter(ImageFilter.GaussianBlur(5 * SS)); x = np.asarray(cv).astype(float); x[..., :3] *= (1 - k * np.asarray(a)[..., None] / 255.); return Image.fromarray(x.astype('uint8'), 'RGBA')

def beech(leaves, rnd, dens, dry):
    cv = Image.new('RGBA', (C, C), (0, 0, 0, 0)); twigs = []
    def twig(x, y, a, L, w, lev):
        pts = [(x, y)]; n = 10; bend = rnd.uniform(-.05, .05)
        for i in range(n): a += bend + rnd.uniform(-.09, .09); a *= .97 if lev == 0 else 1; x += math.cos(a) * L / n; y += math.sin(a) * L / n; pts.append((x, y))
        twigs.append((pts, w, lev))
        if lev < 2:
            m = (7 if lev == 0 else 3)
            for i in range(m):
                k = 1 + int((i + .6) / m * (n - 1)); s = 1 if i % 2 else -1; p, q = pts[k - 1], pts[k]; b = math.atan2(q[1] - p[1], q[0] - p[0])
                twig(*pts[k], b + s * rnd.uniform(.5, .95), L * (rnd.uniform(.34, .5) * (1 - .45 * k / n) if lev == 0 else rnd.uniform(.4, .55)), w * .55, lev + 1)
    twig(0, MID, 0, C * .74, 9 * SS, 0); d = ImageDraw.Draw(cv)
    for layer in range(3):
        if layer: cv = shade(cv, .34); d = ImageDraw.Draw(cv)
        for pts, w, lev in twigs:
            if layer == 1:
                for i in range(len(pts) - 1): d.line([pts[i], pts[i + 1]], fill=(74 + 8 * lev, 60 + 6 * lev, 44, 255), width=max(2, int(w * (1 - .7 * i / len(pts)))))
            for i in range(2 if lev == 0 else 1, len(pts)):
                if rnd.random() > dens: continue
                p, q = pts[i - 1], pts[i]; b = math.atan2(q[1] - p[1], q[0] - p[0]); s = 1 if (i + layer) % 2 else -1; tip = i == len(pts) - 1
                im = rnd.choice(leaves); isdry = rnd.random() < dry
                im = tint(im, .5, rnd.uniform(.5, .75), .27) if isdry else tint(im, rnd.uniform(.5, .72), rnd.uniform(.5, .86) * (.8 + .1 * layer), rnd.uniform(0, .1))
                put(cv, im, q[0], q[1], b + (rnd.uniform(-.2, .2) if tip else s * rnd.uniform(.4, 1.15)), C * rnd.uniform(.062, .105), rnd.uniform(.4, 1))
    return cv

def conifer(tw, rnd, n):
    cv = Image.new('RGBA', (C, C), (0, 0, 0, 0)); L = C * .9
    for layer in range(2):
        if layer: cv = shade(cv, .4)
        for i in range(n):
            t = .1 + .82 * (i + rnd.random() * .6) / n; s = 1 if (i + layer) % 2 else -1
            put(cv, tint(rnd.choice(tw), rnd.uniform(.45, .65), rnd.uniform(.6, .9), rnd.uniform(.02, .12)), L * t * .92, MID + rnd.uniform(-6, 6) * SS, s * rnd.uniform(.45, .8), C * (.40 * (1 - t) + .12) * rnd.uniform(.8, 1.1), .62)
        ImageDraw.Draw(cv).line([(0, MID), (L * .5, MID + 4 * SS), (L * .9, MID)], fill=(78, 62, 46, 255), width=5 * SS)
        put(cv, tint(tw[0], .5, .8, .06), L * .8, MID, 0, C * .17, .7)
    return cv

def clean(at, cut=90):
    """premultiplied picture -> colour carried on under the clear parts (no dark or light fringes in the small mip levels), alpha"""
    x = np.asarray(at).astype(float); a = x[..., 3]; rgb = np.where(a[..., None] > 8, x[..., :3] * 255 / np.maximum(a, 1)[..., None], 0)
    idx = ndimage.distance_transform_edt(a < cut, return_distances=False, return_indices=True); near = rgb[idx[0], idx[1]]; near = np.stack([ndimage.gaussian_filter(near[..., k], 3) for k in range(3)], -1)
    return np.where(a[..., None] < cut, near, rgb), a

def small(c, size):
    x = np.asarray(c).astype(float); x[..., :3] *= x[..., 3:] / 255; return Image.fromarray(x.astype('uint8'), 'RGBA').resize(size, Image.BOX)

def main():
    rnd = random.Random(11); leaves = pieces(sys.argv[1], -90); tw = pieces(sys.argv[2], 0); tw = [t.transpose(Image.FLIP_LEFT_RIGHT) for t in tw if t.width > 200]
    cells = [beech(leaves, rnd, .95, .02), beech(leaves, rnd, .62, .12), conifer(tw, rnd, 13), conifer(tw, rnd, 9)]
    at = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    for i, c in enumerate(cells):
        at.paste(small(c, (512, 512)), (i % 2 * 512, i // 2 * 512))
    rgb, a = clean(at)
    yy, xx = np.mgrid[0:44, 0:44]; n = np.random.default_rng(3).normal(0, 1, (44, 44)); n = ndimage.gaussian_filter(n, (.6, 4)) * 4
    rgb[490:534, 490:534] = np.array([84, 70, 54]) * (1 + .25 * np.clip(n, -1.6, 1.6))[..., None]; a[490:534, 490:534] = 255
    Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a]).astype('uint8'), 'RGBA').save(sys.argv[3], quality=84, method=6, exact=True)
if __name__ == "__main__": main()
