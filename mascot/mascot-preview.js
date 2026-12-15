/* Only decorate actual empty states and the first article; no persistent site changes. */
(()=>{'use strict';
 const params=new URLSearchParams(location.search);
 document.documentElement.dataset.mascotSize=params.get('size')==='small'?'small':'normal';
 const host=document.querySelector('#app');
 const pic=(name,cls='mascot-character')=>{const i=document.createElement('img');i.className=cls;i.src='./assets/'+name+'.webp';i.alt=name==='vaal'?'ヴァール':'メディ';i.decoding='async';return i;};
 function decorate(){
   for(const el of host.querySelectorAll('.empty:not(.mascot-empty)')){
     const s=el.textContent.trim();
     let title,copy,action,handler;
     if(s==='条件に一致するゲームがありません。'){
       const fav=document.querySelector('#g-favoriteOnly')?.checked,query=document.querySelector('#g-q')?.value.trim();
       const sale=document.querySelector('#g-sale')?.checked;
       if(fav&&!query){title='お気に入りの条件に一致するゲームがありません。';copy='気になる作品は、星マークでお気に入りに登録できます。';}
       else if(sale&&!query){title='条件に一致するセールがありません。';copy='絞り込みを緩めて、ほかの作品も探してみましょう。';}
       else{title='条件に一致するゲームがありません。';copy='あら、見つからなかったみたい。条件を変えて探してみましょう。';}
       action='絞り込みをリセット';handler=()=>document.querySelector('#g-reset')?.click();
     }else if(s==='条件に一致する記事がありません。'){
       title=s;copy='検索条件を変えて、もう一度探してみましょう。';action='絞り込みをリセット';handler=()=>document.querySelector('#b-reset')?.click();
     }else if(/取得できませんでした|読み込めませんでした|読み込みに失敗しました|ページが見つかりません/.test(s)){
       // Preserve the actual original error message and original retry controls.
       el.classList.add('mascot-empty');
       const wrap=document.createElement('div');wrap.className='mascot-copy';while(el.firstChild)wrap.append(el.firstChild);
       el.append(pic('medi'),wrap);continue;
     }else continue;
     el.classList.add('mascot-empty');
     const wrap=document.createElement('div');wrap.className='mascot-copy';
     const h=document.createElement('strong');h.textContent=title;
     const p=document.createElement('p');p.textContent=copy;
     const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent=action;button.onclick=handler;
     wrap.append(h,p,button);el.replaceChildren(pic('medi'),wrap);
   }
   if(params.get('cover')==='off')return;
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
      badge.append(pic('vaal',''));body.prepend(badge);
   }
 }
 new MutationObserver(decorate).observe(host,{childList:true,subtree:true});decorate();
})();