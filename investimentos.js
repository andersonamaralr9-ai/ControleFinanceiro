// investimentos.js v7 — redesign completo (mockup aprovado)
(function(){
'use strict';

// ================================================================
// CSS
// ================================================================
// CSS movido para app.css (bloco 1 deste arquivo)

// ================================================================
// INJETAR HTML (overlay panel + modal novo ativo)
// ================================================================
(function injectHTML(){
  if(document.getElementById('invOverlay')) return;

  var ov = document.createElement('div');
  ov.className = 'inv-overlay';
  ov.id = 'invOverlay';
  ov.onclick = function(e){ if(e.target === ov) invClosePanel(); };
  ov.innerHTML =
    '<div class="inv-panel">' +
      '<div class="inv-panel-head">' +
        '<div><div class="inv-panel-title" id="invPTitle"></div><div class="inv-panel-sub" id="invPSub"></div></div>' +
        '<button class="inv-px" onclick="invClosePanel()">&#10005;</button>' +
      '</div>' +
      '<div class="inv-panel-kpis" id="invPKpis"></div>' +
      // Painel por mês (30/11/2026): lançar o mês fica no topo (rendimento +
      // aporte/resgate juntos) e o histórico virou um extrato mês a mês por
      // ano, recolhido nos anos anteriores. Antes eram duas abas com o
      // formulário no fim de uma lista que crescia todo mês.
      // Os ids invFiR*/invFiM* são lidos pelo investimentos-integra.js.
      '<div class="inv-panel-body">' +
        '<div class="inv-pmn">' +
          '<button class="inv-pmn-btn" onclick="invChgPMes(-1)" aria-label="Mês anterior">&#9664;</button>' +
          '<span class="inv-pmn-label" id="invPMesLabel"></span>' +
          '<button class="inv-pmn-btn" onclick="invChgPMes(1)" aria-label="Próximo mês">&#9654;</button>' +
        '</div>' +
        '<div class="inv-falta" id="invPFalta"></div>' +
        '<div class="inv-lm">' +
          '<div class="inv-lm-sec">' +
            '<div class="inv-lm-tit">Rendimento do m&ecirc;s</div>' +
            '<div id="invRentMesInfo"></div>' +
            '<div class="inv-rmodo">' +
              '<button class="inv-rmodo-btn on" id="invRModoValBtn" onclick="invSetRModo(\'valor\')">Valor (R$)</button>' +
              '<button class="inv-rmodo-btn" id="invRModoSaldoBtn" onclick="invSetRModo(\'saldo\')">Saldo no fim do m&ecirc;s</button>' +
            '</div>' +
            '<div class="inv-ifrm-row">' +
              '<input type="hidden" id="invFiRMes">' +
              '<input class="inv-ii" placeholder="R$ rendimento" inputmode="decimal" id="invFiRVal" enterkeyhint="done" onkeydown="if(event.key===\'Enter\')invAddRent()">' +
              '<input class="inv-ii" placeholder="R$ saldo" inputmode="decimal" id="invFiRSaldo" style="display:none" oninput="invCalcRentPreview()" onkeydown="if(event.key===\'Enter\')invAddRent()">' +
              '<button class="inv-ib" onclick="invAddRent()">Salvar</button>' +
            '</div>' +
            '<div class="inv-rcalc" id="invFiRCalc"></div>' +
          '</div>' +
          '<div class="inv-lm-sec">' +
            '<div class="inv-lm-tit">Aporte / resgate</div>' +
            '<div id="invMovMesInfo"></div>' +
            '<div class="inv-ifrm-row">' +
              '<select class="inv-ii" id="invFiMTipo" aria-label="Tipo"><option value="aporte">Aporte</option><option value="resgate">Resgate</option></select>' +
              '<input class="inv-ii" type="date" id="invFiMData" aria-label="Data">' +
              '<input class="inv-ii" placeholder="R$ valor" inputmode="decimal" id="invFiMVal" aria-label="Valor">' +
              '<button class="inv-ib" onclick="invAddMov()">Salvar</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="inv-ext" id="invExtrato"></div>' +
      '</div>' +
      '<div class="inv-panel-acts">' +
        '<button class="inv-pa" onclick="invEditarAtivo()">'+(typeof iconeSVG==="function"?iconeSVG("editar"):"")+' Editar</button>' +
        '<button class="inv-pa danger" onclick="invExcluirAtivo()">'+(typeof iconeSVG==="function"?iconeSVG("lixeira"):"")+' Excluir</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(ov);

  var mn = document.createElement('div');
  mn.className = 'inv-modal-ov';
  mn.id = 'invModalNovo';
  mn.onclick = function(e){ if(e.target === mn) invCloseNovoAtivo(); };
  mn.innerHTML =
    '<div class="inv-modal-box">' +
      '<div class="inv-modal-head">' +
        '<h3 id="invModalNovoTitle">&#65291; Novo Ativo</h3>' +
        '<button class="inv-px" onclick="invCloseNovoAtivo()">&#10005;</button>' +
      '</div>' +
      '<div class="inv-modal-body">' +
        '<div class="inv-fg"><label>Nome do ativo</label><input class="inv-fc" id="invNaNome" placeholder="Ex: Tesouro IPCA+ 2029"></div>' +
        '<div class="inv-fg-row">' +
          '<div class="inv-fg"><label>Tipo</label><select class="inv-fc" id="invNaTipo"></select></div>' +
          '<div class="inv-fg"><label>Valor inicial (R$)</label><input class="inv-fc" id="invNaValor" placeholder="0,00" inputmode="decimal"></div>' +
        '</div>' +
        '<div class="inv-fg"><label>Data de in&iacute;cio</label><input class="inv-fc" type="date" id="invNaData"></div>' +
        '<div class="inv-fg"><label>Observa&ccedil;&atilde;o (opcional)</label><input class="inv-fc" id="invNaObs" placeholder=""></div>' +
        '<div class="inv-fg"><label for="invNaCdi">Comparar com o CDI</label><select class="inv-fc" id="invNaCdi">' +
          '<option value="bruto">CDI bruto (lan&ccedil;o a rentabilidade antes do IR)</option>' +
          '<option value="liquido">CDI l&iacute;quido de IR (lan&ccedil;o a rentabilidade j&aacute; l&iacute;quida)</option>' +
          '<option value="nao">N&atilde;o comparar</option>' +
        '</select></div>' +
        '<input type="hidden" id="invNaEditId">' +
      '</div>' +
      '<div class="inv-modal-foot">' +
        '<button class="inv-mbtn inv-mbtn-sec" onclick="invCloseNovoAtivo()">Cancelar</button>' +
        '<button class="inv-mbtn inv-mbtn-pri" id="invNaSalvarBtn" onclick="invSalvarNovoAtivo()">Adicionar ativo</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(mn);

  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape'){
      invClosePanel();
      invCloseNovoAtivo();
    }
  });
})();

// ================================================================
// CONSTANTES
// ================================================================
var INV_CORES = ['#6c5ce7','#00b894','#0984e3','#fdcb6e','#e17055','#d63031','#00cec9','#e84393','#636e72','#2d3436'];
var INV_MESES_ABR = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

// ================================================================
// ESTADO
// ================================================================
var _invMesSel = null;       // mês selecionado na tela (null = mês atual)
var _invPMesSel = null;      // mês selecionado no panel
var _invAtivoSel = null;     // objeto do ativo no panel
var _invActiveTab = 'rent';  // aba ativa no panel
var _invVistaAtual = 'lista';
var _invAcumPer = 'inicio';  // 'inicio' | '12m' | 'custom'
// Meses do periodo personalizado. Ficam aqui porque o renderInvest apaga e
// recria os campos antes de calcular (antes o calculo lia sempre vazio e o
// "Personalizado" mostrava o mesmo que "Desde o inicio").
var _invAfDe = '', _invAfAte = '';
var _invRModo = 'valor';     // 'valor' | 'saldo'

function _invGetMes(){
  return _invMesSel || (typeof mesAtual === 'function' ? mesAtual() : '');
}

// ================================================================
// FORMATAÇÃO
// ================================================================
function _invFmt(v){
  return 'R$ ' + (v || 0).toLocaleString('pt-BR', {minimumFractionDigits:2, maximumFractionDigits:2});
}

