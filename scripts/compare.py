"""Build the comparison photos from the approved originals in tmp/."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SIZE = (1200, 900)


def original(name):
    with Image.open(ROOT / 'tmp' / f'{name}.png') as image:
        return ImageOps.fit(image.convert('RGB'), SIZE, Image.Resampling.LANCZOS)


def save(name, image):
    path = ROOT / 'assets/images/compare' / f'{name}.webp'
    for quality in range(75, 39, -5):
        image.save(path, quality=quality, method=6)
        if path.stat().st_size <= 200_000:
            break


def streak(image, diagonal=False):
    pixels = np.pad(np.asarray(image), ((24, 24), (24, 24), (0, 0)), mode='edge')
    total = np.zeros((900, 1200, 3), dtype=np.uint16)
    for x in range(49):
        y = x // 2 + 12 if diagonal else 24
        total += pixels[y:y+900, x:x+1200]
    return Image.fromarray((total // 49).astype('uint8'))


def subject_blur(image, blurred, outline):
    mask = Image.new('L', SIZE)
    ImageDraw.Draw(mask).polygon(outline, fill=255)
    return Image.composite(blurred, image, mask.filter(ImageFilter.GaussianBlur(10)))


def example(theme, image):
    if theme == 'group':
        # Ease the horizontal sampling rate from 1.07 to 0.43 near each edge.
        w, h = image.size
        x = np.linspace(-1, 1, w)
        y = np.linspace(-1, 1, h)[:, None]
        u = np.abs(x)
        ramp = (np.maximum(u - 0.49, 0)**2 - np.maximum(u - 0.79, 0)**2) / 0.60
        sx = 1.07 * x - 0.64 * np.sign(x) * ramp
        sy = y * (1 - 0.08 * x**2)
        # Inverse map with clamped bilinear sampling.
        px = (sx.clip(-1, 1) + 1) * (w - 1) / 2
        py = (sy.clip(-1, 1) + 1) * (h - 1) / 2
        left = np.minimum(px.astype(int), w - 2)
        top = np.minimum(py.astype(int), h - 2)
        dx = (px - left)[:, None]
        dy = (py - top)[:, :, None]
        pixels = np.asarray(image)
        rows = pixels[:, left] * (1 - dx) + pixels[:, left + 1] * dx
        cols = np.arange(w)
        result = rows[top, cols] * (1 - dy) + rows[top + 1, cols] * dy
        return Image.fromarray(result.round().astype('uint8'))
    if theme == 'motion':
        # Trace the runner on the resized source, including the trailing shoe.
        return subject_blur(image, streak(image), [
            (535, 0), (760, 0), (715, 191), (661, 207), (710, 300),
            (795, 235), (838, 300), (680, 398), (650, 380), (646, 440),
            (790, 558), (807, 738), (920, 753), (746, 878), (693, 593),
            (566, 547), (438, 660), (218, 685), (130, 800), (125, 594),
            (387, 572), (513, 373), (526, 276), (468, 433), (385, 419),
            (431, 223), (485, 207), (420, 116), (531, 91)])
    if theme == 'shake':
        return streak(image, diagonal=True)
    if theme == 'noise':
        grain = np.random.default_rng(42).normal(0, 17, (image.height, image.width, 1))
        pixels = np.asarray(image) * 0.60 + grain
        noisy = Image.fromarray(pixels.clip(0, 255).astype('uint8'))
        return noisy.filter(ImageFilter.GaussianBlur(0.5))
    if theme == 'framing':
        return image.crop((240, 280, 960, 820)).resize(SIZE, Image.Resampling.LANCZOS)
    if theme == 'focus':
        return subject_blur(image, image.filter(ImageFilter.GaussianBlur(17)), [
            (405, 0), (775, 0), (800, 280), (696, 562), (948, 630),
            (1056, 900), (140, 900), (198, 636), (420, 540), (380, 272)])
    raise ValueError(theme)


if __name__ == '__main__':
    for theme in ('motion', 'shake', 'focus', 'noise', 'framing', 'group'):
        base = original(theme + '-b')
        save(theme + '-b', base)
        save(theme + '-a', example(theme, base))
    for theme in ('position', 'focal', 'height', 'posture', 'background'):
        for side in ('a', 'b'):
            save(f'{theme}-{side}', original(f'{theme}-{side}'))
