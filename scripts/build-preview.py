"""Build a disposable public preview. Never writes to production or its workflows."""
import json, os, re, shutil, base64, lzma, hashlib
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
for name in ("preview.css", "preview.js", "preview-map.svg", "preview-map-d.svg", "preview-map-e.svg", "preview-map-e-dark.svg", "preview-approved-logo.svg", "preview-map-blend.svg", "preview-map-original.svg", "preview-thumb-placeholder.svg"):
    shutil.copy2(root / "overlay" / name, out / "assets" / name)

# Decode the exact approved vector asset; fail if even one byte differs.
cover = lzma.decompress(base64.b64decode((root / "overlay" / "preview-cover-approved.svg.xz.b64").read_text().strip(), validate=True))
assert hashlib.sha256(cover).hexdigest() == "2d34007db48ae837d437a280665743b2fd52f63e44eefe8284986ff77a29b53a"
(out / "assets" / "preview-cover-approved.svg").write_bytes(cover)

def isolate_storage(s):
    return s.replace("'meva-theme'", "'meva-preview-theme'").replace("'meva-library'", "'meva-preview-library'").replace('"meva-theme"', '"meva-preview-theme"').replace('"meva-library"', '"meva-preview-library"')

app = out / "assets/app.js"
app_js = isolate_storage(app.read_text())
old_share = "const url=new URL(path,location.href).href;"
assert app_js.count(old_share) == 1
app_js = app_js.replace(old_share, "const target=new URL(path,location.href);target.searchParams.set('design',document.documentElement.dataset.previewDesign||'a');const url=target.href;")
assert app_js.count("function renderSettings(){\n  app.innerHTML='<div class=\"settings-page\"><div class=\"section-head compact-head\"><h1>設定</h1><a href=\"#games\">ゲーム一覧へ →</a></div><section class=\"my-section\"><h2>バックアップ・復元</h2><p class=\"muted\">お気に入り・購入済み情報と、以前の購入候補・検索条件をJSONファイルで保存します。データは端末内に保存され、ログイン・自動同期はありません。</p><div class=\"my-backup\"><button type=\"button\" class=\"secondary\" id=\"my-export\">エクスポート</button><label for=\"my-import-mode\">復元方法</label><select id=\"my-import-mode\"><option value=\"merge\">既存データに統合</option><option value=\"replace\">既存データを上書き</option></select><label for=\"my-import\">JSONファイルを選択</label><input type=\"file\" id=\"my-import\" accept=\".json,application/json\"><button type=\"button\" class=\"secondary\" id=\"my-import-apply\">内容を確認して復元</button><p id=\"my-backup-status\" role=\"status\" class=\"muted\"></p></div></section><section class=\"my-section\" id=\"legacy-settings\" hidden></section></div>';\n  document.querySelector('#my-export').onclick=()=>{\n    if(!window.confirm('この端末のライブラリ情報をJSONファイルに保存しますか？'))return;\n    const blob=new Blob([JSON.stringify(MevaLibrary.serialize(personal),null,2)+'\\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='meva-library-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);\n  };\n  document.querySelector('#my-import-apply').onclick=async()=>{\n    const file=document.querySelector('#my-import').files?.[0],status=document.querySelector('#my-backup-status'),replace=document.querySelector('#my-import-mode').value==='replace';\n    if(!file){status.textContent='ファイルを選択してください。';return;}\n    try{\n      if(file.size>2000000)throw Error('ファイルが大きすぎます。');\n      const incoming=MevaLibrary.parseBackup(await file.text());if(!status.isConnected)return;\n      const preview='お気に入り '+incoming.favorites.size+'件／購入済み '+incoming.owned.size+'機種／購入候補 '+incoming.candidates.size+'機種／検索条件 '+incoming.queries.length+'件';\n      if(!window.confirm(preview+'\\n'+(replace?'現在のデータをすべて上書きします。':'現在のデータに統合します。')+'復元しますか？'))return;\n      const merged=MevaLibrary.combine(personal,incoming,replace);\n      Object.assign(personal,merged);const saved=savePersonal();renderLegacySettings();loadRecordIndex();status.textContent=saved?'復元しました。':'復元しましたが端末に保存できませんでした。';\n      document.querySelector('#my-import').value='';\n    }catch(e){status.textContent='復元できません：'+e.message;}\n  };\n\n  renderLegacySettings();\n}\n") == 1
app_js = app_js.replace("function renderSettings(){\n  app.innerHTML='<div class=\"settings-page\"><div class=\"section-head compact-head\"><h1>設定</h1><a href=\"#games\">ゲーム一覧へ →</a></div><section class=\"my-section\"><h2>バックアップ・復元</h2><p class=\"muted\">お気に入り・購入済み情報と、以前の購入候補・検索条件をJSONファイルで保存します。データは端末内に保存され、ログイン・自動同期はありません。</p><div class=\"my-backup\"><button type=\"button\" class=\"secondary\" id=\"my-export\">エクスポート</button><label for=\"my-import-mode\">復元方法</label><select id=\"my-import-mode\"><option value=\"merge\">既存データに統合</option><option value=\"replace\">既存データを上書き</option></select><label for=\"my-import\">JSONファイルを選択</label><input type=\"file\" id=\"my-import\" accept=\".json,application/json\"><button type=\"button\" class=\"secondary\" id=\"my-import-apply\">内容を確認して復元</button><p id=\"my-backup-status\" role=\"status\" class=\"muted\"></p></div></section><section class=\"my-section\" id=\"legacy-settings\" hidden></section></div>';\n  document.querySelector('#my-export').onclick=()=>{\n    if(!window.confirm('この端末のライブラリ情報をJSONファイルに保存しますか？'))return;\n    const blob=new Blob([JSON.stringify(MevaLibrary.serialize(personal),null,2)+'\\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='meva-library-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);\n  };\n  document.querySelector('#my-import-apply').onclick=async()=>{\n    const file=document.querySelector('#my-import').files?.[0],status=document.querySelector('#my-backup-status'),replace=document.querySelector('#my-import-mode').value==='replace';\n    if(!file){status.textContent='ファイルを選択してください。';return;}\n    try{\n      if(file.size>2000000)throw Error('ファイルが大きすぎます。');\n      const incoming=MevaLibrary.parseBackup(await file.text());if(!status.isConnected)return;\n      const preview='お気に入り '+incoming.favorites.size+'件／購入済み '+incoming.owned.size+'機種／購入候補 '+incoming.candidates.size+'機種／検索条件 '+incoming.queries.length+'件';\n      if(!window.confirm(preview+'\\n'+(replace?'現在のデータをすべて上書きします。':'現在のデータに統合します。')+'復元しますか？'))return;\n      const merged=MevaLibrary.combine(personal,incoming,replace);\n      Object.assign(personal,merged);const saved=savePersonal();renderLegacySettings();loadRecordIndex();status.textContent=saved?'復元しました。':'復元しましたが端末に保存できませんでした。';\n      document.querySelector('#my-import').value='';\n    }catch(e){status.textContent='復元できません：'+e.message;}\n  };\n\n  renderLegacySettings();\n}\n", "const previewBackupMarkup='<section class=\"my-section\"><h2>バックアップ・復元</h2><p class=\"muted\">お気に入り・購入済み情報と、以前の購入候補・検索条件をJSONファイルで保存します。データは端末内に保存され、ログイン・自動同期はありません。</p><div class=\"my-backup\"><button type=\"button\" class=\"secondary\" id=\"my-export\">エクスポート</button><label for=\"my-import-mode\">復元方法</label><select id=\"my-import-mode\"><option value=\"merge\">既存データに統合</option><option value=\"replace\">既存データを上書き</option></select><label for=\"my-import\">JSONファイルを選択</label><input type=\"file\" id=\"my-import\" accept=\".json,application/json\"><button type=\"button\" class=\"secondary\" id=\"my-import-apply\">内容を確認して復元</button><p id=\"my-backup-status\" role=\"status\" class=\"muted\"></p></div></section><section class=\"my-section\" id=\"legacy-settings\" hidden></section>';\nfunction previewIsJ2(){return document.documentElement.dataset.previewDesign==='j2r';}\nfunction bindPreviewBackup(root){\n  root.querySelector('#my-export').onclick=()=>{\n    if(!window.confirm('この端末のライブラリ情報をJSONファイルに保存しますか？'))return;\n    const blob=new Blob([JSON.stringify(MevaLibrary.serialize(personal),null,2)+'\\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='meva-library-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);\n  };\n  root.querySelector('#my-import-apply').onclick=async()=>{\n    const file=root.querySelector('#my-import').files?.[0],status=root.querySelector('#my-backup-status'),replace=root.querySelector('#my-import-mode').value==='replace';\n    if(!file){status.textContent='ファイルを選択してください。';return;}\n    try{\n      if(file.size>2000000)throw Error('ファイルが大きすぎます。');\n      const incoming=MevaLibrary.parseBackup(await file.text());if(!status.isConnected)return;\n      const preview='お気に入り '+incoming.favorites.size+'件／購入済み '+incoming.owned.size+'機種／購入候補 '+incoming.candidates.size+'機種／検索条件 '+incoming.queries.length+'件';\n      if(!window.confirm(preview+'\\n'+(replace?'現在のデータをすべて上書きします。':'現在のデータに統合します。')+'復元しますか？'))return;\n      const merged=MevaLibrary.combine(personal,incoming,replace);\n      Object.assign(personal,merged);const saved=savePersonal();renderLegacySettings();if(document.querySelector('#game-results'))gameRows();loadRecordIndex();status.textContent=saved?'復元しました。':'復元しましたが端末に保存できませんでした。';\n      root.querySelector('#my-import').value='';\n    }catch(e){status.textContent='復元できません：'+e.message;}\n  };\n\n  renderLegacySettings();\n}\nfunction renderSettings(){\n  app.innerHTML='<div class=\"settings-page\"><div class=\"section-head compact-head\"><h1>設定</h1><a href=\"#games\">ゲーム一覧へ →</a></div>'+previewBackupMarkup+'</div>';\n  bindPreviewBackup(app);\n}\nfunction syncPreviewBackup(open=false){\n  const host=document.querySelector('#preview-footer-backup');\n  if(!host)return;\n  if(!previewIsJ2()){host.hidden=true;host.replaceChildren();host.open=false;return;}\n  host.hidden=false;\n  if(!host.querySelector('#my-export')){\n    host.innerHTML='<summary>データのバックアップ・復元</summary><div class=\"preview-backup-body\">'+previewBackupMarkup+'</div>';\n    bindPreviewBackup(host);\n  }\n  if(open){host.open=true;requestAnimationFrame(()=>host.scrollIntoView({block:'nearest'}));}\n}\ndocument.addEventListener('meva-preview-design-change',()=>{\n  if(!games.length)return;\n  if(previewIsJ2()&&/^#(?:settings|my)(?:[/?]|$)/.test(location.hash))route();\n  else syncPreviewBackup();\n});\n")
assert app_js.count("  hideGameDialog();const base=baseRoute(hash);") == 1
app_js = app_js.replace("  hideGameDialog();const base=baseRoute(hash);", "  if(previewIsJ2()&&/^(?:settings|my)$/.test(page)){\n    history.replaceState(null,'','#games');renderBase(baseRoute('#games'));syncPreviewBackup(true);return;\n  }\n  syncPreviewBackup();\n  hideGameDialog();const base=baseRoute(hash);")
assert app_js.count("  const [page,rawId]=hash.slice(1).split('?')[0].split('/');") == 1
app_js = app_js.replace("  const [page,rawId]=hash.slice(1).split('?')[0].split('/');", "  const [page,rawId]=hash.slice(1).split('?')[0].split('/');\n  if(page==='game')syncPreviewBackup();")
assert app_js.count("saveLibraryOrWarn();loadRecordIndex();move.textContent='お気に入りに追加済み';") == 1
app_js = app_js.replace("saveLibraryOrWarn();loadRecordIndex();move.textContent='お気に入りに追加済み';", "saveLibraryOrWarn();if(document.querySelector('#game-results'))gameRows();loadRecordIndex();move.textContent='お気に入りに追加済み';")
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
    if relative == Path("index.html"):
        anchor = '<p class="settings-link">'
        assert s.count(anchor) == 1
        s = s.replace(anchor, '<details id="preview-footer-backup" class="preview-footer-backup" hidden></details>' + anchor)
    else:
        s = s.replace('</div></footer>', f'<p class="preview-static-backup"><a href="{prefix}?design=j2r#settings">データのバックアップ・復元</a></p></div></footer>', 1)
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