// Le um campo de dinheiro no formato brasileiro.
// Antes cada campo fazia parseFloat(txt.replace(',','.')), o que quebrava
// com separador de milhar: "1.050,00" virava "1.050.00" -> 1.05. Valores de
// investimento costumam ter milhar, entao aportes e saldos eram gravados
// mil vezes menores. Aqui reaproveitamos o parseN global (que trata o
// formato) e devolvemos NaN para campo vazio, porque as validacoes
// existentes usam isNaN().
function _invNum(txt){
  var s = String(txt == null ? '' : txt).trim();
  if(!s || !/\d/.test(s)) return NaN;
  return (typeof parseN === 'function') ? parseN(s)
                                        : parseFloat(s.replace(/\./g,'').replace(',','.'));
}
function _invFmtMes(m){
  var p = (m || '').split('-');
  if(p.length < 2) return m;
  return INV_MESES_ABR[+p[1]-1] + '/' + p[0].slice(2);
}
function _invFmtMesFull(m){
  if(typeof mesNomeFull === 'function') return mesNomeFull(m);
  if(typeof mesNome === 'function') return mesNome(m);
  var p = (m || '').split('-');
  if(p.length < 2) return m;
  var nomes = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  return nomes[+p[1]-1] + ' ' + p[0];
}
function _invAddMes(m, n){
  if(typeof addMes === 'function') return addMes(m, n);
  var p = (m || '').split('-').map(Number);
  var d = new Date(p[0], p[1]-1+n, 1);
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
}
function _invGetMesDe(data){ return (data || '').substring(0, 7); }

// ================================================================
// CÁLCULOS
// ================================================================
function _invCalcAtivo(inv, ma){
  var si = Number(inv.valor) || 0;
  var ap = 0, re = 0, rent = 0;
  (inv.movimentacoes || []).forEach(function(m){
    var mm = _invGetMesDe(m.data), v = Number(m.valor) || 0;
    if(mm && mm < ma){ si += m.tipo === 'resgate' ? -v : v; }
    else if(mm === ma){ if(m.tipo === 'aporte') ap += v; else re += v; }
  });
  (inv.rentabilidade || []).forEach(function(r){
    var v = Number(r.valor) || 0;
    if(r.mes < ma) si += v;
    else if(r.mes === ma) rent += v;
  });
  return { saldoInicial: si, aporte: ap, resgate: re, rent: rent, fechamento: si + ap - re + rent };
}

// Rentabilidade acumulada (corrigida em 30/11/2026).
// R$ = soma dos rendimentos do periodo (sempre esteve certo).
// %  = juros compostos mes a mes, descontando aportes e resgates:
//      taxa do mes = rendimento / (saldo inicial do mes + metade do
//      aporte liquido do mes)  [Dietz modificado: o dinheiro que entra ou
//      sai no meio do mes rende so parte dele]; acumulado = produto de
//      (1 + taxa) - 1. Antes era rendimento total / saldo inicial do ativo,
//      o que inflava quem recebe aportes (FGTS SiDi mostrava 12,1% em vez de
//      2,5%) e encolhia quem tem resgates.
// O saldo e reconstruido desde o primeiro mes mesmo quando o periodo
// escolhido (12 meses / personalizado) comeca depois.
function _invPeriodo(){
  var ma = _invGetMes();
  if(_invAcumPer === '12m') return { de: _invAddMes(ma, -11), ate: ma };
  if(_invAcumPer === 'custom') return { de: _invAfDe || null, ate: _invAfAte || ma };
  return { de: null, ate: ma };
}
function _invCalcRentAcum(inv){
  var p = _invPeriodo();
  return _invTwr(inv, p.de, p.ate);
}
function _invTwr(inv, de, ate){
  var porMes = {}, meses = {};
  function mesDe(m){ if(!porMes[m]) porMes[m] = { ap: 0, re: 0, rent: 0 }; meses[m] = 1; return porMes[m]; }
  (inv.movimentacoes || []).forEach(function(m){
    var mm = _invGetMesDe(m.data); if(!mm) return;
    var v = Number(m.valor) || 0, x = mesDe(mm);
    if(m.tipo === 'resgate') x.re += v; else x.ap += v;
  });
  (inv.rentabilidade || []).forEach(function(r){ if(r.mes) mesDe(r.mes).rent += Number(r.valor) || 0; });
  var lista = Object.keys(meses).sort();
  var saldo = Number(inv.valor) || 0, fator = 1, totalRent = 0;
  lista.forEach(function(m){
    if(m > ate) return;
    var x = porMes[m];
    if(!de || m >= de){
      var base = saldo + (x.ap - x.re) / 2;
      if(base > 0) fator *= 1 + x.rent / base;
      totalRent += x.rent;
    }
    saldo += x.ap - x.re + x.rent;
  });
  return { valor: totalRent, pct: (fator - 1) * 100 };
}

