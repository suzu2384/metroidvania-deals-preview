"""Independent, header-only trial based on production v1.29.1."""
import os,re,shutil,json,hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=root/"heading-production"
out=root/"_site"/"mascot-heading"
assert (src/"VERSION").read_text().strip()=="1.29.1"
out.mkdir(parents=True)
for name in ("assets","data"):
    shutil.copytree(src/name,out/name)
for name in ("games","articles"):
    shutil.copytree(src/"_seo"/name,out/name)
for f in src.glob("feed*.xml"):
    shutil.copy2(f,out/f.name)
asset=root/"heading"/"heading-mascots.webp"
assert hashlib.sha256(asset.read_bytes()).hexdigest()=="8f6d39578a64c206bc847dfaf7e5b3f80aa901bd77304b123b726237b2aa6e4a"
shutil.copy2(asset,out/"assets"/asset.name)
corner=root/"heading"/"heading-corner.webp"
assert hashlib.sha256(corner.read_bytes()).hexdigest()=="a5d842b79f367d4ee552c057e04cd8f9dceaf248db0ad363d2c3aa2b9d7abc0e"
shutil.copy2(corner,out/"assets"/corner.name)
# Pre-filtered sprites: one pixel-exact asset for each CSS size and display density.
for size in (40,52,56,66):
    for density in (1,2,3):
        sprite=root/"heading"/f"heading-corner-{size}-{density}x.webp"
        shutil.copy2(sprite,out/"assets"/sprite.name)
shutil.copy2(root/"heading"/"heading-preview.css",out/"assets"/"heading-preview.css")
def isolate(s):
    return s.replace("meva-library","meva-heading-preview-library").replace("meva-theme","meva-heading-preview-theme")
def sanitize(s):
    s=isolate(s)
    s=re.sub(r'<link\b[^>]*\brel="(?:canonical|alternate|manifest|apple-touch-icon)"[^>]*>','',s)
    s=re.sub(r'<script type="application/ld\+json">.*?</script>','',s,flags=re.S)
    s=re.sub(r'<meta\b[^>]*(?:property="og:|name="twitter:")[^>]*>','',s)
    s=re.sub(r'<meta\b[^>]*name="robots"[^>]*>','',s)
    return s.replace('</head>','<meta name="robots" content="noindex,nofollow,noarchive"></head>',1).replace('<title>','<title>[見出し配置プレビュー] ',1)
for f in out.rglob("*.html"):
    f.write_text(sanitize(f.read_text()),encoding="utf-8")
app=out/"assets"/"app.js"
code=isolate(app.read_text())
for title,name in (("ゲーム一覧","vaal"),("ブログ・新着記事","medi")):
    marker=f'<div class="section-head compact-head"><h1>{title}</h1>'
    assert code.count(marker)==1,title
    code=code.replace(marker,marker+f'<span class="heading-mascot heading-mascot-{name}" aria-hidden="true"></span>',1)
app.write_text(code,encoding="utf-8")
version=os.environ.get("GITHUB_SHA","local")[:12]
html=sanitize((src/"index.html").read_text())
html=html.replace("</head>",f'<link rel="stylesheet" href="./assets/heading-preview.css?v={version}"><script>const headingPlacement=new URLSearchParams(location.search).get("heading");document.documentElement.dataset.headingPlacement=["leading","title","corner"].includes(headingPlacement)?headingPlacement:"count";</script></head>',1)
# Separate cache key for preview-only app script.
html=html.replace("assets/app.js?v=1.29.1",f"assets/app.js?v=heading-{version}")
html=html.replace("</footer>",'<p class="footer-notice">見出し配置の確認用プレビュー（本番環境とは別）</p></footer>',1)
(out/"index.html").write_text(html,encoding="utf-8")
(out/"build.json").write_text(json.dumps({"previewCommit":os.environ.get("GITHUB_SHA","local"),"productionCommit":"b33570525117fbd94bf5a7b1a907d79cadeab538","version":"1.29.1","trial":"heading-only"}),encoding="utf-8")

