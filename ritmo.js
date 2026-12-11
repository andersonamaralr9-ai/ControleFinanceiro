// ritmo.js - Tela "Ritmo do mês" (11/12/2026)
// ---------------------------------------------------------------
// Gasto VARIÁVEL acumulado dia a dia no mês, comparado com a média dos 3
// meses anteriores (ou só o mês anterior) até o mesmo dia, projeção de
// fechamento e o que mais mudou por categoria. Mais um cartão no Resumo.
//
// O que conta como gasto do ritmo:
//  - lançamentos de despesa do mês, menos aportes em investimento (origemInvest);
//  - compras no cartão FEITAS no mês, pela parcela do mês, no dia da compra.
// Ficam de fora: contratos e assinaturas (fixos com data marcada) e parcelas
// de compras de meses anteriores (já comprometidas). Esses entram só no
// saldo projetado, que usa o allEntries do mês inteiro.
(function(){
  var mesSel = null, baseModo = 'media3';
  var CHAVE_CAJU = 'finApp_ritmoCaju';
  function g(id){ return document.getElementById(id); }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function comCaju(){ try { return localStorage.getItem(CHAVE_CAJU) !== '0'; } catch(e){ return true; } }
  function diasNoMes(m){ var p = m.split('-').map(Number); return new Date(p[0], p[1], 0).getDate(); }
  function dia(d){ return parseInt(String(d || '').slice(8, 10), 10) || 1; }
  function curto(v){
    v = Number(v) || 0; var a = Math.abs(v);
    if(a >= 1000) return 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: a >= 10000 ? 0 : 1 }) + ' mil';
    return 'R$ ' + Math.round(v).toLocaleString('pt-BR');
  }
  function pct(a, b){ return b > 0 ? Math.round((a - b) / b * 100) : null; }

  // Itens do ritmo de um mês: [{dia, cat, valor}]
  function itensDoMes(m, todos){
    var caju = todos || comCaju(), out = [];
    function ok(cat){ return caju || !/^Caju/.test(cat || ''); }
    (S.lancamentos || []).forEach(function(l){
      if(l.tipo !== 'despesa' || l.origemInvest || getMes(l.data) !== m) return;
      var cat = l.categoria || l.cat || 'Outros'; if(!ok(cat)) return;
      out.push({ dia: dia(l.data), cat: cat, valor: Number(l.valor) || 0 });
    });
    (S.comprasCartao || []).forEach(function(c){
      if(getMes(c.data) !== m) return;
      var cat = c.categoria || c.cat || 'Cartão de Crédito'; if(!ok(cat)) return;
      var p = c.parcelas || 1;
      out.push({ dia: dia(c.data), cat: cat, valor: (Number(c.valor) || 0) / p });
    });
    return out;
  }
  // Acumulado por dia (índice 1..N)
  function acumulado(itens, n){
    var porDia = new Array(n + 1).fill(0);
    itens.forEach(function(i){ porDia[Math.min(i.dia, n)] += i.valor; });
    var a = new Array(n + 1).fill(0);
    for(var d = 1; d <= n; d++) a[d] = a[d - 1] + porDia[d];
    return a;
  }
  function ateDia(acc, d){ return acc[Math.min(d, acc.length - 1)] || 0; }
  function porCat(itens, d){
    var m = {}; itens.forEach(function(i){ if(i.dia <= d) m[i.cat] = (m[i.cat] || 0) + i.valor; }); return m;
  }

  // Meses de comparação (anteriores com algum gasto).
  function mesesBase(m, todos){
    var lista = [], k = baseModo === 'media3' ? 3 : 1;
    for(var i = 1; i <= 12 && lista.length < k; i++){
      var p = addMes(m, -i);
      if(itensDoMes(p, todos).length) lista.push(p);
    }
    return lista;
  }

  // todos = true ignora o filtro "Incluir Caju" (usado para o saldo projetado,
  // que sempre conta tudo: o filtro muda só o gráfico e a comparação).
  function calcular(m, todos){
    var n = diasNoMes(m), hoje = hojeStr(), mAt = hoje.slice(0, 7);
    var estado = m < mAt ? 'passado' : m > mAt ? 'futuro' : 'atual';
    var D = estado === 'atual' ? dia(hoje) : estado === 'passado' ? n : 0;
    var itens = itensDoMes(m, todos), acc = acumulado(itens, n);
    var bases = mesesBase(m, todos);
    var baseAcc = new Array(n + 1).fill(0), baseCat = {};
    bases.forEach(function(p){
      var it = itensDoMes(p, todos), np = diasNoMes(p), a = acumulado(it, np);
      for(var d = 1; d <= n; d++) baseAcc[d] += ateDia(a, d) / bases.length;
      var pc = porCat(it, Math.min(D || n, np));
      Object.keys(pc).forEach(function(c){ baseCat[c] = (baseCat[c] || 0) + pc[c] / bases.length; });
    });
    var gastoAte = ateDia(acc, D), baseAte = ateDia(baseAcc, D), baseFim = baseAcc[n];
    var r = { m: m, n: n, D: D, estado: estado, acc: acc, baseAcc: baseAcc, bases: bases,
      gastoAte: gastoAte, baseAte: baseAte, baseFim: baseFim, cat: porCat(itens, D || n), baseCat: baseCat };
    if(estado === 'atual'){
      r.projLinear = D ? gastoAte / D * n : 0;
      r.projMedia = gastoAte + Math.max(baseFim - baseAte, 0);
      // Lançamentos com data futura dentro do mês já contam como certos.
      r.lancadoMes = acc[n];
      r.proj = Math.max(bases.length ? (D < 8 ? r.projMedia : (r.projLinear + r.projMedia) / 2) : r.projLinear, r.lancadoMes);
      // Saldo projetado: tudo do mês (allEntries) com o variável trocado pela projeção.
      var filtrado = !todos && !comCaju();
      var tudo = filtrado ? calcular(m, true) : r;
      var rec = 0, desp = 0;
      allEntries(m).forEach(function(e){ var v = Number(e.valor) || 0; if(e.tipo === 'receita') rec += v; else desp += v; });
      r.receitas = rec; r.comprometido = desp - tudo.lancadoMes;
      r.saldoProj = rec - r.comprometido - tudo.proj;
      var lim = (S.planejamento && S.planejamento[m]) || {};
      r.planejado = Object.keys(lim).reduce(function(s, c){ return s + ((!filtrado || !/^Caju/.test(c)) ? (Number(lim[c]) || 0) : 0); }, 0);
    }
    return r;
  }

  // ------------------------------------------------------------ gráfico
  // A largura do desenho acompanha a tela: no celular o texto do eixo fica
  // legível (num viewBox fixo de 640 ele encolhia para ~6px).
  function grafico(r, larg){
    var W = Math.max(300, Math.min(760, Math.round(larg || 640))), H = W < 480 ? 200 : 230;
    var pl = 66, pr = 12, pt = 12, pb = 26, n = r.n;
    var maxV = Math.max(r.acc[n], r.baseFim, r.proj || 0, 100) * 1.08;
    function x(d){ return pl + (d - 1) / Math.max(n - 1, 1) * (W - pl - pr); }
    function y(v){ return pt + (1 - v / maxV) * (H - pt - pb); }
    function caminho(arr, ate){ var s = ''; for(var d = 1; d <= ate; d++) s += (d === 1 ? 'M' : 'L') + x(d).toFixed(1) + ' ' + y(arr[d]).toFixed(1); return s; }
    var h = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="rt-svg" role="img" aria-label="Gasto acumulado por dia">';
    [0, 0.5, 1].forEach(function(f){
      var v = maxV / 1.08 * f, yy = y(v);
      h += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + yy + '" y2="' + yy + '" class="rt-grade"/>' +
        '<text x="' + (pl - 6) + '" y="' + (yy + 4) + '" class="rt-eixo" text-anchor="end">' + curto(v) + '</text>';
    });
    [1, 5, 10, 15, 20, 25, n].filter(function(d, i, a){ return d <= n && a.indexOf(d) === i; }).forEach(function(d){
      h += '<text x="' + x(d) + '" y="' + (H - 8) + '" class="rt-eixo" text-anchor="middle">' + d + '</text>';
    });
    if(r.bases.length) h += '<path d="' + caminho(r.baseAcc, n) + '" class="rt-l-base"/>';
    var ate = r.estado === 'atual' ? r.D : r.estado === 'passado' ? n : 0;
    if(ate) h += '<path d="' + caminho(r.acc, ate) + '" class="rt-l-atual"/>';
    if(r.estado === 'atual' && r.D < n){
      h += '<path d="M' + x(r.D) + ' ' + y(r.gastoAte) + 'L' + x(n) + ' ' + y(r.proj) + '" class="rt-l-proj"/>' +
        '<line x1="' + x(r.D) + '" x2="' + x(r.D) + '" y1="' + pt + '" y2="' + (H - pb) + '" class="rt-hoje"/>' +
        '<circle cx="' + x(r.D) + '" cy="' + y(r.gastoAte) + '" r="4" class="rt-ponto"/>';
    }
    return h + '</svg>';
  }

  // ------------------------------------------------------------ tela
  function render(){
    var pg = g('pg-ritmo'); if(!pg) return;
    if(!mesSel) mesSel = mesAtual();
    var r = calcular(mesSel), h = '';
    h += '<div class="pg-head"><div class="pg-head-left"><h2 class="page-title">Ritmo do m&ecirc;s</h2></div>' +
      '<div class="month-nav"><button class="btn btn-outline" onclick="ritmoMes(-1)" aria-label="M&ecirc;s anterior">&#9664;</button>' +
      '<span class="mes-label">' + esc(mesNomeFull(mesSel)) + '</span>' +
      '<button class="btn btn-outline" onclick="ritmoMes(1)" aria-label="Pr&oacute;ximo m&ecirc;s">&#9654;</button></div></div>';
    h += '<div class="rt-opcoes"><label class="rt-op"><span>Comparar com</span><select id="rtBase" class="form-control" onchange="ritmoBase(this.value)">' +
      '<option value="media3"' + (baseModo === 'media3' ? ' selected' : '') + '>M&eacute;dia dos 3 meses anteriores</option>' +
      '<option value="anterior"' + (baseModo === 'anterior' ? ' selected' : '') + '>M&ecirc;s anterior</option></select></label>' +
      '<label class="rt-check"><input type="checkbox" id="rtCaju" onchange="ritmoCaju(this.checked)"' + (comCaju() ? ' checked' : '') + '> Incluir Caju</label></div>';

    if(r.estado === 'futuro'){
      h += '<p class="rt-vazio">Este m&ecirc;s ainda n&atilde;o come&ccedil;ou. ' + (r.bases.length ? 'Pela m&eacute;dia, o gasto vari&aacute;vel costuma fechar em <b>' + fmtV(r.baseFim) + '</b>.' : '') + '</p>';
      pg.innerHTML = h; return;
    }
    var nomeBase = baseModo === 'media3' ? 'na m&eacute;dia dos ' + r.bases.length + ' meses anteriores' : 'no m&ecirc;s anterior';
    var dif = pct(r.gastoAte, r.baseAte);

    // Frase principal
    h += '<section class="rt-frase">' +
      '<div class="rt-big">' + fmtV(r.gastoAte) + '</div>' +
      '<div class="rt-sub">gasto vari&aacute;vel ' + (r.estado === 'atual' ? 'at&eacute; o dia ' + r.D : 'no m&ecirc;s') + '</div>' +
      (r.bases.length ? '<p class="rt-comp">' + nomeBase + ', ' + (r.estado === 'atual' ? 'at&eacute; o dia ' + r.D + ', ' : '') + 'foram <b>' + fmtV(r.baseAte) + '</b>' +
        (dif != null ? ' &middot; <span class="rt-tag ' + (dif > 5 ? 'rt-mais' : dif < -5 ? 'rt-menos' : 'rt-igual') + '">' + (dif > 0 ? '+' : '') + dif + '% ' + (dif > 5 ? 'mais r&aacute;pido' : dif < -5 ? 'mais devagar' : 'no mesmo ritmo') + '</span>' : '') + '</p>'
        : '<p class="rt-comp">Ainda n&atilde;o h&aacute; meses anteriores com gastos para comparar.</p>') +
      '</section>';

    // Gráfico
    h += '<section class="rt-card"><div class="rt-leg">' +
      '<span><i class="rt-sw rt-sw-atual"></i>Este m&ecirc;s</span>' +
      (r.estado === 'atual' ? '<span><i class="rt-sw rt-sw-proj"></i>Proje&ccedil;&atilde;o</span>' : '') +
      (r.bases.length ? '<span><i class="rt-sw rt-sw-base"></i>' + (baseModo === 'media3' ? 'M&eacute;dia 3 meses' : 'M&ecirc;s anterior') + '</span>' : '') +
      '</div>' + grafico(r, (pg.clientWidth || 640) - 30) + '</section>';

    // Projeção
    if(r.estado === 'atual'){
      var difPlan = r.planejado ? r.planejado - r.proj : null;
      h += '<section class="rt-grid">' +
        '<div class="rt-kpi"><span class="rt-rot">Vari&aacute;vel projetado</span><span class="rt-val">' + fmtV(r.proj) + '</span>' +
          '<span class="rt-det">no ritmo atual ' + fmtV(r.projLinear) + (r.bases.length ? ' &middot; se o resto for como a m&eacute;dia ' + fmtV(r.projMedia) : '') + '</span></div>' +
        '<div class="rt-kpi"><span class="rt-rot">Saldo projetado do m&ecirc;s</span><span class="rt-val' + (r.saldoProj < 0 ? ' rt-neg' : '') + '">' + fmtV(r.saldoProj) + '</span>' +
          '<span class="rt-det">receitas ' + fmtV(r.receitas) + ' &minus; fixos e parcelas ' + fmtV(r.comprometido) + ' &minus; vari&aacute;vel projetado</span></div>' +
        (r.planejado ? '<div class="rt-kpi"><span class="rt-rot">Planejado (limites)</span><span class="rt-val">' + fmtV(r.planejado) + '</span>' +
          '<span class="rt-det ' + (difPlan < 0 ? 'rt-neg' : '') + '">' + (difPlan >= 0 ? 'sobram ' + fmtV(difPlan) + ' no ritmo projetado' : 'passa ' + fmtV(-difPlan) + ' no ritmo projetado') + '</span></div>' : '') +
        '</section>';
      if(r.D < 8) h += '<p class="rt-aviso">In&iacute;cio do m&ecirc;s: com poucos dias, a proje&ccedil;&atilde;o se apoia mais na m&eacute;dia dos meses anteriores e ainda pode mudar bastante.</p>';
    }

    // Por categoria
    if(r.bases.length){
      var cats = {}; Object.keys(r.cat).concat(Object.keys(r.baseCat)).forEach(function(c){ cats[c] = 1; });
      var linhas = Object.keys(cats).map(function(c){ var a = r.cat[c] || 0, b = r.baseCat[c] || 0; return { c: c, a: a, b: b, d: a - b }; })
        .filter(function(x){ return Math.abs(x.d) >= 1; }).sort(function(p, q){ return Math.abs(q.d) - Math.abs(p.d); }).slice(0, 8);
      if(linhas.length){
        h += '<section class="rt-card"><h3 class="rt-h3">Onde est&aacute; a diferen&ccedil;a ' + (r.estado === 'atual' ? '(at&eacute; o dia ' + r.D + ')' : '') + '</h3><div class="rt-cats">' +
          '<div class="rt-cat rt-cat-hd"><span>Categoria</span><span>Este m&ecirc;s</span><span>' + (baseModo === 'media3' ? 'M&eacute;dia' : 'M&ecirc;s ant.') + '</span><span>Diferen&ccedil;a</span></div>' +
          linhas.map(function(x){
            return '<div class="rt-cat"><span>' + esc(x.c) + '</span><span>' + fmtV(x.a) + '</span><span>' + fmtV(x.b) + '</span>' +
              '<span class="' + (x.d > 0 ? 'rt-neg' : 'rt-pos') + '">' + (x.d > 0 ? '+' : '&minus;') + fmtV(Math.abs(x.d)) + '</span></div>';
          }).join('') + '</div></section>';
      }
    }
    h += '<p class="rt-nota">Conta lan&ccedil;amentos de despesa e compras no cart&atilde;o feitas no m&ecirc;s (parcela do m&ecirc;s, no dia da compra). Contratos, assinaturas, parcelas de compras antigas e aportes ficam fora do ritmo e entram s&oacute; no saldo projetado.</p>';
    pg.innerHTML = h;
  }

  window.ritmoMes = function(n){ mesSel = addMes(mesSel || mesAtual(), n); render(); };
  window.ritmoBase = function(v){ baseModo = v; render(); };
  window.ritmoCaju = function(v){ try { localStorage.setItem(CHAVE_CAJU, v ? '1' : '0'); } catch(e){} render(); };
  window.ritmoCalcular = calcular;

  // ------------------------------------------------------------ cartão no Resumo
  function cartaoResumo(){
    var cards = g('resumoCards'); if(!cards) return;
    var el = g('ritmoCard');
    var r; try { r = calcular(mesAtual()); } catch(e){ return; }
    if(!r.bases.length && !r.gastoAte){ if(el) el.remove(); return; }
    if(!el){ el = document.createElement('button'); el.type = 'button'; el.id = 'ritmoCard'; el.className = 'rt-resumo'; el.onclick = function(){ mesSel = mesAtual(); nav('ritmo'); }; cards.parentNode.insertBefore(el, cards); }
    var dif = pct(r.gastoAte, r.baseAte);
    el.innerHTML = '<span class="rt-resumo-t">Ritmo do m&ecirc;s</span>' +
      '<span class="rt-resumo-v">' + fmtV(r.gastoAte) + ' at&eacute; o dia ' + r.D +
      (dif != null ? ' <span class="rt-tag ' + (dif > 5 ? 'rt-mais' : dif < -5 ? 'rt-menos' : 'rt-igual') + '">' + (dif > 0 ? '+' : '') + dif + '% vs m&eacute;dia</span>' : '') + '</span>' +
      '<span class="rt-resumo-p">Fecha com <b' + (r.saldoProj < 0 ? ' class="rt-neg"' : '') + '>' + fmtV(r.saldoProj) + '</b> no ritmo atual &rsaquo;</span>';
  }

  // ------------------------------------------------------------ página e menu
  function montar(){
    if(g('pg-ritmo')) return;
    var main = document.querySelector('.main'); if(!main) return;
    var pg = document.createElement('div'); pg.className = 'page'; pg.id = 'pg-ritmo'; main.appendChild(pg);
    var plan = g('nav-planejamento');
    if(plan && !g('nav-ritmo')){
      var a = document.createElement('a'); a.id = 'nav-ritmo'; a.onclick = function(){ nav('ritmo'); };
      a.innerHTML = '<span class="nav-ic">' + (typeof iconeSVG === 'function' ? iconeSVG('grafico') || '&#8599;' : '&#8599;') + '</span><span>Ritmo do m&ecirc;s</span>';
      plan.parentNode.insertBefore(a, plan.nextSibling);
    }
  }
  if(typeof registerPage === 'function') registerPage('ritmo', function(){ render(); });
  // O Resumo não roda afterRender('resumo'): igual ao alertas.js, atualiza
  // ao navegar e quando os cartões do Resumo são redesenhados. O cartão fica
  // FORA de #resumoCards, então inserir ele não dispara o observador de novo.
  var pendente = null;
  function agendar(){ clearTimeout(pendente); pendente = setTimeout(function(){ try { cartaoResumo(); } catch(e){ console.warn('[ritmo]', e); } }, 80); }
  if(typeof onNavigate === 'function') onNavigate(function(p){ if(p === 'resumo') agendar(); });
  function observar(){
    var cards = g('resumoCards');
    if(cards && window.MutationObserver) new MutationObserver(agendar).observe(cards, { childList: true });
    agendar();
  }
  function iniciar(){ montar(); observar(); }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
