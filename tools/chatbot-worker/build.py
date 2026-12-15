"""Builds worker.js (one file to paste into Cloudflare) from worker.template.js and prompt-ar.md."""
import json, pathlib
here = pathlib.Path(__file__).parent
prompt = (here / "prompt-ar.md").read_text(encoding="utf-8")
src = (here / "worker.template.js").read_text(encoding="utf-8").replace("__PROMPT__", json.dumps(prompt, ensure_ascii=False))
(here / "worker.js").write_text(src, encoding="utf-8")
print("worker.js written")
