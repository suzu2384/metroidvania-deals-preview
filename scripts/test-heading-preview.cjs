'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),{spawn,spawnSync}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../_site');
const browser=['google-chrome','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chrome required');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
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
  const m=url+'mascot-heading/';
  for(const [width,height,dpr] of [[1920,1080,1],[1280,900,2],[768,900,1],[640,900,2],[375,667,3],[320,568,1]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:dpr,mobile:false});
    for(const mode of ['count','leading','title','corner']) for(const [page,character,card] of [['games','vaal','.game-card:not(.skeleton-card)'],['blog','medi','.post-card']]){
      await call('Page.navigate',{url:m+'?heading='+mode+'#'+page});
      await wait('document.documentElement?.dataset.headingPlacement==="'+mode+'" && document.documentElement?.dataset.sitePage==="'+page+'" && document.querySelector(".heading-mascot-'+character+'") && document.querySelector('+JSON.stringify(card)+')');
      const result=await ev(`(()=>{const head=document.querySelector('#app>.section-head'), h=head.querySelector('h1'), art=head.querySelector('.heading-mascot'), count=head.querySelector('.compact-counts,#post-count'), rect=x=>x.getBoundingClientRect(), b=rect(head), a=rect(art), c=rect(count), t=rect(h), s=getComputedStyle(art);return {height:b.height,barTop:b.top,artWidth:a.width,artHeight:a.height,headerTop:document.querySelector('.site-header').getBoundingClientRect().bottom,artTop:a.top,artBottom:a.bottom,barBottom:b.bottom,titleLeft:t.left,titleRight:t.right,artLeft:a.left,artRight:a.right,countLeft:c.left,countRight:c.right,barRight:b.right,artCount:document.querySelectorAll('.heading-mascot').length,titleFits:h.scrollWidth<=h.clientWidth+1,overflow:document.documentElement.scrollWidth>innerWidth+1,position:s.backgroundPosition,image:s.backgroundImage,headerCollision:[...document.querySelectorAll('.site-header .brand,.site-header nav')].some(x=>{const r=rect(x);return a.left<r.right&&a.right>r.left&&a.top<r.bottom&&a.bottom>r.top})}})()`);
      console.log(width,mode,page,JSON.stringify(result));
      assert.equal(result.height,width<=640?54:50);
      assert.ok(result.artWidth>=32 && Math.abs(result.artHeight-result.artWidth)<1 && result.artCount===1);
      assert.ok(result.titleFits && !result.overflow && result.countRight<=result.barRight+1 && result.artBottom<=result.barBottom+1 && !result.headerCollision,JSON.stringify(result));
      if(mode==='leading'||mode==='corner')assert.ok(result.artRight<=result.titleLeft+1 && result.titleRight<=result.countLeft+1 && result.titleLeft-result.artRight<=12,JSON.stringify(result));
      else assert.ok(result.titleRight<=result.artLeft+1 && result.artRight<=result.countLeft+1 && (mode!=='title'||result.artLeft-result.titleRight<=12),JSON.stringify(result));
      if(mode==='title'&&width>=1024)assert.equal(result.artWidth,76);
      else if(mode==='corner'&&width>=1024)assert.equal(result.artWidth,66);
      else assert.ok(result.artTop>=result.headerTop-2,JSON.stringify(result));
      assert.ok(result.position.startsWith(page==='games'?'0%':'100%'));
      if(mode==='corner'){
        const size=width>=1024?66:width<=359?56:width<=640?66:56;
        assert.ok(result.image.includes('image-set('));
        if(width<=640)assert.ok(result.artTop<result.barTop,JSON.stringify(result));
        // The CSS must supply correctly prefiltered WebP sprites for standard and Retina screens.
        for(const dpr of [1,2,3]){
          const sprite='heading-corner-'+size+'-'+dpr+'x.webp';
          const px=size*dpr;
          assert.ok(result.image.includes(sprite),result.image);
          assert.ok(await ev('(()=>{const i=new Image();i.src="./assets/'+sprite+'";return i.decode().then(()=>i.naturalWidth==='+2*px+'&&i.naturalHeight==='+px+')})()'));
        }
        assert.ok(await ev('(()=>{const a=document.querySelector(".heading-mascot"),r=a.parentElement.getBoundingClientRect();return Math.abs(a.getBoundingClientRect().left-r.left)<=1})()'),'Corner mascot must align with the left edge');
      }else{
        assert.ok(result.image.includes('heading-mascots.webp'));
        assert.ok(await ev('(()=>{const i=new Image();i.src="./assets/heading-mascots.webp";return i.decode().then(()=>i.naturalWidth===1200&&i.naturalHeight===600)})()'));
      }
      if(mode==='corner')assert.ok(await ev(`(()=>{const h=document.querySelector('#app>.section-head'),a=h.querySelector('.heading-mascot').getBoundingClientRect(),r=h.getBoundingClientRect(),p=getComputedStyle(h,'::before'),x=r.left+parseFloat(p.left);return getComputedStyle(h).backgroundColor==='rgba(0, 0, 0, 0)'&&p.backgroundColor!=='rgba(0, 0, 0, 0)'&&x>a.left&&x<a.right})()`),'Corner should cross the left edge of the bar');
      const geo=`JSON.stringify(['#app>.section-head','.filters',${JSON.stringify(card)}].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height]}))`;
      const before=await ev(geo);
      await ev('document.querySelector(".heading-mascot").style.display="none"');
      assert.equal(await ev(geo),before,'Header mascot changed section/filter/card geometry');
      await ev('document.querySelector(".heading-mascot").style.display=""');
      assert.ok(await ev('!document.querySelector(".mascot-cover-badge,.mascot-tip")'));
    }
  }
  console.log('All four header placements passed on both pages at all six widths');
}

main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{socket?.close();chrome?.kill();server.close();await delay(250);try{if(profile)fs.rmSync(profile,{recursive:true,force:true});}catch{}});
setTimeout(()=>{if(server.listening){chrome?.kill();process.exit(1)}},240000).unref();

