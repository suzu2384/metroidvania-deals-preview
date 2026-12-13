'use strict';
(function(){
  const variants=['base','a','b','c','d','e','f','g','h','i','j','k','j1','j2','j3','j2r'];
  function current(){
    const value=new URL(location.href).searchParams.get('design');
    return variants.includes(value)?value:'a';
  }
  function page(){
    const h=location.hash;
    if(h.startsWith('#post/'))return 'article';
    if(h.startsWith('#blog'))return 'blog';
    const p=location.pathname;
    if(/\/articles\/[^/]+\/(?:index\.html)?$/.test(p))return 'article';
    if(/\/articles\/(?:index\.html)?$/.test(p))return 'blog';
    if(/\/games\/[^/]+\/(?:index\.html)?$/.test(p))return 'game';
    return 'games';
  }
  function apply(){
    const variant=current();
    const previous=document.documentElement.dataset.previewDesign;
    document.documentElement.dataset.previewDesign=variant;
    document.documentElement.dataset.previewPage=page();
    const select=document.getElementById('preview-design');
    if(select)select.value=variant;
    if(previous!==variant)document.dispatchEvent(new Event('meva-preview-design-change'));
  }
  apply();
  document.addEventListener('DOMContentLoaded',()=>{
    apply();
    document.getElementById('preview-design')?.addEventListener('change',e=>{
      const url=new URL(location.href);
      url.searchParams.set('design',e.target.value);
      history.replaceState(history.state,'',url);
      apply();
    });
    document.addEventListener('click',e=>{
      if(e.defaultPrevented)return;
      const a=e.target.closest?.('a[href]');
      if(!a)return;
      const url=new URL(a.getAttribute('href'),location.href);
      if(url.origin!==location.origin||!url.pathname.includes('/metroidvania-deals-preview/')||url.pathname===location.pathname||url.searchParams.has('design')||!(/\/$|\/index\.html$/.test(url.pathname)))return;
      url.searchParams.set('design',current());
      a.href=url.href;
    });
    window.addEventListener('popstate',apply);
    window.addEventListener('hashchange',apply);
  });
})();
