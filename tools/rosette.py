"""Builds the six-petal rosette markup used on the home page and every sector/certificate page.

The rosette is a hexafoil (six lens-shaped petals around one centre), drawn as gold
strokes. Each petal is one INVESTCO company and links to its page.
Run tools/apply_redesign.py to (re)insert it into the pages.
"""
import math

# Clockwise from the top. key = index in i18n "sectors.N.*"
COMPANIES = [
    ("cert", "Cert", "sector-certification.html", 0),
    ("tech", "Tech", "sector-technology.html", 1),
    ("mark", "Mark", "sector-marketing.html", 2),
    ("safe", "Safe", "sector-safety.html", 4),
    ("fb", "F&amp;B", "sector-food.html", 5),
    ("trade", "Trade", "sector-trade.html", 3),
]
AR_TITLES = {
    0: "الشهادات والجودة",
    1: "التكنولوجيا",
    2: "التسويق",
    3: "التجارة",
    4: "خدمات التأهيل في مجال الصحة والسلامة المهنية",
    5: "الأغذية والمشروبات",
}

AR_DESCS = {
    0: "حلول الاعتماد وإدارة الجودة وضمان المطابقة للمعايير المحلية والدولية.",
    1: "خدمات تقنية وحلول رقمية تدعم التحول الرقمي وكفاءة الأعمال.",
    2: "استراتيجيات تسويق متكاملة تبني العلامة التجارية وتوسّع الوصول.",
    3: "أنشطة تجارية وتوزيع منتجات وخدمات بمعايير احترافية موثوقة.",
    4: "برامج تأهيل وتدريب في الصحة والسلامة المهنية وتهيئة بيئات عمل آمنة.",
    5: "مشاريع ضيافة وأغذية ومشروبات بمعايير جودة عالية.",
}

R = 190.0          # rosette radius in SVG units (viewBox is -300..300)
LABEL_R = 0.415    # label distance from centre, as a fraction of the box
SEAL_LABEL_R = 0.3033  # seal: labels sit in the band between the rings (r = 182 of 300)


def _pt(angle_deg, r):
    a = math.radians(angle_deg)
    return r * math.cos(a), r * math.sin(a)


def _f(v):
    return f"{v:.2f}".rstrip("0").rstrip(".")


def svg(current=None):
    angles = [-90 + 60 * i for i in range(6)]
    tips = [_pt(a, R) for a in angles]
    parts = [
        '<svg class="ros-svg" viewBox="-300 -300 600 600" aria-hidden="true" focusable="false">',
        '<defs><clipPath id="rosClip"><circle r="%s"/></clipPath></defs>' % _f(R),
        '<g class="ros-construct" clip-path="url(#rosClip)">',
    ]
    for x, y in tips:
        parts.append(f'<circle cx="{_f(x)}" cy="{_f(y)}" r="{_f(R)}" pathLength="1"/>')
    parts.append("</g>")
    parts.append(f'<circle class="ros-ring" r="{_f(R)}" pathLength="1"/>')
    parts.append(f'<circle class="ros-ring ros-ring-outer" r="{_f(R + 16)}" pathLength="1"/>')
    hexagon = " ".join(f"{_f(x)},{_f(y)}" for x, y in tips)
    parts.append(f'<polygon class="ros-hex" points="{hexagon}" pathLength="1"/>')
    for i, ((x, y), (slug, _name, _href, _k)) in enumerate(zip(tips, COMPANIES)):
        cls = "ros-petal is-current" if current == slug else "ros-petal"
        parts.append(
            f'<path class="{cls}" data-petal="{i}" pathLength="1" '
            f'd="M0,0 A{_f(R)},{_f(R)} 0 0 1 {_f(x)},{_f(y)} A{_f(R)},{_f(R)} 0 0 1 0,0Z"/>'
        )
        # small bead at each tip
        parts.append(f'<circle class="ros-bead" data-petal="{i}" cx="{_f(x)}" cy="{_f(y)}" r="5"/>')
    parts.append(f'<circle class="ros-core" r="{_f(R * 0.27)}"/>')
    parts.append("</svg>")
    return "".join(parts)


