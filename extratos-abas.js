// extratos-abas.js - Extrato, Extrato por categoria e Balancete como abas (30/11/2026)
// ---------------------------------------------------------------
// As três telas continuam sendo páginas separadas (cada uma com seus filtros
// e exportações), mas o menu mostra uma entrada só, "Extratos", e o topo de
// cada uma ganha a mesma barra de abas. Menos itens no menu, mesmo conteúdo.
// A tela "Extrato por Categoria" é criada pelo melhorias.js depois do load,
// então as abas entram na navegação (onNavigate), não no carregamento.
(function(){
  var ABAS = [
    { pag: 'extrato', rot: 'Extrato' },
    { pag: 'extratoCat', rot: 'Por categoria' },
    { pag: 'balancete', rot: 'Balancete' }
  ];
  function ehExtrato(p){ return ABAS.some(function(a){ return a.pag === p; }); }

  function menu(){
    var principal = document.getElementById('nav-extrato');
    if(principal){
      var txt = principal.querySelector('span:last-child');
      if(txt && txt.textContent !== 'Extratos') txt.textContent = 'Extratos';
    }
    ['nav-extratoCat', 'nav-balancete'].forEach(function(id){
      var a = document.getElementById(id);
      if(a && a.style.display !== 'none'){ a.style.display = 'none'; a.setAttribute('aria-hidden', 'true'); a.tabIndex = -1; }
    });
  }

  function abas(p){
    var pg = document.getElementById('pg-' + p); if(!pg) return;
    var bar = pg.querySelector('.ext-abas');
    if(!bar){
      bar = document.createElement('div');
      bar.className = 'ext-abas'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Extratos');
      var tit = pg.querySelector('.page-title');
      if(tit && tit.parentNode === pg) pg.insertBefore(bar, tit.nextSibling); else pg.insertBefore(bar, pg.firstChild);
    }
    bar.innerHTML = ABAS.filter(function(a){ return document.getElementById('pg-' + a.pag); }).map(function(a){
      var on = a.pag === p;
      return '<button type="button" role="tab" class="ext-aba' + (on ? ' on' : '') + '" aria-selected="' + on + '"' +
        (on ? '' : ' onclick="nav(\'' + a.pag + '\')"') + '>' + a.rot + '</button>';
    }).join('');
    // Título único nas três: o nome da aba já diz qual é.
    var t = pg.querySelector('.page-title'); if(t) t.textContent = 'Extratos';
    var n = document.getElementById('nav-extrato'); if(n) n.classList.add('active');
  }

  if(typeof onNavigate === 'function') onNavigate(function(p){ menu(); if(ehExtrato(p)) abas(p); });
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', menu); else menu();
  window.addEventListener('load', function(){ menu(); setTimeout(menu, 500); });
})();
