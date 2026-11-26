#!/usr/bin/env python3
"""Convertit les illustrations générées (PNG) en assets web légers (WebP).

Usage : python3 tools/traiter_images.py <dossier_png> [dossier_sortie]
- détoure les sprites si le fond n'est pas transparent (remplissage depuis les bords) ;
- recadre au plus juste, redimensionne, compresse en WebP ;
- fabrique les portraits manquants des ennemis à partir de leurs sprites.
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else 'art')
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else 'public/assets')
MAGENTA = (255, 0, 255)


def has_real_alpha(img: Image.Image) -> bool:
    if img.mode != 'RGBA':
        return False
    a = img.getchannel('A')
    w, h = img.size
    corners = [a.getpixel((0, 0)), a.getpixel((w - 1, 0)), a.getpixel((0, h - 1)), a.getpixel((w - 1, h - 1))]
    return max(corners) < 20


def remove_background(img: Image.Image, thresh: int = 48) -> Image.Image:
    """Détourage par remplissage depuis le pourtour (fonds unis ou damiers clairs)."""
    rgb = img.convert('RGB')
    w, h = rgb.size
    step = max(8, w // 64)
    seeds = [(x, 0) for x in range(0, w, step)] + [(x, h - 1) for x in range(0, w, step)]
    seeds += [(0, y) for y in range(0, h, step)] + [(w - 1, y) for y in range(0, h, step)]
    for s in seeds:
        if rgb.getpixel(s) != MAGENTA:
            ImageDraw.floodfill(rgb, s, MAGENTA, thresh=thresh)
    mask = Image.new('L', (w, h), 255)
    px = rgb.load()
    mp = mask.load()
    for y in range(h):
        for x in range(w):
            if px[x, y] == MAGENTA:
                mp[x, y] = 0
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out = img.convert('RGBA')
    out.putalpha(mask)
    return out


def cutout(img: Image.Image) -> Image.Image:
    img = img.convert('RGBA') if has_real_alpha(img) else remove_background(img)
    bbox = img.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    return img.crop(bbox) if bbox else img


def save(img: Image.Image, rel: str, quality: int = 84) -> None:
    dest = OUT / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    img.save(dest, 'WEBP', quality=quality, method=6)
    print(f'{rel:32s} {img.size[0]}x{img.size[1]}  {dest.stat().st_size // 1024} Ko')


def fit_height(img: Image.Image, h: int) -> Image.Image:
    if img.height <= h:
        return img
    return img.resize((round(img.width * h / img.height), h), Image.LANCZOS)


def fit_width(img: Image.Image, w: int) -> Image.Image:
    if img.width <= w:
        return img
    return img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)


def portrait_from_sprite(sprite: Image.Image, size: int = 320) -> Image.Image:
    """Buste pris dans le haut du sprite, posé sur le fond sombre des portraits."""
    w, h = sprite.size
    side = min(w, int(h * 0.62))
    left = max(0, (w - side) // 2)
    crop = sprite.crop((left, 0, left + side, side)).resize((size, size), Image.LANCZOS)
    bg = Image.new('RGBA', (size, size))
    d = ImageDraw.Draw(bg)
    for i in range(size):
        t = i / size
        d.line([(0, i), (size, i)], fill=(int(20 + 38 * t), int(26 + 11 * t), int(46 + 25 * t), 255))
    bg.alpha_composite(crop)
    return bg.convert('RGB')


def main() -> None:
    files = {p.stem: p for p in SRC.glob('*.png')}
    sprites = {}
    for stem, p in sorted(files.items()):
        img = Image.open(p)
        if stem.startswith('sprite_'):
            s = fit_height(cutout(img), 420)
            sprites[stem[7:]] = s
            save(s, f'sprites/{stem[7:]}.webp', 86)
        elif stem.startswith('ennemi_'):
            name = stem[7:]
            s = fit_height(cutout(img), 560 if name == 'colosse' else 420)
            sprites[name] = s
            save(s, f'ennemis/{name}.webp', 86)
        elif stem.startswith('deco_'):
            s = fit_height(cutout(img), 340)
            sprites[stem[5:]] = s
            save(s, f'deco/{stem[5:]}.webp', 84)
        elif stem.startswith('portrait_'):
            save(img.convert('RGB').resize((320, 320), Image.LANCZOS), f'portraits/{stem[9:]}.webp', 82)
        elif stem.startswith('fond_'):
            save(fit_width(img.convert('RGB'), 1600), f'fonds/{stem[5:]}.webp', 76)
        elif stem in ('titre', 'carte', 'camp'):
            save(fit_width(img.convert('RGB'), 1920 if stem == 'titre' else 1600), f'ui/{stem}.webp', 80)
    extra = {'rouillard': 'rouillard', 'arbaletrier': 'arbaletrier', 'chaudron': 'chaudron', 'sentinelle': 'sentinelle', 'essaim': 'essaim', 'noyau': 'cristal', 'phare': 'phare'}
    for name, src in extra.items():
        if src in sprites and not (OUT / f'portraits/{name}.webp').exists():
            save(portrait_from_sprite(sprites[src]), f'portraits/{name}.webp', 82)


if __name__ == '__main__':
    main()
