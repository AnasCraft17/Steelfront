# Composes assets/ui/logo.webp and the launcher icons from a render of the game's tank (tools/render_logo_tank.mjs writes
# <base>_k.png / <base>_w.png on black and white, the alpha comes from their difference). Fonts: Barlow Condensed
# (OFL) from github.com/google/fonts in ./fonts/. Usage: python3 build_logo.py <base>
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import binary_erosion, gaussian_filter, zoom as nzoom
F = 'fonts/'
def tank_rgba(base):
    K = np.asarray(Image.open(base + '_k.png').convert('RGB')).astype(np.float32)
    W = np.asarray(Image.open(base + '_w.png').convert('RGB')).astype(np.float32)
    a = np.clip(1 - (W - K).mean(2) / 255, 0, 1)
    rgb = np.where(a[..., None] > 0.02, K / np.maximum(a[..., None], 0.02), 0)
    ys, xs = np.where(a > 0.05); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgb, a = rgb[y0:y1, x0:x1] / 255, a[y0:y1, x0:x1]
    # tame the game paint for a poster look: green ammo boxes -> dark olive
    gr = (rgb[..., 1] > rgb[..., 0] + 0.12) & (rgb[..., 1] > rgb[..., 2] + 0.12)
    rgb[gr] = rgb[gr].mean(1, keepdims=True) * np.array([0.55, 0.55, 0.42])
    # road wheels are pale grey in the game paint: rubber-dark them so the silhouette reads
    Lw = rgb.mean(2); sat = rgb.max(2) - rgb.min(2); wh = (Lw > 0.62) & (sat < 0.1) & (np.arange(rgb.shape[0])[:, None] > rgb.shape[0] * 0.55)
    rgb[wh] *= 0.42
    # grade: darker, more contrast, cool shadows, warm highlights
    L = rgb.mean(2, keepdims=True)
    rgb = rgb * 0.9 - (rgb - L) * 0.15          # a little less saturation
    rgb = np.clip(rgb, 0, 1) ** 1.25
    rgb = rgb * np.array([1.02, 1.0, 0.92]) + (1 - L) * np.array([-0.01, 0.0, 0.025])
    # light from the right-back: a vertical/horizontal ramp and an orange rim on the silhouette
    h, w = a.shape; xx = np.linspace(0, 1, w)[None, :, None]; yy = np.linspace(0, 1, h)[:, None, None]
    rgb *= 0.7 + 0.5 * xx * (1.2 - yy * 0.8)
    inner = binary_erosion(a > 0.5, iterations=3)
    edge = gaussian_filter(((a > 0.5) & ~inner).astype(np.float32), 1.0) * (a > 0.3)
    up = np.clip(1.2 - yy[..., 0] * 1.4, 0, 1) * np.clip(xx[..., 0] * 1.6 - 0.2, 0, 1)
    rim = (edge * up)[..., None] * np.array([1.0, 0.55, 0.18]) * 1.1
    rgb = np.clip(rgb + rim, 0, 1)
    return np.dstack([rgb, a])

def paste(canvas, rgba, cx, cy, width):
    h, w = rgba.shape[:2]; s = width / w
    im = Image.fromarray((np.clip(rgba, 0, 1) * 255).astype(np.uint8), 'RGBA').resize((int(w * s), int(h * s)), Image.LANCZOS)
    canvas.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2))); return im.size

