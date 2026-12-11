# Controle Financeiro — contexto para o Claude

App financeiro pessoal em JS puro (sem build, sem framework). Roda no
GitHub Pages, guarda os dados num Gist do GitHub.

Este arquivo existe para uma sessão nova (ou outro dev) começar sabendo o
que não está óbvio no código. **Leia antes de mexer.**

---

## Como publicar

```bash
git add <arquivos> && git commit -m "..." && git push
```

O GitHub Pages republica sozinho em ~1–2 min.
URL: https://andersonamaralr9-ai.github.io/ControleFinanceiro/

**Desde 19/11/2026 o app oficial é https://financeiro-pro-ia.vercel.app**
(Vercel, mesmo repositório, `main` = produção; cada branch ganha prévia).
Lá o `nuvem.js` liga o Supabase sozinho. O GitHub Pages segue no Gist só
como caminho de volta. Ver `PLANO-MIGRACAO.md`.

**Ao editar qualquer `.js` ou `.css`, incremente o `?v=N` da tag
correspondente no `index.html`.** Sem isso o navegador serve a versão em
cache e a alteração "não aparece" — isso já custou várias idas e vindas
achando que a mudança não tinha sido aplicada.

**App instalável (PWA, nov/2026):** o `sw.js` guarda os arquivos para abrir
sem internet. Ele confia no `?v=N`: arquivo com `?v` é servido do cache até
o número mudar. Ou seja, **esquecer de subir o `?v` agora é pior**: a versão
velha fica presa no aparelho, mesmo recarregando. E **nunca reutilize um
número**, nem de um branch descartado: em nov/2026 o `app.css?v=30` de uma
prévia abandonada ficou no cache do aparelho de teste e o `v=30` seguinte,
com outro conteúdo, "não aparecia". Na dúvida, pule um número. O `index.html` vem sempre
da rede (com rede). Mudou a *lógica* do `sw.js`? Troque `VERSAO` lá dentro.
`/api/*` e Supabase nunca passam pelo cache.

Para conferir se subiu de verdade (o CDN também cacheia):

```bash
curl -s "https://andersonamaralr9-ai.github.io/ControleFinanceiro/index.html?cb=$(date +%s)" | grep -o 'app.css?v=[0-9]*'
```

---

## Convenções de arquitetura

O app teve uma fase em que cada módulo embrulhava as funções globais
(`window.nav`, `window.renderX`) guardando a anterior e chamando-a. Isso
gerou uma cadeia de até 4 níveis onde, se um módulo esquecesse de
encadear, tudo registrado depois dele morria **em silêncio**. Três bugs
reais vieram daí. Foi substituído por registro explícito.

### Não faça

```js
var _orig = window.renderAssinaturas;      // ❌
window.renderAssinaturas = function(){ _orig(); /* ... */ };

var _origNav = window.nav;                 // ❌
window.nav = function(p){ _origNav(p); /* ... */ };
```

### Faça

```js
registerPage('minhaPagina', function(){ renderMinhaPagina(); });  // nova página
onNavigate(function(pagina){ /* após cada navegação */ });
afterRender('assinaturas', function(){ /* complementa a tela */ });
```

- `registerPage` / `onNavigate` / `afterRender` estão definidos no
  `index.html`.
- Passe **função anônima que chama** a sua (`function(){ minhaFn(); }`),
  não a referência direta — assim resolve na hora da chamada e não
  depende da ordem de definição entre arquivos.
- `afterRender` roda também quando `renderX()` é chamado direto (após
  salvar/excluir), não só ao navegar. Nunca chame a função base dentro
  do complemento: ele já roda depois dela, e isso causaria recursão.

### CSS

Todo estilo de módulo fica no **`app.css`**. Não injete `<style>` via JS.

O `app.css` é carregado no `<head>`, **logo depois** do `<style>` inline
do `index.html`. Essa posição é deliberada: reproduz a precedência que os
módulos tinham quando injetavam no `head`. Um `<link>` antes do `<style>`
inverteria a cascata.

Única exceção legítima: `design-packs.js`, que monta o CSS em runtime a
partir de uma variável (os 5 packs visuais alternáveis).

