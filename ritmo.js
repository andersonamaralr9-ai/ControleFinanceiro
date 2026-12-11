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
  // outroMes: mês escolhido para a 3ª linha (padrão: o anterior ao aberto).
  // '' = nenhum. A média é sempre a dos 3 meses anteriores com gasto.
  var mesSel = null, outroMes = null;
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
    var lista = [];
    for(var i = 1; i <= 12 && lista.length < 3; i++){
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
    var baseAcc = new Array(n + 1).fill(0), baseCat = {}, diasBase = [];
    bases.forEach(function(p){
      var it = itensDoMes(p, todos), np = diasNoMes(p), a = acumulado(it, np);
      for(var dd = 1; dd <= np; dd++) diasBase.push(a[dd] - a[dd - 1]);
      for(var d = 1; d <= n; d++) baseAcc[d] += ateDia(a, d) / bases.length;
      var pc = porCat(it, Math.min(D || n, np));
      Object.keys(pc).forEach(function(c){ baseCat[c] = (baseCat[c] || 0) + pc[c] / bases.length; });
    });
    var gastoAte = ateDia(acc, D), baseAte = ateDia(baseAcc, D), baseFim = baseAcc[n];
    var r = { m: m, n: n, D: D, estado: estado, acc: acc, baseAcc: baseAcc, bases: bases,
      gastoAte: gastoAte, baseAte: baseAte, baseFim: baseFim, cat: porCat(itens, D || n), baseCat: baseCat };
    // 3ª linha: um mês escolhido (acumulado até o mesmo dia do mês; meses
    // mais curtos repetem o último dia).
    var om = todos ? '' : (outroMes == null ? addMes(m, -1) : outroMes);
    if(om && om !== m){
      var oit = itensDoMes(om, todos), on = diasNoMes(om), oa = acumulado(oit, on);
      r.outro = om; r.outroAcc = new Array(n + 1).fill(0);
      for(var d2 = 1; d2 <= n; d2++) r.outroAcc[d2] = ateDia(oa, d2);
      r.outroAte = ateDia(r.outroAcc, D); r.outroFim = oa[on];
      r.outroCat = porCat(oit, Math.min(D || n, on));
    }
    // Dia típico = MEDIANA do gasto por dia nos meses da média (dias sem gasto
    // contam como zero). A média por dia é puxada por poucos dias caros
    // (viagem, festa): no histórico real, mediana R$ 178 × média R$ 363.
    if(diasBase.length){
      var ord = diasBase.slice().sort(function(a, b){ return a - b; }), k = ord.length;
      r.diaTipico = k % 2 ? ord[(k - 1) / 2] : (ord[k / 2 - 1] + ord[k / 2]) / 2;
    }
    if(estado === 'atual'){
      // Projeção principal (11/12/2026): o que já gastou + dias que faltam ×
      // dia típico. Antes era a média entre o ritmo linear e "resto como a
      // média", que exagerava quando o começo do mês teve viagem ou quando os
      // meses da média foram atípicos. As duas seguem como referência.
      r.projLinear = D ? gastoAte / D * n : 0;
      r.projMedia = gastoAte + Math.max(baseFim - baseAte, 0);
      r.projTipico = r.diaTipico != null ? gastoAte + (n - D) * r.diaTipico : null;
      // Lançamentos com data futura dentro do mês já contam como certos.
      r.lancadoMes = acc[n];
      r.proj = Math.max(r.projTipico != null ? r.projTipico : r.projLinear, r.lancadoMes);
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
    // Composição das despesas do mês (mesma soma do Resumo), para ligar o
    // gráfico ao resto do app. Sempre com Caju, como o Resumo.
    if(!todos && estado !== 'futuro'){
      var despT = 0, fixos = 0, aportes = 0, variavel = 0;
      allEntries(m).forEach(function(e){
        if(e.tipo !== 'despesa') return;
        var v = Number(e.valor) || 0, o = e.origem || '';
        despT += v;
        if(o === 'Contrato' || o.indexOf('Assinatura') === 0) fixos += v;
      });
      (S.lancamentos || []).forEach(function(l){ if(l.tipo === 'despesa' && l.origemInvest && getMes(l.data) === m) aportes += Number(l.valor) || 0; });
      itensDoMes(m, true).forEach(function(i){ variavel += i.valor; });
      r.composicao = { total: despT, fixos: fixos, aportes: aportes, variavel: variavel, parcelas: Math.max(despT - fixos - aportes - variavel, 0) };
    }
    return r;
  }

  // ------------------------------------------------------------ gráfico
  // A largura do desenho acompanha a tela: no celular o texto do eixo fica
  // legível (num viewBox fixo de 640 ele encolhia para ~6px).
  function grafico(r, larg){
    var W = Math.max(300, Math.min(760, Math.round(larg || 640))), H = W < 480 ? 200 : 230;
    var pl = 66, pr = 12, pt = 12, pb = 26, n = r.n;
    var maxV = Math.max(r.acc[n], r.baseFim, r.proj || 0, r.outro ? r.outroAcc[n] : 0, 100) * 1.08;
    function x(d){ return pl + (d - 1) / Math.max(n - 1, 1) * (W - pl - pr); }
    function y(v){ return pt + (1 - v / maxV) * (H - pt - pb); }
    geo = { W: W, H: H, pl: pl, pr: pr, pt: pt, pb: pb, n: n, x: x, y: y };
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
    if(r.outro) h += '<path d="' + caminho(r.outroAcc, n) + '" class="rt-l-outro"/>';
    var ate = r.estado === 'atual' ? r.D : r.estado === 'passado' ? n : 0;
    if(ate) h += '<path d="' + caminho(r.acc, ate) + '" class="rt-l-atual"/>';
    if(r.estado === 'atual' && r.D < n){
      h += '<path d="M' + x(r.D) + ' ' + y(r.gastoAte) + 'L' + x(n) + ' ' + y(r.proj) + '" class="rt-l-proj"/>' +
        '<line x1="' + x(r.D) + '" x2="' + x(r.D) + '" y1="' + pt + '" y2="' + (H - pb) + '" class="rt-hoje"/>' +
        '<circle cx="' + x(r.D) + '" cy="' + y(r.gastoAte) + '" r="4" class="rt-ponto"/>';
    }
    // Camada de interação: guia vertical e pontos do dia sob o cursor/dedo.
    h += '<g class="rt-mira" style="display:none"><line class="rt-mira-l" y1="' + pt + '" y2="' + (H - pb) + '"/>' +
      '<circle class="rt-mira-p rt-mira-atual" r="4"/><circle class="rt-mira-p rt-mira-base" r="3.5"/><circle class="rt-mira-p rt-mira-outro" r="3.5"/></g>' +
      '<rect class="rt-alvo" x="' + pl + '" y="' + pt + '" width="' + (W - pl - pr) + '" height="' + (H - pt - pb) + '"/>';
    return h + '</svg>';
  }

  // Valor de cada linha no dia d (projeção: reta de hoje até o fim do mês).
  function valoresDia(r, d){
    var v = {};
    if(r.estado === 'passado' || (r.estado === 'atual' && d <= r.D)) v.atual = r.acc[d];
    else if(r.estado === 'atual') v.proj = r.gastoAte + (r.proj - r.gastoAte) * (d - r.D) / Math.max(r.n - r.D, 1);
    if(r.bases.length) v.base = r.baseAcc[d];
    if(r.outro) v.outro = r.outroAcc[d];
    return v;
  }
  function interagir(card, r){
    var svg = card.querySelector('.rt-svg'), tip = card.querySelector('.rt-tip'), mira = svg && svg.querySelector('.rt-mira');
    if(!svg || !tip || !mira || !geo) return;
    var G = geo;
    function mostrar(ev){
      var rc = svg.getBoundingClientRect(); if(!rc.width) return;
      var px = (ev.clientX - rc.left) / rc.width * G.W;
      var d = Math.round((px - G.pl) / (G.W - G.pl - G.pr) * (G.n - 1)) + 1;
      d = Math.max(1, Math.min(G.n, d));
      var v = valoresDia(r, d), xx = G.x(d);
      mira.style.display = '';
      mira.querySelector('.rt-mira-l').setAttribute('x1', xx); mira.querySelector('.rt-mira-l').setAttribute('x2', xx);
      [['atual', v.atual != null ? v.atual : v.proj], ['base', v.base], ['outro', v.outro]].forEach(function(p){
        var c = mira.querySelector('.rt-mira-' + p[0]);
        if(p[1] == null){ c.style.display = 'none'; return; }
        c.style.display = ''; c.setAttribute('cx', xx); c.setAttribute('cy', G.y(p[1]));
      });
      var nomeMes = r.m.split('-'), cab = 'Dia ' + d + ' de ' + (typeof mesNome === 'function' ? mesNome(r.m) : nomeMes[1] + '/' + nomeMes[0]);
      tip.innerHTML = '<b>' + esc(cab) + '</b>' +
        (v.atual != null ? '<span><i class="rt-sw rt-sw-atual"></i>Este m&ecirc;s <em>' + fmtV(v.atual) + '</em></span>' : '') +
        (v.proj != null ? '<span><i class="rt-sw rt-sw-proj"></i>Proje&ccedil;&atilde;o <em>' + fmtV(v.proj) + '</em></span>' : '') +
        (v.base != null ? '<span><i class="rt-sw rt-sw-base"></i>M&eacute;dia 3 meses <em>' + fmtV(v.base) + '</em></span>' : '') +
        (v.outro != null ? '<span><i class="rt-sw rt-sw-outro"></i>' + esc(typeof mesNome === 'function' ? mesNome(r.outro) : r.outro) + ' <em>' + fmtV(v.outro) + '</em></span>' : '');
      tip.hidden = false;
      // Caixa ao lado do cursor, sem sair do cartão.
      var cr = card.getBoundingClientRect(), lx = ev.clientX - cr.left, tw = tip.offsetWidth;
      tip.style.left = Math.max(6, Math.min(cr.width - tw - 6, lx + (lx > cr.width / 2 ? -tw - 14 : 14))) + 'px';
      tip.style.top = Math.max(6, (ev.clientY - cr.top) - tip.offsetHeight / 2) + 'px';
    }
    function esconder(){ tip.hidden = true; mira.style.display = 'none'; }
    var alvo = svg.querySelector('.rt-alvo');
    alvo.addEventListener('pointermove', mostrar);
    alvo.addEventListener('pointerdown', mostrar);
    alvo.addEventListener('pointerleave', function(ev){ if(ev.pointerType === 'mouse') esconder(); });
    card.addEventListener('keydown', function(ev){ if(ev.key === 'Escape') esconder(); });
    document.addEventListener('pointerdown', function fora(ev){ if(!card.isConnected){ document.removeEventListener('pointerdown', fora); return; } if(!card.contains(ev.target)) esconder(); });
  }
  var geo = null;

  // ------------------------------------------------------------ tela
  function render(){
    var pg = g('pg-ritmo'); if(!pg) return;
    if(!mesSel) mesSel = mesAtual();
    var r = calcular(mesSel), h = '';
    h += '<div class="pg-head"><div class="pg-head-left"><h2 class="page-title">Ritmo do m&ecirc;s</h2></div>' +
      '<div class="month-nav"><button class="btn btn-outline" onclick="ritmoMes(-1)" aria-label="M&ecirc;s anterior">&#9664;</button>' +
      '<span class="mes-label">' + esc(mesNomeFull(mesSel)) + '</span>' +
      '<button class="btn btn-outline" onclick="ritmoMes(1)" aria-label="Pr&oacute;ximo m&ecirc;s">&#9654;</button></div></div>';
    // Meses que podem ser a 3ª linha: os 24 anteriores ao aberto que têm gasto.
    var opcoes = [];
    for(var i = 1; i <= 24; i++){ var p = addMes(mesSel, -i); if(itensDoMes(p).length) opcoes.push(p); }
    var omAtual = outroMes == null ? addMes(mesSel, -1) : outroMes;
    h += '<div class="rt-opcoes"><span class="rt-op"><span>Linhas</span><span class="rt-fixo">Este m&ecirc;s &middot; M&eacute;dia 3 meses</span></span>' +
      '<label class="rt-op"><span>e tamb&eacute;m</span><select id="rtOutro" class="form-control" onchange="ritmoOutro(this.value)">' +
      '<option value=""' + (omAtual ? '' : ' selected') + '>Nenhum outro m&ecirc;s</option>' +
      opcoes.map(function(p){ return '<option value="' + p + '"' + (p === omAtual ? ' selected' : '') + '>' + esc(mesNomeFull(p)) + '</option>'; }).join('') +
      '</select></label>' +
      '<label class="rt-check"><input type="checkbox" id="rtCaju" onchange="ritmoCaju(this.checked)"' + (comCaju() ? ' checked' : '') + '> Incluir Caju</label></div>';

    if(r.estado === 'futuro'){
      h += '<p class="rt-vazio">Este m&ecirc;s ainda n&atilde;o come&ccedil;ou. ' + (r.bases.length ? 'Pela m&eacute;dia, o gasto vari&aacute;vel costuma fechar em <b>' + fmtV(r.baseFim) + '</b>.' : '') + '</p>';
      pg.innerHTML = h; return;
    }
    var nomeBase = 'na m&eacute;dia dos ' + r.bases.length + ' meses anteriores';
    var dif = pct(r.gastoAte, r.baseAte);
    function etiqueta(x){ return x == null ? '' : ' &middot; <span class="rt-tag ' + (x > 5 ? 'rt-mais' : x < -5 ? 'rt-menos' : 'rt-igual') + '">' + (x > 0 ? '+' : '') + x + '% ' + (x > 5 ? 'mais r&aacute;pido' : x < -5 ? 'mais devagar' : 'no mesmo ritmo') + '</span>'; }

    // Frase principal
    h += '<section class="rt-frase">' +
      '<div class="rt-big">' + fmtV(r.gastoAte) + '</div>' +
      '<div class="rt-sub">gasto do dia a dia ' + (r.estado === 'atual' ? 'at&eacute; o dia ' + r.D : 'no m&ecirc;s') + ' &middot; sem contratos, assinaturas e parcelas antigas</div>' +
      (r.bases.length ? '<p class="rt-comp">' + nomeBase + ', ' + (r.estado === 'atual' ? 'at&eacute; o dia ' + r.D + ', ' : '') + 'foram <b>' + fmtV(r.baseAte) + '</b>' + etiqueta(dif) + '</p>'
        : '<p class="rt-comp">Ainda n&atilde;o h&aacute; meses anteriores com gastos para comparar.</p>') +
      (r.outro ? '<p class="rt-comp">em ' + esc(mesNomeFull(r.outro)) + ', ' + (r.estado === 'atual' ? 'at&eacute; o dia ' + r.D + ', ' : '') + 'foram <b>' + fmtV(r.outroAte) + '</b>' + etiqueta(pct(r.gastoAte, r.outroAte)) + '</p>' : '') +
      '</section>';

    // Gráfico
    h += '<section class="rt-card"><div class="rt-leg">' +
      '<span><i class="rt-sw rt-sw-atual"></i>Este m&ecirc;s</span>' +
      (r.estado === 'atual' ? '<span><i class="rt-sw rt-sw-proj"></i>Proje&ccedil;&atilde;o</span>' : '') +
      (r.bases.length ? '<span><i class="rt-sw rt-sw-base"></i>M&eacute;dia 3 meses</span>' : '') +
      (r.outro ? '<span><i class="rt-sw rt-sw-outro"></i>' + esc(mesNomeFull(r.outro)) + '</span>' : '') +
      '</div>' + grafico(r, (pg.clientWidth || 640) - 30) +
      '<div class="rt-tip" hidden role="status" aria-live="polite"></div>' +
      '<p class="rt-dica-graf">Passe o mouse (ou toque) no gr&aacute;fico para ver os valores de cada dia.</p></section>';

    // Projeção
    if(r.estado === 'atual'){
      var difPlan = r.planejado ? r.planejado - r.proj : null;
      h += '<section class="rt-grid">' +
        '<div class="rt-kpi"><span class="rt-rot">Dia a dia projetado</span><span class="rt-val">' + fmtV(r.proj) + '</span>' +
          (r.projTipico != null
            ? '<span class="rt-det">' + fmtV(r.gastoAte) + ' at&eacute; hoje + ' + (r.n - r.D) + ' dias &times; ' + fmtV(r.diaTipico) + ' (seu dia t&iacute;pico)</span>' +
              '<span class="rt-det">refer&ecirc;ncia: ritmo destes ' + r.D + ' dias ' + fmtV(r.projLinear) + ' &middot; resto como a m&eacute;dia ' + fmtV(r.projMedia) + '</span>'
            : '<span class="rt-det">no ritmo destes ' + r.D + ' dias (ainda sem meses anteriores para comparar)</span>') + '</div>' +
        '<div class="rt-kpi"><span class="rt-rot">Saldo projetado do m&ecirc;s</span><span class="rt-val' + (r.saldoProj < 0 ? ' rt-neg' : '') + '">' + fmtV(r.saldoProj) + '</span>' +
          '<span class="rt-det">receitas ' + fmtV(r.receitas) + ' &minus; fixos e parcelas ' + fmtV(r.comprometido) + ' &minus; vari&aacute;vel projetado</span></div>' +
        (r.planejado ? '<div class="rt-kpi"><span class="rt-rot">Planejado (limites)</span><span class="rt-val">' + fmtV(r.planejado) + '</span>' +
          '<span class="rt-det ' + (difPlan < 0 ? 'rt-neg' : '') + '">' + (difPlan >= 0 ? 'sobram ' + fmtV(difPlan) + ' no ritmo projetado' : 'passa ' + fmtV(-difPlan) + ' no ritmo projetado') + '</span></div>' : '') +
        '</section>';
      if(r.diaTipico != null) h += '<p class="rt-aviso">Dia t&iacute;pico = o gasto de um dia comum nos 3 meses anteriores (a mediana: metade dos dias gastou menos que isso). Dias de viagem ou festa n&atilde;o puxam esse n&uacute;mero.</p>';
    }

    // Como o gráfico se encaixa nas despesas do mês (mesmo total do Resumo).
    if(r.composicao){
      var cp = r.composicao;
      h += '<section class="rt-card rt-comp-box"><h3 class="rt-h3">Despesas de ' + esc(mesNomeFull(r.m)) + ' no app: ' + fmtV(cp.total) + '</h3>' +
        '<div class="rt-linha"><span>Contratos e assinaturas (fixos)</span><span>' + fmtV(cp.fixos) + '</span></div>' +
        '<div class="rt-linha"><span>Parcelas de compras de meses anteriores</span><span>' + fmtV(cp.parcelas) + '</span></div>' +
        (cp.aportes ? '<div class="rt-linha"><span>Aportes em investimentos</span><span>' + fmtV(cp.aportes) + '</span></div>' : '') +
        '<div class="rt-linha rt-linha-dest"><span>Gasto do dia a dia (este gr&aacute;fico' + (comCaju() ? '' : ', aqui com Caju') + ')</span><span>' + fmtV(cp.variavel) + '</span></div>' +
        '</section>';
    }

    // Por categoria
    if(r.bases.length){
      var oc = r.outroCat || null;
      var cats = {}; Object.keys(r.cat).concat(Object.keys(r.baseCat), oc ? Object.keys(oc) : []).forEach(function(c){ cats[c] = 1; });
      var linhas = Object.keys(cats).map(function(c){ var a = r.cat[c] || 0, b = r.baseCat[c] || 0; return { c: c, a: a, b: b, o: oc ? (oc[c] || 0) : null, d: a - b }; })
        .filter(function(x){ return Math.abs(x.d) >= 1 || (x.o != null && Math.abs(x.a - x.o) >= 1); })
        .sort(function(p, q){ return Math.abs(q.d) - Math.abs(p.d); }).slice(0, 10);
      if(linhas.length){
        h += '<section class="rt-card"><h3 class="rt-h3">Onde est&aacute; a diferen&ccedil;a ' + (r.estado === 'atual' ? '(at&eacute; o dia ' + r.D + ')' : '') + '</h3><div class="rt-cats' + (oc ? ' rt-cats-3' : '') + '">' +
          '<div class="rt-cat rt-cat-hd"><span>Categoria</span><span>Este m&ecirc;s</span><span>M&eacute;dia</span>' + (oc ? '<span>' + esc(mesNome(r.outro)) + '</span>' : '') + '<span>vs m&eacute;dia</span></div>' +
          linhas.map(function(x){
            return '<div class="rt-cat"><span>' + esc(x.c) + '</span><span>' + fmtV(x.a) + '</span><span>' + fmtV(x.b) + '</span>' +
              (oc ? '<span>' + fmtV(x.o) + '</span>' : '') +
              '<span class="' + (x.d > 0 ? 'rt-neg' : x.d < 0 ? 'rt-pos' : '') + '">' + (Math.abs(x.d) < 1 ? '&mdash;' : (x.d > 0 ? '+' : '&minus;') + fmtV(Math.abs(x.d))) + '</span></div>';
          }).join('') + '</div></section>';
      }
    }
    h += '<p class="rt-nota">Conta lan&ccedil;amentos de despesa e compras no cart&atilde;o feitas no m&ecirc;s (parcela do m&ecirc;s, no dia da compra). Contratos, assinaturas, parcelas de compras antigas e aportes ficam fora do ritmo e entram s&oacute; no saldo projetado.</p>';
    pg.innerHTML = h;
    var card = pg.querySelector('.rt-card'); if(card) interagir(card, r);
  }

  // Ao trocar o mês aberto, a 3ª linha volta para o mês anterior a ele.
  window.ritmoMes = function(n){ mesSel = addMes(mesSel || mesAtual(), n); outroMes = null; render(); };
  window.ritmoOutro = function(v){ outroMes = v || ''; render(); };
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