def text_layer(size, txt, font, grad, stroke, tracking=0):
    f = ImageFont.truetype(F + font, size)
    widths = [f.getbbox(ch)[2] - f.getbbox(ch)[0] for ch in txt]
    tw = int(sum(f.getlength(ch) for ch in txt) + tracking * (len(txt) - 1)) + stroke * 4 + 20
    asc, desc = f.getmetrics(); th = asc + desc + stroke * 4 + 20
    mask = Image.new('L', (tw, th)); d = ImageDraw.Draw(mask); x = stroke * 2 + 10
    for ch in txt: d.text((x, stroke * 2 + 10), ch, font=f, fill=255); x += f.getlength(ch) + tracking
    smask = mask.filter(ImageFilter.MaxFilter(stroke * 2 + 1)) if stroke else mask
    bb = mask.getbbox(); y0, y1 = bb[1], bb[3]
    g = np.zeros((th, tw, 3), np.float32); t = np.clip((np.arange(th) - y0) / max(1, y1 - y0), 0, 1)[:, None]
    for i in range(3): g[..., i] = np.interp(t[:, 0], [p for p, _ in grad], [c[i] for _, c in grad])[:, None]
    # brushed metal: faint horizontal streaks
    g *= (1 + 0.05 * gaussian_filter(np.random.default_rng(3).standard_normal((th, 1)), 0.8))[..., None]
    fill = Image.fromarray((np.clip(g, 0, 1) * 255).astype(np.uint8)).convert('RGBA'); fill.putalpha(mask)
    out = Image.new('RGBA', (tw, th), (0, 0, 0, 0))
    if stroke: ol = Image.new('RGBA', (tw, th), (14, 15, 12, 255)); ol.putalpha(smask); out.alpha_composite(ol)
    out.alpha_composite(fill)
    return out.crop(smask.getbbox())

