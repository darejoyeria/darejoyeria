"""Animación vertical 1080x1920: tres huevos que se rompen y revelan el juego de corazón."""
import math, random, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

OUT = sys.argv[1]
SRC = sys.argv[2]          # carpeta con las fotos recortadas
LOGO = sys.argv[3]
W, H, FPS = 1080, 1920, 30
SEG = 4.0                  # segundos por huevo
FINAL = 3.4
DUR = SEG * 3 + FINAL
N = int(DUR * FPS)
random.seed(7)

def ease_out(x): x = min(max(x, 0), 1); return 1 - (1 - x) ** 3
def ease_in_out(x): x = min(max(x, 0), 1); return x * x * (3 - 2 * x)
def back_out(x, s=1.4):
    x = min(max(x, 0), 1) - 1
    return x * x * ((s + 1) * x + s) + 1
def clamp01(x): return min(max(x, 0.0), 1.0)

# ---------- fondo ----------
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
top = np.array([251, 246, 238], np.float32); bot = np.array([234, 221, 203], np.float32)
g = (yy / H)[..., None]
bg = top * (1 - g) + bot * g
d = np.sqrt(((xx - W / 2) / W) ** 2 + ((yy - H * 0.45) / H) ** 2)
bg *= (1 - 0.22 * np.clip(d - 0.15, 0, 1))[..., None]
# superficie de mármol suave en la parte baja
noise = Image.effect_noise((W // 8, H // 8), 40).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(12))
nz = (np.asarray(noise, np.float32) - 128) / 128
surf = np.clip((yy - H * 0.66) / 60, 0, 1)
bg += (surf * nz * 6)[..., None]
bg -= (surf * 6)[..., None]
BG = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8), "RGB")

# ---------- huevo ----------
EW, EH = 500, 640
def egg_sprite():
    S = 2
    w, h = EW * S, EH * S
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    ny = (y - h / 2) / (h / 2)                 # -1 arriba, 1 abajo
    half = np.sqrt(np.clip(1 - ny ** 2, 0, 1)) * (1 + 0.13 * ny) / 1.13
    nx = (x - w / 2) / (w / 2)
    inside = np.abs(nx) <= half
    # normal aproximada para sombreado
    nxn = np.where(half > 0, nx / np.maximum(half, 1e-3), 0)
    nz_ = np.sqrt(np.clip(1 - nxn ** 2, 0, 1)) * np.sqrt(np.clip(1 - ny ** 2, 0, 1))
    L = np.array([-0.45, -0.55, 0.70]); L /= np.linalg.norm(L)
    lam = np.clip(nxn * L[0] + ny * L[1] + nz_ * L[2], 0, 1)
    base = np.array([250, 238, 220], np.float32)
    col = base * (0.62 + 0.42 * lam[..., None])
    spec = np.clip((lam - 0.9) / 0.1, 0, 1) ** 2 * 40
    col += spec[..., None]
    a = inside.astype(np.float32) * 255
    rgba = np.dstack([np.clip(col, 0, 255), a]).astype(np.uint8)
    im = Image.fromarray(rgba, "RGBA").resize((EW, EH), Image.LANCZOS)
    return im
EGG = egg_sprite()

# línea de grieta en zigzag (coordenadas del sprite)
CY = EH * 0.46
pts = [(-10, CY)]
for i in range(1, 9):
    pts.append((EW * i / 9, CY + (26 if i % 2 else -22) + random.uniform(-6, 6)))
pts.append((EW + 10, CY))
def half_masks():
    mt = Image.new("L", (EW, EH), 0); dt = ImageDraw.Draw(mt)
    dt.polygon([(-10, -10)] + pts + [(EW + 10, -10)], fill=255)
    mb = ImageChops.invert(mt)
    return mt, mb
MT, MB = half_masks()
def masked(img, m):
    o = img.copy(); o.putalpha(ImageChops.multiply(img.getchannel("A"), m)); return o
TOPH, BOTH = masked(EGG, MT), masked(EGG, MB)

def shadow(w, h, alpha):
    s = Image.new("L", (w + 80, h + 80), 0)
    ImageDraw.Draw(s).ellipse((40, 40, 40 + w, 40 + h), fill=int(alpha))
    return s.filter(ImageFilter.GaussianBlur(18))

