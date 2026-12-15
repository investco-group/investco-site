"""Adds the rosette to the home page: faint drawing behind the hero title (idea 1)
and a clickable map of the six companies above the company cards (idea 2)."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from rosette import rosette, watermark  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
path = os.path.join(ROOT, "index.html")
html = open(path, encoding="utf-8").read()

if "ros-watermark" not in html:
    anchor = '<div class="hero-grid mx-auto w-full max-w-6xl">\n                    <div class="text-center">'
    assert anchor in html
    html = html.replace(anchor, anchor + "\n                        " + watermark(), 1)

if "ros-map" not in html:
    anchor = '<div class="sectors-grid mt-14">'
    assert anchor in html
    html = html.replace(anchor, rosette("", None, "map") + "\n                    " + anchor, 1)

if "rosette-accents.css" not in html:
    html = html.replace('<link rel="stylesheet" href="assets/css/motion.css" />',
                        '<link rel="stylesheet" href="assets/css/motion.css" />\n        <link rel="stylesheet" href="assets/css/rosette-accents.css" />', 1)
if "rosette.js" not in html:
    html = html.replace("</body>", '    <script src="assets/js/rosette.js" defer></script>\n    </body>', 1)

open(path, "w", encoding="utf-8").write(html)
print("ok")