// ================================================================
// COMPARAÇÃO COM O CDI (30/11/2026)
// ================================================================
// CDI mensal da série 4391 do Banco Central (CDI acumulado no mês, % a.m.),
// API pública com CORS aberto; o pedido não leva dado nenhum do usuário.
// Cache de 12 h no aparelho. O mês corrente vem parcial, então a comparação
// vai até o último mês FECHADO que o ativo tem rentabilidade lançada.
// Cada ativo escolhe (campo inv.cdiBase, no Editar ativo):
//   'bruto'   -> rentabilidade lançada antes do IR, compara com o CDI bruto;
//   'liquido' -> lançada já líquida (FGTS, cofrinhos), compara com o CDI
//                menos o IR da tabela regressiva pelo tempo desde a data de
//                início do ativo (22,5% até 180 dias ... 15% acima de 720);
//   'nao'     -> não compara.
var _invCdi = null, _invCdiBuscando = false;
var INV_CDI_CHAVE = 'finApp_cdiMensal';
function _invCdiCarregar(){
  if(_invCdi || _invCdiBuscando) return;
  try {
    var c = JSON.parse(localStorage.getItem(INV_CDI_CHAVE) || 'null');
    if(c && c.dados){ _invCdi = c.dados; if(Date.now() - (c.em || 0) < 12 * 3600e3) return; }
  } catch(e){}
  if(typeof navigator !== 'undefined' && navigator.onLine === false) return;
  _invCdiBuscando = true;
  fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.4391/dados?formato=json&dataInicial=01/01/2018')
    .then(function(r){ if(!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function(lista){
      var d = {};
      (lista || []).forEach(function(x){
        var p = String(x.data || '').split('/'); var v = parseFloat(x.valor);
        if(p.length === 3 && !isNaN(v)) d[p[2] + '-' + p[1]] = v;
      });
      if(!Object.keys(d).length) return;
      _invCdi = d;
      try { localStorage.setItem(INV_CDI_CHAVE, JSON.stringify({ em: Date.now(), dados: d })); } catch(e){}
      if(document.getElementById('invDynamicArea')) renderInvest();
      if(_invAtivoSel && typeof _invRenderPanel === 'function') _invRenderPanel();
    })
    .catch(function(e){ console.warn('[investimentos] CDI indisponível', e); })
    .then(function(){ _invCdiBuscando = false; });
}
function _invAliqIR(dias){ return dias <= 180 ? .225 : dias <= 360 ? .20 : dias <= 720 ? .175 : .15; }
function _invVsCdi(inv){
  var base = inv.cdiBase || 'bruto';
  if(base === 'nao' || !_invCdi) return null;
  var p = _invPeriodo();
  var hoje = typeof hojeStr === 'function' ? hojeStr() : new Date().toISOString().slice(0, 10);
  var mesAtual = hoje.slice(0, 7);
  var meses = (inv.rentabilidade || []).map(function(r){ return r.mes; })
    .filter(function(m){ return m && (!p.de || m >= p.de) && m <= p.ate && m < mesAtual && _invCdi[m] != null; })
    .sort();
  if(!meses.length) return null;
  var ini = meses[0], fim = meses[meses.length - 1];
  var r = _invTwr(inv, ini, fim);
  var f = 1;
  for(var m = ini; m <= fim; m = _invAddMes(m, 1)) f *= 1 + (_invCdi[m] || 0) / 100;
  var cdi = (f - 1) * 100, aliq = 0;
  if(base === 'liquido'){
    var dIni = inv.data ? new Date(inv.data + 'T12:00:00') : new Date(ini + '-01T12:00:00');
    var pf = fim.split('-').map(Number), dFim = new Date(pf[0], pf[1], 0, 12);
    aliq = _invAliqIR(Math.round((dFim - dIni) / 864e5));
    cdi *= 1 - aliq;
  }
  return { pct: r.pct, cdi: cdi, rel: cdi > 0 ? r.pct / cdi * 100 : null, ini: ini, fim: fim, liquido: base === 'liquido', aliq: aliq };
}
function _invVsCdiCurto(v){
  if(!v || v.rel == null) return '';
  return Math.round(v.rel) + '% do CDI' + (v.liquido ? ' líq.' : '');
}
function _invVsCdiLongo(v){
  if(!v) return '';
  return 'CDI ' + (v.liquido ? 'líquido (IR ' + String(v.aliq * 100).replace('.', ',') + '%)' : 'bruto') + ' ' +
    _invFmtMes(v.ini) + (v.fim !== v.ini ? '–' + _invFmtMes(v.fim) : '') + ': ' + v.cdi.toFixed(2).replace('.', ',') + '%' +
    ' · ativo ' + v.pct.toFixed(2).replace('.', ',') + '%' + (v.rel != null ? ' = <b>' + Math.round(v.rel) + '% do CDI</b>' : '');
}

// ================================================================
// RENDER PRINCIPAL
// ================================================================
window.renderInvest = function(){
  _invCdiCarregar();
  var invTipoSel = document.getElementById('invTipo');
  if(invTipoSel){
    invTipoSel.innerHTML = '';
    (S.cats.investimento || ['Outro']).forEach(function(c){ invTipoSel.innerHTML += '<option>' + c + '</option>'; });
  }

  var invs = S.investimentos || [];
  var pgEl = document.getElementById('pg-investimentos');
  if(!pgEl) return;

  var existing = document.getElementById('invDynamicArea');
  if(existing) existing.remove();
  var tbWrap = pgEl.querySelector('.table-wrap');
  if(tbWrap) tbWrap.style.display = 'none';
  var oldForm = pgEl.querySelector('.form-section');
  if(oldForm) oldForm.style.display = 'none';

  var area = document.createElement('div');
  area.id = 'invDynamicArea';
  area.className = 'inv-wrap';

  var ma = _invGetMes();

  // cálculos agregados
  var tSI = 0, tAp = 0, tRe = 0, tRent = 0, tFec = 0;
  invs.forEach(function(inv){
    var c = _invCalcAtivo(inv, ma);
    tSI += c.saldoInicial; tAp += c.aporte; tRe += c.resgate; tRent += c.rent; tFec += c.fechamento;
  });

  var html = '';

  // ── topo ──
  html += '<div class="inv-top">' +
    '<div></div>' +
    '<div class="inv-top-actions">' +
      '<div class="inv-view-toggle">' +
        '<button class="ivt-btn' + (_invVistaAtual === 'lista' ? ' on' : '') + '" id="invBtnLista" onclick="invSetVista(\'lista\')">Lista</button>' +
        '<button class="ivt-btn' + (_invVistaAtual === 'detalhe' ? ' on' : '') + '" id="invBtnDetalhe" onclick="invSetVista(\'detalhe\')">&#9635; Detalhado</button>' +
      '</div>' +
      (invs.length > 1 ? '<button type="button" class="btn btn-outline inv-btn-transf" onclick="invAbrirTransferir()">&#8644; Transferir</button>' : '') +
      '<button onclick="invOpenNovoAtivo()" style="background:var(--priG);border:none;color:#fff;border-radius:10px;padding:9px 16px;font-size:.8em;font-weight:700;cursor:pointer;">&#65291; Novo ativo</button>' +
    '</div>' +
  '</div>';

  // ── nav mês ──
  html += '<div class="inv-mes-nav">' +
    '<button class="inv-mn-btn" onclick="invChgMes(-1)">&#9664;</button>' +
    '<div class="inv-mn-center">' +
      '<span class="inv-mn-label">' + _invFmtMesFull(ma) + '</span>' +
      '<span class="inv-mn-sub" id="invMnSub">' + (ma === (typeof mesAtual === 'function' ? mesAtual() : '') ? 'Mês atual' : '') + '</span>' +
    '</div>' +
    '<span class="inv-mn-today" onclick="invGoToday()">Hoje</span>' +
    '<button class="inv-mn-btn" onclick="invChgMes(1)">&#9654;</button>' +
  '</div>';

  // ── kpi strip ──
  var rentPct = tSI > 0 ? (tRent / tSI * 100) : 0;
  var rentCls = tRent >= 0 ? 'color:var(--ok)' : 'color:var(--dn2)';
  html += '<div class="inv-kpi-strip">' +
    '<div class="inv-kc"><span class="inv-klbl"><span class="dot" style="background:var(--tx3)"></span>Saldo Inicial</span><div class="inv-kval" style="color:var(--tx2)">' + _invFmt(tSI) + '</div></div>' +
    '<div class="inv-kc"><span class="inv-klbl"><span class="dot" style="background:var(--pri2)"></span>Aportes</span><div class="inv-kval" style="color:var(--pri2)">' + (tAp ? '+' + _invFmt(tAp) : '—') + '</div></div>' +
    '<div class="inv-kc"><span class="inv-klbl"><span class="dot" style="background:var(--dn2)"></span>Resgates</span><div class="inv-kval" style="color:var(--dn2)">' + (tRe ? '−' + _invFmt(tRe) : '—') + '</div></div>' +
    '<div class="inv-kc"><span class="inv-klbl"><span class="dot" style="background:' + (tRent >= 0 ? 'var(--ok)' : 'var(--dn2)') + '"></span>Rentabilidade</span><div class="inv-kval" style="' + rentCls + '">' + (tRent ? (tRent > 0 ? '+' : '') + _invFmt(tRent) : '—') + '</div><div class="inv-ksub">' + (tSI > 0 ? rentPct.toFixed(2) + '% a.m.' : '') + '</div></div>' +
    '<div class="inv-kc"><span class="inv-klbl"><span class="dot" style="background:var(--ok)"></span>Saldo Fechamento</span><div class="inv-kval" style="color:var(--ok)">' + _invFmt(tFec) + '</div></div>' +
  '</div>';

  // ── alocação ──
  var total = tFec || 1;
  html += '<div class="inv-alloc">' +
    '<div class="inv-alloc-head"><span style="font-size:.6em;text-transform:uppercase;letter-spacing:1.2px;color:var(--tx3);font-weight:700">Alocação</span><span style="font-size:.72em;color:var(--tx3)">' + _invFmt(tFec) + '</span></div>' +
    '<div class="inv-alloc-track">' + invs.map(function(inv, i){ var c = _invCalcAtivo(inv, ma); return '<div class="inv-alloc-seg" style="width:' + Math.max(c.fechamento/total*100, 0.5).toFixed(1) + '%;background:' + INV_CORES[i % INV_CORES.length] + '" title="' + (inv.nome||'-') + '"></div>'; }).join('') + '</div>' +
    '<div class="inv-alloc-legs">' + invs.map(function(inv, i){ var c = _invCalcAtivo(inv, ma); return '<div class="inv-alloc-leg"><div class="inv-alloc-dot" style="background:' + INV_CORES[i % INV_CORES.length] + '"></div>' + (inv.nome||'-') + ' — ' + (c.fechamento/total*100).toFixed(0) + '%</div>'; }).join('') + '</div>' +
  '</div>';

  // ── filtro período acumulado ──
  html += '<div class="inv-acum-filter">' +
    '<span style="font-size:.6em;text-transform:uppercase;letter-spacing:1.2px;color:var(--tx3);font-weight:700;flex-shrink:0">Rent. Acumulada:</span>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
      '<button class="inv-af-pill' + (_invAcumPer === 'inicio' ? ' on' : '') + '" onclick="invSetAcumPer(\'inicio\',event)">Desde o início</button>' +
      '<button class="inv-af-pill' + (_invAcumPer === '12m' ? ' on' : '') + '" onclick="invSetAcumPer(\'12m\',event)">Últimos 12m</button>' +
      '<button class="inv-af-pill' + (_invAcumPer === 'custom' ? ' on' : '') + '" onclick="invSetAcumPer(\'custom\',event)">Personalizado</button>' +
    '</div>' +
    '<div class="inv-af-inputs' + (_invAcumPer === 'custom' ? ' show' : '') + '" id="invAfCustomInputs">' +
      '<input type="month" id="invAfDe" class="inv-ii" style="max-width:130px" value="' + _invAfDe + '" onchange="invSetAcumMes(\'de\',this.value)">' +
      '<span style="color:var(--tx3);font-size:.8em">até</span>' +
      '<input type="month" id="invAfAte" class="inv-ii" style="max-width:130px" value="' + _invAfAte + '" onchange="invSetAcumMes(\'ate\',this.value)">' +
    '</div>' +
  '</div>';

  // ── vistas ──
  if(_invVistaAtual === 'lista'){
    html += _invBuildLista(invs, ma);
  } else {
    html += _invBuildDetalhe(invs, ma);
  }

  area.innerHTML = html;
  pgEl.appendChild(area);
};

// ================================================================
// VISTA LISTA
// ================================================================
function _invBuildLista(invs, ma){
  var h = '';
  h += '<div class="inv-list-table">' +
    '<div class="inv-lth">' +
      '<span>Ativo</span>' +
      '<span>Rent. Acumulada</span>' +
      '<span>Aporte / Resgate</span>' +
      '<span>Rent. Mês</span>' +
      '<span>Saldo Fechamento</span>' +
      '<span></span>' +
    '</div>' +
    '<div id="invLRows">';

  var tRA = 0, tAp = 0, tRe = 0, tRent = 0, tFec = 0;
  invs.forEach(function(inv, i){
    var c = _invCalcAtivo(inv, ma);
    var ra = _invCalcRentAcum(inv);
    tRA += ra.valor; tAp += c.aporte; tRe += c.resgate; tRent += c.rent; tFec += c.fechamento;

    var rentCls = c.rent > 0 ? 'color:var(--ok)' : c.rent < 0 ? 'color:var(--dn2)' : 'color:var(--tx3)';
    var movNet = c.aporte - c.resgate;
    var movStr = movNet > 0 ? '<span style="color:var(--ok)">+' + _invFmt(movNet) + '</span>' :
                 movNet < 0 ? '<span style="color:var(--dn2)">−' + _invFmt(-movNet) + '</span>' :
                 '<span style="color:var(--tx3)">—</span>';
    var raStr = ra.valor ? (ra.valor > 0 ? '+' : '') + _invFmt(ra.valor) : '—';
    var raPctStr = ra.valor ? (ra.pct > 0 ? '+' : '') + ra.pct.toFixed(1).replace('.', ',') + '% acum.' : '';
    var vsCdi = _invVsCdiCurto(_invVsCdi(inv));
    if(vsCdi) raPctStr += '<span class="inv-vs-cdi">' + vsCdi + '</span>';
    var rentStr = c.rent ? (c.rent > 0 ? '+' : '') + _invFmt(c.rent) : '—';
    var idEsc = (inv.id || '').replace(/'/g, "\\'");

    h += '<div class="inv-ltr">' +
      '<div class="inv-ltr-left" onclick="invOpenPanel(\'' + idEsc + '\',\'rent\')">' +
        '<div class="inv-ltr-bar" style="background:' + INV_CORES[i % INV_CORES.length] + '"></div>' +
        '<div><div class="inv-ltr-name">' + (inv.nome||'-') + '</div><div class="inv-ltr-tipo">' + (inv.tipo||'Outro') + '</div></div>' +
      '</div>' +
      '<div class="inv-lcell clickable" onclick="invOpenPanel(\'' + idEsc + '\',\'rent\')">' +
        '<span class="cv" style="color:var(--pri2)">' + raStr + '</span>' +
        '<span class="cs">' + raPctStr + '</span>' +
      '</div>' +
      '<div class="inv-lcell clickable" onclick="invOpenPanel(\'' + idEsc + '\',\'mov\')">' +
        '<span class="cv">' + movStr + '</span>' +
        '<span class="cs">' + (c.aporte && c.resgate ? 'aporte + resgate' : c.aporte ? 'aporte' : c.resgate ? 'resgate' : '') + '</span>' +
      '</div>' +
      '<div class="inv-lcell clickable" onclick="invOpenPanel(\'' + idEsc + '\',\'rent\')">' +
        '<span class="cv" style="' + rentCls + '">' + rentStr + '</span>' +
      '</div>' +
      '<div class="inv-lcell" onclick="invOpenPanel(\'' + idEsc + '\',\'rent\')">' +
        '<span class="cv" style="color:var(--ok)">' + _invFmt(c.fechamento) + '</span>' +
      '</div>' +
      '<div onclick="invOpenPanel(\'' + idEsc + '\',\'rent\')"><div class="inv-ltr-arr">&rsaquo;</div></div>' +
    '</div>';
  });

  h += '</div>';

  var movTot = tAp - tRe;
  h += '<div class="inv-totals-row">' +
    '<span class="tl">Total</span>' +
    '<span class="tv" style="color:var(--pri2)">' + (tRA ? (tRA > 0 ? '+' : '') + _invFmt(tRA) : '—') + '</span>' +
    '<span class="tv" style="color:' + (movTot > 0 ? 'var(--ok)' : movTot < 0 ? 'var(--dn2)' : 'var(--tx3)') + '">' + (movTot ? (movTot > 0 ? '+' : '−') + _invFmt(Math.abs(movTot)) : '—') + '</span>' +
    '<span class="tv" style="color:' + (tRent >= 0 ? 'var(--ok)' : 'var(--dn2)') + '">' + (tRent ? (tRent > 0 ? '+' : '') + _invFmt(tRent) : '—') + '</span>' +
    '<span class="tv" style="color:var(--ok)">' + _invFmt(tFec) + '</span>' +
    '<span></span>' +
  '</div>';

  h += '</div>';
  return h;
}

// ================================================================
// VISTA DETALHADA
// ================================================================
function _invBuildDetalhe(invs, ma){
  var meses6 = [];
  for(var i = -5; i <= 0; i++) meses6.push(_invAddMes(ma, i));
  var h = '<div class="inv-cards-grid">';

  invs.forEach(function(inv, idx){
    var c = _invCalcAtivo(inv, ma);
    var ra = _invCalcRentAcum(inv);
    var cor = INV_CORES[idx % INV_CORES.length];
    var movNet = c.aporte - c.resgate;
    var rentCls = c.rent > 0 ? 'var(--ok)' : c.rent < 0 ? 'var(--dn2)' : 'var(--tx3)';
    var idEsc = (inv.id || '').replace(/'/g, "\\'");

    // barras
    var dadosMes = meses6.map(function(m){ return { m: m, rent: _invCalcAtivo(inv, m).rent }; });
    var maxAbs = Math.max.apply(null, dadosMes.map(function(d){ return Math.abs(d.rent); }).concat([1]));
    var BAR_MAX = 44;
    var bars = dadosMes.map(function(d){
      var h2 = d.rent ? Math.max(Math.round(Math.abs(d.rent) / maxAbs * BAR_MAX), 5) : 3;
      var barCor = d.rent > 0 ? cor : d.rent < 0 ? 'var(--dn2)' : 'var(--bg4)';
      var opac = d.rent ? 1 : 0.35;
      var mo = +d.m.split('-')[1] - 1;
      var mesAbr = INV_MESES_ABR[mo];
      var valLbl = d.rent ? (d.rent > 0 ? '+' : '') + _invFmt(d.rent) : '';
      var valCls = d.rent > 0 ? 'color:var(--ok)' : d.rent < 0 ? 'color:var(--dn2)' : 'color:var(--tx3)';
      var isSel = d.m === ma;
      return '<div class="inv-bar-col">' +
        '<div class="inv-bar-val-lbl" style="' + valCls + (d.rent ? '' : ';opacity:.4') + '">' + valLbl + '</div>' +
        '<div class="inv-bar-track">' +
          '<div class="inv-bar-fill" style="height:' + h2 + 'px;background:' + barCor + ';opacity:' + opac + (isSel ? ';outline:2px solid ' + cor + ';outline-offset:2px' : '') + '"></div>' +
        '</div>' +
        '<div class="inv-bar-mes-lbl" style="' + (isSel ? 'color:var(--tx);font-weight:700' : '') + '">' + mesAbr + '</div>' +
      '</div>';
    }).join('');

    h += '<div class="inv-card2">' +
      '<div class="inv-card2-head">' +
        '<div class="inv-card2-strip" style="background:' + cor + '"></div>' +
        '<div style="flex:1;min-width:0"><div class="inv-card2-title">' + (inv.nome||'-') + '</div><div class="inv-card2-tipo">' + (inv.tipo||'Outro') + '</div></div>' +
        '<div style="text-align:right;flex-shrink:0"><div style="font-size:1em;font-weight:800;color:var(--ok);font-variant-numeric:tabular-nums">' + _invFmt(c.fechamento) + '</div><div style="font-size:.62em;color:var(--tx3);margin-top:2px">saldo fechamento</div></div>' +
      '</div>' +
      '<div class="inv-card2-body">' +
        '<div class="inv-card2-row"><span class="cl">Rent. Acumulada</span><span class="cr" style="color:var(--pri2)">' + (ra.valor ? (ra.valor > 0 ? '+' : '') + _invFmt(ra.valor) : '—') + '<small style="color:var(--tx3);font-weight:400"> ' + (ra.pct ? (ra.pct > 0 ? '+' : '') + ra.pct.toFixed(1).replace('.', ',') + '%' : '') + '</small></span></div>' +
        '<div class="inv-card2-row"><span class="cl">Rent. ' + _invFmtMes(ma) + '</span><span class="cr" style="color:' + rentCls + '">' + (c.rent ? (c.rent > 0 ? '+' : '') + _invFmt(c.rent) : '—') + '</span></div>' +
        '<div class="inv-card2-row"><span class="cl">Aporte / Resgate</span><span class="cr" style="color:' + (movNet > 0 ? 'var(--ok)' : movNet < 0 ? 'var(--dn2)' : 'var(--tx3)') + '">' + (movNet ? (movNet > 0 ? '+' : '−') + _invFmt(Math.abs(movNet)) : '—') + '</span></div>' +
        '<div class="inv-card2-row"><span class="cl">Saldo Inicial</span><span class="cr" style="color:var(--tx2)">' + _invFmt(c.saldoInicial) + '</span></div>' +
      '</div>' +
      '<div class="inv-mini-chart">' +
        '<span class="inv-clbl">Rentabilidade — últimos 6 meses</span>' +
        '<div class="inv-bar-chart">' + bars + '</div>' +
      '</div>' +
      '<div class="inv-card2-actions">' +
        '<button class="inv-ca" onclick="invOpenPanel(\'' + idEsc + '\',\'mov\')">Movimentações</button>' +
        '<button class="inv-ca" onclick="invOpenPanel(\'' + idEsc + '\',\'rent\')">Rentabilidade</button>' +
        '<button class="inv-ca pri" onclick="invOpenPanel(\'' + idEsc + '\',\'rent\')">Ver detalhe &rsaquo;</button>' +
      '</div>' +
    '</div>';
  });

  h += '</div>';
  return h;
}

// ================================================================
// PANEL
// ================================================================
window.invOpenPanel = function(id, tab){
  _invAtivoSel = (S.investimentos || []).find(function(x){ return x.id === id; });
  if(!_invAtivoSel) return;
  window._invAtivoSelId = id; // exposto p/ integrações externas (investimentos-integra.js)
  _invPMesSel = _invGetMes();
  invSwitchTab(tab || 'rent');
  _invRenderPanel();
  document.getElementById('invOverlay').classList.add('open');
};
window.invClosePanel = function(){
  var ov = document.getElementById('invOverlay');
  if(ov) ov.classList.remove('open');
};
window.invChgPMes = function(n){
  _invPMesSel = _invAddMes(_invPMesSel, n);
  _invRenderPanel();
};
window.invSwitchTab = function(id){
  _invActiveTab = id;
  ['Rent','Mov'].forEach(function(t){
    var btn = document.getElementById('invTab' + t);
    // Os paineis sao invTpRent / invTpMov. Antes isto usava
    // t.toLowerCase(), procurando invTprent / invTpmov: nao existem,
    // entao tp era null e o conteudo nunca trocava — so o botao ficava
    // marcado, dando a impressao de que a aba estava travada.
    var tp = document.getElementById('invTp' + t);
    var isOn = (id === t.toLowerCase());
    if(btn) btn.classList.toggle('on', isOn);
    if(tp) tp.classList.toggle('on', isOn);
  });
};

function _invRenderPanel(){
  var inv = _invAtivoSel;
  if(!inv) return;
  var c = _invCalcAtivo(inv, _invPMesSel);
  var ra = _invCalcRentAcum(inv);
  var rentCls = c.rent > 0 ? 'var(--ok)' : c.rent < 0 ? 'var(--dn2)' : 'var(--tx3)';

  document.getElementById('invPTitle').textContent = inv.nome || '-';
  document.getElementById('invPSub').textContent = (inv.tipo||'') + ' · saldo ' + _invFmt(c.fechamento);
  document.getElementById('invPMesLabel').textContent = _invFmtMesFull(_invPMesSel);
  var riMes = document.getElementById('invFiRMes');
  if(riMes) riMes.value = _invPMesSel;
  var miData = document.getElementById('invFiMData');
  if(miData){
    var hojeP = typeof hojeStr === 'function' ? hojeStr() : new Date().toISOString().slice(0, 10);
    // Mantém a data que o usuário escolheu se ela é do mês aberto.
    if(_invGetMesDe(miData.value) !== _invPMesSel) miData.value = hojeP.slice(0, 7) === _invPMesSel ? hojeP : _invPMesSel + '-10';
  }

  document.getElementById('invPKpis').innerHTML =
    '<div class="inv-pk"><span class="inv-pkl"><span class="dot" style="background:var(--ok)"></span>Saldo Fechamento</span><div class="inv-pk-val" style="color:var(--ok)">' + _invFmt(c.fechamento) + '</div></div>' +
    '<div class="inv-pk"><span class="inv-pkl"><span class="dot" style="background:' + (c.rent >= 0 ? 'var(--ok)' : 'var(--dn2)') + '"></span>Rent. Mês</span><div class="inv-pk-val" style="color:' + rentCls + '">' + (c.rent ? (c.rent > 0 ? '+' : '') + _invFmt(c.rent) : '—') + '</div></div>' +
    '<div class="inv-pk"><span class="inv-pkl"><span class="dot" style="background:var(--pri2)"></span>Rent. Acumulada</span><div class="inv-pk-val" style="color:var(--pri2)">' + (ra.valor ? (ra.valor > 0 ? '+' : '') + _invFmt(ra.valor) : '—') + '</div><div style="font-size:.6em;color:var(--tx3);margin-top:2px">' + (ra.pct ? (ra.pct > 0 ? '+' : '') + ra.pct.toFixed(1).replace('.', ',') + '% total' : '') + '</div></div>';
  var vsTxt = _invVsCdiLongo(_invVsCdi(inv));
  if(vsTxt) document.getElementById('invPKpis').innerHTML += '<div class="inv-vs-cdi-linha">' + vsTxt + '</div>';

  var idEsc = (inv.id || '').replace(/'/g, "\\'");
  var linhas = _invLinhasMes(inv);
  var doMes = linhas.filter(function(l){ return l.mes === _invPMesSel; })[0];

  // ── rendimento do mês ──
  var rmv = (inv.rentabilidade || []).find(function(r){ return r.mes === _invPMesSel; });
  var rv = rmv ? Number(rmv.valor) || 0 : 0;
  document.getElementById('invRentMesInfo').innerHTML = rmv
    ? '<div class="inv-lm-atual"><span>Lan&ccedil;ado: <b style="color:' + (rv >= 0 ? 'var(--ok)' : 'var(--dn2)') + '">' + (rv > 0 ? '+' : '') + _invFmt(rv) + '</b>' +
        (doMes && doMes.pct != null ? ' <small>(' + _invPct(doMes.pct) + ' no m&ecirc;s)</small>' : '') + '</span>' +
        '<button type="button" class="inv-lm-link danger" onclick="invDelRent(\'' + idEsc + '\',\'' + rmv.mes + '\')">Excluir</button></div>' +
      '<div class="inv-lm-dica">Para corrigir, lance o valor certo: ele substitui o atual.</div>'
    : '';
  var vEl = document.getElementById('invFiRVal'); if(vEl) vEl.placeholder = rmv ? 'R$ novo valor' : 'R$ rendimento';

  // ── aporte / resgate do mês ──
  var movsMes = (inv.movimentacoes || []).filter(function(m){ return _invGetMesDe(m.data) === _invPMesSel; })
    .sort(function(a, b){ return (a.data || '').localeCompare(b.data || ''); });
  document.getElementById('invMovMesInfo').innerHTML = movsMes.map(function(m){
    var mv = Number(m.valor) || 0, ap = m.tipo === 'aporte';
    var movIdEsc = (m.id || '').replace(/'/g, "\\'");
    return '<div class="inv-lm-mov"><span class="inv-lm-mov-d">' + (typeof fmtD === 'function' ? fmtD(m.data) : m.data) + '</span>' +
      '<span class="inv-lm-mov-t">' + (ap ? 'Aporte' : 'Resgate') + (m.obs ? ' &middot; ' + m.obs : '') + '</span>' +
      '<b style="color:' + (ap ? 'var(--ok)' : 'var(--dn2)') + '">' + (ap ? '+' : '&minus;') + _invFmt(mv) + '</b>' +
      '<button type="button" class="inv-lm-link danger" onclick="invDelMovById(\'' + idEsc + '\',\'' + movIdEsc + '\')">Excluir</button></div>';
  }).join('');

  // ── falta lançar ──
  var faltam = _invMesesSemRent(inv, linhas);
  var fEl = document.getElementById('invPFalta');
  if(fEl){
    if(faltam.length){
      var outro = faltam.filter(function(m){ return m !== _invPMesSel; });
      fEl.innerHTML = faltam.indexOf(_invPMesSel) >= 0
        ? '<span class="inv-falta-txt">Rendimento de ' + _invFmtMes(_invPMesSel) + ' ainda n&atilde;o lan&ccedil;ado' + (outro.length ? ' &middot; ' : '') + '</span>' +
          (outro.length ? '<button type="button" class="inv-falta-btn" onclick="invIrMes(\'' + outro[0] + '\')">tamb&eacute;m falta ' + _invFmtMes(outro[0]) + (outro.length > 1 ? ' e mais ' + (outro.length - 1) : '') + '</button>' : '')
        : '<button type="button" class="inv-falta-btn" onclick="invIrMes(\'' + faltam[0] + '\')">Falta lan&ccedil;ar: ' + _invFmtMes(faltam[0]) + (faltam.length > 1 ? ' e mais ' + (faltam.length - 1) : '') + '</button>';
      fEl.style.display = '';
    } else {
      fEl.innerHTML = ''; fEl.style.display = 'none';
    }
  }

  // ── extrato mês a mês, por ano ──
  var anoSel = _invPMesSel.slice(0, 4), anos = {};
  linhas.forEach(function(l){ var a = l.mes.slice(0, 4); (anos[a] = anos[a] || []).push(l); });
  var listaAnos = Object.keys(anos).sort().reverse();
  var h = '<div class="inv-ext-tit">Extrato do ativo</div>';
  listaAnos.forEach(function(a){
    var ls = anos[a], rend = 0, fator = 1;
    ls.forEach(function(l){ rend += l.rent; if(l.pct != null) fator *= 1 + l.pct / 100; });
    var aberto = _invExtAberto[a] != null ? _invExtAberto[a] : (a === anoSel);
    h += '<div class="inv-ext-ano">' +
      '<button type="button" class="inv-ext-anohd" aria-expanded="' + aberto + '" onclick="invExtAno(\'' + a + '\')">' +
        '<span class="inv-ext-anon">' + a + '</span>' +
        '<span class="inv-ext-anor">rendeu <b>' + _invFmt(rend) + '</b> &middot; ' + _invPct((fator - 1) * 100) + ' no ano</span>' +
        '<span class="inv-ext-seta">' + (aberto ? '&#9662;' : '&#9656;') + '</span>' +
      '</button>';
    if(aberto){
      h += '<div class="inv-ext-tab" role="table"><div class="inv-ext-row inv-ext-hd" role="row"><span>M&ecirc;s</span><span>Mov.</span><span>Rendimento</span><span>%</span><span>Saldo</span></div>';
      ls.slice().reverse().forEach(function(l){
        var mov = l.ap - l.re;
        h += '<div class="inv-ext-row' + (l.mes === _invPMesSel ? ' sel' : '') + (l.temRent ? '' : ' falta') + '" role="row" onclick="invIrMes(\'' + l.mes + '\')">' +
          '<span>' + INV_MESES_ABR[+l.mes.slice(5) - 1] + '</span>' +
          '<span class="' + (mov > 0 ? 'pos' : mov < 0 ? 'neg' : 'nada') + '">' + (mov ? (mov > 0 ? '+' : '&minus;') + _invFmtCurto(Math.abs(mov)) : '&mdash;') + '</span>' +
          '<span class="' + (l.temRent ? (l.rent >= 0 ? 'pos' : 'neg') : 'nada') + '">' + (l.temRent ? (l.rent > 0 ? '+' : '') + _invFmtCurto(l.rent) : 'falta') + '</span>' +
          '<span class="nada">' + (l.pct != null && l.temRent ? _invPct(l.pct) : '') + '</span>' +
          '<span>' + _invFmtCurto(l.fech) + '</span></div>';
      });
      h += '</div>';
    }
    h += '</div>';
  });
  document.getElementById('invExtrato').innerHTML = linhas.length ? h : '';
}

// Uma linha por mês, do mês de início do ativo até o mês atual (ou o último
// com dado, se for depois): saldo inicial, aportes, resgates, rendimento,
// taxa do mês (mesma regra do acumulado) e saldo final.
var _invExtAberto = {};
function _invLinhasMes(inv){
  var porMes = {};
  function x(m){ return porMes[m] || (porMes[m] = { ap: 0, re: 0, rent: 0, temRent: false }); }
  (inv.movimentacoes || []).forEach(function(m){ var mm = _invGetMesDe(m.data); if(!mm) return; var v = Number(m.valor) || 0; if(m.tipo === 'resgate') x(mm).re += v; else x(mm).ap += v; });
  (inv.rentabilidade || []).forEach(function(r){ if(!r.mes) return; x(r.mes).rent += Number(r.valor) || 0; x(r.mes).temRent = true; });
  var chaves = Object.keys(porMes).sort();
  var hoje = (typeof hojeStr === 'function' ? hojeStr() : new Date().toISOString()).slice(0, 7);
  var ini = _invGetMesDe(inv.data) || chaves[0] || hoje;
  // Ativo criado no fim do mês (ex.: 30/04) com o 1º rendimento no mês
  // seguinte: começa no mês do primeiro dado, para não mostrar um mês vazio.
  if(chaves.length && chaves[0] > ini) ini = chaves[0];
  var fim = chaves.length && chaves[chaves.length - 1] > hoje ? chaves[chaves.length - 1] : hoje;
  if(ini > fim) return [];
  var saldo = Number(inv.valor) || 0, out = [];
  // movimentos/rendimentos anteriores ao início entram no saldo inicial
  chaves.forEach(function(m){ if(m < ini){ var d = porMes[m]; saldo += d.ap - d.re + d.rent; } });
  for(var m = ini; m <= fim; m = _invAddMes(m, 1)){
    var d = porMes[m] || { ap: 0, re: 0, rent: 0, temRent: false };
    var base = saldo + (d.ap - d.re) / 2;
    var fech = saldo + d.ap - d.re + d.rent;
    out.push({ mes: m, si: saldo, ap: d.ap, re: d.re, rent: d.rent, temRent: d.temRent, pct: base > 0 ? d.rent / base * 100 : null, fech: fech });
    saldo = fech;
  }
  return out;
}
// Meses sem rendimento lançado entre o início e o mês atual, mais antigo primeiro.
function _invMesesSemRent(inv, linhas){
  var hoje = (typeof hojeStr === 'function' ? hojeStr() : new Date().toISOString()).slice(0, 7);
  return (linhas || _invLinhasMes(inv)).filter(function(l){ return !l.temRent && l.mes <= hoje && l.si + l.ap - l.re > 0; })
    .map(function(l){ return l.mes; });
}
function _invPct(p){ return (p > 0 ? '+' : '') + p.toFixed(2).replace('.', ',') + '%'; }
function _invFmtCurto(v){ return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
window.invIrMes = function(m){
  _invPMesSel = m;
  _invRenderPanel();
  var b = document.querySelector('#invOverlay .inv-panel-body'); if(b) b.scrollTop = 0;
};
window.invExtAno = function(a){
  var anoSel = (_invPMesSel || '').slice(0, 4);
  var aberto = _invExtAberto[a] != null ? _invExtAberto[a] : (a === anoSel);
  _invExtAberto[a] = !aberto;
  _invRenderPanel();
};

// ================================================================
// RENTABILIDADE (panel)
// ================================================================
window.invSetRModo = function(m){
  _invRModo = m;
  var vEl = document.getElementById('invFiRVal');
  var sEl = document.getElementById('invFiRSaldo');
  var vBtn = document.getElementById('invRModoValBtn');
  var sBtn = document.getElementById('invRModoSaldoBtn');
  if(vEl) vEl.style.display = m === 'valor' ? '' : 'none';
  if(sEl) sEl.style.display = m === 'saldo' ? '' : 'none';
  if(vBtn) vBtn.classList.toggle('on', m === 'valor');
  if(sBtn) sBtn.classList.toggle('on', m === 'saldo');
  var calc = document.getElementById('invFiRCalc');
  if(calc) calc.style.display = 'none';
  if(m === 'saldo') invCalcRentPreview();
};
window.invCalcRentPreview = function(){
  if(_invRModo !== 'saldo' || !_invAtivoSel) return;
  var mes = (document.getElementById('invFiRMes') || {}).value;
  var saldo = _invNum((document.getElementById('invFiRSaldo') || {}).value);
  var el = document.getElementById('invFiRCalc');
  if(!el) return;
  if(!mes || isNaN(saldo)){ el.style.display = 'none'; return; }
  var c = _invCalcAtivo(_invAtivoSel, mes);
  var base = c.saldoInicial + c.aporte - c.resgate;
  var rent = saldo - base;
  el.textContent = 'Base: ' + _invFmt(base) + ' → Rent. calculada: ' + (rent >= 0 ? '+' : '') + _invFmt(rent);
  el.style.color = rent >= 0 ? 'var(--ok)' : 'var(--dn2)';
  el.style.display = 'block';
};
window.invAddRent = function(){
  if(!_invAtivoSel) return;
  var mes = (document.getElementById('invFiRMes') || {}).value;
  if(!mes) return alert('Selecione o mês.');
  var val;
  if(_invRModo === 'valor'){
    val = _invNum((document.getElementById('invFiRVal') || {}).value);
    if(isNaN(val)) return alert('Preencha o valor da rentabilidade.');
  } else {
    var saldo = _invNum((document.getElementById('invFiRSaldo') || {}).value);
    if(isNaN(saldo)) return alert('Preencha o saldo atual.');
    var c = _invCalcAtivo(_invAtivoSel, mes);
    val = saldo - (c.saldoInicial + c.aporte - c.resgate);
  }
  if(!Array.isArray(_invAtivoSel.rentabilidade)) _invAtivoSel.rentabilidade = [];
  _invAtivoSel.rentabilidade = _invAtivoSel.rentabilidade.filter(function(r){ return r.mes !== mes; });
  _invAtivoSel.rentabilidade.push({ mes: mes, valor: val });
  salvar();
  var vEl = document.getElementById('invFiRVal'); if(vEl) vEl.value = '';
  var sEl = document.getElementById('invFiRSaldo'); if(sEl) sEl.value = '';
  var cEl = document.getElementById('invFiRCalc'); if(cEl) cEl.style.display = 'none';
  // Próximo mês ainda sem rendimento: o painel já vai para ele, para lançar
  // meses atrasados em sequência.
  var prox = _invMesesSemRent(_invAtivoSel).filter(function(m){ return m > mes; })[0];
  if(prox) _invPMesSel = prox;
  if(typeof toast === 'function') toast('Rendimento de ' + _invFmtMes(mes) + ' salvo' + (prox ? '. Agora: ' + _invFmtMes(prox) + '.' : '.'), 'success');
  _invRenderPanel(); renderInvest();
  if(prox && vEl) setTimeout(function(){ try { (_invRModo === 'saldo' ? sEl : vEl).focus(); } catch(e){} }, 60);
};
window.invDelRent = function(invId, mes){
  if(!confirm('Remover rentabilidade de ' + _invFmtMes(mes) + '?')) return;
  var inv = (S.investimentos || []).find(function(x){ return x.id === invId; });
  if(!inv) return;
  var alvo = (inv.rentabilidade || []).find(function(r){ return r.mes === mes; });
  if(alvo && typeof paraLixeira === 'function')
    paraLixeira('invest-rent', alvo, { invId: inv.id }, (inv.nome || '-') + ' — ' + _invFmtMes(mes),
      'Rentabilidade de ' + _invFmt(Number(alvo.valor) || 0));
  inv.rentabilidade = (inv.rentabilidade || []).filter(function(r){ return r.mes !== mes; });
  salvar(); _invRenderPanel(); renderInvest();
};

// ================================================================
// TRANSFERIR ENTRE INVESTIMENTOS (nov/2026)
// ================================================================
// Resgate na origem + aporte no destino, de uma vez. O dinheiro não passa
// pela conta, então NÃO cria lançamento (aporte/resgate normais continuam
// criando, pelo investimentos-integra.js, que só intercepta invAddMov).
// As duas pontas levam o mesmo transfId, para o Desfazer achar as duas.
function _invModalTransf(){
  var m = document.getElementById('modalInvTransf');
  if(m) return m;
  m = document.createElement('div'); m.className = 'modal'; m.id = 'modalInvTransf';
  m.innerHTML = '<div class="modal-content"><div class="modal-header"><h3>Transferir entre investimentos</h3>' +
    '<span class="modal-close" onclick="closeM(\'modalInvTransf\')">&times;</span></div>' +
    '<div class="modal-body">' +
    '<div class="form-group"><label for="invTrDe">De</label><select id="invTrDe" class="form-control"></select><small class="inv-tr-saldo" id="invTrSaldo"></small></div>' +
    '<div class="form-group"><label for="invTrPara">Para</label><select id="invTrPara" class="form-control"></select></div>' +
    '<div class="inv-tr-2col"><div class="form-group"><label for="invTrVal">Valor (R$)</label><input id="invTrVal" class="form-control" inputmode="decimal" placeholder="0,00"></div>' +
    '<div class="form-group"><label for="invTrData">Data</label><input id="invTrData" type="date" class="form-control"></div></div>' +
    '<p class="inv-tr-dica">Registra um resgate na origem e um aporte no destino. Como o dinheiro não passa pela sua conta, não cria lançamento e o saldo do mês não muda.</p>' +
    '</div>' +
    '<div class="modal-footer"><button type="button" class="btn btn-outline" onclick="closeM(\'modalInvTransf\')">Cancelar</button>' +
    '<button type="button" class="btn btn-primary" onclick="invConfirmarTransferir()">Transferir</button></div></div>';
  document.body.appendChild(m);
  document.getElementById('invTrDe').addEventListener('change', _invTrAtualizar);
  return m;
}
function _invTrSaldo(inv){ return _invCalcAtivo(inv, _invGetMesDe(new Date().toISOString())).fechamento; }
function _invTrAtualizar(){
  var de = (S.investimentos || []).find(function(x){ return x.id === document.getElementById('invTrDe').value; });
  document.getElementById('invTrSaldo').textContent = de ? 'Saldo atual: ' + _invFmt(_invTrSaldo(de)) : '';
  var para = document.getElementById('invTrPara');
  Array.prototype.forEach.call(para.options, function(o){ o.disabled = de && o.value === de.id; });
  if(de && para.value === de.id){ var outra = Array.prototype.find.call(para.options, function(o){ return !o.disabled; }); if(outra) para.value = outra.value; }
}
window.invAbrirTransferir = function(){
  var invs = S.investimentos || [];
  if(invs.length < 2){ toast('Cadastre pelo menos dois investimentos para transferir.', 'info'); return; }
  _invModalTransf();
  var opts = invs.map(function(i){ return '<option value="' + i.id + '">' + (i.nome || '-') + (i.tipo && i.tipo !== i.nome ? ' (' + i.tipo + ')' : '') + '</option>'; }).join('');
  document.getElementById('invTrDe').innerHTML = opts;
  document.getElementById('invTrPara').innerHTML = opts;
  document.getElementById('invTrPara').value = invs[1].id;
  document.getElementById('invTrVal').value = '';
  document.getElementById('invTrData').value = typeof hojeStr === 'function' ? hojeStr() : new Date().toISOString().slice(0, 10);
  _invTrAtualizar();
  openM('modalInvTransf');
  setTimeout(function(){ document.getElementById('invTrVal').focus(); }, 50);
};
window.invConfirmarTransferir = function(){
  var invs = S.investimentos || [];
  var de = invs.find(function(x){ return x.id === document.getElementById('invTrDe').value; });
  var para = invs.find(function(x){ return x.id === document.getElementById('invTrPara').value; });
  var val = _invNum(document.getElementById('invTrVal').value);
  var data = document.getElementById('invTrData').value;
  if(!de || !para || de === para){ toast('Escolha origem e destino diferentes.', 'error'); return; }
  if(isNaN(val) || val <= 0){ toast('Informe um valor válido.', 'error'); return; }
  if(!data){ toast('Informe a data.', 'error'); return; }
  var saldo = _invTrSaldo(de);
  if(val > saldo + 0.005){ toast('Valor maior que o saldo de ' + (de.nome || 'origem') + ' (' + _invFmt(saldo) + ').', 'error'); return; }
  var tid = typeof uid === 'function' ? uid() : String(Date.now());
  var novoId = function(){ return typeof uid === 'function' ? uid() : String(Date.now() + Math.random()); };
  if(!Array.isArray(de.movimentacoes)) de.movimentacoes = [];
  if(!Array.isArray(para.movimentacoes)) para.movimentacoes = [];
  de.movimentacoes.push({ tipo: 'resgate', valor: val, data: data, obs: 'Transferência para ' + (para.nome || '-'), id: novoId(), transfId: tid });
  para.movimentacoes.push({ tipo: 'aporte', valor: val, data: data, obs: 'Transferência de ' + (de.nome || '-'), id: novoId(), transfId: tid });
  salvar(); closeM('modalInvTransf'); renderInvest();
  if(_invAtivoSel && typeof _invRenderPanel === 'function') _invRenderPanel();
  toast('Transferido ' + _invFmt(val) + ' de ' + (de.nome || '-') + ' para ' + (para.nome || '-') + '.', 'success', { acao: 'Desfazer', onAcao: function(){
    [de, para].forEach(function(inv){ inv.movimentacoes = (inv.movimentacoes || []).filter(function(m){ return m.transfId !== tid; }); });
    salvar(); renderInvest(); if(_invAtivoSel && typeof _invRenderPanel === 'function') _invRenderPanel();
    toast('Transferência desfeita.', 'info');
  }});
};

// ================================================================
// MOVIMENTAÇÕES (panel)
// ================================================================
window.invAddMov = function(){
  if(!_invAtivoSel) return;
  var tipo = (document.getElementById('invFiMTipo') || {}).value || 'aporte';
  var data = (document.getElementById('invFiMData') || {}).value;
  var val = _invNum((document.getElementById('invFiMVal') || {}).value);
  if(!data) return alert('Informe a data.');
  if(isNaN(val) || val <= 0) return alert('Informe um valor válido.');
  if(!Array.isArray(_invAtivoSel.movimentacoes)) _invAtivoSel.movimentacoes = [];
  _invAtivoSel.movimentacoes.push({ tipo: tipo, valor: val, data: data, obs: '', id: (typeof uid === 'function' ? uid() : Date.now() + '') });
  salvar();
  var vEl = document.getElementById('invFiMVal'); if(vEl) vEl.value = '';
  _invRenderPanel(); renderInvest();
};
window.invDelMovById = function(invId, movId){
  if(!confirm('Remover movimentação?')) return;
  var inv = (S.investimentos || []).find(function(x){ return x.id === invId; });
  if(!inv) return;
  var alvo = (inv.movimentacoes || []).find(function(m){ return m.id === movId; });
  if(alvo && typeof paraLixeira === 'function')
    paraLixeira('invest-mov', alvo, { invId: inv.id }, (inv.nome || '-') + ' — ' + (alvo.tipo === 'resgate' ? 'Resgate' : 'Aporte'),
      _invFmt(Number(alvo.valor) || 0) + ' · ' + (typeof fmtD === 'function' ? fmtD(alvo.data) : alvo.data));
  inv.movimentacoes = (inv.movimentacoes || []).filter(function(m){ return m.id !== movId; });
  salvar(); _invRenderPanel(); renderInvest();
};

// ================================================================
// EDITAR / EXCLUIR (panel)
// ================================================================
window.invEditarAtivo = function(){
  if(!_invAtivoSel) return;
  var inv = _invAtivoSel;
  var nEl = document.getElementById('invNaNome'); if(nEl) nEl.value = inv.nome || '';
  var tEl = document.getElementById('invNaTipo');
  if(tEl){
    tEl.innerHTML = '';
    (S.cats.investimento || ['Outro']).forEach(function(c){ tEl.innerHTML += '<option>' + c + '</option>'; });
    tEl.value = inv.tipo || '';
  }
  var vEl = document.getElementById('invNaValor'); if(vEl) vEl.value = Number(inv.valor||0).toFixed(2).replace('.',',');
  var dEl = document.getElementById('invNaData'); if(dEl) dEl.value = inv.data || inv.dataInicio || '';
  var oEl = document.getElementById('invNaObs'); if(oEl) oEl.value = inv.obs || '';
  var cEl = document.getElementById('invNaCdi'); if(cEl) cEl.value = inv.cdiBase || 'bruto';
  var eEl = document.getElementById('invNaEditId'); if(eEl) eEl.value = inv.id || '';
  var tit = document.getElementById('invModalNovoTitle'); if(tit) tit.textContent = '✏️ Editar Ativo';
  var btn = document.getElementById('invNaSalvarBtn'); if(btn) btn.textContent = 'Salvar alterações';
  invClosePanel();
  document.getElementById('invModalNovo').classList.add('open');
};
window.invExcluirAtivo = function(){
  if(!_invAtivoSel) return;
  if(!confirm('Excluir "' + (_invAtivoSel.nome||'-') + '"?\nO ativo vai para a Lixeira.')) return;
  if(typeof paraLixeira === 'function')
    paraLixeira('investimento', _invAtivoSel, null, _invAtivoSel.nome,
      (_invAtivoSel.tipo || '-') + ' · ' + _invFmt(Number(_invAtivoSel.valor) || 0));
  // Sem markDeleted a exclusao nao gerava tombstone e o ativo voltava do
  // outro dispositivo no proximo merge (o delInvest do index.html ja fazia).
  if(typeof markDeleted === 'function') markDeleted(_invAtivoSel.id);
  S.investimentos = (S.investimentos || []).filter(function(x){ return x.id !== _invAtivoSel.id; });
  _invAtivoSel = null;
  salvar();
  invClosePanel();
  renderInvest();
};

// ================================================================
// NOVO ATIVO / EDITAR
// ================================================================
window.invOpenNovoAtivo = function(){
  var nEl = document.getElementById('invNaNome'); if(nEl) nEl.value = '';
  var tEl = document.getElementById('invNaTipo');
  if(tEl){
    tEl.innerHTML = '';
    (S.cats.investimento || ['Outro']).forEach(function(c){ tEl.innerHTML += '<option>' + c + '</option>'; });
  }
  var vEl = document.getElementById('invNaValor'); if(vEl) vEl.value = '';
  var dEl = document.getElementById('invNaData'); if(dEl) dEl.value = typeof hojeStr === 'function' ? hojeStr() : '';
  var oEl = document.getElementById('invNaObs'); if(oEl) oEl.value = '';
  var cEl = document.getElementById('invNaCdi'); if(cEl) cEl.value = 'bruto';
  var eEl = document.getElementById('invNaEditId'); if(eEl) eEl.value = '';
  var tit = document.getElementById('invModalNovoTitle'); if(tit) tit.textContent = '＋ Novo Ativo';
  var btn = document.getElementById('invNaSalvarBtn'); if(btn) btn.textContent = 'Adicionar ativo';
  document.getElementById('invModalNovo').classList.add('open');
};
window.invCloseNovoAtivo = function(){
  var mn = document.getElementById('invModalNovo');
  if(mn) mn.classList.remove('open');
};
window.invSalvarNovoAtivo = function(){
  var nome = ((document.getElementById('invNaNome') || {}).value || '').trim();
  var tipo = (document.getElementById('invNaTipo') || {}).value || 'Outro';
  var val = _invNum((document.getElementById('invNaValor') || {}).value);
  var data = (document.getElementById('invNaData') || {}).value || '';
  var obs = ((document.getElementById('invNaObs') || {}).value || '').trim();
  var editId = (document.getElementById('invNaEditId') || {}).value || '';
  var cdiBase = (document.getElementById('invNaCdi') || {}).value || 'bruto';
  if(!nome || isNaN(val)) return alert('Preencha nome e valor inicial.');
  if(!Array.isArray(S.investimentos)) S.investimentos = [];
  if(editId){
    var inv = S.investimentos.find(function(x){ return x.id === editId; });
    if(inv){ inv.nome = nome; inv.tipo = tipo; inv.valor = val; inv.data = data; inv.obs = obs; inv.cdiBase = cdiBase; }
  } else {
    S.investimentos.push({ id: typeof uid === 'function' ? uid() : 'i' + Date.now(), nome: nome, tipo: tipo, valor: val, data: data, obs: obs, cdiBase: cdiBase, rentabilidade: [], movimentacoes: [] });
  }
  salvar();
  invCloseNovoAtivo();
  renderInvest();
};

// ================================================================
// NAVEGAÇÃO MÊS / VISTA / FILTRO
// ================================================================
window.invChgMes = function(n){
  _invMesSel = _invAddMes(_invGetMes(), n);
  renderInvest();
};
window.invGoToday = function(){
  _invMesSel = null;
  renderInvest();
};
window.invSetVista = function(v){
  _invVistaAtual = v;
  renderInvest();
};
window.invSetAcumMes = function(qual, v){
  if(qual === 'de') _invAfDe = v || ''; else _invAfAte = v || '';
  renderInvest();
};
window.invSetAcumPer = function(p, e){
  _invAcumPer = p;
  document.querySelectorAll('.inv-af-pill').forEach(function(b){ b.classList.remove('on'); });
  if(e && e.target) e.target.classList.add('on');
  var ci = document.getElementById('invAfCustomInputs');
  if(ci) ci.classList.toggle('show', p === 'custom');
  if(p !== 'custom') renderInvest();
};

console.log('[Financeiro Pro] Investimentos v7 — redesign completo.');
})();
