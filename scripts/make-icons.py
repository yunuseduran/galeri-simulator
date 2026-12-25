"""Oto Baron logosundan PNG simgeleri üretir (eski Android sürümleri, iPhone ve mağaza için).

Çizim src/components/Logo.tsx ile aynıdır (120'lik tuval). Çalıştırma:
    python scripts/make-icons.py
"""
import os
from PIL import Image, ImageDraw, ImageFont

NAVY = "#0f1626"
PANEL = "#1b2740"
AMBER = "#f5a524"
LIGHT = "#ffd166"
SS = 4  # kenar yumuşatma için büyük çizip küçült
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = "C:/Windows/Fonts/seguibl.ttf"


def quad(p0, c, p1, n=10):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1])
            for t in (i / n for i in range(1, n + 1))]


def car_body():
    pts = [(33, 86), (33, 77)]
    pts += quad((33, 77), (34, 72.5), (41, 71.5))
    pts += [(49, 64)]
    pts += quad((49, 64), (51.5, 62), (55, 62))
    pts += [(69, 62)]
    pts += quad((69, 62), (73, 62), (76, 64.5))
    pts += [(83, 71.5)]
    pts += quad((83, 71.5), (89, 72.5), (89, 77))
    pts += [(89, 86)]
    return pts


def render(size: int, shape: str) -> Image.Image:
    """shape: 'square' (yuvarlak köşe), 'round' (daire) ya da 'full' (köşesiz, mağaza)"""
    S = size * SS
    k = S / 120
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def P(pts):
        return [(x * k, y * k) for x, y in pts]

    def box(x, y, w, h):
        return [x * k, y * k, (x + w) * k, (y + h) * k]

    if shape == "round":
        d.ellipse([0, 0, S - 1, S - 1], fill=NAVY)
    elif shape == "full":
        d.rectangle([0, 0, S, S], fill=NAVY)
    else:
        d.rounded_rectangle(box(2, 2, 116, 116), radius=26 * k, fill=NAVY)

    d.polygon(P([(12, 47), (60, 17), (108, 47), (100, 47), (60, 25), (20, 47)]), fill=AMBER)
    d.rounded_rectangle(box(20, 47, 80, 47), radius=3 * k, fill=PANEL, outline=AMBER, width=round(3 * k))
    d.rounded_rectangle(box(31, 33, 58, 15), radius=3.5 * k, fill=LIGHT)
    font = ImageFont.truetype(FONT, round(10.5 * k))
    d.text((60 * k, 40.6 * k), "BARON", font=font, fill=NAVY, anchor="mm")
    d.polygon(P(car_body()), fill=AMBER)
    d.polygon(P([(52, 70.5), (56.5, 66), (68.5, 66), (73.5, 70.5)]), fill=NAVY)
    d.rounded_rectangle(box(84, 75, 5, 3.2), radius=1.2 * k, fill="#ffffff")
    d.rounded_rectangle(box(33, 75, 4, 3.2), radius=1.2 * k, fill="#ff5d5d")
    for cx in (45, 77):
        d.ellipse(box(cx - 6, 80, 12, 12), fill=NAVY)
        d.ellipse(box(cx - 2.6, 83.4, 5.2, 5.2), fill=LIGHT)
    ground = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(ground).rounded_rectangle(box(26, 92, 68, 2), radius=k, fill=(245, 165, 36, 140))
    img = Image.alpha_composite(img, ground)
    return img.resize((size, size), Image.LANCZOS)


def main():
    res = os.path.join(ROOT, "android", "app", "src", "main", "res")
    for folder, px in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
        out = os.path.join(res, f"mipmap-{folder}")
        render(px, "square").save(os.path.join(out, "ic_launcher.png"))
        render(px, "round").save(os.path.join(out, "ic_launcher_round.png"))
    pub = os.path.join(ROOT, "public")
    render(512, "full").convert("RGB").save(os.path.join(pub, "icon-512.png"))
    render(192, "square").save(os.path.join(pub, "icon-192.png"))
    render(180, "full").convert("RGB").save(os.path.join(pub, "apple-touch-icon.png"))
    # iPhone: simgede saydamlık olmaz, köşeleri telefon yuvarlar
    ios = os.path.join(ROOT, "ios", "App", "App", "Assets.xcassets")
    render(1024, "full").convert("RGB").save(os.path.join(ios, "AppIcon.appiconset", "AppIcon-512@2x.png"))
    splash = Image.new("RGB", (2732, 2732), "#0f1420")
    logo = render(480, "square")
    splash.paste(logo, ((2732 - 480) // 2, (2732 - 480) // 2), logo)
    for name in ("splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"):
        splash.save(os.path.join(ios, "Splash.imageset", name), optimize=True)
    print("simgeler yazıldı")


if __name__ == "__main__":
    main()
