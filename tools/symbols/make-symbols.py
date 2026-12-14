#!/usr/bin/env python3
"""Draws the original card-rank symbols (A K Q J 10) and the ankh for the engine5 slots.
Usage: python3 tools/symbols/make-symbols.py   (needs cairocffi + Pillow). Output: demo-app/assets/games/symbols/*.webp (512x512, transparent)."""
import math, os, io
import cairocffi as cairo
from PIL import Image, ImageFilter
S = 512
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'demo-app', 'assets', 'games', 'symbols')
FONT = 'DejaVu Serif'

def lin(ctx, y0, y1, stops):
    g = cairo.LinearGradient(0, y0, 0, y1)
    for o, c in stops: g.add_color_stop_rgba(o, *c)
    return g
def hx(h, a=1):
    h = h.lstrip('#'); return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)

def surface_to_pil(sf):
    buf = io.BytesIO(); sf.write_to_png(buf); buf.seek(0); return Image.open(buf).convert('RGBA')

def compose(draw_fn):
    """draw_fn(ctx) paints the artwork; a soft drop shadow is added underneath."""
    sf = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); ctx = cairo.Context(sf); ctx.set_antialias(cairo.ANTIALIAS_BEST)
    draw_fn(ctx); art = surface_to_pil(sf)
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0)); a = art.split()[3].point(lambda v: int(v * .55))
    sh.putalpha(a); sh = sh.filter(ImageFilter.GaussianBlur(12)); out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    out.alpha_composite(sh, (0, 12)); out.alpha_composite(art); return out

def letter(txt, light, dark, rim_dark='#3a1c00'):
    def d(ctx):
        ctx.select_font_face(FONT, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
        size = 330 if len(txt) == 1 else 280; ctx.set_font_size(size)
        xb, yb, tw, th = ctx.text_extents(txt)[:4]; x = S / 2 - tw / 2 - xb; y = S / 2 - th / 2 - yb - 6
        def path(): ctx.new_path(); ctx.move_to(x, y); ctx.text_path(txt)
        ctx.set_line_join(cairo.LINE_JOIN_ROUND)
        path(); ctx.set_line_width(34); ctx.set_source_rgba(*hx(rim_dark)); ctx.stroke()
        path(); ctx.set_line_width(26); ctx.set_source(lin(ctx, 90, 430, [(0, hx('#fff6b8')), (.45, hx('#f1b92c')), (1, hx('#9a6208'))])); ctx.stroke()
        path(); ctx.set_line_width(13); ctx.set_source_rgba(*hx('#5a3300', .75)); ctx.stroke()
        path(); ctx.set_source(lin(ctx, 90, 430, [(0, hx(light)), (.55, hx(dark)), (1, hx(dark))])); ctx.fill_preserve()
        ctx.save(); ctx.clip(); ctx.set_source(lin(ctx, 90, 300, [(0, (1, 1, 1, .55)), (1, (1, 1, 1, 0))])); ctx.rectangle(0, 90, S, 150); ctx.fill(); ctx.restore()
        path(); ctx.set_line_width(2); ctx.set_source_rgba(1, 1, 1, .55); ctx.stroke()
    return compose(d)

def ankh():
    def d(ctx):
        ctx.set_line_cap(cairo.LINE_CAP_ROUND); ctx.set_line_join(cairo.LINE_JOIN_ROUND)
        def shape():
            ctx.new_path(); ctx.save(); ctx.translate(256, 168); ctx.scale(1, 1.18); ctx.arc(0, 0, 74, 0, 2 * math.pi); ctx.restore()
            ctx.new_sub_path(); ctx.move_to(122, 300); ctx.line_to(390, 300); ctx.move_to(256, 250); ctx.line_to(256, 452)
        for w, src in [(70, hx('#3a1c00')), (58, lin(ctx, 60, 460, [(0, hx('#fff6b8')), (.45, hx('#f1b92c')), (1, hx('#9a6208'))])), (32, hx('#6a3e00', .8)), (22, lin(ctx, 60, 460, [(0, hx('#7ff0e0')), (1, hx('#0b8f86'))]))]:
            shape(); ctx.set_line_width(w); ctx.set_source_rgba(*src) if isinstance(src, tuple) else ctx.set_source(src); ctx.stroke()
        shape(); ctx.set_line_width(4); ctx.set_source_rgba(1, 1, 1, .45); ctx.translate(-6, -6); ctx.stroke()
    return compose(d)

JOBS = {
    'card-A': letter('A', '#ff8a80', '#a70f16'), 'card-K': letter('K', '#c9a0ff', '#4b1590'), 'card-Q': letter('Q', '#8ff0b4', '#0b7a3d'),
    'card-J': letter('J', '#8cc8ff', '#0b4a9e'), 'card-10': letter('10', '#ffd27a', '#b3541a'), 'ankh': ankh(),
}
if __name__ == '__main__':
    for k, im in JOBS.items():
        im.save(os.path.join(OUT, k + '.webp'), 'WEBP', quality=92, method=6); print(k, im.size)