---

## Armadilhas conhecidas

**Números em pt-BR.** Use sempre o `parseN` global. Fazer
`parseFloat(txt.replace(',','.'))` quebra com separador de milhar:
`"1.050,00"` vira `"1.050.00"` → `1.05`. Esse bug existiu em 6 lugares e
gravava valores mil vezes menores. Em `investimentos.js` há o helper
`_invNum()`, que usa `parseN` mas devolve `NaN` para campo vazio (as
validações locais usam `isNaN`).

**Sincronização.** `deepMergeState` (auth.js) resolve conflito por `_ts`.
Esse campo é carimbado por `_tsStamp()` dentro do `salvar()`, só nos
itens que mudaram. Se você criar um caminho novo que atribui `S` vindo da
nuvem, chame `_tsReset(S)` — senão dados remotos são tratados como edição
local no próximo salvar.

**Toda ida à nuvem é ler → mesclar → gravar, pelo `syncMerge`** (auth.js).
`salvar`, auto-sync, "Sincronizar Agora", login e a volta ao app (evento
`visibilitychange`, porque o iOS congela o `setInterval` em segundo plano)
passam todos por ele. Nunca grave `S` no Gist sem ler antes: até out/2026 o
`salvar` só gravava, e o desktop com estado velho apagou da nuvem os
lançamentos que o celular tinha feito no fim de semana, mostrando "Sync" nos
dois. Falha de leitura tem que virar erro visível (`readUserGistStrict`
lança), nunca "nuvem vazia": tratar como vazia levava a gravar o local por
cima, e no `ensureAuthFile` regravava `auth_users.json` sem usuários. No
login, falha de leitura mostra o motivo (e o campo de token, se for 401/403)
— não "senha incorreta", que fez o usuário achar que tinha errado a senha. O
histórico de versões do Gist (`/gists/<id>/commits`) guarda cada gravação e
foi o que permitiu reconstruir a sequência.

**Token do GitHub — onde fica.** Três lugares, cada um com um papel:
`finApp_gist_token_enc` (localStorage) é o token cifrado com chave derivada
da senha (PBKDF2), aberto no login; a chave derivada fica no
`sessionStorage` enquanto a aba vive; e, com **"Manter conectado"**, uma
cópia cifrada com chave AES **não exportável** no IndexedDB (`finApp` →
`kv` → `deviceToken`), apagada no "Sair". Use sempre `_recuperarToken()`
para obter o token e `_guardarTokenNovo()` quando o usuário digitar outro.
Até nov/2026 a terceira não existia: fechar o navegador apagava a chave da
sessão, mas a sessão de 90 dias continuava válida — o app abria sem pedir
senha, **sem token e offline**, e nenhuma alteração subia (o usuário via o
campo de token na tela de Backup e "desmarcar pagamento" não sincronizava).
O token digitado no Backup também ia para uma chave `_sess` que nada lia.

**Mapas fora das coleções (ex.: `checkPagamentos`) não podem "apagar para
desfazer".** O merge junta os dois lados; uma chave apagada num aparelho
volta do outro. Até nov/2026 desmarcar um pagamento fazia `delete` e ele
reaparecia marcado ao recarregar. Hoje desmarcar grava `false` e cada item
tem horário em `checkPagamentosTs[mes][chave]`; no `deepMergeState` vence
o mais recente. Grave sempre pelo `marcar()` de `checkpagamentos.js`.

`planejamento`, `cats` e `config` têm o mesmo cuidado de forma automática
(`_MAPAS` em auth.js): o `salvar()` compara com o retrato anterior e carimba
em `S._mapTs[mapa][chave]` cada chave alterada **ou removida**; o merge fica
com a mais recente. Nenhuma tela precisa fazer nada — mas mapa novo que
sincroniza tem que entrar em `_MAPAS`.

**Histórico de contratos/assinaturas é normalizado** (`normalizarHistoricos`,
no `ensureArrays` e no `salvar`): ordem de mês estável, sem apagar entrada, e
`.valor` = último ajuste. Ajuste retroativo empilhado no fim do array fazia
"o último que casa" valer para os meses seguintes.

