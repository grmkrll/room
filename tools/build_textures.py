#!/usr/bin/env python3
"""Готовит бесшовные текстуры из фотографий материалов.

Фото сняты под углом, поэтому перспектива сначала выправляется гомографией,
затем убирается перепад света, и из ровных кусков собирается текстура.

Запуск из корня репозитория: python3 tools/build_textures.py
Нужны Pillow и numpy.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "assets/materials", ROOT / "assets/textures"
rng = np.random.default_rng(7)


def load(name):
    im = Image.open(SRC / f"{name}.webp").convert("RGBA")
    bg = Image.new("RGBA", im.size, "white")
    bg.alpha_composite(im)
    return np.asarray(bg.convert("RGB"), float)


def save(name, a, q=88):
    a = np.clip(a, 0, 255).astype("uint8")
    Image.fromarray(a).save(OUT / f"{name}.webp", quality=q, method=6)
    print(name, a.shape, (OUT / f"{name}.webp").stat().st_size // 1024, "КБ")


def blur(a, r):
    if a.ndim == 3:
        return np.dstack([blur(a[..., i], r) for i in range(a.shape[2])])
    p = int(r * 2.5)
    b = np.pad(a, p, mode="reflect" if min(a.shape) > p else "symmetric")
    k = np.exp(-np.arange(-p, p + 1) ** 2 / (2 * r * r)); k /= k.sum()
    b = np.apply_along_axis(lambda v: np.convolve(v, k, "same"), 0, b)
    b = np.apply_along_axis(lambda v: np.convolve(v, k, "same"), 1, b)
    return b[p:-p, p:-p]


def sample(img, x, y):
    h, w = img.shape[:2]
    x0 = np.clip(np.floor(x).astype(int), 0, w - 2)
    y0 = np.clip(np.floor(y).astype(int), 0, h - 2)
    fx, fy = np.clip(x - x0, 0, 1)[..., None], np.clip(y - y0, 0, 1)[..., None]
    return ((img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx) * (1 - fy)
            + (img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx) * fy)


def homography(src, dst):
    A, b = [], []
    for (x, y), (u, v) in zip(src, dst):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        b += [u, v]
    return np.append(np.linalg.solve(np.array(A, float), np.array(b, float)), 1).reshape(3, 3)


def rectify(img, quad, w, h, ss=2):
    """quad: углы на фото по часовой от левого верхнего."""
    H = homography([(0, 0), (w, 0), (w, h), (0, h)], quad)
    X, Y = np.meshgrid((np.arange(w * ss) + .5) / ss, (np.arange(h * ss) + .5) / ss)
    d = H[2, 0] * X + H[2, 1] * Y + H[2, 2]
    o = sample(img, (H[0, 0] * X + H[0, 1] * Y + H[0, 2]) / d, (H[1, 0] * X + H[1, 1] * Y + H[1, 2]) / d)
    return o.reshape(h, ss, w, ss, 3).mean((1, 3))


def flatten(a, r, mean=None, keep=.0):
    low = blur(a, r)
    m = a.mean((0, 1)) if mean is None else np.array(mean, float)
    return a - low * (1 - keep) + m * (1 - keep)


def seam_x(L, R, soft=5):
    """Маска 0→1 вдоль шва с наименьшей разницей; L и R одного размера."""
    e = ((blur(L.mean(2), 1.5) - blur(R.mean(2), 1.5)) ** 2)
    h, w = e.shape
    c = e.copy()
    for y in range(1, h):
        p = np.pad(c[y - 1], 1, constant_values=1e12)
        c[y] += np.minimum(np.minimum(p[:-2], p[1:-1]), p[2:])
    x = int(c[-1].argmin()); path = [x]
    for y in range(h - 2, -1, -1):
        lo = max(x - 1, 0); x = lo + int(c[y, lo:x + 2].argmin()); path.append(x)
    path = np.array(path[::-1])[:, None]
    return np.clip((np.arange(w)[None] - path) / soft + .5, 0, 1)[..., None]


def chain(pieces, length, ov, soft=26):
    """Склеивает куски вдоль волокон до нужной длины."""
    out = pieces[0]
    for p in pieces[1:]:
        m = seam_x(out[:, -ov:], p[:, :ov], soft)
        out = np.hstack([out[:, :-ov], out[:, -ov:] * (1 - m) + p[:, :ov] * m, p[:, ov:]])
        if out.shape[1] >= length:
            break
    return out[:, :length]


def ceiling_tile():
    """Плитка 50 × 50: цвет и рельеф. Четыре угла видны на фото."""
    n = 1024
    a = rectify(load("ceiling-tile"), [(12, 458), (507, 187), (982, 458), (503, 806)], n, n)
    g = a.mean(2)
    g = g - blur(g, 45)
    # край фото затемнён боковой гранью, его заменяем соседним участком
    m = 22
    g[:m] = g[m:2 * m][::-1]; g[-m:] = g[-2 * m:-m][::-1]
    g[:, :m] = g[:, m:2 * m][:, ::-1]; g[:, -m:] = g[:, -2 * m:-m][:, ::-1]
    g /= np.sqrt(blur(g ** 2, 70)) * .75 + g.std() * .25   # рельеф одинаково чёткий по всей плитке
    d = np.minimum.reduce([np.arange(n)[None] * np.ones((n, 1)), np.arange(n)[None][:, ::-1] * np.ones((n, 1)),
                           np.arange(n)[:, None] * np.ones((1, n)), np.arange(n)[::-1][:, None] * np.ones((1, n))])
    edge = np.clip(d / 7, 0, 1)
    save("ceiling-bump", (128 + np.clip(g, -2.6, 2.6) * 34) * (.35 + .65 * edge), 90)
    c = np.array([243, 243, 241.])[None, None] + np.clip(g, -3, 3)[..., None] * 3.2
    save("ceiling-color", c * (.86 + .14 * np.clip(d / 3.2, 0, 1))[..., None], 90)


def linoleum():
    """Пол 255 × 354 см целиком, доски 18 см вдоль длинной стены."""
    img = load("linoleum")
    # Горизонт найден по швам досок на фото: пять продольных линий и четыре торца.
    S = [((.2, 104.5), (279.5, -5.4)), ((-.2, 265.5), (598.4, -3.7)), ((-.7, 482.7), (924.3, -1.3)),
         ((-.3, 792.6), (996.3, 166.1)), ((345.5, 998), (996.3, 482.3))]
    B = [((189.6, 33.9), (350.2, 106.5)), ((597.8, .5), (787.3, 69.1)), ((207.8, 375.7), (439.7, 516.4)),
         ((944.8, 527.5), (999.1, 554.8))]
    c = 500.
    nrm = lambda p: np.array([(p[0] - c) / c, (p[1] - c) / c, 1.])

    def vanish(lines, w):
        M = np.array([np.cross(nrm(a), nrm(b)) for a, b in lines])
        M /= np.hypot(M[:, 0], M[:, 1])[:, None]
        return np.linalg.svd(M * np.array(w)[:, None])[2][-1]

    v1, v2 = vanish(S, [1] * 5), vanish(B, [1, 1.2, 1.6, .4])
    f = np.sqrt(-(v1[0] * v2[0] + v1[1] * v2[1]) / (v1[2] * v2[2]))
    K = np.diag([f, f, 1])
    r1 = np.linalg.solve(K, v1); r1 /= np.linalg.norm(r1)
    r2 = np.linalg.solve(K, v2); r2 -= r1 * (r1 @ r2); r2 /= np.linalg.norm(r2)
    H = K @ np.column_stack([r1, r2, [0, 0, 5.]])

    pw = 144                      # пикселей на ширину доски
    W = .966                      # ширина доски в единицах выправленной плоскости

    def piece(u0, u1, v0):        # v0 – нижний шов доски
        us = np.arange(u0, u1, W / pw / 2); vs = v0 + W - (np.arange(pw * 2) + .5) * W / pw / 2
        us = us[:len(us) // 2 * 2]
        U, V = np.meshgrid(us, vs)
        q = np.einsum("ij,jkl->ikl", H, np.stack([U, V, np.ones_like(U)]))
        o = sample(img, q[0] / q[2] * c + c, q[1] / q[2] * c + c)
        o = o.reshape(pw, 2, -1, 2, 3).mean((1, 3))
        g = o.mean(2, keepdims=True)
        # тень от швов по кромкам убираем, позже швы рисуются заново
        o[:3] = o[3:6][::-1]; o[-3:] = o[-6:-3][::-1]
        low = blur(o, 34)
        o = (o - low)
        return o * (15.5 / o.mean(2).std())

    src = [piece(-2.53, .22, 1.032), piece(-1.66, .15, .066), piece(.0 - .97, 1.33, -.9), piece(-2.53, .22, 1.032),
           piece(-1.26, -.43, 1.998)]
    src = [s for s in src if s.shape[1] > 200]
    flips = [lambda p: p, lambda p: p[::-1], lambda p: p[:, ::-1], lambda p: p[::-1, ::-1]]

    ppc = pw / 18                 # пикселей на сантиметр
    H_, W_ = round(255 * ppc), round(354 * ppc)
    L = round(120 * ppc)          # длина доски
    out = np.zeros((int(np.ceil(H_ / pw)) * pw, W_, 3))
    base = np.array([203, 203, 197.])
    prev, seam = -1, []
    offs = [0, .42, .78, .23, .6, .08, .5, .88, .33, .7]
    for r in range(out.shape[0] // pw):
        x = -int(offs[r % len(offs)] * L)
        while x < W_:
            i = int(rng.integers(len(src)))
            i = (i + 1) % len(src) if i == prev else i
            prev = i
            order = [i] + [int(k) for k in rng.permutation(len(src))] * 2
            p = chain([flips[int(rng.integers(4))](src[k]) for k in order], L, 70)
            p = p + base + rng.normal(0, 3.2) + np.array([1, 0, -1.]) * rng.normal(0, 1.1)
            a, b = max(x, 0), min(x + L, W_)
            out[r * pw:(r + 1) * pw, a:b] = p[:, a - x:b - x]
            seam.append((r, x)); x += L
    # швы
    m = np.ones(out.shape[:2])
    for r in range(1, out.shape[0] // pw):
        m[r * pw - 1:r * pw + 1] = .74
    for r, x in seam:
        if 1 < x < W_ - 1:
            m[r * pw:(r + 1) * pw, x - 1:x + 1] = .74
    out = (out * m[..., None])[:H_]
    save("linoleum", out, 86)


def quilt(g, n, p=176, ov=48, P=250, straighten=True):
    """Бесшовный квадрат n × n из лоскутов образца g, стыки по линии наименьшей разницы."""
    def upright(t):
        """Поворачивает лоскут так, чтобы нити шли вертикально: на фото они изогнуты складкой."""
        ang = 0
        if straighten:
            dy, dx = np.gradient(blur(t, 2.))
            ang = np.degrees(.5 * np.arctan2(2 * (dx * dy).mean(), (dx ** 2 - dy ** 2).mean()))
        im = Image.fromarray(t.astype("float32")).rotate(ang, Image.BICUBIC)
        k = (t.shape[0] - p) // 2
        return np.asarray(im, float)[k:k + p, k:k + p]

    pool = []
    for _ in range(160):
        sy, sx = rng.integers(g.shape[0] - P + 1), rng.integers(g.shape[1] - P + 1)
        pool.append(np.dstack([upright(g[sy:sy + P, sx:sx + P])] * 3))
    st = p - ov
    k = max(2, n // st)
    big = np.zeros((k * st + ov, k * st + ov, 3))
    for i in range(k):
        for j in range(k):
            y, x = i * st, j * st
            best = None
            for t in pool:
                e = 0
                if j: e += ((big[y:y + p, x:x + ov] - t[:, :ov]) ** 2).mean()
                if i: e += ((big[y:y + ov, x:x + p] - t[:ov]) ** 2).mean()
                if best is None or e < best[0]: best = (e, t)
            t = best[1]; m = np.ones((p, p, 1))
            if j: m[:, :ov] *= seam_x(big[y:y + p, x:x + ov], t[:, :ov])
            if i: m[:ov] *= seam_x(big[y:y + ov, x:x + p].transpose(1, 0, 2), t[:ov].transpose(1, 0, 2)).transpose(1, 0, 2)
            big[y:y + p, x:x + p] = big[y:y + p, x:x + p] * (1 - m) + t * m
    s = k * st
    r = np.linspace(0, 1, ov)  # замыкаем края
    big[:, :ov] = big[:, :ov] * r[None, :, None] + big[:, s:s + ov] * (1 - r[None, :, None])
    big[:ov] = big[:ov] * r[:, None, None] + big[s:s + ov] * (1 - r[:, None, None])
    return big[:s, :s, 0]


def wallpaper():
    """Переплетение нитей: лоскуты с резкого участка фото, край в край."""
    img = load("wallpaper")
    a = img[430:980, 20:620]
    g = a.mean(2); g = g - blur(g, 16); g = np.clip(g / g.std(), -3, 3)
    n = 1024
    big = quilt(g, n)
    t = np.asarray(Image.fromarray(np.clip(128 + big * 38, 0, 255).astype("uint8")).resize((n, n), Image.LANCZOS), float)
    save("wallpaper-bump", t, 88)
    # длинные вертикальные нити, которые видно с расстояния
    v = rng.normal(size=(n, n))
    F = np.fft.fft2(v); fy = np.fft.fftfreq(n)[:, None] * n; fx = np.fft.fftfreq(n)[None] * n
    F *= np.exp(-(fy / 9) ** 2) * (np.abs(fx) > 6) * np.exp(-(fx / 150) ** 2)
    v = np.real(np.fft.ifft2(F)); v /= v.std()
    mean = img[300:900, 100:700].mean((0, 1)); mean = mean.mean() + (mean - mean.mean()) * .74; mean *= 217 / mean.mean()  # тёплый свет съёмки ослабляем
    print("тон обоев", mean.round())
    save("wallpaper-color", mean + ((t - 128) / 38 * 4.6 + v * 1.7)[..., None], 88)


def floor_plinth():
    a = rectify(load("floor-plinth"), [(546, 321), (998, 182), (998, 293), (551, 437)], 520, 128)
    g = flatten(a, 30, (184, 184, 183))
    fl = [g, g[:, ::-1]]
    s = chain([fl[i] for i in (0, 1, 0, 1, 0)], 1600, 110, 40)
    ov = 80; m = np.linspace(0, 1, ov)[None, :, None]
    s[:, :ov] = s[:, :ov] * m + s[:, -ov:] * (1 - m)
    save("floor-plinth", s[:, :-ov], 88)


def sofa():
    """Рогожка дивана: ровный участок правой подушки."""
    a = load("sofa")[215:440, 830:1190]
    g = a.mean(2); g = g - blur(g, 14); g = np.clip(g / g.std(), -3, 3)
    t = quilt(g, 512, 130, 36, 180, straighten=False)
    t = np.asarray(Image.fromarray((128 + t * 38).astype("uint8")).resize((512, 512), Image.LANCZOS), float)
    save("sofa", np.array([108, 107, 108.]) + ((t - 128) / 38 * 15)[..., None], 88)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    ceiling_tile(); linoleum(); wallpaper(); floor_plinth(); sofa()
