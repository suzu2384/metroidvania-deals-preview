function renderHistoryChart(target,history){
  if(!target)return;
  const now=Date.now(),series=(p,m)=>MevaPricing.historySeries(history?.[p],m,now);
  const available=platforms.filter(p=>series(p,false).length||series(p,true).length);
  const unknown=platforms.reduce((n,p)=>n+(Array.isArray(history?.[p])?history[p].filter(o=>typeof o.memberOnly!=='boolean').length:0),0);
  if(!available.length){
    target.innerHTML='<p class="note">比較可能な価格履歴はまだありません。'+(unknown?'会員条件不明の記録は比較対象外です。':'')+'</p>';return;
  }
  target.innerHTML='<div class="history-toolbar"><label>機種<select class="history-platform"><option value="all" selected>全機種</option>'+platforms.map(p=>'<option value="'+p+'">'+p+(available.includes(p)?'':'（記録なし）')+'</option>').join('')+'</select></label><label>価格条件<select class="history-condition"></select></label></div><div class="history-content" aria-live="polite"></div><p class="note">点は実際に確認した価格です。確認していない期間の価格・セール継続期間は推定していません。記録開始以降の最安値であり、発売以来の最安値ではありません。'+(unknown?'会員条件不明の記録 '+unknown+'件は比較対象外です。':'')+'</p>';
  const psel=target.querySelector('.history-platform'),msel=target.querySelector('.history-condition'),content=target.querySelector('.history-content');
  const selectedPlatforms=()=>psel.value==='all'?platforms:[psel.value];
  const swatch=p=>'<span class="history-swatch" data-platform="'+esc(p)+'" aria-hidden="true"></span>';
  function updateConditions(){
    const previous=msel.value,selected=selectedPlatforms();
    const modes=[['general','一般価格',selected.some(p=>series(p,false).length)],['member','会員限定価格',selected.some(p=>series(p,true).length)]];
    msel.innerHTML=modes.map(([v,label,n])=>'<option value="'+v+'" '+(!n?'disabled':'')+'>'+label+(n?'':'（記録なし）')+'</option>').join('');
    msel.value=modes.some(([v,,n])=>v===previous&&n)?previous:modes.find(([, ,n])=>n)?.[0]||'general';
    msel.disabled=!modes.some(([, ,n])=>n);draw();
  }
  function draw(){
    const all=psel.value==='all',member=msel.value==='member';
    const groups=selectedPlatforms().map(p=>({p,rows:series(p,member)}));
    const rows=groups.flatMap(({p,rows})=>rows.map(r=>({...r,platform:p}))).sort((a,b)=>a.time-b.time);
    const summary=MevaPricing.historySummary(rows);
    if(!summary){content.innerHTML='<p class="note">この機種・条件の記録はありません。</p>';return;}
    const {first,latest,low,high,count}=summary;
    const day=t=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric'}).format(t);
    const width=340,height=184,left=60,right=16,top=17,bottom=34;
    const span=latest.time-first.time,ceiling=Math.max(100,Math.ceil(high.price/100)*100);
    const x=t=>span?left+(t-first.time)/span*(width-left-right):(left+width-right)/2;
    const y=v=>height-bottom-v/ceiling*(height-top-bottom);
    const tick=Array.from({length:5},(_,i)=>Math.round(ceiling*i/4));
    const grid=tick.map(v=>'<line class="history-gridline" x1="'+left+'" x2="'+(width-right)+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(left-6)+'" y="'+(y(v)+3)+'" text-anchor="end">'+esc(money(v))+'</text>').join('');
    // Keep observations at their exact coordinates. Concentric markers distinguish exact overlaps.
    const coincident=new Map();
    for(const r of rows){
      const key=r.time+':'+r.price;
      if(!coincident.has(key))coincident.set(key,[]);
      coincident.get(key).push(r);
    }
    const radii={Switch:5.6,PS:4.6,Steam:3.6,Xbox:2.8};
    const points=[...coincident.values()].sort((a,b)=>Math.max(...b.map(r=>radii[r.platform]))-Math.max(...a.map(r=>radii[r.platform]))).map(matches=>{
      const markers=[...new Map(matches.map(r=>[r.platform,r])).values()].sort((a,b)=>radii[b.platform]-radii[a.platform]);
      const tooltip=matches.map(r=>r.platform+' '+jpTime(r.checkedAt)+' '+money(r.price)).join(' / ');
      return '<g><title>'+esc(tooltip)+'</title>'+markers.map((r,i)=>'<circle class="history-point" data-platform="'+esc(r.platform)+'" cx="'+x(r.time)+'" cy="'+y(r.price)+'" r="'+(all?(markers.length>1?3.6+(markers.length-1-i)*2.1:radii[r.platform]):3.6)+'"/>').join('')+'</g>';
    }).join('');
    const labels=span?'<text x="'+left+'" y="'+(height-12)+'" text-anchor="start">'+esc(day(first.time))+'</text><text x="'+(width-right)+'" y="'+(height-12)+'" text-anchor="end">'+esc(day(latest.time))+'</text>':'<text x="'+x(first.time)+'" y="'+(height-12)+'" text-anchor="middle">'+esc(day(first.time))+'</text>';
    const chart='<svg class="history-chart" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+esc((all?'全機種':psel.value)+'の確認価格の推移。'+count+'記録')+'">'+grid+points+labels+'</svg>';
    const stats=all?'<table class="history-platform-stats"><thead><tr><th scope="col">機種</th><th scope="col">掲載履歴最安</th><th scope="col">最終記録価格</th><th scope="col">記録数</th></tr></thead><tbody>'+groups.map(({p,rows})=>{
      const s=MevaPricing.historySummary(rows);
      return '<tr><th scope="row">'+swatch(p)+esc(p)+'</th>'+(s?'<td>'+money(s.low.price)+'<small>'+esc(day(s.low.time))+'</small></td><td>'+money(s.latest.price)+'<small>'+esc(day(s.latest.time))+'</small></td><td>'+s.count+'件</td>':'<td colspan="3" class="muted">記録なし</td>')+'</tr>';
    }).join('')+'</tbody></table>':'<div class="history-stats"><div><small>掲載履歴最安</small><strong>'+money(low.price)+'</strong><small>'+esc(low.checkedAt.slice(0,10))+'</small></div><div><small>最終記録価格</small><strong>'+money(latest.price)+'</strong><small>'+esc(latest.checkedAt.slice(0,10))+'</small></div><div><small>記録数</small><strong>'+count+'件</strong><small>開始 '+esc(first.checkedAt.slice(0,10))+'</small></div></div>';
    const records='<details class="history-records"><summary>価格記録を確認（'+count+'件）</summary><div class="history-record-scroll"><table><thead><tr>'+(all?'<th>機種</th>':'')+'<th>確認日時</th><th>価格</th><th>割引率</th></tr></thead><tbody>'+[...rows].reverse().map(r=>'<tr>'+(all?'<td>'+swatch(r.platform)+esc(r.platform)+'</td>':'')+'<td>'+esc(jpTime(r.checkedAt))+'</td><td>'+money(r.price)+'</td><td>'+(Number.isInteger(r.discount)?esc(r.discount)+'%':'—')+'</td></tr>').join('')+'</tbody></table></div></details>';
    content.innerHTML=stats+(count===1?'<p class="note">現在は1件のみです。今後の記録で推移を比較できます。</p>':'')+chart+records;
  }
  psel.onchange=updateConditions;msel.onchange=draw;updateConditions();
}
