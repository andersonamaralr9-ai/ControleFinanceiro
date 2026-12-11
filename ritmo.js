// ritmo.js - Tela "Ritmo do mês" (11/12/2026; tipos e comparações em 12/12/2026)
// ---------------------------------------------------------------
// Gasto acumulado dia a dia no mês, comparado com médias e meses à escolha
// até o mesmo dia, projeção de fechamento, composição das despesas e o que
// mais mudou por categoria. Mais um cartão no Resumo.
//
// O que entra no gráfico é escolhido na tela (TIPOS):
//  lanc     lançamentos de despesa (sem aportes)                       livre
//  cartao   TODAS as parcelas que caem no mês (antecipação respeitada,
//           como o allEntries do antecipacao.js), no dia da compra;
//           compra feita no próprio mês é livre, parcela de compra
//           antiga ou antecipada é agendada
//  assin    assinaturas, dia 15 como no allEntries                     agendado
//  contrato contratos de despesa, no dia do vencimento                 agendado
// Aportes nunca entram. Caju é um filtro à parte.
// O saldo projetado sempre usa TUDO (todos os tipos, com Caju): os filtros
// mudam o gráfico e as comparações, não o saldo.
(function(){
  var mesSel = null;
  var CHAVE_CAJU = 'finApp_ritmoCaju', CHAVE_TIPOS = 'finApp_ritmoTipos', CHAVE_COMPS = 'finApp_ritmoComps';
  var TIPOS = [
    { k: 'lanc', rot: 'Lan&ccedil;amentos' },
    { k: 'cartao', rot: 'Cart&atilde;o' },
    { k: 'assin', rot: 'Assinaturas' },
    { k: 'contrato', rot: 'Contratos' }
  ];
  var MAX_COMPS = 4;
  // Estilo de cada comparação (ordem de inclusão): cor + traço, para que as
  // linhas se distingam também sem depender só da cor.
  var ESTILOS = [
    { cor: 'var(--tx3)', traco: '6 5' },
    { cor: 'var(--inf2,#4ea8de)', traco: '' },
    { cor: '#e0a84e', traco: '2 4' },
    { cor: '#d17ad6', traco: '9 3 2 3' }
  ];

  function g(id){ return document.getElementById(id); }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function ler(ch, pad){ try { var v = localStorage.getItem(ch); return v == null ? pad : JSON.parse(v); } catch(e){ return pad; } }
  function gravar(ch, v){ try { localStorage.setItem(ch, JSON.stringify(v)); } catch(e){} }
  function comCaju(){ try { return localStorage.getItem(CHAVE_CAJU) !== '0'; } catch(e){ return true; } }
  function tipos(){
    var t = ler(CHAVE_TIPOS, null);
    if(!t){
      // Antes era só o checkbox "Incluir contratos".
      var contr = false; try { contr = localStorage.getItem('finApp_ritmoContratos') === '1'; } catch(e){}
      t = { lanc: true, cartao: true, assin: true, contrato: contr };
    }
    return t;
  }
  function comps(){ var c = ler(CHAVE_COMPS, null); return Array.isArray(c) ? c.slice(0, MAX_COMPS) : ['media:3', 'rel:1']; }
  function diasNoMes(m){ var p = m.split('-').map(Number); return new Date(p[0], p[1], 0).getDate(); }
  function dia(d){ return parseInt(String(d || '').slice(8, 10), 10) || 1; }
  function curto(v){
    v = Number(v) || 0; var a = Math.abs(v);
    if(a >= 1000) return 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: a >= 10000 ? 0 : 1 }) + ' mil';
    return 'R$ ' + Math.round(v).toLocaleString('pt-BR');
  }
  function pct(a, b){ return b > 0 ? Math.round((a - b) / b * 100) : null; }
  function nomeCurto(m){ return typeof mesNome === 'function' ? mesNome(m) : m; }

  // Itens do gráfico num mês: [{dia, cat, valor, tipo, kind}]
  // todos = true: todos os tipos e com Caju (para o saldo projetado).
  function itensDoMes(m, todos){
    var caju = todos || comCaju(), t = todos ? { lanc: 1, cartao: 1, assin: 1, contrato: 1 } : tipos();
    var out = [], n = diasNoMes(m);
    function ok(cat){ return caju || !/^Caju/.test(cat || ''); }
    if(t.lanc) (S.lancamentos || []).forEach(function(l){
      if(l.tipo !== 'despesa' || l.origemInvest || getMes(l.data) !== m) return;
      var cat = l.categoria || l.cat || 'Outros'; if(!ok(cat)) return;
      out.push({ dia: dia(l.data), cat: cat, valor: Number(l.valor) || 0, tipo: 'livre', kind: 'lanc' });
    });
    if(t.cartao){
      var destino = typeof window._getAntecipacaoDestino === 'function' ? window._getAntecipacaoDestino : function(){ return null; };
      (S.comprasCartao || []).forEach(function(c){
        var p = c.parcelas || 1, mC = getMes(c.data), vp = (Number(c.valor) || 0) / p;
        var cat = c.categoria || c.cat || 'Cartão de Crédito'; if(!ok(cat)) return;
        for(var i = 1; i <= p; i++){
          var dest = destino(c, i), mEf = dest || addMes(mC, i - 1);
          if(mEf !== m) continue;
          out.push({ dia: Math.min(dia(c.data), n), cat: cat, valor: vp, tipo: (mC === m && !dest) ? 'livre' : 'agendado', kind: 'cartao' });
        }
      });
    }
    if(t.assin || t.contrato) allEntries(m).forEach(function(e){
      if(e.tipo !== 'despesa') return;
      var o = e.origem || '', ehAssin = o.indexOf('Assinatura') === 0, ehContr = o === 'Contrato';
      if(!(ehAssin && t.assin) && !(ehContr && t.contrato)) return;
      if(!ok(e.cat)) return;
      out.push({ dia: Math.min(dia(e.data), n), cat: e.cat, valor: Number(e.valor) || 0, tipo: 'agendado', kind: ehAssin ? 'assin' : 'contrato' });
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
  // Até k meses anteriores a m que têm algum gasto (olha até 24 para trás).
  function mesesComGasto(m, k, todos){
    var lista = [];
    for(var i = 1; i <= 24 && lista.length < k; i++){
      var p = addMes(m, -i);
      if(itensDoMes(p, todos).length) lista.push(p);
    }
    return lista;
  }

  // ------------------------------------------------------------ comparações
  // Ids: 'media:3|6|12' (média dos k meses anteriores com gasto),
  //      'rel:1' (mês anterior) e 'rel:12' (mesmo mês do ano passado),
  //      'mes:AAAA-MM' (um mês fixo).
  function rotulo(id, m){
    var p = id.split(':');
    if(p[0] === 'media') return { longo: 'M&eacute;dia ' + p[1] + ' meses', curto: 'M&eacute;dia ' + p[1] + 'm' };
    if(p[0] === 'rel'){
      var mm = addMes(m, -Number(p[1]));
      return p[1] === '1' ? { longo: 'M&ecirc;s anterior (' + esc(nomeCurto(mm)) + ')', curto: esc(nomeCurto(mm)) }
        : { longo: 'Ano passado (' + esc(nomeCurto(mm)) + ')', curto: esc(nomeCurto(mm)) };
    }
    return { longo: esc(typeof mesNomeFull === 'function' ? mesNomeFull(p[1]) : p[1]), curto: esc(nomeCurto(p[1])) };
  }
  function serie(id, m, n, D){
    var p = id.split(':'), meses;
    if(p[0] === 'media') meses = mesesComGasto(m, Number(p[1]) || 3);
    else if(p[0] === 'rel') meses = [addMes(m, -Number(p[1]))];
    else meses = [p[1]];
    meses = meses.filter(function(x){ return x < m; });
    var rot = rotulo(id, m);
    var s = { id: id, longo: rot.longo, curto: rot.curto, meses: meses, acc: new Array(n + 1).fill(0), cat: {}, fimMes: 0, vazio: true };
    meses.forEach(function(mm){
      var it = itensDoMes(mm), nm = diasNoMes(mm), a = acumulado(it, nm);
      if(it.length) s.vazio = false;
      for(var d = 1; d <= n; d++) s.acc[d] += ateDia(a, d) / meses.length;
      s.fimMes += a[nm] / meses.length;
      var pc = porCat(it, Math.min(D || n, nm));
      Object.keys(pc).forEach(function(c){ s.cat[c] = (s.cat[c] || 0) + pc[c] / meses.length; });
    });
    s.ate = ateDia(s.acc, D); s.fim = s.acc[n];
    return s;
  }

  // ------------------------------------------------------------ cálculo
  function calcular(m, todos){
    var n = diasNoMes(m), hoje = hojeStr(), mAt = hoje.slice(0, 7);
    var estado = m < mAt ? 'passado' : m > mAt ? 'futuro' : 'atual';
    var D = estado === 'atual' ? dia(hoje) : estado === 'passado' ? n : 0;
    var itens = itensDoMes(m, todos), acc = acumulado(itens, n);
    // Média de 3 meses: referência do Resumo, do "resto como a média" e do
    // dia típico (independe das comparações escolhidas na tela).
    var bases = mesesComGasto(m, 3, todos);
    var baseAcc = new Array(n + 1).fill(0), diasBase = [];
    bases.forEach(function(p){
      var it = itensDoMes(p, todos), np = diasNoMes(p), a = acumulado(it, np);
      // Dia típico só com o gasto livre (o agendado tem valor e dia certos).
      var al = acumulado(it.filter(function(x){ return x.tipo === 'livre'; }), np);
      for(var dd = 1; dd <= np; dd++) diasBase.push(al[dd] - al[dd - 1]);
      for(var d = 1; d <= n; d++) baseAcc[d] += ateDia(a, d) / bases.length;
    });
    var gastoAte = ateDia(acc, D), baseAte = ateDia(baseAcc, D), baseFim = baseAcc[n];
    var r = { m: m, n: n, D: D, estado: estado, acc: acc, baseAcc: baseAcc, bases: bases,
      gastoAte: gastoAte, baseAte: baseAte, baseFim: baseFim, cat: porCat(itens, D || n) };
    if(!todos) r.comps = comps().map(function(id){ return serie(id, m, n, D); });
    // Dia típico = MEDIANA do gasto livre por dia nos 3 meses (dias sem gasto
    // contam zero). A média por dia é puxada por poucos dias caros (viagem,
    // festa): no histórico real, mediana R$ 178 × média R$ 363.
    if(diasBase.length){
      var ord = diasBase.slice().sort(function(a, b){ return a - b; }), q = ord.length;
      r.diaTipico = q % 2 ? ord[(q - 1) / 2] : (ord[q / 2 - 1] + ord[q / 2]) / 2;
    }
    var agendFut = 0, livreFut = 0, livreAte = 0;
    itens.forEach(function(i){
      if(i.dia > D){ if(i.tipo === 'agendado') agendFut += i.valor; else livreFut += i.valor; }
      else if(i.tipo === 'livre') livreAte += i.valor;
    });
    r.agendFut = agendFut; r.livreAte = livreAte;
    if(estado === 'atual'){
      // Projeção: o que já foi até hoje + o agendado que ainda vem no mês +
      // dias que faltam × dia típico. "Ritmo destes dias" e "resto como a
      // média" ficam só como referência (exageravam com viagem no começo do
      // mês e meses atípicos na média).
      r.projLinear = (D ? livreAte / D * n : 0) + (gastoAte - livreAte) + agendFut;
      r.projMedia = gastoAte + Math.max(baseFim - baseAte, 0);
      r.projTipico = r.diaTipico != null ? gastoAte + agendFut + Math.max((n - D) * r.diaTipico, livreFut) : null;
      r.lancadoMes = acc[n];
      r.proj = Math.max(r.projTipico != null ? r.projTipico : r.projLinear, r.lancadoMes);
      // Saldo projetado: tudo do mês (allEntries) com o gasto trocado pela
      // projeção feita sobre TODOS os tipos, então não muda com os filtros.
      var tudo = todos ? r : calcular(m, true);
      var rec = 0, desp = 0;
      allEntries(m).forEach(function(e){ var v = Number(e.valor) || 0; if(e.tipo === 'receita') rec += v; else desp += v; });
      r.receitas = rec; r.foraGrafTudo = desp - tudo.lancadoMes;
      r.saldoProj = rec - r.foraGrafTudo - tudo.proj;
      var lim = (S.planejamento && S.planejamento[m]) || {}, caju = todos || comCaju();
      r.planejado = Object.keys(lim).reduce(function(s, c){ return s + ((caju || !/^Caju/.test(c)) ? (Number(lim[c]) || 0) : 0); }, 0);
    }
    // Composição das despesas do mês (mesma soma do Resumo). Sempre com Caju.
    if(!todos && estado !== 'futuro'){
      var despT = 0, aportes = 0, kk = { lanc: 0, cartao: 0, assin: 0, contrato: 0 };
      allEntries(m).forEach(function(e){ if(e.tipo === 'despesa') despT += Number(e.valor) || 0; });
      (S.lancamentos || []).forEach(function(l){ if(l.tipo === 'despesa' && l.origemInvest && getMes(l.data) === m) aportes += Number(l.valor) || 0; });
      itensDoMes(m, true).forEach(function(i){ kk[i.kind] += i.valor; });
      r.composicao = { total: despT, aportes: aportes, partes: kk };
    }
    return r;
  }

  // ------------------------------------------------------------ gráfico
  // A largura do desenho acompanha a tela: no celular o texto do eixo fica
  // legível (num viewBox fixo de 640 ele encolhia para ~6px).
  function amostra(i){
    var e = ESTILOS[i % ESTILOS.length];
    return '<svg class="rt-amostra" viewBox="0 0 22 6" aria-hidden="true"><line x1="1" y1="3" x2="21" y2="3" stroke="' + e.cor + '" stroke-width="2"' + (e.traco ? ' stroke-dasharray="' + e.traco + '"' : '') + '/></svg>';
  }
  function grafico(r, larg){
    var W = Math.max(300, Math.min(760, Math.round(larg || 640))), H = W < 480 ? 200 : 230;
    var pl = 66, pr = 12, pt = 12, pb = 26, n = r.n;
    var maxV = Math.max.apply(null, [r.acc[n], r.proj || 0, 100].concat(r.comps.map(function(s){ return s.vazio ? 0 : s.fim; }))) * 1.08;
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
    r.comps.forEach(function(s, i){
      if(s.vazio) return;
      var e = ESTILOS[i % ESTILOS.length];
      h += '<path d="' + caminho(s.acc, n) + '" fill="none" stroke="' + e.cor + '" stroke-width="1.8" stroke-linejoin="round"' + (e.traco ? ' stroke-dasharray="' + e.traco + '"' : '') + '/>';
    });
    var ate = r.estado === 'atual' ? r.D : r.estado === 'passado' ? n : 0;
    if(ate) h += '<path d="' + caminho(r.acc, ate) + '" class="rt-l-atual"/>';
    if(r.estado === 'atual' && r.D < n){
      h += '<path d="M' + x(r.D) + ' ' + y(r.gastoAte) + 'L' + x(n) + ' ' + y(r.proj) + '" class="rt-l-proj"/>' +
        '<line x1="' + x(r.D) + '" x2="' + x(r.D) + '" y1="' + pt + '" y2="' + (H - pb) + '" class="rt-hoje"/>' +
        '<circle cx="' + x(r.D) + '" cy="' + y(r.gastoAte) + '" r="4" class="rt-ponto"/>';
    }
    // Camada de interação: guia vertical e pontos do dia sob o cursor/dedo.
    h += '<g class="rt-mira" style="display:none"><line class="rt-mira-l" y1="' + pt + '" y2="' + (H - pb) + '"/>' +
      '<circle class="rt-mira-p rt-mira-atual" r="4"/>' +
      r.comps.map(function(s, i){ return '<circle class="rt-mira-p rt-mira-c' + i + '" r="3.5" fill="' + ESTILOS[i % ESTILOS.length].cor + '"/>'; }).join('') + '</g>' +
      '<rect class="rt-alvo" x="' + pl + '" y="' + pt + '" width="' + (W - pl - pr) + '" height="' + (H - pt - pb) + '"/>';
    return h + '</svg>';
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
      var xx = G.x(d), atual = null, proj = null;
      if(r.estado === 'passado' || (r.estado === 'atual' && d <= r.D)) atual = r.acc[d];
      else if(r.estado === 'atual') proj = r.gastoAte + (r.proj - r.gastoAte) * (d - r.D) / Math.max(r.n - r.D, 1);
      mira.style.display = '';
      mira.querySelector('.rt-mira-l').setAttribute('x1', xx); mira.querySelector('.rt-mira-l').setAttribute('x2', xx);
      var pa = mira.querySelector('.rt-mira-atual'); pa.setAttribute('cx', xx); pa.setAttribute('cy', G.y(atual != null ? atual : proj));
      var linhas = '';
      r.comps.forEach(function(s, i){
        var c = mira.querySelector('.rt-mira-c' + i);
        if(s.vazio){ if(c) c.style.display = 'none'; return; }
        if(c){ c.style.display = ''; c.setAttribute('cx', xx); c.setAttribute('cy', G.y(s.acc[d])); }
        linhas += '<span>' + amostra(i) + s.longo + ' <em>' + fmtV(s.acc[d]) + '</em></span>';
      });
      tip.innerHTML = '<b>Dia ' + d + ' de ' + esc(nomeCurto(r.m)) + '</b>' +
        (atual != null ? '<span><i class="rt-sw rt-sw-atual"></i>Este m&ecirc;s <em>' + fmtV(atual) + '</em></span>' : '') +
        (proj != null ? '<span><i class="rt-sw rt-sw-proj"></i>Proje&ccedil;&atilde;o <em>' + fmtV(proj) + '</em></span>' : '') + linhas;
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
  function etiqueta(x){ return x == null ? '' : ' <span class="rt-tag ' + (x > 5 ? 'rt-mais' : x < -5 ? 'rt-menos' : 'rt-igual') + '">' + (x > 0 ? '+' : '') + x + '% ' + (x > 5 ? 'mais r&aacute;pido' : x < -5 ? 'mais devagar' : 'no mesmo ritmo') + '</span>'; }
  function descTipos(){
    var t = tipos(), nomes = TIPOS.filter(function(x){ return t[x.k]; }).map(function(x){ return x.rot.toLowerCase(); });
    return nomes.length ? nomes.join(', ') : 'nada selecionado';
  }

  function render(){
    var pg = g('pg-ritmo'); if(!pg) return;
    if(!mesSel) mesSel = mesAtual();
    var r = calcular(mesSel), h = '', t = tipos(), cs = comps();
    h += '<div class="pg-head"><div class="pg-head-left"><h2 class="page-title">Ritmo do m&ecirc;s</h2></div>' +
      '<div class="month-nav"><button class="btn btn-outline" onclick="ritmoMes(-1)" aria-label="M&ecirc;s anterior">&#9664;</button>' +
      '<span class="mes-label">' + esc(mesNomeFull(mesSel)) + '</span>' +
      '<button class="btn btn-outline" onclick="ritmoMes(1)" aria-label="Pr&oacute;ximo m&ecirc;s">&#9654;</button></div></div>';

    // O que entra
    h += '<div class="rt-bloco"><span class="rt-bloco-rot">O que entra</span><div class="rt-chips">' +
      TIPOS.map(function(x){ return '<label class="rt-chip' + (t[x.k] ? ' on' : '') + '"><input type="checkbox" onchange="ritmoTipo(\'' + x.k + '\',this.checked)"' + (t[x.k] ? ' checked' : '') + '> ' + x.rot + '</label>'; }).join('') +
      '<label class="rt-chip' + (comCaju() ? ' on' : '') + '"><input type="checkbox" onchange="ritmoCaju(this.checked)"' + (comCaju() ? ' checked' : '') + '> Caju</label>' +
      '</div></div>';

    // Comparar com
    var usadas = {}; cs.forEach(function(id){ usadas[id] = 1; });
    var mesesOp = []; for(var i = 1; i <= 24; i++){ var p = addMes(mesSel, -i); if(itensDoMes(p).length) mesesOp.push(p); }
    function op(id, txt){ return '<option value="' + id + '"' + (usadas[id] ? ' disabled' : '') + '>' + txt + (usadas[id] ? ' (j&aacute; est&aacute;)' : '') + '</option>'; }
    h += '<div class="rt-bloco"><span class="rt-bloco-rot">Comparar com</span><div class="rt-chips">' +
      r.comps.map(function(s, i){
        return '<span class="rt-comp-chip">' + amostra(i) + s.longo + (s.vazio ? ' <small>(sem dados)</small>' : '') +
          '<button type="button" class="rt-x" onclick="ritmoTirar(\'' + s.id + '\')" aria-label="Tirar ' + s.longo + '">&times;</button></span>';
      }).join('') +
      (cs.length < MAX_COMPS ? '<select class="form-control rt-add" onchange="ritmoAdd(this.value)" aria-label="Adicionar compara&ccedil;&atilde;o">' +
        '<option value="">+ Adicionar</option>' +
        '<optgroup label="M&eacute;dias">' + op('media:3', 'M&eacute;dia dos &uacute;ltimos 3 meses') + op('media:6', 'M&eacute;dia dos &uacute;ltimos 6 meses') + op('media:12', 'M&eacute;dia dos &uacute;ltimos 12 meses') + '</optgroup>' +
        '<optgroup label="Relativos">' + op('rel:1', 'M&ecirc;s anterior') + op('rel:12', 'Mesmo m&ecirc;s do ano passado') + '</optgroup>' +
        (mesesOp.length ? '<optgroup label="Meses">' + mesesOp.map(function(p){ return op('mes:' + p, esc(mesNomeFull(p))); }).join('') + '</optgroup>' : '') +
        '</select>' : '<small class="rt-max">m&aacute;ximo de ' + MAX_COMPS + '</small>') +
      '</div></div>';

    if(r.estado === 'futuro'){
      h += '<p class="rt-vazio">Este m&ecirc;s ainda n&atilde;o come&ccedil;ou. Do que est&aacute; selecionado, j&aacute; est&atilde;o agendados <b>' + fmtV(r.agendFut) + '</b>.' +
        (r.bases.length ? ' Pela m&eacute;dia dos 3 meses, o m&ecirc;s costuma fechar em <b>' + fmtV(r.baseFim) + '</b>.' : '') + '</p>';
      pg.innerHTML = h; return;
    }

    // Frase principal
    var ateTxt = r.estado === 'atual' ? 'at&eacute; o dia ' + r.D : 'no m&ecirc;s';
    h += '<section class="rt-frase">' +
      '<div class="rt-big">' + fmtV(r.gastoAte) + '</div>' +
      '<div class="rt-sub">gasto ' + ateTxt + ' &middot; ' + descTipos() + (comCaju() ? '' : ' (sem Caju)') + '</div>' +
      r.comps.map(function(s, i){
        if(s.vazio) return '';
        return '<p class="rt-comp">' + amostra(i) + s.longo + ', ' + ateTxt + ': <b>' + fmtV(s.ate) + '</b>' + etiqueta(pct(r.gastoAte, s.ate)) + '</p>';
      }).join('') +
      '</section>';

    // Gráfico
    h += '<section class="rt-card"><div class="rt-leg">' +
      '<span><i class="rt-sw rt-sw-atual"></i>Este m&ecirc;s</span>' +
      (r.estado === 'atual' ? '<span><i class="rt-sw rt-sw-proj"></i>Proje&ccedil;&atilde;o</span>' : '') +
      r.comps.map(function(s, i){ return s.vazio ? '' : '<span>' + amostra(i) + s.longo + '</span>'; }).join('') +
      '</div>' + grafico(r, (pg.clientWidth || 640) - 30) +
      '<div class="rt-tip" hidden role="status" aria-live="polite"></div>' +
      '<p class="rt-dica-graf">Passe o mouse (ou toque) no gr&aacute;fico para ver os valores de cada dia.</p></section>';

    // Projeção
    if(r.estado === 'atual'){
      var difPlan = r.planejado ? r.planejado - r.proj : null;
      h += '<section class="rt-grid">' +
        '<div class="rt-kpi"><span class="rt-rot">Gasto projetado do m&ecirc;s</span><span class="rt-val">' + fmtV(r.proj) + '</span>' +
          (r.projTipico != null
            ? '<span class="rt-det">' + fmtV(r.gastoAte) + ' at&eacute; hoje + ' + fmtV(r.agendFut) + ' j&aacute; agendados + ' + (r.n - r.D) + ' dias &times; ' + fmtV(r.diaTipico) + ' (seu dia t&iacute;pico)</span>' +
              '<span class="rt-det">refer&ecirc;ncia: ritmo destes ' + r.D + ' dias ' + fmtV(r.projLinear) + ' &middot; resto como a m&eacute;dia ' + fmtV(r.projMedia) + '</span>'
            : '<span class="rt-det">no ritmo destes ' + r.D + ' dias (ainda sem meses anteriores para comparar)</span>') + '</div>' +
        '<div class="rt-kpi"><span class="rt-rot">Saldo projetado do m&ecirc;s</span><span class="rt-val' + (r.saldoProj < 0 ? ' rt-neg' : '') + '">' + fmtV(r.saldoProj) + '</span>' +
          '<span class="rt-det">receitas ' + fmtV(r.receitas) + ' &minus; todas as despesas projetadas (lan&ccedil;amentos, cart&atilde;o, assinaturas, contratos e aportes), com qualquer filtro</span></div>' +
        (r.planejado ? '<div class="rt-kpi"><span class="rt-rot">Planejado (limites)</span><span class="rt-val">' + fmtV(r.planejado) + '</span>' +
          '<span class="rt-det ' + (difPlan < 0 ? 'rt-neg' : '') + '">' + (difPlan >= 0 ? 'sobram ' + fmtV(difPlan) + ' na proje&ccedil;&atilde;o' : 'passa ' + fmtV(-difPlan) + ' na proje&ccedil;&atilde;o') + '</span></div>' : '') +
        '</section>';
      if(r.diaTipico != null) h += '<p class="rt-aviso">Dia t&iacute;pico = o gasto de um dia comum nos 3 meses anteriores, s&oacute; com lan&ccedil;amentos e compras novas (a mediana: metade dos dias gastou menos que isso). Dias de viagem ou festa n&atilde;o puxam esse n&uacute;mero. Parcelas antigas, assinaturas e contratos entram pelo valor e dia certos.</p>';
    }

    // Como o gráfico se encaixa nas despesas do mês (mesmo total do Resumo).
    if(r.composicao){
      var cp = r.composicao, noGraf = 0;
      h += '<section class="rt-card rt-comp-box"><h3 class="rt-h3">Despesas de ' + esc(mesNomeFull(r.m)) + ' no app: ' + fmtV(cp.total) + '</h3>' +
        TIPOS.map(function(x){
          var v = cp.partes[x.k] || 0, dentro = !!t[x.k]; if(dentro) noGraf += v;
          return '<div class="rt-linha' + (dentro ? '' : ' rt-fora') + '"><span>' + x.rot + (x.k === 'cartao' ? ' (todas as parcelas do m&ecirc;s)' : '') + (dentro ? '' : ' (fora do gr&aacute;fico)') + '</span><span>' + fmtV(v) + '</span></div>';
        }).join('') +
        (cp.aportes ? '<div class="rt-linha rt-fora"><span>Aportes em investimentos (fora do gr&aacute;fico)</span><span>' + fmtV(cp.aportes) + '</span></div>' : '') +
        '<div class="rt-linha rt-linha-dest"><span>No gr&aacute;fico' + (comCaju() ? '' : ' (aqui com Caju)') + '</span><span>' + fmtV(noGraf) + '</span></div>' +
        '</section>';
    }

    // Por categoria: este mês × cada comparação, diferença contra a 1ª.
    var cv = r.comps.filter(function(s){ return !s.vazio; });
    if(cv.length){
      var ref = cv[0], cats = {};
      Object.keys(r.cat).forEach(function(c){ cats[c] = 1; });
      cv.forEach(function(s){ Object.keys(s.cat).forEach(function(c){ cats[c] = 1; }); });
      var linhas = Object.keys(cats).map(function(c){ var a = r.cat[c] || 0, b = ref.cat[c] || 0; return { c: c, a: a, d: a - b }; })
        .filter(function(x){ return Math.abs(x.a) >= 1 || cv.some(function(s){ return (s.cat[x.c] || 0) >= 1; }); })
        .sort(function(p, q){ return Math.abs(q.d) - Math.abs(p.d); }).slice(0, 12);
      if(linhas.length){
        var cols = 'grid-template-columns:1.5fr 1fr ' + cv.map(function(){ return '1fr'; }).join(' ') + ' 1fr';
        h += '<section class="rt-card"><h3 class="rt-h3">Onde est&aacute; a diferen&ccedil;a ' + (r.estado === 'atual' ? '(at&eacute; o dia ' + r.D + ')' : '') + '</h3><div class="rt-cats">' +
          '<div class="rt-cat rt-cat-hd" style="' + cols + '"><span>Categoria</span><span>Este m&ecirc;s</span>' +
          cv.map(function(s, i){ return '<span class="' + (i ? 'rt-c-extra' : '') + '">' + s.curto + '</span>'; }).join('') + '<span>vs ' + ref.curto + '</span></div>' +
          linhas.map(function(x){
            return '<div class="rt-cat" style="' + cols + '"><span>' + esc(x.c) + '</span><span>' + fmtV(x.a) + '</span>' +
              cv.map(function(s, i){ return '<span class="' + (i ? 'rt-c-extra' : '') + '">' + fmtV(s.cat[x.c] || 0) + '</span>'; }).join('') +
              '<span class="' + (x.d > 0 ? 'rt-neg' : x.d < 0 ? 'rt-pos' : '') + '">' + (Math.abs(x.d) < 1 ? '&mdash;' : (x.d > 0 ? '+' : '&minus;') + fmtV(Math.abs(x.d))) + '</span></div>';
          }).join('') + '</div></section>';
      }
    }
    h += '<p class="rt-nota">Cart&atilde;o: todas as parcelas que caem no m&ecirc;s, no dia da compra (antecipadas no m&ecirc;s em que foram pagas). Assinaturas no dia 15; contratos no dia do vencimento. Aportes nunca entram no gr&aacute;fico. As compara&ccedil;&otilde;es usam os mesmos tipos e o mesmo filtro de Caju.</p>';
    pg.innerHTML = h;
    var card = pg.querySelector('.rt-card'); if(card) interagir(card, r);
  }

  window.ritmoMes = function(n){ mesSel = addMes(mesSel || mesAtual(), n); render(); };
  window.ritmoTipo = function(k, v){ var t = tipos(); t[k] = !!v; gravar(CHAVE_TIPOS, t); render(); };
  window.ritmoCaju = function(v){ try { localStorage.setItem(CHAVE_CAJU, v ? '1' : '0'); } catch(e){} render(); };
  window.ritmoAdd = function(id){ if(!id) return; var c = comps(); if(c.indexOf(id) < 0 && c.length < MAX_COMPS) c.push(id); gravar(CHAVE_COMPS, c); render(); };
  window.ritmoTirar = function(id){ gravar(CHAVE_COMPS, comps().filter(function(x){ return x !== id; })); render(); };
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
      '<span class="rt-resumo-p">Fecha com <b' + (r.saldoProj < 0 ? ' class="rt-neg"' : '') + '>' + fmtV(r.saldoProj) + '</b> na proje&ccedil;&atilde;o &rsaquo;</span>';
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
