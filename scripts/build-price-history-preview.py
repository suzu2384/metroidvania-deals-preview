"""Isolated price history trial; only the preview output is modified."""
from pathlib import Path
import json, os, re, shutil, sys

root = Path(__file__).resolve().parents[1]
src = root / (sys.argv[1] if len(sys.argv)>1 else "history-production")
out = root / "_site" / "price-history"
out.mkdir(parents=True)
for name in ("assets", "data"):
    shutil.copytree(src / name, out / name)
for name in ("games", "articles"):
    if (src / "_seo" / name).exists():
        shutil.copytree(src / "_seo" / name, out / name)
for f in src.glob("feed*.xml"):
    shutil.copy2(f, out / f.name)
shutil.copy2(src / "index.html", out / "index.html")
version = os.environ.get("GITHUB_SHA", "local")[:12]
def isolate(s):
    return s.replace("meva-library", "meva-history-preview-library").replace("meva-theme", "meva-history-preview-theme")
def sanitize(s):
    s = isolate(s)
    s = re.sub(r'<link\b[^>]*\brel="(?:canonical|alternate|manifest|apple-touch-icon)"[^>]*>', "", s)
    s = re.sub(r'<script type="application/ld\+json">.*?</script>', "", s, flags=re.S)
    s = re.sub(r'<meta\b[^>]*(?:property="og:|name="twitter:|name="robots")[^>]*>', "", s)
    s = re.sub(r'(assets/(?:app\.js|style\.css)\?v=)[^"]+', lambda m:m.group(1)+"history-"+version, s)
    return s.replace("</head>", '<meta name="robots" content="noindex,nofollow,noarchive"></head>', 1)
for f in out.rglob("*.html"):
    f.write_text(sanitize(f.read_text(encoding="utf-8")), encoding="utf-8")
app = out / "assets" / "app.js"
code = isolate(app.read_text(encoding="utf-8"))
assert code.count("function renderHistoryChart(target,history){") == 1
start = code.index("function renderHistoryChart(target,history){")
end = code.index("function gameProfile(", start)
code = code[:start] + (root / "price-history" / "chart.js").read_text(encoding="utf-8") + "\n" + code[end:]
app.write_text(code, encoding="utf-8")
style = out / "assets" / "style.css"
style.write_text(style.read_text(encoding="utf-8") + (root / "price-history" / "chart.css").read_text(encoding="utf-8"), encoding="utf-8")
(out / "build.json").write_text(json.dumps({"previewCommit":os.environ.get("GITHUB_SHA","local"),"trial":"all-platform-price-history","version":(src/"VERSION").read_text().strip()}),encoding="utf-8")