def seal_svg():
    """The official-seal wheel: serrated edge, double rings, a band holding the six
    companies (one invisible segment each, lit when selected), gold diamonds between."""
    p = ['<svg class="ros-svg seal-svg" viewBox="-300 -300 600 600" aria-hidden="true" focusable="false">']
    teeth = []
    for k in range(96):
        x, y = _pt(-90 + 3.75 * k, 262 if k % 2 == 0 else 249)
        teeth.append(f"{_f(x)},{_f(y)}")
    p.append(f'<polygon class="seal-edge" points="{" ".join(teeth)}"/>')
    p.append('<circle class="seal-ring seal-ring-strong" r="234" pathLength="1"/>')
    p.append('<circle class="seal-ring" r="225" pathLength="1"/>')
    for i in range(6):
        a0, a1 = -120 + 60 * i, -60 + 60 * i
        o0, o1, i0, i1 = _pt(a0, 222), _pt(a1, 222), _pt(a1, 142), _pt(a0, 142)
        p.append(
            f'<path class="ros-petal seal-slot" data-petal="{i}" d="M{_f(o0[0])},{_f(o0[1])} '
            f'A222,222 0 0 1 {_f(o1[0])},{_f(o1[1])} L{_f(i0[0])},{_f(i0[1])} '
            f'A142,142 0 0 0 {_f(i1[0])},{_f(i1[1])}Z"/>'
        )
    for i in range(6):
        x, y = _pt(-60 + 60 * i, 182)
        p.append(f'<rect class="seal-diamond" data-d="{i}" x="{_f(x - 4.5)}" y="{_f(y - 4.5)}" width="9" height="9" '
                 f'transform="rotate(45 {_f(x)} {_f(y)})"/>')
    p.append('<circle class="seal-ring seal-ring-strong" r="140" pathLength="1"/>')
    p.append('<circle class="seal-ring" r="131" pathLength="1"/>')
    p.append('<circle class="ros-core" r="68"/>')
    p.append("</svg>")
    return "".join(p)


def rosette(prefix="", current=None, variant="hero"):
    """variant: 'hero' (with caption and intro), 'map' (caption without intro) or 'mini'."""
    cls = f"ros ros-{variant}"
    wheel = " data-wheel" if variant == "map" else ""
    if variant == "map":
        cls += " is-seal"
    out = [f'<div class="{cls}" data-rosette{wheel}>']
    out.append('<div class="ros-figure">')
    out.append(seal_svg() if variant == "map" else svg(current))
    out.append(
        f'<a class="ros-centre" href="{prefix}index.html" aria-label="INVESTCO GROUP">'
        f'<img src="{prefix}assets/img/800_6af4327e5bd0c.jpg" alt="" width="96" height="96"/></a>'
    )
    for i, (slug, name, href, key) in enumerate(COMPANIES):
        x, y = _pt(-90 + 60 * i, (SEAL_LABEL_R if variant == "map" else LABEL_R) * 100)
        attrs = f'class="ros-label{" is-current" if current == slug else ""}"'
        if current == slug:
            attrs += ' aria-current="page"'
        out.append(
            f'<a {attrs} href="{prefix}{href}" data-petal="{i}" style="left:{_f(50 + x)}%;top:{_f(50 + y)}%" '
            f'data-i18n-aria="sectors.{key}.title" aria-label="{AR_TITLES[key]}">'
            f'<span class="ros-brand" dir="ltr">INVESTCO</span><span class="ros-name" dir="ltr">{name}</span></a>'
        )
    out.append("</div>")
    if variant in ("hero", "map"):
        out.append('<div class="ros-caption" aria-live="polite">')
        if variant == "hero":
            out.append('<p class="ros-cap is-shown" data-cap="-1" data-i18n="sectors.intro">'
                       'تضم المجموعة شركات تعمل في قطاعات حيوية متكاملة، تخدم الأفراد والمنشآت بمعايير احترافية عالية.</p>')
        for i, (_slug, _name, _href, key) in enumerate(COMPANIES):
            out.append(
                f'<p class="ros-cap" data-cap="{i}"><strong data-i18n="sectors.{key}.title">{AR_TITLES[key]}</strong>'
                f'<span data-i18n="sectors.{key}.desc">{AR_DESCS[key]}</span>'
                f'<a class="ros-cap-more" href="{prefix}{_href}" tabindex="-1"><span data-i18n="sector.learn">اعرف المزيد</span></a></p>'
            )
        out.append("</div>")
    out.append("</div>")
    return "".join(out)


def watermark():
    """The rosette drawing alone, decorative, for behind the home hero title."""
    return '<div class="ros ros-watermark" aria-hidden="true"><div class="ros-figure">' + svg().replace('id="rosClip"', 'id="rosClipW"').replace('url(#rosClip)', 'url(#rosClipW)') + '</div></div>'
