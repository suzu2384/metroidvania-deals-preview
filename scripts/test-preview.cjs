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
  await call('Page.navigate',{url:url+'?design=a#games'});
  await wait('document.querySelectorAll(".game-card").length>10');
  await ev('localStorage.setItem("meva-library",JSON.stringify({favorites:["production-test"]}));localStorage.setItem("meva-theme","production-test")');
  for(const theme of ['light','dark']){
    await ev('document.querySelector("#theme-select").value='+JSON.stringify(theme)+';document.querySelector("#theme-select").dispatchEvent(new Event("change"))');
    for(const variant of ['base','a','b','c','d','e','f','g','h','i','j','k','j1','j2','j3','j2r']){
      await ev('document.querySelector("#preview-design").value='+JSON.stringify(variant)+';document.querySelector("#preview-design").dispatchEvent(new Event("change"))');
      assert.equal(await ev('document.documentElement.dataset.previewDesign'),variant);
      assert.equal(await ev('new URL(location.href).searchParams.get("design")'),variant);
      for(const [width,height,cols] of [[1280,900,4],[375,667,1],[320,568,1]]){
        await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(80);
        const m=await ev('(()=>{const c=document.querySelector(".game-card");return {fits:document.documentElement.scrollWidth<=innerWidth+1,first:c.getBoundingClientRect().bottom,cols:getComputedStyle(document.querySelector(".game-grid")).gridTemplateColumns.split(" ").length,prices:c.querySelectorAll(".card-offer").length}})()');
        assert.ok(m.fits&&m.first<=height&&m.cols===cols&&m.prices===4,JSON.stringify({theme,variant,width,m}));
        if(variant==='j2r'){
        assert.ok(await ev('(()=>{const s=getComputedStyle(document.body,"::before");return s.backgroundImage.includes("preview-map-original.svg")&&s.maskImage==="none"&&Math.abs(Number(s.opacity)-(innerWidth<=640?.24:.14))<.001&&s.position==="fixed"})()'));
        if(width<=640){
          assert.ok(await ev('(()=>{const c=document.querySelector(".game-card"),b=c.querySelector(".card-body");return getComputedStyle(c).backgroundColor==="rgba(255, 255, 255, 0.66)"&&getComputedStyle(b).backgroundColor==="rgba(0, 0, 0, 0)"})()'));
        }else{
          assert.equal(await ev('getComputedStyle(document.querySelector(".game-card")).backgroundColor'),'rgb(255, 255, 255)');
        }
          const layout=await ev('(()=>{const b=document.querySelector(".brand").getBoundingClientRect(),n=document.querySelector(".header-inner nav").getBoundingClientRect(),h=document.querySelector(".section-head"),t=h.querySelector("h1"),a=document.querySelector(".header-inner nav a");return {right:b.left>=n.right-1,center:Math.abs((n.top+n.bottom-b.top-b.bottom)/2)<=1,blue:getComputedStyle(h).backgroundColor,accent:getComputedStyle(t).borderLeftWidth,title:getComputedStyle(t,"::before").content,height:h.getBoundingClientRect().height,icon:!!a.querySelector(".preview-nav-icon"),rounded:getComputedStyle(a).borderBottomLeftRadius,direction:getComputedStyle(a).flexDirection,equal:[...document.querySelectorAll(".header-inner nav a")].every(x=>Math.abs(x.getBoundingClientRect().width-a.getBoundingClientRect().width)<1&&Math.abs(x.getBoundingClientRect().height-a.getBoundingClientRect().height)<1&&getComputedStyle(x).flexDirection==="column"&&(()=>{const i=x.querySelector(".preview-nav-icon"),l=x.querySelector(".preview-nav-label");if(!i||!l)return false;const ib=i.getBoundingClientRect(),lb=l.getBoundingClientRect(),xb=x.getBoundingClientRect();return ib.width>=20&&ib.height>=20&&ib.bottom<=lb.top+1&&Math.abs((ib.left+ib.right-lb.left-lb.right)/2)<=1&&lb.bottom<=xb.bottom&&lb.right<=xb.right&&lb.left>=xb.left})())}})()');
          assert.ok(layout.right&&layout.center&&layout.height===(width<=640?54:50)&&layout.icon&&layout.rounded==="8px"&&layout.direction==="column"&&layout.equal&&layout.blue==="rgb(33, 75, 145)"&&layout.accent==="0px"&&layout.title.includes("GAME CATALOG"),JSON.stringify(layout));
        }
      }
    }
  }
  assert.ok(await ev('document.querySelector(".preview-approved-logo").naturalWidth>0'));
  for(const v of ['f','g','h','i','j','k','j1','j2','j3','j2r']){
    await ev('document.querySelector("#preview-design").value='+JSON.stringify(v)+';document.querySelector("#preview-design").dispatchEvent(new Event("change"))');
    assert.ok(await ev('getComputedStyle(document.querySelector(".preview-approved-logo")).display!=="none"&&getComputedStyle(document.querySelector(".brand-mark")).display==="none"'));
  }
  assert.ok(await ev('getComputedStyle(document.documentElement).colorScheme==="light"&&getComputedStyle(document.body).backgroundColor==="rgb(255, 255, 255)"&&getComputedStyle(document.querySelector(".theme-control")).display==="none"'));
  assert.equal(await ev('localStorage.getItem("meva-preview-theme")'),'dark');
  await ev('document.querySelector("#preview-design").value="e";document.querySelector("#preview-design").dispatchEvent(new Event("change"))');
  assert.ok(await ev('getComputedStyle(document.body).backgroundImage.includes("preview-map-e-dark.svg")'));
  assert.equal(await ev('getComputedStyle(document.body).backgroundAttachment'),'fixed');
  await ev('document.querySelector("#preview-design").value="d";document.querySelector("#preview-design").dispatchEvent(new Event("change"))');
  await ev('document.querySelector(".favorite-toggle").click()');
  assert.equal(await ev('JSON.parse(localStorage.getItem("meva-library")).favorites[0]'),'production-test');
  assert.equal(await ev('localStorage.getItem("meva-theme")'),'production-test');
  assert.ok(await ev('!!localStorage.getItem("meva-preview-library")&&localStorage.getItem("meva-preview-theme")==="dark"'));
  await ev('document.querySelector(".game-card .game-cover-wrap a").click()');
  await wait('document.querySelector("#game-dialog").open');
  assert.ok(await ev('document.querySelector("#game-dialog .share-bar").dataset.shareUrl.includes("design=d")'));
  assert.ok(await ev('getComputedStyle(document.querySelector(".game-detail h2"),"::before").content!=="none"'));
  assert.equal(await ev('document.querySelectorAll(".detail-offer").length'),4);
  for(const [width,height] of [[1280,900],[375,667],[320,568]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(80);
    assert.ok(await ev('(()=>{const d=document.querySelector("#game-dialog"),b=d.querySelector(".dialog-body");return d.getBoundingClientRect().width<=innerWidth&&b.scrollWidth<=b.clientWidth+1})()'),'D detail '+width);
  }
  await ev('document.querySelector(".dialog-close").click()');
  await wait('!document.querySelector("#game-dialog").open');
  await ev('location.hash="#blog"');await wait('document.querySelectorAll(".post-card").length>0');
  assert.equal(await ev('document.documentElement.dataset.previewDesign'),'d');
  await wait('document.documentElement.dataset.previewPage==="blog"');
  assert.ok(await ev('getComputedStyle(document.querySelector(".section-head h1"),"::after").content.includes("MEVA JOURNAL")'));
  for(const [width,height] of [[1280,900],[375,667],[320,568]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(80);
    assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'),'D blog '+width);
  }
  await ev('document.querySelector("#preview-design").value="e";document.querySelector("#preview-design").dispatchEvent(new Event("change"))');
  assert.ok(await ev('getComputedStyle(document.querySelector(".section-head h1"),"::before").content.includes("MEVA JOURNAL")'));
  for(const theme of ['light','dark']){
    await ev('document.querySelector("#theme-select").value='+JSON.stringify(theme)+';document.querySelector("#theme-select").dispatchEvent(new Event("change"))');
    for(const [width,height] of [[1920,1080],[1280,900],[375,667],[320,568]]){
      await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(80);
      assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'),'E blog '+theme+' '+width);
      if(width>=801)assert.equal(await ev('getComputedStyle(document.querySelector(".post-card")).gridColumnStart'),'span 2');
    }
  }
  await ev('location.hash="#games"');await wait('document.querySelectorAll(".game-card").length>10');
  await ev('document.querySelector(".game-card .game-cover-wrap a").click()');await wait('document.querySelector("#game-dialog").open');
  assert.ok(await ev('document.querySelector("#game-dialog .share-bar").dataset.shareUrl.includes("design=e")'));
  for(const [width,height] of [[1280,900],[375,667],[320,568]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(80);
    assert.ok(await ev('(()=>{const d=document.querySelector("#game-dialog"),b=d.querySelector(".dialog-body");return d.getBoundingClientRect().width<=innerWidth&&b.scrollWidth<=b.clientWidth+1})()'),'E detail '+width);
  }
  await ev('document.querySelector(".dialog-close").click()');await wait('!document.querySelector("#game-dialog").open');
  for(const variant of ['i','j','k','j1','j2','j3','j2r']){
    await ev('document.querySelector("#preview-design").value='+JSON.stringify(variant)+';document.querySelector("#preview-design").dispatchEvent(new Event("change"))');
    assert.ok(await ev('getComputedStyle(document.documentElement).colorScheme==="light"&&getComputedStyle(document.body).backgroundColor==="rgb(255, 255, 255)"'));
    assert.ok(await ev('getComputedStyle(document.querySelector(".theme-control")).display==="none"&&getComputedStyle(document.querySelector(".preview-approved-logo")).display!=="none"'));
    if(/^j[123]$/.test(variant)||variant==='j2r'){
      const radius={j1:3,j2:8,j3:15,j2r:8}[variant];
      assert.equal(await ev('parseFloat(getComputedStyle(document.querySelector(".game-card")).borderTopLeftRadius)'),radius);
      assert.equal(await ev('getComputedStyle(document.querySelector(".game-card")).boxShadow'),'none');
      assert.equal(await ev('getComputedStyle(document.body,"::before").content'),'""');
    }
    await ev('location.hash="#blog"');await wait('document.querySelectorAll(".post-card").length>0');
    for(const [width,height] of [[1920,1080],[1280,900],[375,667],[320,568]]){
      await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(80);
      assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'),'Print blog '+variant+' '+width);
      if(variant==='j2r'){
        const heading=await ev('(()=>{const h=document.querySelector(".section-head"),t=h.querySelector("h1");return {height:h.getBoundingClientRect().height,blue:getComputedStyle(h).backgroundColor,accent:getComputedStyle(t).borderLeftWidth,title:getComputedStyle(t,"::before").content,fits:t.scrollWidth<=t.clientWidth+1&&t.scrollHeight<=t.clientHeight+1}})()');
        assert.ok(heading.height===(width<=640?54:50)&&heading.blue==="rgb(33, 75, 145)"&&heading.accent==="0px"&&heading.title.includes("MEVA JOURNAL")&&heading.fits,JSON.stringify(heading));
      }
    }
    await ev('location.hash="#games"');await wait('document.querySelectorAll(".game-card").length>10');
    await ev('document.querySelector(".game-card .game-cover-wrap a").click()');await wait('document.querySelector("#game-dialog").open');
    assert.ok(await ev('document.querySelector("#game-dialog .share-bar").dataset.shareUrl.includes("design='+variant+'")'));
    for(const [width,height] of [[1280,900],[375,667],[320,568]]){
      await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(80);
      assert.ok(await ev('(()=>{const d=document.querySelector("#game-dialog"),b=d.querySelector(".dialog-body");return d.getBoundingClientRect().width<=innerWidth&&b.scrollWidth<=b.clientWidth+1&&d.querySelectorAll(".detail-offer").length===4})()'),'Print detail '+variant+' '+width);
    }
    await ev('document.querySelector(".dialog-close").click()');await wait('!document.querySelector("#game-dialog").open');
  }
  // J-2 footer backup: real import/export, legacy link compatibility, no duplicate IDs.
  await ev('location.hash="#settings"');
  await wait('location.hash==="#games"&&document.querySelector("#preview-footer-backup").open');
  assert.ok(await ev('!document.querySelector(".settings-page")&&document.querySelectorAll("#my-export").length===1&&getComputedStyle(document.querySelector(".settings-link")).display==="none"'));
  for(const [width,height] of [[1280,900],[375,667],[320,568]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(80);
    assert.ok(await ev('(()=>{const d=document.querySelector("#preview-footer-backup");return d.scrollWidth<=d.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1})()'),'Footer backup '+width);
  }
  await ev('document.querySelector("#my-import-apply").click()');
  assert.equal(await ev('document.querySelector("#my-backup-status").textContent'),'ファイルを選択してください。');
  await ev('window.confirm=()=>true;window.previewTestExport=null;const originalCreate=URL.createObjectURL;URL.createObjectURL=b=>{window.previewTestExport=b;return originalCreate.call(URL,b)};const aClick=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(!this.download)return aClick.call(this)};document.querySelector("#my-export").click()');
  assert.ok(await ev('(async()=>window.previewTestExport instanceof Blob&&JSON.parse(await window.previewTestExport.text()).schemaVersion===1)()'));
  await ev('(()=>{const d=new DataTransfer();d.items.add(new File([JSON.stringify({schemaVersion:1,favorites:["preview-test-backup"],owned:["preview-test-backup|Switch"],candidates:["preview-test-backup|Steam"],queries:[{name:"テスト",hash:"#games?q=test"}]})],"backup.json",{type:"application/json"}));document.querySelector("#my-import").files=d.files;document.querySelector("#my-import-apply").click()})()');
  await wait('document.querySelector("#my-backup-status").textContent==="復元しました。"');
  assert.ok(await ev('(()=>{const x=JSON.parse(localStorage.getItem("meva-preview-library"));return x.favorites.includes("preview-test-backup")&&x.owned.includes("preview-test-backup|Switch")&&x.candidates.includes("preview-test-backup|Steam")&&x.queries.some(q=>q.name==="テスト")&&JSON.parse(localStorage.getItem("meva-library")).favorites[0]==="production-test"})()'));
  assert.ok(await ev('getComputedStyle(document.querySelector(".filter-toggle")).backgroundColor==="rgb(33, 75, 145)"'));
  await ev('document.querySelector("#g-toggle").click()');
  assert.ok(await ev('!document.querySelector("#g-options").hidden&&getComputedStyle(document.querySelector(".filter-toggle")).backgroundColor==="rgb(240, 200, 75)"'));
  await ev('document.querySelector("#g-toggle").click()');
  assert.ok(await ev('getComputedStyle(document.querySelector(".game-card .thumb")).backgroundImage.includes("preview-cover-approved.svg")&&getComputedStyle(document.querySelector(".game-card .thumb"),"::after").content==="none"'));
  await ev('document.querySelector(".game-card .game-cover-wrap a").click()');await wait('document.querySelector("#game-dialog").open');
  assert.ok(await ev('getComputedStyle(document.querySelector(".detail-hero .thumb")).backgroundImage.includes("preview-cover-approved.svg")'));
  assert.ok(await ev('getComputedStyle(document.querySelector(".dialog-bar")).backgroundColor==="rgb(33, 75, 145)"&&getComputedStyle(document.querySelector(".game-detail h2")).color==="rgb(255, 255, 255)"'));
  await ev('document.querySelector(".dialog-close").click()');await wait('!document.querySelector("#game-dialog").open');
  await ev('document.querySelector("#preview-design").value="base";document.querySelector("#preview-design").dispatchEvent(new Event("change"));location.hash="#settings"');
  await wait('!!document.querySelector(".settings-page")');
  assert.ok(await ev('document.querySelector("#preview-footer-backup").hidden&&document.querySelectorAll("#my-export").length===1'));
  await ev('document.querySelector("#preview-design").value="j2r";document.querySelector("#preview-design").dispatchEvent(new Event("change"))');
  await wait('location.hash==="#games"&&document.querySelector("#preview-footer-backup").open');
  assert.ok(await ev('document.querySelectorAll("#my-export").length===1'));
  const html=await(await fetch(url+'articles/')).text();
  assert.ok(html.includes('noindex,nofollow,noarchive')&&html.includes('preview-design'));
  console.log('All 16 designs: theme isolation and layout, 3 viewports, 4-price cards, blog, storage isolation passed');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{socket?.close();chrome?.kill();server.close();await delay(250);try{if(profile)fs.rmSync(profile,{recursive:true,force:true});}catch{}});
setTimeout(()=>{if(server.listening){chrome?.kill();process.exit(1)}},240000).unref();
