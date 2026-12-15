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
    expected={"vaal.webp.b64":"2ebf0fdcc523b2a1b0211ef13211ce6c76c9fc896d8313300df2e19a9685524a","medi.webp.b64":"3e29690c8f64887ad83ea42eae2f94f765b4678733e91c142f57220e6fae718f","medi-search.webp.b64":"232995bd361869180c14c5f82056c1e7b048510472d06606e60c0f5871534f93","medi-guide.webp.b64":"27783987c3907cc94bc11bd786e7928a05c5362b197bdbe0494ba565caae46d3","vaal-pick.webp.b64":"5389494728ed5e43afa8e06862b5a758e3b056dbc46fe36ad02653a5029e74e5","vaal-zero.webp.b64":"34c70db72659020b7c4deefe8aff562ecaeab377d617e536a5ad58c343c06be3","medi-zero.webp.b64":"865f869f1134362ceb246b7ea36936ec5fe0b33fc46bc80029480ca705f7c326"}[f.name]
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
(out/"error.html").write_text(static_page('''<div class="section-head compact-head"><h1>ゲーム一覧</h1></div><div class="empty mascot-empty"><img class="mascot-character" src="./assets/medi-search.webp" alt="メディ"><div class="mascot-copy"><strong>データを読み込めませんでした。</strong><p>通信状況をご確認のうえ、もう一度お試しください。</p><a class="primary" href="./#games">再試行</a></div></div><p class="note">これはエラー画面の配置例です。実際のデータ取得は失敗していません。</p>'''),encoding="utf-8")
(out/"preview.html").write_text(static_page('''<div class="section-head compact-head"><h1>マスコット配置確認</h1></div><article class="detail mascot-menu"><p>v1.28.0の実際の画面で、PCでは余白を使い、スマホでは小さなカットに切り替える試作です。ポーズは前回のモックから切り出した仮素材です。</p><h2>ブログカードの地紋比較（新規）</h2><p>ゲーム画像や本文の配置を変えず、白い部分の右下にだけキャラクターを描画します。ヴァールとメディは交互に表示します。</p><div class="mascot-menu-grid"><a href="./?watermark=mono#blog"><b>A：薄い青系の単色風</b><small>半身・11%（スマホは約7%）</small></a><a href="./?watermark=color#blog"><b>B：薄いカラー</b><small>半身・13%（スマホは約8%）</small></a><a href="./?watermark=face#blog"><b>C：顔の大きな地紋</b><small>顔寄り・10%（スマホは約6.5%）</small></a><a href="./?watermark=silhouette#blog"><b>D：シルエット</b><small>青い影・10%（スマホは約6.5%）</small></a><a href="./?watermark=mono&amp;strength=faint#blog"><b>さらに薄く</b><small>6%（スマホは約4%）</small></a><a href="./?watermark=mono&amp;strength=strong#blog"><b>少し濃く</b><small>18%（スマホは約12%）</small></a><a href="./?watermark=mono&amp;scope=alternate#blog"><b>1枚おきに表示</b></a><a href="./?watermark=mono&amp;scope=first#blog"><b>先頭カードだけ</b></a><a href="./?watermark=mono&amp;mobile=off#blog"><b>スマホでは非表示</b></a><a href="./?watermark=off#blog"><b>地紋なし（現行）</b></a></div><p class="note">既存の縮小仮素材で検証しています。単色風はCSSによる色変換で、専用線画ではありません。</p><h2>PC・スマホ共通（自動切替）</h2><div class="mascot-menu-grid"><a href="./#games"><b>通常のゲーム一覧</b><small>キャラなし・現状維持</small></a><a href="./#games?q=MEVA_PREVIEW_NO_MATCH_20261215"><b>検索結果0件</b><small>添付イラストのヴァール／メディをランダムに表示</small></a><a href="./?mascot=vaal#games?q=MEVA_PREVIEW_NO_MATCH_20261215"><b>検索0件：ヴァール</b><small>確認用固定表示</small></a><a href="./?mascot=medi#games?q=MEVA_PREVIEW_NO_MATCH_20261215"><b>検索0件：メディ</b><small>確認用固定表示</small></a><a href="./#games?favoriteOnly=1"><b>お気に入り0件</b><small>本を持って案内するメディ</small></a><a href="./#blog"><b>ブログ一覧</b><small>先頭記事にヴァールの小さなカット</small></a><a href="./404.html"><b>404 未探索エリア</b><small>双子・スマホは縮小</small></a><a href="./error.html"><b>読み込みエラー（模擬）</b><small>メディの案内</small></a></div><p>ブログ一覧から記事を開くとメディの補足メモも確認できます。</p><h2>最小構成の比較（PCでも小さく表示）</h2><div class="mascot-menu-grid"><a href="./?layout=compact#games?q=MEVA_PREVIEW_NO_MATCH_20261215"><b>検索0件：小カット</b></a><a href="./?layout=compact#games?favoriteOnly=1"><b>お気に入り0件：小カット</b></a><a href="./?layout=compact#blog"><b>ブログ：小カット</b></a><a href="./?layout=off#blog"><b>ブログ：キャラなし</b></a></div><h2>主張が強い比較例（採用候補外）</h2><div class="mascot-menu-grid"><a href="./?layout=large#games?q=MEVA_PREVIEW_NO_MATCH_20261215"><b>検索0件：大きめ</b></a><a href="./?layout=large&amp;cover=feature#blog"><b>ブログ：双子の特集カバー</b></a></div><p class="note">本番のデータ・お気に入り・デザインは変更していません。各画面の下に確認メニューへのリンクがあります。</p></article>'''),encoding="utf-8")
(out/"build.json").write_text(json.dumps({"previewCommit":os.environ.get("GITHUB_SHA","local"),"productionCommit":"879b0d86c7b601f4bf61e0bece3a799c03202fcc","version":"1.28.0","phase":2}),encoding="utf-8")
