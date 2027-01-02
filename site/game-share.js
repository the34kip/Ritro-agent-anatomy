/* game page: per-game meta description + copy-link button */
(function(){try{
  var D=document.getElementById('game-detail'); if(!D) return;
  var id=new URLSearchParams(location.search).get('id')||'g-1';
  var L=window.RITRO_GAMES||[], g=null;
  for(var i=0;i<L.length;i++){ if(L[i].id===id){ g=L[i]; break; } }
  if(!g) return;
  var m=document.querySelector('meta[name="description"]');
  if(m){ var d=String(g.desc||'').replace(/\s+/g,' ').trim(); m.setAttribute('content', g.title+(d?' — '+d.slice(0,140):'')+' | RITRO'); }
  function fb(t){
    var ta=document.createElement('textarea'); ta.value=t; ta.style.position='fixed'; ta.style.top='-1000px';
    document.body.appendChild(ta); ta.select();
    var ok=false; try{ ok=document.execCommand('copy'); }catch(e){}
    document.body.removeChild(ta); return ok;
  }
  function add(){
    var P=D.querySelector('.game-panel'); if(!P||P.querySelector('[data-share-game]')) return;
    var row=document.createElement('div'); row.style.cssText='margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap';
    var b=document.createElement('button'); b.type='button'; b.className='btn'; b.setAttribute('data-share-game','1');
    b.style.cssText='padding:4px 10px;font-size:12px'; b.textContent='کپی لینک بازی';
    b.addEventListener('click',function(){
      var url=location.href, old=b.textContent;
      function done(ok){ b.textContent=ok?'لینک کپی شد':'کپی نشد'; setTimeout(function(){ b.textContent=old; },1500); }
      if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(url).then(function(){ done(true); },function(){ done(fb(url)); }); }
      else { done(fb(url)); }
    });
    row.appendChild(b); P.appendChild(row);
  }
  add();
  if(window.MutationObserver){ new MutationObserver(add).observe(D,{childList:true}); }
  window.addEventListener('load',add);
}catch(e){}})();
