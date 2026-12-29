'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..','_site','price-history','assets');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const chart=app.slice(app.indexOf('function renderHistoryChart('),app.indexOf('function gameProfile('));
const browser=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
assert.ok(browser,'Chromium required');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'meva-history-'));
const page=path.join(temp,'test.html');
const testBody=String.raw`
const platforms=['Switch','PS','Steam','Xbox'];
const money=n=>new Intl.NumberFormat('ja-JP',{style:'currency',currency:'JPY'}).format(n);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const jpTime=s=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(s));
const assert=(v,m)=>{if(!v)throw Error(m)};
const panel=document.querySelector('.price-history-panel');
const row=(price,day,memberOnly=false)=>({price,checkedAt:'2020-12-'+day+'T12:00:00+09:00',discount:50,memberOnly});
const history={Switch:[row(300,'01'),row(500,'02')],PS:[row(300,'01'),row(700,'03',true)],Steam:[row(400,'03')],Xbox:[row(1,'01',null)]};
const select=(selector,value)=>{const e=panel.querySelector(selector);e.value=value;e.dispatchEvent(new Event('change'));};
const count=()=>panel.querySelectorAll('.history-point').length;
const choose=()=>panel.querySelector('.history-platform').value;
try{
renderHistoryChart(panel,history);
assert(choose()==='all'&&panel.querySelector('.history-condition').value==='general','initial all/general');
assert(count()===4,'all general points'); 
assert(panel.querySelectorAll('.history-platform-stats tbody tr').length===4,'platform summaries');
assert(panel.querySelector('.history-platform-stats tbody tr:last-child').textContent.includes('記録なし'),'missing Xbox');
assert(panel.querySelectorAll('.history-records tbody tr').length===4,'all records');
assert(panel.querySelectorAll('.history-point[data-platform="PS"]').length===1,'membership separated');
assert(panel.querySelectorAll('.history-chart g').length===3,'coincident coordinates');
let s=panel.querySelector('.history-chart [data-platform="Switch"]'),p=panel.querySelector('.history-chart [data-platform="PS"]');
assert(s.getAttribute('cx')===p.getAttribute('cx')&&s.getAttribute('cy')===p.getAttribute('cy'),'shared axes');
assert(s.getAttribute('r')!==p.getAttribute('r'),'overlap markers');
select('.history-platform','Steam');assert(count()===1&&!panel.querySelector('.history-platform-stats'),'single series');
select('.history-platform','Xbox');assert(count()===0&&panel.querySelector('.history-condition').disabled,'empty platform');
select('.history-platform','all');select('.history-condition','member');assert(count()===1&&panel.querySelector('.history-point').dataset.platform==='PS','member all mode');
select('.history-platform','Switch');assert(panel.querySelector('.history-condition').value==='general'&&count()===2,'fallback to available condition');
renderHistoryChart(panel,{PS:[row(123,'01',true)]});assert(choose()==='all'&&panel.querySelector('.history-condition').value==='member','member only default');
renderHistoryChart(panel,{Xbox:[row(123,'01',null)]});assert(!panel.querySelector('.history-chart')&&panel.textContent.includes('条件不明'),'unknown only');
renderHistoryChart(panel,history);
assert(panel.scrollWidth<=panel.clientWidth+1,'mobile panel overflow');
document.body.dataset.result='passed';
}catch(e){document.body.dataset.result='failed';document.body.append(e.stack);}
`;
try{
  const pricing=fs.readFileSync(path.join(root,'pricing.js'),'utf8');
  const style=['style.css','site-design.css'].map(p=>fs.readFileSync(path.join(root,p),'utf8')).join('\n');
  fs.writeFileSync(page,'<!doctype html><html lang="ja" data-theme="light" data-site-design="magazine"><meta charset="utf-8"><style>'+style+'</style><body style="margin:0"><div class="price-history-panel" style="box-sizing:border-box;width:286px"></div><script>'+pricing+'\n'+chart+'\n'+testBody+'</script></body></html>');
  const r=spawnSync(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--user-data-dir='+path.join(temp,'profile'),'--window-size=320,667','--dump-dom','file://'+page],{encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024});
  assert.equal(r.status,0,r.stderr);
  assert.ok(r.stdout.includes('data-result="passed"'),r.stdout.slice(-2000));
  console.log('Price history: all platforms, conditions, common axes, coincident prices, missing records, single series, mobile width passed.');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