# ---------- tarjetas de joyas ----------
def card(path, maxw, maxh):
    im = Image.open(path).convert("RGB")
    im.thumbnail((maxw, maxh), Image.LANCZOS)
    r = 46; b = 6
    cw, ch = im.width + 2 * b, im.height + 2 * b
    out = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    gold = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    gd = ImageDraw.Draw(gold)
    for i in range(ch):   # borde dorado con degradado
        t = i / ch
        c = (int(214 + 30 * math.sin(t * 6)), int(176 + 24 * math.sin(t * 6)), int(102 + 20 * math.sin(t * 6)), 255)
        gd.line([(0, i), (cw, i)], fill=c)
    m = Image.new("L", (cw, ch), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, cw - 1, ch - 1), r, fill=255)
    out.paste(gold, (0, 0), m)
    mi = Image.new("L", im.size, 0); ImageDraw.Draw(mi).rounded_rectangle((0, 0, im.width - 1, im.height - 1), r - b, fill=255)
    out.paste(im, (b, b), mi)
    return out
CARDS = [card(f"{SRC}/collar-corazon.jpg", 860, 960),
         card(f"{SRC}/aretes-corazon.jpg", 860, 860),
         card(f"{SRC}/pulsera-corazon.jpg", 900, 640)]

def card_shadow(c):
    s = Image.new("RGBA", (c.width + 120, c.height + 120), (0, 0, 0, 0))
    m = Image.new("L", s.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((60, 75, 60 + c.width, 75 + c.height), 46, fill=90)
    m = m.filter(ImageFilter.GaussianBlur(28))
    s.putalpha(m)
    return s
SHADOWS = [card_shadow(c) for c in CARDS]

logo = Image.open(LOGO).convert("RGBA")
logo.thumbnail((330, 330), Image.LANCZOS)

# ---------- brillos ----------
def star(size, alpha):
    s = Image.new("RGBA", (size * 2 + 1, size * 2 + 1), (0, 0, 0, 0))
    d = ImageDraw.Draw(s); c = size; k = max(1, size // 6)
    col = (255, 247, 220, int(alpha))
    d.polygon([(c, 0), (c + k, c - k), (2 * c, c), (c + k, c + k), (c, 2 * c), (c - k, c + k), (0, c), (c - k, c - k)], fill=col)
    return s.filter(ImageFilter.GaussianBlur(0.6))
SPARK = [(random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(0, 6.28), random.randint(10, 26)) for _ in range(26)]

def glow(radius, alpha):
    size = int(radius * 2)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    r = np.sqrt((x - radius) ** 2 + (y - radius) ** 2) / radius
    a = np.clip(1 - r, 0, 1) ** 2 * alpha
    arr = np.zeros((size, size, 4), np.uint8)
    arr[..., 0] = 255; arr[..., 1] = 214; arr[..., 2] = 140; arr[..., 3] = a.astype(np.uint8)
    return Image.fromarray(arr, "RGBA")

def paste_rot(base, spr, cx, cy, ang=0, scale=1.0, alpha=1.0):
    if alpha <= 0.003: return
    s = spr
    if scale != 1.0:
        s = s.resize((max(1, int(s.width * scale)), max(1, int(s.height * scale))), Image.BICUBIC)
    if ang: s = s.rotate(ang, Image.BICUBIC, expand=True)
    if alpha < 1:
        s = s.copy(); s.putalpha(s.getchannel("A").point(lambda v: int(v * alpha)))
    base.alpha_composite(s, (int(cx - s.width / 2), int(cy - s.height / 2)))

def sparkles(base, cx, cy, rx, ry, t, strength):
    if strength <= 0: return
    for (ux, uy, ph, sz) in SPARK:
        a = (0.5 + 0.5 * math.sin(t * 5 + ph)) * strength
        if a < 0.08: continue
        paste_rot(base, star(sz, 255 * a), cx + ux * rx, cy + uy * ry)

EGG_X, EGG_Y = W / 2, H * 0.52
CRACK_T, SPLIT_T = 1.0, 1.4

def frame(fi):
    t = fi / FPS
    im = BG.copy().convert("RGBA")
    if t < SEG * 3:
        k = int(t // SEG); lt = t - k * SEG
        # huevo entrando
        a_in = ease_out(lt / 0.5)
        bob = math.sin(lt * 2.2) * 6
        wob = 0.0
        if 0.6 < lt < SPLIT_T:
            wob = math.sin((lt - 0.6) * 28) * 4 * (lt - 0.6) / (SPLIT_T - 0.6)
        ey = EGG_Y + (1 - a_in) * 60 + bob
        # sombra del huevo
        sa = 70 * a_in * (1 - clamp01((lt - SPLIT_T) / 0.6))
        if sa > 1:
            sh = shadow(400, 60, sa)
            sl = Image.new("RGBA", sh.size, (90, 60, 30, 0)); sl.putalpha(sh)
            im.alpha_composite(sl, (int(EGG_X - 240), int(EGG_Y + EH / 2 - 75)))
        if lt < SPLIT_T:
            e = EGG.copy()
            if lt > CRACK_T:   # grieta creciendo
                p = (lt - CRACK_T) / (SPLIT_T - CRACK_T)
                n = max(2, int(len(pts) * p) + 1)
                dd = ImageDraw.Draw(e)
                dd.line(pts[:n], fill=(120, 100, 80, 255), width=4)
                e.putalpha(ImageChops.multiply(EGG.getchannel("A"), e.getchannel("A")))
            paste_rot(im, e, EGG_X, ey, wob, 1.0, a_in)
        else:
            p = ease_out((lt - SPLIT_T) / 0.8)
            fa = 1 - clamp01((lt - SPLIT_T - 0.35) / 0.6)
            # brillo dorado
            gp = clamp01((lt - SPLIT_T) / 0.5)
            ga = 200 * gp * (1 - clamp01((lt - SPLIT_T - 0.5) / 1.4) * 0.6)
            paste_rot(im, glow(380 + 160 * gp, ga), EGG_X, ey)
            # mitades
            paste_rot(im, TOPH, EGG_X - 40 * p, ey - 260 * p, 28 * p, 1.0, fa)
            paste_rot(im, BOTH, EGG_X + 20 * p, ey + 230 * p, -12 * p, 1.0, fa)
        # joya
        if lt > SPLIT_T + 0.1:
            cp = (lt - SPLIT_T - 0.1) / 0.9
            sc = 0.15 + 0.85 * back_out(cp, 1.2)
            sc *= 1 + 0.035 * clamp01((lt - 2.4) / 1.4)
            out = clamp01((lt - 3.55) / 0.45)
            ca = clamp01(cp * 2.5) * (1 - out)
            cy = H * 0.47 - 40 * ease_in_out(cp) - 50 * out
            c = CARDS[k]
            paste_rot(im, SHADOWS[k], W / 2, cy + 10, 0, sc, ca)
            paste_rot(im, c, W / 2, cy, 0, sc, ca)
            sparkles(im, W / 2, cy, c.width * 0.55 * sc, c.height * 0.55 * sc, t, ca * clamp01(cp * 1.5) * 0.9)
    else:
        lt = t - SEG * 3
        fin = clamp01((FINAL - lt) / 0.45)           # fundido al fondo para el bucle
        lay = [(0, W / 2, 560, 0.80, 0.0), (1, W * 0.285, 1240, 0.56, 0.18), (2, W * 0.715, 1240, 0.50, 0.32)]
        for (k, cx, cy, s, dl) in lay:
            p = clamp01((lt - dl) / 0.7)
            a = ease_out(p) * fin
            sc = s * (0.85 + 0.15 * back_out(p, 1.1))
            paste_rot(im, SHADOWS[k], cx, cy + 8, 0, sc, a)
            paste_rot(im, CARDS[k], cx, cy, 0, sc, a)
        la = ease_out((lt - 0.6) / 0.8) * fin
        paste_rot(im, logo, W / 2, 1690, 0, 1.0, la)
        sparkles(im, W / 2, 900, 470, 700, t, 0.8 * fin * clamp01(lt / 0.6))
    return im.convert("RGB")

# ---------- audio ----------
SR = 44100
def render_audio(path):
    n = int(DUR * SR); out = np.zeros(n, np.float32)
    tt = np.arange(n) / SR
    def note(f, start, dur, vel):
        i0 = int(start * SR); m = min(n - i0, int(dur * SR))
        if m <= 0: return
        x = np.arange(m) / SR
        env = np.exp(-x * 1.6) * (1 - np.exp(-x * 300))
        s = sum(np.sin(2 * np.pi * f * h * x * (1 + 0.0004 * h)) * (0.6 ** (h - 1)) * np.exp(-x * 0.8 * h) for h in range(1, 6))
        out[i0:i0 + m] += (vel * env * s).astype(np.float32)
    A = lambda m: 440 * 2 ** ((m - 69) / 12)
    prog = [[53, 57, 60, 64], [57, 60, 64, 67], [50, 57, 60, 65], [46, 53, 57, 62]]   # Fmaj7 Am7 Dm7 Bbmaj7
    bar = DUR / 4
    for b, ch in enumerate(prog):
        st = b * bar
        note(A(ch[0] - 12), st, bar + 1.5, 0.22)
        for j, m in enumerate(ch + [ch[1] + 12, ch[2] + 12]):
            note(A(m), st + j * 0.42, 2.8, 0.13)
        note(A(ch[3] + 12), st + bar * 0.62, 2.2, 0.09)
    # reverb sencilla
    rev = out.copy()
    for dl, gn in [(0.031, 0.35), (0.047, 0.3), (0.071, 0.25), (0.113, 0.2), (0.173, 0.15)]:
        k = int(dl * SR); rev[k:] += out[:-k] * gn
    out = rev * 0.8
    # efectos: crack y clink
    rng = np.random.default_rng(3)
    for k in range(3):
        st = int((k * SEG + SPLIT_T - 0.02) * SR); m = int(0.12 * SR)
        x = np.arange(m) / SR
        nz = rng.standard_normal(m) * np.exp(-x * 45)
        nz = np.convolve(nz, np.ones(4) / 4, "same")
        out[st:st + m] += 0.55 * nz
        for c in range(3):
            cs = st + int(c * 0.018 * SR); cm = int(0.01 * SR)
            out[cs:cs + cm] += 0.5 * rng.standard_normal(cm) * np.exp(-np.arange(cm) / SR * 400)
        st2 = int((k * SEG + SPLIT_T + 0.35) * SR); m2 = int(1.6 * SR); x2 = np.arange(m2) / SR
        bell = (np.sin(2 * np.pi * 2637 * x2) + 0.5 * np.sin(2 * np.pi * 3951 * x2) + 0.3 * np.sin(2 * np.pi * 5274 * x2)) * np.exp(-x2 * 4)
        out[st2:st2 + m2] += 0.09 * bell
    st3 = int((SEG * 3 + 0.3) * SR)
    for j, f in enumerate([2093, 2637, 3136, 4186]):
        s0 = st3 + int(j * 0.09 * SR); m3 = int(1.5 * SR); x3 = np.arange(m3) / SR
        out[s0:s0 + m3] += 0.06 * np.sin(2 * np.pi * f * x3) * np.exp(-x3 * 3)
    fade = int(0.25 * SR)
    out[:fade] *= np.linspace(0, 1, fade); out[-fade:] *= np.linspace(1, 0, fade)
    out = out / (np.max(np.abs(out)) + 1e-6) * 0.85
    pcm = (np.repeat(out[:, None], 2, 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as wv:
        wv.setnchannels(2); wv.setsampwidth(2); wv.setframerate(SR); wv.writeframes(pcm.tobytes())

wav = OUT.replace(".mp4", ".wav")
render_audio(wav)
if len(sys.argv) > 4:   # modo vista previa: guardar algunos fotogramas
    for s in [float(v) for v in sys.argv[4].split(",")]:
        frame(int(s * FPS)).save(OUT.replace(".mp4", f"_{s:.1f}.jpg"), quality=85)
    sys.exit()
p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                      "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                      "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", OUT], stdin=subprocess.PIPE)
for fi in range(N):
    p.stdin.write(frame(fi).tobytes())
p.stdin.close(); p.wait()
print("ok", OUT)
