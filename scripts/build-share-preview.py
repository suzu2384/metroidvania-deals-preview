from pathlib import Path
import shutil,re
src=Path("share-production")
out=Path("_site/share")
out.mkdir(parents=True,exist_ok=True)
for name in ("assets","data"):
    shutil.copytree(src/name,out/name)
html=(src/"index.html").read_text()
html=re.sub(r'<link\b[^>]*rel="(?:canonical|alternate|manifest)"[^>]*>','',html)
html=html.replace("</head>",'<meta name="robots" content="noindex,nofollow"><style>.share-bar a,.share-bar button{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;padding:4px;box-sizing:border-box}.share-bar svg{width:24px;height:24px}.share-bar a:focus-visible,.share-bar button:focus-visible{outline:3px solid currentColor;outline-offset:3px}</style></head>')
html=html.replace("meva-library","meva-share-preview-library").replace("meva-theme","meva-share-preview-theme")
(out/"index.html").write_text(html)
app=out/"assets/app.js"
s=app.read_text().replace("meva-library","meva-share-preview-library").replace("meva-theme","meva-share-preview-theme")
icons={
"Xで共有":("Xで共有",'<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor"><path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.64 7.584H.47l8.6-9.835L0 1.154h7.594l5.243 6.932 6.064-6.933ZM17.61 20.644h2.039L6.488 3.24H4.3z"/></svg>'),
"LINE":("LINEで共有",'<span aria-hidden="true" style="display:inline-flex;width:40px;height:40px;align-items:center;justify-content:center;background:#06C755;color:white;border-radius:8px;font-size:12px;font-weight:bold">LINE</span>'),
"URLコピー":("URLをコピー",'<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/></svg>'),
"共有":("共有",'<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-4M9 14l6 4"/></svg>')
}
start=s.index("function shareBar(")
end=s.index("document.addEventListener",start)
part=s[start:end]
for old,(label,icon) in icons.items():
    needle=">"+old+"</"
    assert part.count(needle)==1,old
    part=part.replace(needle,' aria-label="'+label+'" title="'+label+'">'+icon+"</")
s=s[:start]+part+s[end:]
app.write_text(s)
