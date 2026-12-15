"""Phase 2: isolated placement preview on the current production design."""
import os,re,shutil,json,hashlib,base64
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=root/"mascot-production"
out=root/"_site"/"mascot"
assert (src/"VERSION").read_text().strip()=="1.28.0"
out.mkdir()
for name in ("assets","data"):
    shutil.copytree(src/name,out/name)
for name in ("games","articles"):
    shutil.copytree(src/"_seo"/name,out/name)
for f in src.glob("feed*.xml"):
    shutil.copy2(f,out/f.name)
for f in (root/"mascot").glob("*.webp.b64"):
    b=base64.b64decode(f.read_text().strip(),validate=True)
    expected={"vaal.webp.b64":"2ebf0fdcc523b2a1b0211ef13211ce6c76c9fc896d8313300df2e19a9685524a","medi.webp.b64":"3e29690c8f64887ad83ea42eae2f94f765b4678733e91c142f57220e6fae718f"}[f.name]
    assert hashlib.sha256(b).hexdigest()==expected,f.name
    (out/"assets"/f.name.removesuffix(".b64")).write_bytes(b)
for f in ("mascot-preview.css","mascot-preview.js"):
    shutil.copy2(root/"mascot"/f,out/"assets"/f)
def isolated(s):
    return s.replace("meva-library","meva-mascot-preview-library").replace("meva-theme","meva-mascot-preview-theme")
def sanitize(s):
    s=isolated(s)
    s=re.sub(r'<link\b[^>]*\brel="(?:canonical|alternate|manifest|apple-touch-icon)"[^>]*>','',s)
    s=re.sub(r'<script type="application/ld\+json">.*?</script>','',s,flags=re.S)
    s=re.sub(r'<meta\b[^>]*(?:property="og:|name="twitter:)[^>]*>','',s)
    s=s.replace('</head>','<meta name="robots" content="noindex,nofollow,noarchive"></head>',1)
    s=s.replace('<title>','<title>[配置確認用] ',1)
    return s
for f in out.rglob("*.html"):
    f.write_text(sanitize(f.read_text()),encoding="utf-8")
app=out/"assets"/"app.js"
app.write_text(isolated(app.read_text()),encoding="utf-8")
version=os.environ.get("GITHUB_SHA","local")[:12]
html=sanitize((src/"index.html").read_text())
html=html.replace("</head>",f'<link rel="stylesheet" href="./assets/mascot-preview.css?v={version}"><script defer src="./assets/mascot-preview.js?v={version}"></script></head>',1)
menu='<p class="mascot-preview-footer"><a href="./preview.html">配置確認メニュー（試作）</a> · 本番とは別の確認環境</p>'
html=html.replace("</footer>",menu+"</footer>",1)
(out/"index.html").write_text(html,encoding="utf-8")
# Standalone view uses the actual v1.28 header/styles, without starting the SPA.
def static_page(body):
    s=re.sub(r'<script defer[^>]*></script>','',html)
    s=s.replace('href="#games"','href="./#games"').replace('href="#blog"','href="./#blog"')
    s=re.sub(r'<div id="app" aria-live="polite">.*?</div></main>',lambda _:body+'</main>',s,count=1,flags=re.S)
    return s
(out/"404.html").write_text(static_page('''<section class="mascot-404 empty"><div class="mascot-pair"><img src="./assets/vaal.webp" alt="ヴァール"><img src="./assets/medi.webp" alt="メディ"></div><div><h1>404 — 未探索エリア</h1><p>お探しのページが見つかりませんでした。</p><p class="mascot-speech">どうやら道を間違えたみたいね。<br>ゲーム一覧に戻って、もう一度探しましょう。</p><a class="primary" href="./#games">ゲーム一覧へ戻る</a></div></section>'''),encoding="utf-8")
(out/"error.html").write_text(static_page('''<div class="section-head compact-head"><h1>ゲーム一覧</h1></div><div class="empty mascot-empty"><img class="mascot-character" src="./assets/medi.webp" alt="メディ"><div class="mascot-copy"><strong>データを読み込めませんでした。</strong><p>通信状況をご確認のうえ、もう一度お試しください。</p><a class="primary" href="./#games">再試行</a></div></div><p class="note">これはエラー画面の配置例です。実際のデータ取得は失敗していません。</p>'''),encoding="utf-8")
(out/"preview.html").write_text(static_page('''<div class="section-head compact-head"><h1>マスコット配置確認</h1></div><article class="detail mascot-menu"><p>v1.28.0 の本番デザインを使った Phase 2 の試作です。仮素材は採用画像の縮小切り抜き。新規ポーズ・表情は未制作です。</p><div class="mascot-menu-grid"><a href="./#games"><b>通常のゲーム一覧</b><small>マスコットなし・現状維持</small></a><a href="./#games?q=MEVA_PREVIEW_NO_MATCH_20261215"><b>検索結果 0件</b><small>メディを横に配置</small></a><a href="./?size=small#games?q=MEVA_PREVIEW_NO_MATCH_20261215"><b>検索結果 0件（小）</b><small>小さい素材で比較</small></a><a href="./#games?favoriteOnly=1"><b>お気に入り 0件</b><small>試作用の独立したライブラリ</small></a><a href="./#blog"><b>ブログ A：小さな案内役</b><small>先頭カードの既存ゲーム画像を維持</small></a><a href="./?cover=feature#blog"><b>ブログ B：双子の特集カバー</b><small>先頭カードのみ・ゲーム画像との比較</small></a><a href="./?cover=off#blog"><b>ブログ C：現行カバー</b><small>変更なし</small></a><a href="./404.html"><b>404 未探索エリア</b><small>双子のイラスト</small></a><a href="./error.html"><b>読み込みエラー</b><small>メディによる案内（模擬）</small></a></div><p class="note">各画面の最下部に、このメニューへ戻るリンクがあります。検索・絞り込み・お気に入りなどは実際に操作可能です。本番のデータやお気に入りには反映しません。</p></article>'''),encoding="utf-8")
(out/"build.json").write_text(json.dumps({"previewCommit":os.environ.get("GITHUB_SHA","local"),"productionCommit":"879b0d86c7b601f4bf61e0bece3a799c03202fcc","version":"1.28.0","phase":2}),encoding="utf-8")