def make(S, tank, tagline=True, safe=1.0):
    rng = np.random.default_rng(7)
    y = np.linspace(0, 1, S)[:, None]; x = np.linspace(0, 1, S)[None, :]
    hz = 0.535  # horizon
    bg = np.zeros((S, S, 3), np.float32)
    top, mid = np.array([0.05, 0.065, 0.055]), np.array([0.20, 0.13, 0.07])
    t = np.clip(y / hz, 0, 1)[..., None]; bg[:] = top * (1 - t ** 2) + mid * t ** 2
    glow = np.exp(-(((x - 0.62) / 0.42) ** 2 + ((y - hz) / 0.085) ** 2))[..., None] * np.array([1.0, 0.48, 0.16]) * 0.85
    bg += glow
    ground = (y > hz)[..., None]
    gcol = np.array([0.055, 0.05, 0.04]) + np.exp(-((y - hz) / 0.05) ** 2)[..., None] * np.array([0.25, 0.12, 0.04])
    bg = np.where(ground, gcol * (1 - 0.35 * np.clip((y - hz) / 0.5, 0, 1))[..., None] + glow * 0.25, bg)
    # smoke / dust drifting across the horizon
    n = sum(nzoom(rng.standard_normal((S // s + 2, S // s + 2)), s, order=3)[:S, :S] * (s / 64) for s in (128, 64, 32, 16))
    smoke = np.clip(n * 0.9 + 0.25, 0, 1) * np.exp(-((y - (hz - 0.08)) / 0.17) ** 2)
    bg = bg * (1 - smoke[..., None] * 0.55) + smoke[..., None] * np.array([0.35, 0.24, 0.16]) * 0.55
    img = Image.fromarray((np.clip(bg, 0, 1) * 255).astype(np.uint8)).convert('RGBA')
    k = S / 1024 * safe; ox = S / 2; oy = S / 2 - (1 - safe) * 0  # content centre
    # gunner-sight reticle behind the tank (thin red, low opacity)
    ret = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(ret)
    rc, rcy, R = ox, S / 2 + (365 - 512) * k, 270 * k; red = (255, 52, 30)
    d.ellipse([rc - R, rcy - R, rc + R, rcy + R], outline=red + (90,), width=max(1, int(3 * k)))
    for sg in (-1, 1):
        d.line([rc + sg * R * 1.18, rcy, rc + sg * R * 0.5, rcy], fill=red + (120,), width=max(2, int(7 * k)))
        for m in range(1, 6): xx_ = rc + sg * (R * 0.12 + m * R * 0.07); d.line([xx_, rcy - (10 if m % 5 == 0 else 5) * k, xx_, rcy], fill=red + (110,), width=max(1, int(2 * k)))
    d.line([rc, rcy + R * 0.5, rc, rcy + R * 1.05], fill=red + (120,), width=max(2, int(7 * k)))
    img.alpha_composite(ret)
    # contact shadow and the tank
    sh = Image.new('L', (S, S)); ds = ImageDraw.Draw(sh); cy_t = S / 2 + (415 - 512) * k
    ds.ellipse([ox - 400 * k, cy_t + 120 * k, ox + 420 * k, cy_t + 190 * k], fill=170)
    sh = sh.filter(ImageFilter.GaussianBlur(26 * k)); img.alpha_composite(Image.new('RGBA', (S, S), (0, 0, 0, 255)), (0, 0)) if False else None
    shadow = Image.new('RGBA', (S, S), (5, 4, 3, 0)); shadow.putalpha(sh); img.alpha_composite(shadow)
    paste(img, tank, ox, cy_t, 840 * k)
    # title
    steel = text_layer(int(250 * k), 'STEEL', 'BarlowCondensed-Black.ttf', [(0, (0.97, 0.97, 0.95)), (0.55, (0.70, 0.72, 0.70)), (0.56, (0.52, 0.54, 0.52)), (1, (0.80, 0.81, 0.78))], max(2, int(7 * k)), tracking=int(6 * k))
    front = text_layer(int(250 * k), 'FRONT', 'BarlowCondensed-Black.ttf', [(0, (1.0, 0.82, 0.36)), (0.55, (0.98, 0.58, 0.14)), (0.56, (0.84, 0.42, 0.08)), (1, (0.95, 0.55, 0.15))], max(2, int(7 * k)), tracking=int(6 * k))
    gap = int(14 * k); tw = steel.width + gap + front.width
    if tw > 940 * k:  # fit
        sc = 940 * k / tw; steel = steel.resize((int(steel.width * sc), int(steel.height * sc)), Image.LANCZOS); front = front.resize((int(front.width * sc), int(front.height * sc)), Image.LANCZOS); tw = steel.width + gap + front.width
    ty = int(S / 2 + (672 - 512) * k)
    # drop shadow under the title
    sha = Image.new('RGBA', (S, S), (0, 0, 0, 0)); 
    for lay, xo in ((steel, 0), (front, steel.width + gap)):
        m = Image.new('RGBA', lay.size, (0, 0, 0, 200)); m.putalpha(lay.getchannel('A').point(lambda v: int(v * 0.8))); sha.alpha_composite(m, (int(ox - tw / 2 + xo), ty + int(10 * k)))
    img.alpha_composite(sha.filter(ImageFilter.GaussianBlur(10 * k)))
    img.alpha_composite(steel, (int(ox - tw / 2), ty)); img.alpha_composite(front, (int(ox - tw / 2 + steel.width + gap), ty))
    yb = ty + max(steel.height, front.height) + int(18 * k)
    if tagline:
        f = ImageFont.truetype(F + 'BarlowCondensed-SemiBold.ttf', int(44 * k)); txt = 'RANCANG  ·  TEMBUS  ·  TAKLUKKAN'
        d = ImageDraw.Draw(img); w_ = d.textlength(txt, font=f) + 8 * k * len(txt)
        x = ox - w_ / 2 + 40 * k
        # Indonesian flag stripe in front of the tagline
        d.rectangle([x - 70 * k, yb + 10 * k, x - 30 * k, yb + 24 * k], fill=(214, 40, 40)); d.rectangle([x - 70 * k, yb + 24 * k, x - 30 * k, yb + 38 * k], fill=(238, 238, 232))
        for ch in txt: d.text((x, yb), ch, font=f, fill=(206, 208, 196)); x += d.textlength(ch, font=f) + 8 * k
    # vignette + grain
    a = np.asarray(img).astype(np.float32)
    X, Y = np.meshgrid(np.linspace(0, 1, S), np.linspace(0, 1, S))
    v = 1 - 0.5 * np.clip(np.hypot(X - 0.5, Y - 0.5) / 0.72, 0, 1) ** 2.2
    a[..., :3] *= v[..., None]; a[..., :3] += rng.normal(0, 2.2, a[..., :3].shape)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGB')

tank = tank_rgba(sys.argv[1])
make(1024, tank, tagline=False).save('logo_1024.png') # the slogan is text in index.html (#bootTag), in the player's language
make(1024, tank, tagline=False, safe=0.66).save('icon_1024.png')
make(1024, tank, tagline=False, safe=0.5).save('icon_fg_1024.png')
