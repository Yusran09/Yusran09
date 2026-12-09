"""Before / after picture for the release notes: two renders with a caption each, side by side when both are narrow,
stacked otherwise. usage: python -I compose_ba.py <before.png> <after.png> <out.png> [label_before] [label_after]"""
import sys
from PIL import Image, ImageDraw, ImageFont
b, a, out = sys.argv[1:4]
lb = sys.argv[4] if len(sys.argv) > 4 else 'Sebelum · v1.3 (ekspor polos)'
la = sys.argv[5] if len(sys.argv) > 5 else 'Sesudah · v1.4 (ekspor berformat)'
IB, IA = Image.open(b).convert('RGB'), Image.open(a).convert('RGB')
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/crosextra/Carlito-Bold.ttf', 30)
except OSError:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
PAD, CAP, GAP = 28, 56, 36
INK, MUTE, LINE, BG, TAG_B, TAG_A = (19, 37, 46), (86, 101, 112), (226, 219, 208), (255, 255, 255), (238, 234, 227), (19, 88, 111)


def panel(im, label, tag):
    w, h = im.width + 2, im.height + 2 + CAP
    p = Image.new('RGB', (w, h), BG); d = ImageDraw.Draw(p)
    d.rectangle([0, 0, w - 1, CAP - 10], fill=tag)
    d.text((16, (CAP - 10) // 2), label, font=font, fill=(255, 255, 255) if tag == TAG_A else INK, anchor='lm')
    d.rectangle([0, CAP - 1, w - 1, h - 1], outline=LINE, width=1)
    p.paste(im, (1, CAP))
    return p


PB, PA = panel(IB, lb, TAG_B), panel(IA, la, TAG_A)
side = PB.width + PA.width + GAP <= 2600
W = PAD * 2 + (PB.width + GAP + PA.width if side else max(PB.width, PA.width))
H = PAD * 2 + (max(PB.height, PA.height) if side else PB.height + GAP + PA.height)
C = Image.new('RGB', (W, H), BG)
C.paste(PB, (PAD, PAD))
C.paste(PA, (PAD + PB.width + GAP, PAD) if side else (PAD, PAD + PB.height + GAP))
C.save(out)
print(out, C.size, 'side by side' if side else 'stacked')
