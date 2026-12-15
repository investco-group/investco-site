"""One-off migration to the rosette design. Safe to re-run: it skips pages already converted."""
import glob
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from rosette import rosette  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SECTOR_SLUG = {
    "sector-certification.html": "cert",
    "sector-technology.html": "tech",
    "sector-marketing.html": "mark",
    "sector-safety.html": "safe",
    "sector-food.html": "fb",
    "sector-trade.html": "trade",
}


def match_div(html, start):
    """Index just past the </div> closing the <div ...> that starts at `start`."""
    depth = 0
    for m in re.finditer(r"<div\b|</div>", html[start:]):
        depth += 1 if m.group(0) == "<div" else -1
        if depth == 0:
            return start + m.end()
    raise ValueError("unbalanced div")


def link_assets(html, prefix):
    if "rosette.css" not in html:
        html = re.sub(
            r'([ \t]*)<link rel="stylesheet" href="[^"]*assets/css/motion.css" />',
            lambda m: m.group(0) + "\n" + m.group(1) + f'<link rel="stylesheet" href="{prefix}assets/css/rosette.css" />',
            html, count=1)
    if "rosette.js" not in html:
        html = html.replace("</body>", f'    <script src="{prefix}assets/js/rosette.js" defer></script>\n    </body>', 1)
    return html


def convert_home(html):
    if 'class="hero-section ros-hero' in html:
        return html
    s = html.index('<section class="hero-section')
    e = html.index("</section>", s) + len("</section>")
    old = html[s:e]
    slider_s = old.index('<div class="hero-media hero-slider" id="heroSlider">')
    slider_e = match_div(old, slider_s)
    slider = old[slider_s:slider_e]
    subtitle = re.search(r'<p class="section-lead[^>]*data-i18n="hero.subtitle">.*?</p>', old, re.S).group(0)
    subtitle = re.sub(r'class="[^"]*"', 'class="section-lead ros-lead"', subtitle, count=1)
    new = f'''<section class="hero-section ros-hero px-5 sm:px-8">
                <div class="ros-hero-grid mx-auto w-full max-w-6xl">
                    <div class="ros-hero-copy">
                        <h1 class="hero-title" data-i18n="hero.title">شركات متخصّصة برؤية واحدة</h1>
                        <p class="ros-tagline"><span data-i18n="hero.kicker">مجموعة أعمال أردنية</span><span class="ros-slogan" dir="ltr" lang="en">Creating Value, Building Compliance</span></p>
                        {subtitle}
                        <div class="ros-actions">
                            <a href="#contact" class="btn-pill btn-gold" data-i18n="hero.cta2">تواصل معنا</a
                            ><a href="tel:+962795340107" class="ros-phone" dir="ltr"><i class="fa-solid fa-phone" aria-hidden="true"></i>+962 79 534 0107</a
                            ><a href="#sectors" class="ros-textlink" data-i18n="hero.cta1">تعرّف على قطاعاتنا</a>
                        </div>
                    </div>
                    {rosette("", None, "hero")}
                </div>
            </section>'''
    html = html[:s] + new + html[e:]
    # The introduction video moves into "About", right after its intro text.
    a = html.index('<section id="about"')
    anchor = html.index('<div class="mt-14 grid gap-5 lg:grid-cols-2">', a)
    film = f'''<div class="ros-film mt-14">
                        {slider}
                    </div>
                    '''
    html = html[:anchor] + film + html[anchor:]
    return html


def convert_page_hero(html, prefix, current):
    if "page-hero" in html:
        return html
    m = re.search(r'<section class="relative isolate overflow-hidden ([^"]*)">', html)
    if not m:
        return html
    html = html[:m.start()] + f'<section class="page-hero relative isolate overflow-hidden {m.group(1)}">' + html[m.end():]
    if current is None and "max-w-4xl text-center" not in html[m.start():m.start() + 400]:
        return html  # news pages: green band header, no rosette
    c = html.index('<div class="mx-auto max-w-4xl text-center">', m.start())
    ce = match_div(html, c)
    inner = html[c + len('<div class="mx-auto max-w-4xl text-center">'):ce - len("</div>")]
    new = (f'<div class="page-hero-grid mx-auto max-w-6xl"><div class="page-hero-copy">{inner}</div>'
           f'{rosette(prefix, current, "mini")}</div>')
    return html[:c] + new + html[ce:]


def main():
    os.chdir(ROOT)
    for path in sorted(glob.glob("*.html") + glob.glob("sector-certification/*.html")):
        if path.startswith("google"):
            continue
        prefix = "../" if "/" in path else ""
        html = open(path, encoding="utf-8").read()
        if path == "index.html":
            html = convert_home(html)
        else:
            current = SECTOR_SLUG.get(path, "cert" if path.startswith("sector-certification/") else None)
            html = convert_page_hero(html, prefix, current)
        html = link_assets(html, prefix)
        open(path, "w", encoding="utf-8").write(html)
        print("ok", path)


if __name__ == "__main__":
    main()
