"""Build a disposable public preview. Never writes to production or its workflows."""
import json, os, re, shutil
from pathlib import Path
from html import escape

root = Path(__file__).resolve().parents[1]
source = root / "production"
out = root / "_site"
source_sha = (root / "source.txt").read_text().strip()
version = (source / "VERSION").read_text().strip()
live = "https://suzu2384.github.io/metroidvania-deals/"
preview = "https://suzu2384.github.io/metroidvania-deals-preview/"
if out.exists():
    shutil.rmtree(out)
out.mkdir()
for name in ("assets", "data"):
    shutil.copytree(source / name, out / name)
shutil.copy2(source / "index.html", out / "index.html")
for name in ("games", "articles"):
    shutil.copytree(source / "_seo" / name, out / name)
for name in ("preview.css", "preview.js", "preview-map.svg", "preview-map-d.svg", "preview-map-e.svg", "preview-map-e-dark.svg", "preview-approved-logo.svg", "preview-map-blend.svg", "preview-map-original.svg"):
    shutil.copy2(root / "overlay" / name, out / "assets" / name)

def isolate_storage(s):
    return s.replace("'meva-theme'", "'meva-preview-theme'").replace("'meva-library'", "'meva-preview-library'").replace('"meva-theme"', '"meva-preview-theme"').replace('"meva-library"', '"meva-preview-library"')

app = out / "assets/app.js"
app_js = isolate_storage(app.read_text())
old_share = "const url=new URL(path,location.href).href;"
assert app_js.count(old_share) == 1
app_js = app_js.replace(old_share, "const target=new URL(path,location.href);target.searchParams.set('design',document.documentElement.dataset.previewDesign||'a');const url=target.href;")
app.write_text(app_js, encoding="utf-8")
for file in out.rglob("*.html"):
    relative = file.relative_to(out)
    prefix = "../" * (len(relative.parts) - 1) or "./"
    s = isolate_storage(file.read_text())
    s = s.replace(live, preview)
    s = re.sub(r'<link\b[^>]*\brel="(?:canonical|alternate|manifest|apple-touch-icon)"[^>]*>', "", s)
    s = re.sub(r'<script type="application/ld\+json">.*?</script>', "", s, flags=re.S)
    s = re.sub(r'<title>(.*?)</title>', r'<title>[デザイン確認用] \1</title>', s, count=1, flags=re.S)
    s = s.replace("</head>", f'<meta name="robots" content="noindex,nofollow,noarchive"><link rel="stylesheet" href="{prefix}assets/preview.css?v={os.environ.get("GITHUB_SHA","local")}"><script src="{prefix}assets/preview.js?v={os.environ.get("GITHUB_SHA","local")}"></script></head>', 1)
    s = s.replace('<strong>メヴァ<span class="accent">ディール</span></strong>', '<strong><span class="brand-me">メ</span><span class="brand-va">ヴァ</span><span class="accent brand-deals">ディール</span></strong>')
    s = s.replace('<small>METROIDVANIA DEALS</small></span></a>', '<small><b>ME</b>TROID<b>VA</b>NIA <b>DEALS</b></small></span></a>')
    if relative != Path("index.html"):
        s = s.replace('<span><strong><span class="brand-me">', '<span class="brand-mark" aria-hidden="true">' + '<i></i>'*9 + '</span><span><strong><span class="brand-me">', 1)
    s = re.sub(r'(<a class="brand"[^>]*>)(.*?)(</a>)', lambda m: m.group(1) + m.group(2) + f'<img class="preview-approved-logo" src="{prefix}assets/preview-approved-logo.svg" alt="メヴァディール METROIDVANIA DEALS" width="1016" height="320">' + m.group(3), s, count=1, flags=re.S)
    # Use actual SVG and label elements rather than masked pseudo-elements.
    nav_icons = {
        "ゲーム一覧": '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
        "ブログ": '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    }
    def decorate_nav(match):
        nav = match.group(0)
        for label, shapes in nav_icons.items():
            icon = '<svg class="preview-nav-icon" aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + shapes + '</svg>'
            nav = re.sub(r'(>)(\s*' + re.escape(label) + r'\s*)(</a>)', lambda m: m.group(1) + icon + '<span class="preview-nav-label">' + m.group(2).strip() + '</span>' + m.group(3), nav)
        return nav
    s = re.sub(r'<nav\b[^>]*>.*?</nav>', decorate_nav, s, count=1, flags=re.S)
    if relative == Path("index.html"):
        assert s.count('class="preview-nav-icon"') == 2
    bar = ('<aside class="preview-bar" aria-label="デザイン確認用"><div class="preview-inner">'
           '<span class="preview-label">デザイン確認用</span>'
           '<label for="preview-design" class="preview-sr">デザイン案</label>'
           '<select id="preview-design"><option value="base">現行</option><option value="a">A 探索地図</option><option value="b">B ゲーム情報誌</option><option value="c">C データ図鑑</option><option value="d">D 統合案</option><option value="e">E 雑誌・大判地図</option><option value="f">F ネイビー・赤</option><option value="g">G ブルー・黄</option><option value="h">H 紫・コーラル</option><option value="i">I 王道情報誌</option><option value="j">J ポップ週刊誌</option><option value="j1">J-1 控えめな丸み</option><option value="j2">J-2 適度な丸み</option><option value="j2r">J-2 修正版</option><option value="j3">J-3 強めの丸み</option><option value="k">K 専門図鑑誌</option></select>'
           f'<a href="{live}" target="_blank" rel="noopener">本番 ↗</a>'
           '</div></aside>')
    s = s.replace('</header>', '</header>' + bar, 1)
    s = re.sub(r'href="\./(feed(?:-[a-z0-9]+)?\.xml)"', lambda m: 'href="' + live + m.group(1) + '"', s)
    s = s.replace('RSS購読</summary>', '本番RSS購読</summary>')
    file.write_text(s, encoding="utf-8")
# Allow crawlers to read noindex; do not publish a sitemap or a PWA manifest.
(out / "robots.txt").write_text("User-agent: *\nAllow: /\n", encoding="utf-8")
(out / ".nojekyll").touch()
(out / "preview-build.json").write_text(json.dumps({"sourceCommit": source_sha, "sourceVersion": version, "previewCommit": os.environ.get("GITHUB_SHA","local")}, indent=2) + "\n")
assert not (out / ".github").exists()
assert not (out / "sitemap.xml").exists()
assert not (out / "manifest.json").exists()
assert "'meva-preview-library'" in app.read_text() and "'meva-library'" not in app.read_text()
for file in out.rglob("*.html"):
    s = file.read_text()
    assert 'name="robots" content="noindex,nofollow,noarchive"' in s, file
    assert 'class="preview-bar"' in s, file
    assert 'rel="canonical"' not in s and 'application/ld+json' not in s, file
    assert "'meva-theme'" not in s, file
print("Preview built from", source_sha, "version", version)