**Avisos: `toast(msg, tipo, {acao, onAcao})`** (index.html). Até nov/2026 a
função não existia e vários módulos a chamavam. Para ação em massa ou
exclusão, prefira agir e oferecer Desfazer a usar `confirm()`.

**html2pdf e xlsx carregam sob demanda** (`carregarLib`/`precisaLib` no
index.html), ao entrar em Extrato, Balancete ou Relatórios. Função nova que
exporta começa com `if(precisaLib('xlsx', minhaFn)) return;`.

**Mobile.** `env(safe-area-inset-bottom)` só funciona porque o
`index.html` tem `viewport-fit=cover` na tag de viewport. Sem isso,
resolve sempre para 0.

**Verifique no navegador.** Ler o código não basta: vários bugs aqui só
apareceram medindo o DOM real (aba que não trocava, lista duplicada no
mobile, filtro vazio). Abra o `index.html`, esconda o overlay de login
(`document.getElementById('authOverlay').style.display='none'`), torne
`.main`/`#sidebar` visíveis, popule `S` e teste.

---

## Mapa dos arquivos

`index.html` — shell, CSS base, funções base de render, registro de
páginas, estado global `S`, `parseN`, `allEntries`, `faturaCC`.

`app.css` — estilos consolidados de todos os módulos, na ordem de
carregamento dos scripts.

Módulos, na ordem em que carregam (a ordem importa):

