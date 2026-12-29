function renderHistoryChart(target,history){
  if(!target)return;
  const now=Date.now(),series=(p,m)=>MevaPricing.historySeries(history?.[p],m,now);
  const available=platforms.filter(p=>series(p,false).length||series(p,true).length);
  const unknown=platforms.reduce((n,p)=>n+(Array.isArray(history?.[p])?history[p].filter(o=>o&&typeof o.memberOnly!=='boolean').length:0),0);
  if(!available.length){
    target.innerHTML='<p class="note">比較可能な価格履歴はまだありません。'+(unknown?'会員条件不明の記録は比較対象外です。':'')+'</p>';return;
  }
  target.innerHTML='<div class="history-toolbar"><label>価格条件<select class="history-condition"></select></label></div><div class="history-legend" role="group" aria-label="表示する機種">'+platforms.map(p=>'<button type="button" class="history-legend-button" data-platform="'+esc(p)+'" aria-pressed="true"><span class="history-swatch" aria-hidden="true"></span>'+esc(p)+'<small class="history-legend-status"></small></button>').join('')+'</div><div class="history-content" aria-live="polite"></div><p class="note">点は実際の確認価格です。階段の縦線は価格を確認した日時に置いており、実際の変更日時とは限りません。破線は記録のない日や異なる価格条件の記録を挟む区間です。未確認期間の価格やセール継続期間は確定していません。記録開始以降の最安値であり、発売以来の最安値ではありません。'+(unknown?'会員条件不明の記録 '+unknown+'件は比較対象外です。':'')+'</p>';
  const msel=target.querySelector('.history-condition'),content=target.querySelector('.history-content');
  const buttons=[...target.querySelectorAll('.history-legend-button')];
  const selected=new Set(platforms);
  const swatch=p=>'<span class="history-swatch" data-platform="'+esc(p)+'" aria-hidden="true"></span>';
  const modes=[['general','一般価格',platforms.some(p=>series(p,false).length)],['member','会員限定価格',platforms.some(p=>series(p,true).length)]];
  msel.innerHTML=modes.map(([v,label,n])=>'<option value="'+v+'" '+(!n?'disabled':'')+'>'+label+(n?'':'（記録なし）')+'</option>').join('');
  msel.value=modes.find(([, ,n])=>n)?.[0]||'general';
  let highlighted=null;
  function highlight(p){
    highlighted=p&&selected.has(p)?p:null;
    for(const el of content.querySelectorAll('.history-line,.history-point')){
      el.classList.toggle('history-muted',Boolean(highlighted&&el.dataset.platform!==highlighted));
      el.classList.toggle('history-emphasis',el.dataset.platform===highlighted);
    }
  }
  for(const button of buttons){
    const p=button.dataset.platform;
    button.onpointerenter=e=>{if(e.pointerType==='mouse'&&!button.disabled)highlight(p);};
    button.onpointerleave=()=>highlight(null);
    button.onfocus=()=>{if(button.matches(':focus-visible')&&!button.disabled)highlight(p);};
    button.onblur=()=>highlight(null);
    button.onclick=()=>{
    const p=button.dataset.platform;
    if(selected.has(p))selected.delete(p);else selected.add(p);
    draw();
    };
  }
  function draw(){
    const member=msel.value==='member';
    const allGroups=platforms.map(p=>({p,rows:series(p,member)}));
    for(const button of buttons){
      const p=button.dataset.platform,hasRows=allGroups.find(g=>g.p===p).rows.length>0;
      button.setAttribute('aria-pressed',String(selected.has(p)));
      button.disabled=!hasRows;
      button.querySelector('.history-legend-status').textContent=hasRows?'':'記録なし';
    }
    const groups=allGroups.filter(g=>selected.has(g.p));
    const rows=groups.flatMap(({p,rows})=>rows.map(r=>({...r,platform:p}))).sort((a,b)=>a.time-b.time);
    const summary=MevaPricing.historySummary(rows);
    if(!summary){content.innerHTML='<p class="note">価格記録がある機種を凡例から選択してください。</p>';return;}
    const {count}=summary;
    const day=t=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric'}).format(t);
    const width=340,height=200,left=60,right=16,top=17,bottom=34;
    // Keep common axes stable as series are toggled.
    const axis=MevaPricing.historySummary(allGroups.flatMap(g=>g.rows).sort((a,b)=>a.time-b.time));
    const span=axis.latest.time-axis.first.time,ceiling=Math.max(100,Math.ceil(axis.high.price/100)*100);
    const x=t=>span?left+(t-axis.first.time)/span*(width-left-right):(left+width-right)/2;
    const y=v=>height-bottom-v/ceiling*(height-top-bottom);
    const tick=Array.from({length:5},(_,i)=>Math.round(ceiling*i/4));
    const grid=tick.map(v=>'<line class="history-gridline" x1="'+left+'" x2="'+(width-right)+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(left-6)+'" y="'+(y(v)+3)+'" text-anchor="end">'+esc(money(v))+'</text>').join('');
    // Connect consecutive observed points only; a dashed segment flags missing JST dates or intervening other-condition records.
    const dayIndex=t=>Math.floor((t+9*3600000)/86400000);
    const lines=groups.map(({p,rows})=>{
      const other=series(p,!member);
      return rows.slice(1).map((r,i)=>{
        const prev=rows[i];
        const gap=dayIndex(r.time)-dayIndex(prev.time)>1||other.some(o=>o.time>prev.time&&o.time<r.time);
        return '<path class="history-line'+(gap?' history-gap':'')+'" data-platform="'+esc(p)+'" d="M '+x(prev.time)+' '+y(prev.price)+' H '+x(r.time)+' V '+y(r.price)+'"/>';
      }).join('');
    }).join('');
    // Keep all observation centers exact, including overlaps. Nested sizes and distinct silhouettes aid recognition.
    const coincident=new Map();
    for(const r of rows){
      const key=r.time+':'+r.price;
      if(!coincident.has(key))coincident.set(key,[]);
      coincident.get(key).push(r);
    }
    const shapes={
      Switch:r=>'M '+(-r)+' 0 A '+r+' '+r+' 0 1 0 '+r+' 0 A '+r+' '+r+' 0 1 0 '+(-r)+' 0 Z',
      PS:r=>'M '+(-r)+' '+(-r)+' H '+r+' V '+r+' H '+(-r)+' Z',
      Steam:r=>'M 0 '+(-r*1.2)+' L '+r+' '+(r*.8)+' H '+(-r)+' Z',
      Xbox:r=>'M 0 '+(-r*1.15)+' L '+(r*1.15)+' 0 L 0 '+(r*1.15)+' L '+(-r*1.15)+' 0 Z'
    };
    const points=[...coincident.values()].map(matches=>{
      const markers=[...new Map(matches.map(r=>[r.platform,r])).values()].sort((a,b)=>platforms.indexOf(a.platform)-platforms.indexOf(b.platform));
      const tooltip=matches.map(r=>r.platform+' '+jpTime(r.checkedAt)+' '+money(r.price)).join(' / ');
      return '<g><title>'+esc(tooltip)+'</title>'+markers.map((r,i)=>{
        const radius=3.7+(markers.length-1-i)*2.4;
        return '<path class="history-point" data-platform="'+esc(r.platform)+'" data-time="'+r.time+'" data-price="'+r.price+'" transform="translate('+x(r.time)+' '+y(r.price)+')" d="'+shapes[r.platform](radius)+'"/>';
      }).join('')+'</g>';
    }).join('');
    const labels=span?'<text x="'+left+'" y="'+(height-12)+'" text-anchor="start">'+esc(day(axis.first.time))+'</text><text x="'+(width-right)+'" y="'+(height-12)+'" text-anchor="end">'+esc(day(axis.latest.time))+'</text>':'<text x="'+x(axis.first.time)+'" y="'+(height-12)+'" text-anchor="middle">'+esc(day(axis.first.time))+'</text>';
    const chart='<svg class="history-chart" tabindex="0" aria-describedby="history-chart-help" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+esc(groups.map(g=>g.p).join('・')+'の確認価格の推移。'+count+'記録')+'">'+grid+lines+points+'<line class="history-cursor" x1="0" x2="0" y1="'+top+'" y2="'+(height-bottom)+'" visibility="hidden"/>'+labels+'</svg><p id="history-chart-help" class="history-chart-help">グラフをタップ・マウス移動すると、その日の機種別価格を確認できます。</p><div class="history-inspector" hidden><div class="history-inspector-header"><button type="button" class="history-prev" aria-label="前の記録日">‹</button><strong class="history-inspector-date"></strong><button type="button" class="history-next" aria-label="次の記録日">›</button><button type="button" class="history-inspector-close" aria-label="価格詳細を閉じる">×</button></div><div class="history-inspector-rows"></div></div>';
    const stats='<table class="history-platform-stats"><thead><tr><th scope="col">機種</th><th scope="col">掲載履歴最安</th><th scope="col">最終記録価格</th><th scope="col">記録数</th></tr></thead><tbody>'+groups.map(({p,rows})=>{
      const s=MevaPricing.historySummary(rows);
      return '<tr><th scope="row">'+swatch(p)+esc(p)+'</th>'+(s?'<td>'+money(s.low.price)+'<small>'+esc(day(s.low.time))+'</small></td><td>'+money(s.latest.price)+'<small>'+esc(day(s.latest.time))+'</small></td><td>'+s.count+'件</td>':'<td colspan="3" class="muted">記録なし</td>')+'</tr>';
    }).join('')+'</tbody></table>';
    const records='<details class="history-records"><summary>価格記録を確認（'+count+'件）</summary><div class="history-record-scroll"><table><thead><tr>'+'<th>機種</th>'+'<th>確認日時</th><th>価格</th><th>割引率</th></tr></thead><tbody>'+[...rows].reverse().map(r=>'<tr>'+'<td>'+swatch(r.platform)+esc(r.platform)+'</td>'+'<td>'+esc(jpTime(r.checkedAt))+'</td><td>'+money(r.price)+'</td><td>'+(Number.isInteger(r.discount)?esc(r.discount)+'%':'—')+'</td></tr>').join('')+'</tbody></table></div></details>';
    content.innerHTML=chart+(count===1?'<p class="note">現在は1件のみです。今後の記録で推移を比較できます。</p>':'')+stats+records;
    highlight(highlighted);
    const svg=content.querySelector('.history-chart'),cursor=content.querySelector('.history-cursor');
    const inspector=content.querySelector('.history-inspector'),date=inspector.querySelector('.history-inspector-date'),list=inspector.querySelector('.history-inspector-rows');
    const prev=inspector.querySelector('.history-prev'),next=inspector.querySelector('.history-next');
    // The inspector selects a real record day, not an interpolated price.
    const days=[...new Set(rows.map(r=>dayIndex(r.time)))];
    const dates=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'numeric',day:'numeric'});
    const times=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit'});
    let index=-1;
    function show(i){
      if(i<0||i>=days.length)return;
      if(index===i&&!inspector.hidden)return;
      index=i;
      const d=days[i],marker=rows.find(r=>dayIndex(r.time)===d);
      date.textContent=dates.format(marker.time);
      cursor.setAttribute('x1',x(marker.time));cursor.setAttribute('x2',x(marker.time));cursor.setAttribute('visibility','visible');
      list.innerHTML=allGroups.map(g=>{
        const matches=g.rows.filter(r=>dayIndex(r.time)===d);
        const earlier=g.rows.filter(r=>dayIndex(r.time)<d).at(-1);
        return '<div class="history-inspector-row"><span>'+swatch(g.p)+esc(g.p)+'</span><span>'+(
          matches.length?matches.map(r=>'<strong>'+money(r.price)+'</strong><small>'+esc(times.format(r.time))+'</small>').join(''):
          '<span class="muted">当日記録なし</span>'+(earlier?'<small>前回 '+money(earlier.price)+'（'+esc(day(earlier.time))+'）</small>':'')
        )+'</span></div>';
      }).join('');
      prev.disabled=i===0;next.disabled=i===days.length-1;
      inspector.hidden=false;
    }
    function hide(){inspector.hidden=true;cursor.setAttribute('visibility','hidden');index=-1;}
    function inspect(e){
      const matrix=svg.getScreenCTM();if(!matrix)return;
      const coord=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
      if(coord.x<left-10||coord.x>width-right+10||coord.y<top-10||coord.y>height-bottom+10)return;
      const nearest=rows.reduce((a,b)=>Math.abs(x(b.time)-coord.x)<Math.abs(x(a.time)-coord.x)?b:a);
      show(days.indexOf(dayIndex(nearest.time)));
    }
    svg.onpointermove=e=>{if(e.pointerType==='mouse')inspect(e);};
    svg.onclick=inspect;
    svg.onkeydown=e=>{
      if(e.key==='Escape'){hide();return;}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='Enter'||e.key===' '){
        e.preventDefault();
        show(index<0?0:Math.max(0,Math.min(days.length-1,index+(e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0))));
      }
    };
    prev.onclick=()=>show(index-1);next.onclick=()=>show(index+1);
    inspector.querySelector('.history-inspector-close').onclick=hide;
  }
  msel.onchange=draw;draw();
}
