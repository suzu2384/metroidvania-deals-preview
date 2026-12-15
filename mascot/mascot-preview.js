/* Only decorate actual empty states and the first article; no persistent site changes. */
(()=>{'use strict';
 const params=new URLSearchParams(location.search);
 document.documentElement.dataset.mascotSize=params.get('size')==='small'?'small':'normal';
 const host=document.querySelector('#app');
 const layout=['compact','off','large'].includes(params.get('layout'))?params.get('layout'):'auto';
 document.documentElement.dataset.mascotLayout=layout;
 const watermark=['mono','color','face','silhouette','off'].includes(params.get('watermark'))?params.get('watermark'):'';
 if(watermark){
   document.documentElement.dataset.mascotWatermark=watermark;
   document.documentElement.dataset.mascotScope=['first','alternate','all'].includes(params.get('scope'))?params.get('scope'):'all';
   document.documentElement.dataset.mascotStrength=['faint','normal','strong'].includes(params.get('strength'))?params.get('strength'):'normal';
   document.documentElement.dataset.mascotMobile=params.get('mobile')==='off'?'off':'auto';
 }
 if(layout==='off')return;
 const zeroPose=()=>{const force=params.get('mascot');return (force==='vaal'||force==='medi'?force:(Math.random()<0.5?'vaal':'medi'))+'-zero';};
 const pic=(name,cls='mascot-character')=>{const i=document.createElement('img');i.className=cls;i.src='./assets/'+name+'.webp';i.alt=name.startsWith('vaal')?'ヴァール':'メディ';i.decoding='async';return i;};
 function decorate(){
   for(const el of host.querySelectorAll('.empty:not(.mascot-empty)')){
     const s=el.textContent.trim();
     let title,copy,action,handler,pose='medi-search';
     if(s==='条件に一致するゲームがありません。'){
       const fav=document.querySelector('#g-favoriteOnly')?.checked,query=document.querySelector('#g-q')?.value.trim();
       const sale=document.querySelector('#g-sale')?.checked;
       if(fav&&!query){pose='medi-guide';title='お気に入りの条件に一致するゲームがありません。';copy='気になる作品は、星マークでお気に入りに登録できます。';}
       else if(sale&&!query){title='条件に一致するセールがありません。';copy='絞り込みを緩めて、ほかの作品も探してみましょう。';}
       else{pose=zeroPose();title='条件に一致するゲームがありません。';copy='検索キーワードや絞り込み条件を変更して、もう一度お試しください。';}
       action='絞り込みをリセット';handler=()=>document.querySelector('#g-reset')?.click();
     }else if(s==='条件に一致する記事がありません。'){
       title=s;copy='検索条件を変えて、もう一度探してみましょう。';action='絞り込みをリセット';handler=()=>document.querySelector('#b-reset')?.click();
     }else if(/取得できませんでした|読み込めませんでした|読み込みに失敗しました|ページが見つかりません/.test(s)){
       // Preserve the actual original error message and original retry controls.
       el.classList.add('mascot-empty');
       const wrap=document.createElement('div');wrap.className='mascot-copy';while(el.firstChild)wrap.append(el.firstChild);
       el.append(pic('medi-search'),wrap);continue;
     }else continue;
     el.classList.add('mascot-empty');
     const wrap=document.createElement('div');wrap.className='mascot-copy';
     const h=document.createElement('strong');h.textContent=title;
     const p=document.createElement('p');p.textContent=copy;
     const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent=action;button.onclick=handler;
     wrap.append(h,p,button);el.replaceChildren(pic(pose),wrap);if(pose.endsWith('-zero'))el.classList.add('mascot-search-zero');
   }
   const article=host.querySelector('article.detail:not(.game-detail)');
   if(article&&article.querySelector('time')&&!article.querySelector('.mascot-tip')&&params.get('tip')!=='off'){
     const tip=document.createElement('aside');tip.className='mascot-tip';
     const copy=document.createElement('div');const b=document.createElement('b');b.textContent='メディのメモ';const p=document.createElement('p');p.textContent='価格は確認時点の情報です。購入前に公式ストアも確認しましょう。';copy.append(b,p);tip.append(pic('medi-guide',''),copy);
     const heading=article.querySelector('h1');if(heading)heading.insertAdjacentElement('afterend',tip);
   }
   if(watermark||params.get('cover')==='off')return;
   const first=host.querySelector('.posts>.post-card:first-child');
   if(!first||first.dataset.mascotDecorated)return;
   first.dataset.mascotDecorated='1';
   if(params.get('cover')==='feature'){
      const cover=first.querySelector('.post-cover');if(!cover)return;
      const pair=document.createElement('span');pair.className='mascot-pair';pair.append(pic('vaal',''),pic('medi',''));
      const label=document.createElement('span');label.className='mascot-feature-label';label.textContent='MEVA JOURNAL';
      cover.classList.add('mascot-feature');cover.replaceChildren(pair,label);
   }else{
      const body=first.querySelector('.post-body');if(!body)return;
      const badge=document.createElement('span');badge.className='mascot-cover-badge';
      badge.append(pic('vaal-pick',''));body.prepend(badge);
   }
 }
 new MutationObserver(decorate).observe(host,{childList:true,subtree:true});decorate();
})();