| Arquivo | Papel |
|---|---|
| `nuvem.js` | Login e sync com o Supabase (migração em curso, ver `PLANO-MIGRACAO.md`). Desligado por padrão; liga com `?nuvem=supabase` ou em `*.vercel.app`. Carrega **antes** do `auth.js`, que para depois dos helpers quando ele está ligado |
| `auth.js` | Login, multiusuário, sync com Gist, token cifrado (AES-GCM/PBKDF2), merge com tombstones, carimbo `_ts` |
| `mobile-cards.js` | Listas no mobile. Lançamentos (nov/2026): agrupados por dia com total diário, mesmos filtros/ordem da tabela, toque no manual abre a edição (que tem Excluir), filtros recolhidos no botão "Filtros" (#lfToggle, CSS no fim do app.css). No celular o botão "Novo lançamento" fica oculto (o + da barra já faz isso). Extrato continua em card. No computador (09/12/2026) a tabela `#tbLancs` também ganha cabeçalho de dia com total (`agruparTabela`, só insere linhas `tr.lt-dia`; depende de a tabela sair na mesma ordem de `entradasFiltradas`, e não mexe se a contagem não bater) |
| `lanc-rapido.js` | Novo lançamento rápido (nov/2026), só no #modalNovoLanc (HTML no index.html): Despesa/Receita em botões (o select #lTipo segue oculto, o addLanc lê dele), valor em destaque com foco ao abrir, 6 categorias mais usadas do tipo (últimos 120 dias) em chips, descrição já usada sugere e marca a categoria da última vez, Hoje/Ontem, validação no campo em vez de alert e toast com Desfazer. Envolve abrirNovoLanc e addLanc (por cima do wrapper do mobile-global-fix.js). Atenção: `S` é `let`, use `typeof S`, não `window.S`. **Previsão de categoria** (`preverCategoria(desc,tipo)`): pontua as categorias pelos lançamentos + compras de cartão antigos (descrição igual pesa 10; palavras em comum, sem acento/stopwords e por prefixo enquanto digita, pesam pela fração coberta; últimos 180 dias ×1,5); sem histórico, usa um dicionário pequeno (almoço→Alimentação etc.). Marca a categoria sozinha só até o usuário escolher uma (`catManual`); a correção dele vira histórico. Dica "Sugerida pelo histórico" em #lrPalpite. lanc-rapido.js v=3 e v=4 queimados (v=3 ficou em cache com caracteres de controle) |
| `desfazer.js` | Carregado POR ÚLTIMO. Exclusões sem a janela "Excluir?": embrulha delLanc, delCont, delCartao, delCompra, delSub, delInvest, delCat, invDelRent, invDelMovById, invExcluirAtivo, _histExcluir, delPatrimonio (responde sim ao confirm só durante a chamada, vê o que entrou em S.lixeira e o toast Desfazer chama lixeiraRestaurar). encCont tem Desfazer próprio (limpa encerradoEm). Continuam perguntando, de propósito: limpar dados, excluir definitivo/esvaziar Lixeira, sair, recarregar da nuvem, perguntas de aporte/rentabilidade. Nova função de exclusão: chame paraLixeira e ponha o nome em ALVOS |
| Assistente aos poucos (nov/2026) | `ia.js` manda `stream:true`; `api/chat.js` (só Claude) responde NDJSON: linhas {t:"texto",v}, {t:"fim",provedor,uso,cortado,recusa} ou {t:"erro",erro}. Erro antes do 1º pedaço volta como JSON com status, igual ao modo antigo; Gemini continua JSON. No app, `lerAosPoucos` redesenha só o último balão (timer de 60 ms, não rAF: rAF para com a aba escondida). Queda no meio guarda o que chegou com "(resposta interrompida)". ia.js v=9 a 13 queimados. O envio passa por `paraEnviar()`: últimas 30 mensagens **começando numa pergunta** (o servidor recusa com "Conversa inválida" se começar numa resposta, o que acontecia a partir de 15 trocas) |
| `antecipacao.js` | Antecipação de parcelas do cartão |
| `melhorias.js` | Modal de histórico (contratos/assinaturas) com editar/excluir, filtros, Extrato Categorizado |
| `checkpagamentos.js` | Tela Check de Pagamentos |
| `investimentos.js` | Tela de Investimentos (v7). Botão **Transferir** (nov/2026): resgate na origem + aporte no destino com o mesmo `transfId`, **sem lançamento** (o dinheiro não passa pela conta) |
| `investimentos-integra.js` | Integração investimentos ↔ lançamentos: aporte vira despesa e resgate vira receita, categoria "Investimento", e **contam no saldo do mês** — é como o usuário enxerga o dinheiro. Em 23/11/2026 tentei tratá-los como transferência (fora dos totais) e mover imóveis para "Imóveis"; ele achou confuso e pediu para voltar. **Não sugerir de novo.** A volta das categorias roda uma vez (`S.config.migImoveis` 1→2). **Em 30/11/2026 o próprio usuário pediu a categoria "Imóveis"** só para os gastos dos imóveis (financiamento, condomínios, SPU, desconto de aluguel), feita direto no banco; aportes e resgates continuam em "Investimento" e contando no mês. O `voltarImoveis` só age com `migImoveis === 1` (hoje é 2), então não desfaz isso |
| `rent-saldo.js` | Lançar rentabilidade por valor ou por saldo |
| `compras-filtro.js` | Tela de Compras do cartão (filtra pela fatura do mês) |
| `planejamento.js` | Tela **Planejar** (v2, nov/2026): limites por categoria (`S.planejamento[mes][cat]`), "Sugerir pela média" dos 3 meses anteriores, copiar do mês anterior, gastos sem limite e **metas** (`S.config.metas`, array trocado inteiro a cada mudança para o carimbo do mapa `config` pegar). Edição em janela própria (`#modalPj`), sem `prompt()`. Esconde o formulário e a tabela antigos do `index.html`. **Fixo × variável** (30/11/2026): `gastosDoMes`/`planGastosDoMes` devolvem só o gasto **variável** (sem contrato nem assinatura; parcelas do cartão contam). Limite, alertas (`alertas.js`), sugestão pela média e o retrato do Assistente (`ia.js`) comparam só essa parte. Todo contrato/assinatura aparece na seção "Gastos fixos" (`fixosDoMes`), item a item; categoria com limite mostra "+ R$ X fixo fora do limite" e gasto esporádico em categoria fixa aparece em "Gastos sem limite" como "fora dos fixos". Limites antigos (até nov/2026) foram definidos com o fixo dentro, por isso parecem folgados no comparativo. **Previsão de saldo** no quadro do mês: "Saldo do mês hoje" (receitas − despesas do `allEntries`) e "Se gastar o planejado" (tira também o que falta de cada limite, `max(lim − gasto, 0)`), com a frase "dá para incluir" / "corte R$ X" |
| `patrimonio.js` | Patrimônio |
| `cartoes-fix.js` | Tela de Cartões |
| `design-packs.js` | 5 packs visuais alternáveis (CSS dinâmico) |
| `resumo-enhanced.js` | Dashboard (Resumo) |
| `mobile-global-fix.js` | Ajustes responsivos e anti-zoom |
| `assinaturas-enhanced.js` | Assinaturas |
| `contratos-enhanced.js` | Contratos |
| `relatorios.js` | 10 relatórios + exportação Excel |
| `lixeira.js` | Lixeira: itens excluídos restauráveis por 30 dias |
| `icones.js` | Vocabulário de ícones SVG (`iconeSVG`) |
| `ia-lancar.js` | Aba "Lançar por foto ou texto" do Assistente: `api/extrair.js` propõe os itens (não grava), o usuário revisa e o app grava no formato do `addLanc`/`addCompra` via `salvar()`. Carrega **antes** do `ia.js`, que chama `iaMontarLancar`. Um atalho do iPhone (app Atalhos) para mandar fotos de outros apps foi feito e **descartado pelo usuário** em 23/11/2026 (complexo demais de montar; ele prefere escolher a foto no próprio app). Não sugerir de novo |
| `ia.js` | Tela Assistente (só com a nuvem ligada), estilo mensageiro: campo fixo acima da barra inferior, conversa guardada no `localStorage` (`finApp_iaConversa`). **A IA não acessa banco nem telas**: vê só o retrato em texto montado aqui a cada pergunta (`iaMontarRetrato()`), com avisos, situação do mês (pago/a pagar pelo Check, mesma chave `origem\|desc\|valor`), faturas por cartão, contratos, assinaturas, planejamento, metas e lançamentos com status (detalhe de mês−2 a mês+3; antes disso só totais). Pergunta nova que ela "não enxerga" = falta seção no retrato. Chama `api/chat.js` (Claude Haiku 5.5; Gemini alternativo); créditos em uma linha via `api/saldo.js`. `api/_ia.js` tem a tabela de preços |
| `barra-inferior.js` | Só no celular (≤ 768 px): barra Início · Lançamentos · **+** · Assistente · Mais. O "+" abre folha com foto/texto (aba Lançar do Assistente, via `iaAbrirLancar`), lançamento manual (`abrirNovoLanc`) e compra no cartão. Esconde a `.auth-ubar` no celular e põe conta + Sair no fim do menu lateral. Página nova que mereça aba na barra entra no array `ABAS` |
| `menu.js` | Organiza o menu lateral em Início · Movimentos · Planejar · Patrimônio · Relatórios · Sistema (nov/2026), por id dos links, inclusive os criados por módulos depois do carregamento. **Página nova: ponha o id do link em `AREAS`**; se esquecer, ela aparece em "Outros" |
| `extratos-abas.js` | (30/11/2026) Extrato, Extrato por categoria (`melhorias.js`) e Balancete continuam páginas separadas, mas o menu mostra só "Extratos" (os outros dois links ficam ocultos) e as três ganham a mesma barra de abas no topo, via `onNavigate` |
| `ritmo.js` | (11/12/2026) Tela **Ritmo do mês** (menu Planejar, `nav-ritmo`; carrega depois do `alertas.js`): gasto variável acumulado dia a dia × média dos 3 meses anteriores × um outro mês à escolha (`outroMes`, padrão o anterior; volta ao padrão ao trocar o mês aberto), em SVG com valores ao passar o mouse/tocar (`interagir`: retângulo `.rt-alvo` com pointer events, guia e caixa `.rt-tip` dentro do cartão); projeção = gasto até hoje + dias restantes × **dia típico** (mediana do gasto por dia nos 3 meses da média, dias sem gasto contam 0); "ritmo linear" e "resto como a média" ficam só como referência porque exageravam com viagem no começo do mês e meses atípicos na média (dez/2026: ~R$ 11,8 mil × ~R$ 8,3 mil); quadro "Despesas do mês no app" decompõe o total do `allEntries` em fixos + parcelas antigas + aportes + este gráfico; saldo projetado = receitas − (despesas do `allEntries` − variável lançado) − variável projetado, sempre com Caju; e diferença por categoria. **O que entra no gráfico (pedido do usuário, 12/12/2026):** lançamentos de despesa sem `origemInvest` + **todas** as parcelas de cartão que caem no mês (antecipação respeitada via `_getAntecipacaoDestino`, no dia da compra) + assinaturas (dia 15, do `allEntries`); contratos no dia do vencimento. **Tipos escolhidos na tela** ("O que entra": Lançamentos, Cartão, Assinaturas, Contratos, Caju; `finApp_ritmoTipos`, contratos desligado por padrão). **Comparações** (até 4, `finApp_ritmoComps`, padrão `media:3` + `rel:1`): `media:3|6|12`, `rel:1` (mês anterior), `rel:12` (ano passado), `mes:AAAA-MM`; cada uma tem cor + traço próprios (`ESTILOS`), aparece no texto, no gráfico, nos valores do dia e como coluna na tabela por categoria (diferença contra a 1ª). A média de 3 meses interna (`r.baseAcc`) segue sendo a do cartão do Resumo e do dia típico, independente das comparações. Aportes nunca. Cada item tem `tipo` livre (lançamento, compra feita no mês) ou agendado (parcela antiga/antecipada, assinatura, contrato): o dia típico usa só o livre e a projeção soma o agendado que ainda vem no mês pelo valor real. Filtro "Incluir Caju" muda só gráfico/comparação; o saldo projetado não muda com os filtros. Cartão no Resumo (`#ritmoCard`, antes de `#resumoCards`), atualizado por `onNavigate` + MutationObserver como o `alertas.js` (o Resumo **não** roda `afterRender('resumo')`) |
| `alertas.js` | Avisos do **mês atual** no topo do Resumo e número no Início (barra e menu): orçamento ≥ 80%/estourado (agrupado quando passa de 2 categorias), contrato ou fatura vencendo em até 5 dias ou atrasado sem marca no Check (mesma chave `origem\|desc\|valor` do `checkpagamentos.js`), mês no vermelho e meta vencida. Dispensados ficam no `localStorage` do aparelho e voltam se o aviso piorar |
| `a11y.js` | Acessibilidade genérica após cada render |
| `theme-persist.js` | Persistência do tema |

`investimentos-enhanced.js` é um stub vazio (funcionalidade migrou para
`investimentos.js`).

---

## Modelo de dados

Estado global `S`, persistido em `localStorage` e sincronizado com o Gist.

Coleções: `lancamentos`, `cartoes`, `comprasCartao`, `assinaturas`,
`contratos`, `investimentos`, `caixa`, `patrimonios`; mais
`planejamento`, `cats`, `config`, `checkPagamentos`, `_deletedIds`.

**Fim de contrato tem dois campos**, e todo cálculo por mês respeita os
dois (vale até o mês, inclusive): `encerradoEm` (botão Encerrar, grava o mês
atual) e `dataFim` ("Data de fim" no Editar, mês escolhido). Até 30/11/2026
só os relatórios olhavam `dataFim`; `allEntries` (index.html e a cópia do
antecipacao.js) e o patrimonio.js ignoravam, e o Curso de Inglês com fim em
dez/2026 continuava em jan e fev. Filtro novo de contrato por mês: cheque os
dois.

**Valores recorrentes usam vigência.** Contratos e assinaturas têm
`historico: [{de:'YYYY-MM', valor:N}]`. O valor de um mês é o do ajuste
mais recente com `de <= mes` — use `valorVigenteMes(item, mes)`. Não
sobrescreva `.valor` sem registrar no histórico, senão o passado muda
junto.

**Investimentos** são calculados mês a mês: saldo inicial (tudo antes do
mês) → aportes/resgates/rentabilidade do mês → fechamento.

**Rentabilidade acumulada** (`_invCalcRentAcum`, corrigida em 30/11/2026):
R$ = soma dos rendimentos do período; % = juros compostos mês a mês, com a
taxa do mês = rendimento / (saldo inicial + metade do aporte líquido do mês)
(Dietz modificado). Até então o % era rendimento total ÷ saldo inicial do
ativo, o que inflava quem recebe aportes (FGTS SiDi 12,1% em vez de 2,5%) e
encolhia quem tem resgates. O período "Personalizado" também nunca
funcionou: o `renderInvest` recria os campos antes de calcular; os meses
agora ficam em `_invAfDe`/`_invAfAte`. investimentos.js v=16 a v=19 queimados.

**Comparação com o CDI** (`_invVsCdi`, 30/11/2026): CDI mensal da série 4391
do Banco Central (`api.bcb.gov.br`, CORS aberto, sem dado do usuário),
cache de 12 h em `localStorage` (`finApp_cdiMensal`). Compara o % composto
do ativo com o CDI composto nos mesmos meses, até o último mês **fechado**
com rentabilidade lançada (o mês corrente do BCB vem parcial). Cada ativo
tem `cdiBase`: `bruto` (padrão), `liquido` (rentabilidade lançada já sem IR,
como FGTS e cofrinhos: o CDI perde o IR regressivo pelo tempo desde
`inv.data`) ou `nao`. Escolha no "Editar ativo"; aparece como "% do CDI" na
lista e numa linha abaixo dos indicadores no detalhe.

**Painel do ativo por mês** (30/11/2026): sem as abas Rentabilidade /
Movimentações. No topo do corpo: navegação de mês, aviso "Falta lançar"
(`_invMesesSemRent`: meses do início até o atual sem rendimento e com
saldo) e um bloco com rendimento (valor ou saldo no fim do mês; lançar de
novo substitui) + aporte/resgate do mês. Embaixo, extrato mês a mês
(`_invLinhasMes`: saldo inicial, mov., rendimento, % do mês, saldo final)
agrupado por ano, só o ano do mês aberto expandido (`_invExtAberto`);
tocar numa linha abre o mês (`invIrMes`). Salvar rendimento pula para o
próximo mês sem rendimento. Os ids `invFiR*`/`invFiM*` continuam: o
`investimentos-integra.js` lê `invFiM*` ao gerar o lançamento do aporte.
investimentos.js v=21 queimado; app.css v=51 e v=53 queimados.

---

## Pendências conhecidas

- **Senhas com SHA-256 sem salt** (`auth.js`). Vulnerável a rainbow table
  se o Gist vazar. Corrigir exige migrar os hashes existentes.
- ~~Confirmar que o Gist está como *secret*~~ — confirmado em out/2026
  (`public: false` na API). Atenção: *secret* só tira da listagem; quem tiver
  o ID lê o conteúdo sem token, e o ID está no `auth.js` público.
- **Dados possivelmente errados no passado**: valores lançados com
  separador de milhar antes da correção do `parseN` foram gravados
  menores. Não há correção retroativa; vale revisar Investimentos.
- **Tamanho:** ~880 KB sem compressão, mas a Vercel entrega em brotli: **~240 KB
  baixados** no total (medido em 30/11/2026), e depois do 1º acesso o `sw.js`
  abre tudo do cache. Juntar/minificar economizaria ~80 KB só no 1º acesso e
  criaria um passo de build que o projeto não tem. Decidido não fazer.
- **Notificações push: não fazer** (decisão do usuário em 30/11/2026). No
  iPhone exige app instalado na tela inicial e chaves VAPID na Vercel, e cada
  pessoa que usar o app teria de passar por isso. Não sugerir de novo.
- **Visual único: não fazer** (decisão do usuário em 30/11/2026). Ele troca
  de visual de propósito para ter "cara nova"; os 5 packs do
  `design-packs.js` ficam. Não sugerir de novo.
- **Sem importação de OFX/CSV** — decisão do usuário: ele lança conforme
  gasta, para ter noção do limite em tempo real. Não sugerir de novo.
- **Ler o Wallet do iPhone não é possível** (avaliado em set/2026). Três
  motivos, do mais decisivo ao menos: (1) isto é uma página web estática —
  não existe permissão de navegador para acessar o Wallet; (2) mesmo em app
  nativo a Apple não expõe compras do Apple Pay, o PassKit só *adiciona*
  cartões; (3) o FinanceKit (iOS 17.4+) lê transações, mas só de Apple Card,
  Apple Cash e poupança da Apple, em app nativo e com autorização caso a
  caso — e **Apple Card não existe no Brasil**. O que está no Wallet aqui são
  tokens dos cartões dos bancos, cujas transações ficam no banco.
  Conciliar por extrato exportado seria viável, mas esbarra na decisão
  acima; só retomar se o usuário pedir.

---

## Preferências do usuário

- Responde em português.
- Quer que mudanças sejam **verificadas no navegador** antes de "está
  pronto" — já houve casos de eu afirmar que estava feito e não estar.
- Prefere entender a causa raiz, não remendo. Diga quando a sugestão
  anterior estava errada.
- O visual aprovado é o "Neobanco": fundo `#14151d`, acento roxo
  `#8b5cf6`, número principal do card em neutro (branco), cor só no ponto
  do rótulo e nos valores de status.
  Desde out/2026 o **hero do Resumo segue essa mesma regra**: era a única
  peça que a violava (lâmina de gradiente roxo com o número dentro, o que
  ficava semanticamente errado quando o saldo era negativo). Virou
  superfície como os demais cartões, com ponto roxo no rótulo; o saldo fica
  branco e só recebe cor quando negativo, que é um valor de status.

---

## Sistema visual (revisão de out/2026)

Antes disso o visual era um acúmulo de valores soltos. O que ficou fixo:

- **Raio**: três degraus, `--rad-sm` / `--rad-md` / `--rad-lg` (controle /
  cartão / superfície grande). Eram 16 valores literais em 145
  declarações. Cada visual redefine os três — o arredondamento é parte da
  identidade do tema. Não introduza `border-radius` literal.
- **Números**: todo valor monetário usa figuras tabulares (regra no topo do
  bloco de tokens em `app.css`). Sem isso coluna de valor não alinha.
- **Ícones**: `icones.js` tem o vocabulário, em SVG de traço com
  `currentColor`. Use `iconeSVG('<chave>')` em vez de emoji ou glifo
  Unicode — e nunca pinte o ícone separado do texto: ele herda a cor do
  elemento, que é o que mantém o contraste correto em qualquer visual.
- **Gráfico**: com duas séries a legenda é obrigatória, e o rótulo usa cor
  de texto, nunca a cor da série. Antes de trocar cor de série, rode o
  validador de paleta da skill `dataviz` — foi ele que pegou o par do
  Noturno em ΔE 3,9 (deuteranopia) e 14,9 na visão normal.

### Acessibilidade (out/2026)

O app era praticamente inutilizável sem mouse: 5 elementos alcançáveis por
Tab na tela inteira e nenhum dos 17 itens do menu. O `a11y.js` faz uma
passada no DOM após cada render e resolve isso de forma genérica:

- Qualquer `[onclick]` que não seja botão/link nativo recebe `tabindex`,
  `role` e passa a responder a Enter e Espaço. **Não adicione `tabindex` à
  mão** — basta o `onclick` que o módulo cobre, inclusive em tela nova.
- `.form-group` com um rótulo e um controle ganha o par `for`/`id`.
- Botão só de ícone recebe nome acessível deduzido do handler
  (`delX` → Excluir, `editX` → Editar).

`openM`/`closeM` no `index.html` cuidam do modal: foco entra ao abrir, Esc
fecha, Enter confirma, e o foco volta a quem abriu. São o ponto único por
onde todo modal passa — não reimplemente isso por módulo.

Foco visível usa `:focus-visible` em `app.css`; **não remova o outline sem
pôr outra coisa no lugar**, que foi como ele sumiu antes.

**Ao auditar contraste, recarregue a página por visual.** Trocar de tema em
laço lê valores no meio da transição de 0,3s e produz falso positivo — isso
me enganou três vezes.
