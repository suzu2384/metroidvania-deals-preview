'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),{spawn,spawnSync}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../_site');
const browser=['google-chrome','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chrome required');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer((req,res)=>{
  let p=new URL(req.url,'http://localhost').pathname.replace(/^\/metroidvania-deals-preview\//,'');
  const f=path.resolve(root,p+(p.endsWith('/')||p===''?'index.html':''));
  if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
});
const delay=ms=>new Promise(r=>setTimeout(r,ms));let chrome,profile,socket;
async function main(){
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let page;
  for(let i=0;i<3&&!page;i++){
    profile=fs.mkdtempSync(path.join(os.tmpdir(),'meva-preview-'));
    chrome=spawn(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
    for(let j=0;j<150&&!page;j++){
      try{const port=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];page=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(p=>p.type==='page');}catch{}
      if(!page)await delay(100);
    }
    if(!page){chrome.kill();await delay(200);fs.rmSync(profile,{recursive:true,force:true});}
  }
  assert.ok(page,'Chrome startup');
  socket=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r,j)=>{socket.addEventListener('open',r,{once:true});socket.addEventListener('error',j,{once:true});});
  let seq=0;const pending=new Map();
  socket.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const [r,j]=pending.get(m.id);pending.delete(m.id);m.error?j(Error(m.error.message)):r(m.result);}});
  const call=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,[r,j]);socket.send(JSON.stringify({id,method,params}));});
  const ev=async expression=>{const v=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);return v.result.value;};
  const wait=async expression=>{for(let i=0;i<120;i++){if(await ev(expression))return;await delay(100);}throw Error('Timeout '+expression);};
  await call('Network.enable');await call('Network.setBlockedURLs',{urls:['https://*']});await call('Page.enable');
  const url='http://127.0.0.1:'+server.address().port+'/metroidvania-deals-preview/';
  const m=url+'mascot/';
  for(const [width,height,cols] of [[1280,900,4],[375,667,1],[320,568,1]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await call('Page.navigate',{url:m+'#games'});
    await wait('document.querySelectorAll(".game-card:not(.skeleton-card)").length>10');
    assert.equal(await ev('document.querySelectorAll("#app .mascot-character").length'),0);
    assert.equal(await ev('getComputedStyle(document.querySelector(".game-grid")).gridTemplateColumns.split(" ").length'),cols);
    assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1 && document.querySelector(".game-card").getBoundingClientRect().bottom<=innerHeight'));
    await ev('location.hash="#games?q=MEVA_PREVIEW_NO_MATCH_20261215"');
    await wait('document.querySelector(".mascot-empty img")?.naturalWidth>0');
    assert.ok(await ev('/(?:vaal|medi)-zero\\.webp$/.test(document.querySelector(".mascot-empty img").src)'));
    assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'));
    assert.equal(await ev('Math.round(document.querySelector(".mascot-character").getBoundingClientRect().height)'),width<=640?112:144);
    await ev('document.querySelector(".mascot-empty button").click()');
    await wait('document.querySelectorAll(".game-card:not(.skeleton-card)").length>10');
    await ev('location.hash="#games?favoriteOnly=1"');
    await wait('document.querySelector(".mascot-empty img")?.naturalWidth>0');
    assert.ok(await ev('document.querySelector(".mascot-empty img").src.endsWith("medi-guide.webp")'));
    await ev('location.hash="#blog"');
    await wait('document.querySelector(".mascot-cover-badge img")?.naturalWidth>0');
    assert.ok(await ev('document.querySelector(".mascot-cover-badge img").src.endsWith("vaal-pick.webp")'));
    assert.equal(await ev('Math.round(document.querySelector(".mascot-cover-badge img").getBoundingClientRect().height)'),width<=640?36:74);
    assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'));
    await ev('document.querySelector(".posts>.post-card:first-child h3 a").click()');
    await wait('document.querySelector(".mascot-tip img")?.naturalWidth>0');
    assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'));
    await call('Page.navigate',{url:m+'?layout=compact#games?q=MEVA_PREVIEW_NO_MATCH_20261215'});
    await wait('document.querySelector(".mascot-empty img")?.naturalWidth>0');
    assert.ok(await ev('document.querySelector(".mascot-character").getBoundingClientRect().height===80'));
    for(const name of ['vaal','medi']){
      await call('Page.navigate',{url:m+'?mascot='+name+'#games?q=MEVA_PREVIEW_NO_MATCH_20261215'});
      await wait('document.querySelector(".mascot-search-zero img")?.naturalWidth>0');
      assert.ok(await ev('document.querySelector(".mascot-search-zero img").src.endsWith("'+name+'-zero.webp")'));
      assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1 && getComputedStyle(document.querySelector(".mascot-search-zero img")).objectFit==="contain"'));
    }
    await call('Page.navigate',{url:m+'?layout=off#blog'});
    await wait('document.querySelector(".posts>.post-card")');
    assert.equal(await ev('document.querySelectorAll(".mascot-cover-badge").length'),0);
    await call('Page.navigate',{url:m+'?cover=feature#blog'});
    await wait('document.querySelector(".mascot-feature img")?.naturalWidth>0');
    assert.ok(await ev('document.querySelectorAll(".mascot-feature").length===1 && document.documentElement.scrollWidth<=innerWidth+1'));
    // Watermarks must not change card, image or text geometry.
    await call('Page.navigate',{url:m+'?watermark=off#blog'});
    await wait('document.querySelectorAll(".posts>.post-card>.post-body").length>2');
    const geometry='JSON.stringify([...document.querySelectorAll(".posts>.post-card,.posts>.post-card .post-cover,.posts>.post-card .post-body,.posts>.post-card h3,.posts>.post-card .post-body p")].map(x=>{const b=x.getBoundingClientRect();return [b.x,b.y,b.width,b.height]}))';
    const baseline=await ev(geometry);
    for(const mode of ['mono','color','face','silhouette']){
      await call('Page.navigate',{url:m+'?watermark='+mode+'#blog'});
      await wait('document.querySelectorAll(".posts>.post-card>.post-body").length>2');
      assert.equal(await ev(geometry),baseline,mode+' geometry');
      assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1 && !document.querySelector(".mascot-cover-badge")'));
      const style=await ev('(()=>{const s=getComputedStyle(document.querySelector(".posts>.post-card>.post-body"),"::before");return {opacity:Number(s.opacity),content:s.content,pointer:s.pointerEvents,position:s.position,background:s.backgroundImage,mask:s.maskImage}})()');
      assert.ok(style.content!=='none'&&style.pointer==='none'&&style.position==='absolute'&&style.opacity>0&&style.opacity<=(width<=640?.09:.14),JSON.stringify(style));
      assert.ok((mode==='silhouette'?style.mask:style.background).includes('.webp'));
      assert.ok(await ev('Promise.all(["vaal","medi","vaal-pick","medi-guide"].map(n=>{const i=new Image();i.src="./assets/"+n+".webp";return i.decode()})).then(()=>true)'));
    }
    await call('Page.navigate',{url:m+'?watermark=mono&scope=alternate#blog'});
    await wait('document.querySelectorAll(".posts>.post-card>.post-body").length>2');
    assert.equal(await ev('getComputedStyle(document.querySelector(".posts>.post-card:nth-child(2)>.post-body"),"::before").content'),'none');
    await call('Page.navigate',{url:m+'?watermark=mono&mobile=off#blog'});
    await wait('document.querySelectorAll(".posts>.post-card>.post-body").length>2');
    assert.equal(await ev('getComputedStyle(document.querySelector(".posts>.post-card>.post-body"),"::before").content==="none"'),width<=640);
    await call('Page.navigate',{url:m+'404.html'});
    await wait('document.querySelectorAll(".mascot-404 img").length===2 && [...document.querySelectorAll(".mascot-404 img")].every(x=>x.naturalWidth>0)');
    assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'));
  }
  console.log('Mascot placement checks passed: 1280/375/320, normal catalog, empty and reset, favorite, two blog variants, 404');
}

main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{socket?.close();chrome?.kill();server.close();await delay(250);try{if(profile)fs.rmSync(profile,{recursive:true,force:true});}catch{}});
setTimeout(()=>{if(server.listening){chrome?.kill();process.exit(1)}},240000).unref();
