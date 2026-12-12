'use strict';
(function(){
  const variants=['base','a','b','c'];
  function current(){
    const value=new URL(location.href).searchParams.get('design');
    return variants.includes(value)?value:'a';
  }
  function apply(){
    const variant=current();
    document.documentElement.dataset.previewDesign=variant;
    const select=document.getElementById('preview-design');
    if(select)select.value=variant;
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
  });
})();
