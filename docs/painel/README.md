# Painel do Corretor com I.A. (fase 1)

Área interna do site da Nagamboa Imóveis em `/painel`: o corretor cola ou
envia uma conversa com o cliente e a I.A. (Claude) devolve temperatura do
lead, fatos, insights, próxima mensagem, nota pronta para o Jetimob e
lembretes detectados. Tudo fica salvo por cliente para acompanhamento da
carteira.

Funciona em três situações, sem quebrar o site público em nenhuma delas:

| Situação | O que acontece |
| --- | --- |
| Sem nenhuma variável nova (dev ou nuvem) | Modo demonstração: login com senha `demo`, dados de exemplo em memória, análise devolve um resultado fixo. |
| Com `ANTHROPIC_API_KEY` | A análise é real, feita pelo modelo configurado. |
| Com Supabase configurado | Clientes, conversas, análises e lembretes vão para o Postgres. |

## Telas

| Rota | O que mostra | Captura |
| --- | --- | --- |
| `/painel/equipe` | Painel do gestor (só papel gestor): números por corretor, funil, pontos fortes e lacunas recorrentes, alertas, todos os atendimentos e clientes, relatório da equipe pela I.A. Somente leitura. Card **Funil no Jetimob** (com o Jetimob do gestor conectado): o funil real de cada corretor (abertas, paradas, sem próxima atividade e por etapa do Funil de Venda) e de onde vêm os leads dos últimos 30 dias, com quantos viraram oportunidade; guardado por uma hora e usado também na pauta da reunião. | `capturas/13-equipe.png` |
| `/painel/login` | Usuário e senha por corretor (tabela `corretores`), cookie de sessão assinado (14 dias). Sem usuário, a senha mestra `PAINEL_SENHA` entra como gestor. | `capturas/01-login.png` |
| `/painel` | Card **Assistente do dia** no topo (ver seção abaixo). Dashboard: leads por temperatura, lembretes de hoje e atrasados, análises na semana, clientes ordenados por temperatura, últimas análises. Card **No Jetimob** (com o Jetimob conectado): leads novos ainda não resolvidos, oportunidades esquecidas no funil (paradas ou sem nenhuma atividade marcada, de todos os funis) e a agenda (hoje, atrasadas, próximas), com link para a ficha quando o cliente está no painel. O retrato fica guardado 15 minutos; o botão Atualizar força nova leitura. | `capturas/02-dashboard.png`, `08-dashboard-escuro.png` |
| `/painel/whatsapp` | Ponte com o WhatsApp: código QR, status da conexão e conversas capturadas, com botão para analisar cada uma. Somente leitura, nunca envia. Ver `whatsapp.md`. | `capturas/10-whatsapp.png`, `11-whatsapp-analise.png` |
| `/painel/analisar` | Formulário com texto colado e/ou até 10 arquivos (prints PNG e JPG, .txt do WhatsApp, .zip da exportação com mídia, .pdf, .md, .docx; 4 MB no total), mais nome, telefone, código do imóvel, tipo e data. Aceita arrastar e colar com Ctrl+V. Resultado em cards com botão copiar e "criar lembrete". | `capturas/03-analise.png`, `12-analisar-arquivos.png` |
| `/painel/clientes` e `/painel/clientes/[id]` | Lista da carteira; página do cliente com fatos consolidados, evolução da temperatura, imóveis de interesse (dados do Jetimob quando há chave), lembretes, linha do tempo e edição da ficha (nome, telefone, e-mail, tipo; o tipo editado fica fixado). Card **Jetimob** (com o Jetimob conectado em Configurações): acha a pessoa e as oportunidades abertas e, a cada clique confirmado, registra nota, cria tarefa na agenda do corretor ou muda a etapa do funil. Card **Imóveis para sugerir**: cruza o perfil levantado pela I.A. (orçamento, região, tipo de imóvel, quartos e tipo do cliente) com a carteira inteira da imobiliária, sem repetir imóveis de interesse, citados ou favoritados na oportunidade do Jetimob, explica por que cada um combina e monta a mensagem pronta para copiar. | `capturas/04-cliente.png` |
| `/painel/analises/[id]` | Uma análise salva, com a conversa original. Card **Retorno sobre o imóvel** (quando a análise cita imóveis): rascunho com interesse, objeções e próximo passo, gravado como nota na timeline do imóvel no Jetimob para quem cuida do proprietário. Card **Registrar tudo no Jetimob** (com o Jetimob conectado): monta um plano a partir da análise (cadastro do cliente se ele não existir, funil pelo tipo do cliente, etapa pelo estágio, valor máximo pelo orçamento, nota com a temperatura, tarefas dos lembretes futuros e visita ao imóvel citado), o corretor revisa e edita tudo e grava com um clique; a tela mostra o resultado de cada passo. | |
| `/painel/lembretes` | Atrasados, hoje, próximos, concluídos; criação manual. Com o Jetimob conectado, lembrete e atividade do mesmo compromisso (mesmo dia e assunto, ou mesmo dia, hora e primeiro nome do cliente) andam juntos: concluir o lembrete conclui a atividade no Jetimob, e atividade concluída no Jetimob conclui o lembrete na próxima leitura da carteira. | `capturas/05-lembretes.png` |
| `/painel/imoveis` | Imóveis do corretor logado (`getAllProperties` filtrado por `id_corretor`) com busca. | `capturas/06-imoveis.png` |
| `/painel/configuracoes` | Estado das integrações e editor do padrão de atendimento. | `capturas/07-configuracoes.png` |

Mobile: barra superior com menu; tabelas viram cartões abaixo de 860px
(`capturas/09-mobile.png`). Tema claro, escuro ou automático.

## Arquitetura

```
src/proxy.ts                         protege /painel/* e /api/painel/* (cookie assinado)
src/app/(painel)/painel/
  layout.tsx, painel.css             CSS isolado pelo prefixo .painel-shell, robots noindex
  login/page.tsx
  (app)/layout.tsx                   shell autenticado (sidebar/topbar)
  (app)/page.tsx                     dashboard
  (app)/analisar, clientes, analises, lembretes, imoveis, configuracoes
src/app/api/painel/
  login, logout                      sessão
  analisar                           POST multipart: texto ou arquivo + metadados
  lembretes, lembretes/[id]          criar e mudar status
  clientes                           listar / cadastro manual
  padrao                             ler / salvar o padrão de atendimento
  jetimob/enviar                     envio ao Jetimob (atrás de flag)
  analises/[id]/jetimob              plano (GET) e gravação (POST) do registro no Jetimob
  clientes/[id]/sugestoes            imóveis sugeridos para o cliente
  jetimob/carteira                   retrato da carteira no Jetimob (?atualizar=1 força)
  equipe/jetimob                     funil real da equipe no Jetimob (gestor)
  analises/[id]/imovel               nota de retorno na timeline do imóvel
servicos/whatsapp/                   ponte do WhatsApp (fora da Vercel, ver whatsapp.md)
src/lib/painel/
  auth.ts, sessao.ts                 senha, HMAC (Web Crypto), corretor logado
  whatsapp-token.ts                  autenticação por token das rotas da ponte
  registrar-analise.ts               fluxo compartilhado "analisar e guardar"
  transcricao.ts                     mensagens do WhatsApp viram transcrição
  db.ts                              interface PainelDb + fábrica (Supabase ou memória)
  db-supabase.ts                     PostgREST via fetch (service role, só no servidor)
  db-memoria.ts                      memória + JSON local (.painel-dados/, ignorado pelo git)
  analise.ts                         chamada à API da Anthropic, custo, modo demo
  analise-schema.ts                  JSON Schema da análise + validador/normalizador
  padrao-atendimento.ts              lê o .md ou a versão editada no banco
  extrair-texto.ts                   .txt / .md / .pdf simples, detecção de data
  extrair-conteudo.ts                vários arquivos de uma vez: texto, zip, docx, prints
  zip.ts                             leitor mínimo de .zip (exportação do WhatsApp e .docx)
  imoveis.ts                         imóveis do corretor (Jetimob ou demo)
  jetimob-escrita.ts                 camada de escrita no Jetimob (ver jetimob-api.md)
  jetimob-acoes.ts                   card Jetimob da ficha: acha pessoa e oportunidades
  jetimob-registro.ts                registrar tudo a partir da análise: plano e execução
  jetimob-contexto.ts                o que o CRM sabe do cliente (etapa, notas, atividades, favoritos) para a análise
  sugestao-imoveis.ts                imóveis da carteira que combinam com o cliente
  jetimob-carteira.ts                retrato da carteira no Jetimob e ponte lembretes x atividades
  jetimob-equipe.ts                  funil real por corretor e origens dos leads (gestor)
  jetimob-imovel.ts                  retorno do cliente como nota no imóvel
  orcamento.ts                       teto do orçamento em reais a partir de texto livre
                                     pelo MCP e registra nota, tarefa e etapa
  demo.ts, formato.ts, tipos.ts
src/painel/padrao-atendimento.md     treinamento da I.A. (v0, pontos REVISAR)
src/components/painel/*              componentes de interface
supabase/migrations/*.sql            tabelas
tests/painel/*.test.mjs              testes (node:test) do validador
scripts/qa-painel.mjs                QA de ponta a ponta com Playwright (modo demo)
```

Decisões:

- **Sem dependências novas**: Anthropic e Supabase são chamados com `fetch`,
  seguindo o padrão do site (`src/app/api/chat/route.ts`) e a regra do
  projeto. Se o painel crescer, vale avaliar `@anthropic-ai/sdk` e
  `@supabase/supabase-js`.
- **Análise com memória**: quando a conversa é de um cliente que o painel já
  conhece (mesmo telefone, mesmo nome ou chat do WhatsApp vinculado), a I.A.
  recebe o histórico junto: última avaliação, resumo, fatos levantados e as
  conversas anteriores (as mais recentes, até 40 mil caracteres). A instrução
  é avaliar o cliente como um todo, não o trecho; um pedaço curto do WhatsApp
  não rebaixa um cliente quente. O tipo (comprador, locatário, proprietário)
  é decidido pela I.A. com esse contexto, e o que o corretor fixar na ficha
  ou no formulário fica marcado como manual e nunca é sobrescrito.
- **Análise com o CRM**: com o Jetimob do corretor conectado, a análise
  também recebe o que o CRM registra do cliente: oportunidades abertas (funil,
  etapa, se está parada), as últimas notas e atividades (pendentes,
  concluídas, canceladas) e os imóveis favoritados. A I.A. aponta etapa
  atrasada no CRM, oportunidade parada e atividade vencida, não sugere de novo
  imóvel já favoritado e não recria tarefa que já está pendente. A consulta
  corre junto com o histórico do painel, tem prazo de 12 s
  (`PAINEL_JETIMOB_CONTEXTO_MS`) e, se falhar, a análise segue sem ela.
- **Prints de conversa**: imagens não viram texto no servidor. Vão para a I.A.
  como imagem, e a análise devolve, no campo `transcricao`, o diálogo que leu.
  Essa transcrição é o que fica guardado no histórico do cliente, e aparece na
  tela para o corretor conferir antes de usar o resto. Um print custa por volta
  de 1500 tokens de entrada, então uma análise com quatro prints sai um pouco
  mais cara que a de texto.
- **Limite de 4 MB** no total dos arquivos: é o teto de corpo de requisição das
  funções da Vercel. A tela avisa antes de enviar.
- **Saída estruturada**: a análise usa `output_config.format` (JSON Schema)
  da API da Anthropic, com `anthropic-version: 2026-10-21`; o resultado
  ainda passa por `validarAnalise()` (limites de nota, datas, coerência
  nível x nota). O padrão de atendimento vai no `system` com
  `cache_control` para baratear chamadas repetidas.
- **Corretor logado**: o cookie carrega `{ id, nome, email, usuario, papel,
  jetimob_id }`. O `id` é o mesmo gravado em `corretor_id` nas tabelas: para
  o gestor padrão é o id do Jetimob (Lucas = 77723); os demais têm id interno
  (1001 em diante) e ligam ao Jetimob por `jetimob_id`. Cada corretor vê só o
  que tem o seu `corretor_id`. Ver "Equipe e logins" abaixo.
- **Banco em memória** vive em `globalThis` para API e páginas compartilharem
  o mesmo estado no mesmo processo. Na Vercel o disco é somente leitura e
  cada instância é isolada: em produção use o Supabase.
- **O site público não muda**: só o `ChatWidget` ganhou um `return null`
  quando a rota começa com `/painel`.

## Variáveis de ambiente

Adicionar em `.env.local` (nunca commitar) e em Vercel > Settings >
Environment Variables (variável nova exige Redeploy).

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `PAINEL_HOST` | não | Host do painel quando ele roda fora da Vercel (ex.: `painel.nagamboaimoveis.com.br`). Com ela, o site redireciona `/painel` para lá e o host do painel leva `/` ao `/painel`. Ver `hospedagem.md`. |
| `PAINEL_SENHA` | sim em produção | Senha mestra do gestor padrão (entra sem usuário, ou com o usuário dele). Sem ela, em produção o login fica desabilitado; em dev (ou com `PAINEL_DEMO=1`) a senha `demo` entra para qualquer corretor sem senha definida. |
| `PAINEL_SESSION_SECRET` | sim em produção | Segredo do HMAC do cookie. Gere com `openssl rand -hex 32`. |
| `PAINEL_CORRETOR_ID` | não (padrão 77723) | Id do corretor logado no Jetimob. |
| `PAINEL_CORRETOR_NOME` | não (padrão Lucas) | Nome exibido no painel. |
| `PAINEL_CORRETOR_USUARIO` | não (padrão `lucas`) | Usuário do gestor padrão na tela de login. |
| `PAINEL_CORRETOR_EMAIL` | não | E-mail do corretor no Jetimob (usado como `responsible` no envio de leads). |
| `SUPABASE_URL` | não | URL do projeto Supabase (`https://xxxx.supabase.co`). |
| `SUPABASE_SERVICE_ROLE_KEY` | não | Service role key (só servidor). Sem as duas, modo memória. |
| `ANTHROPIC_API_KEY` | não | Já existe para a Lia. Sem ela a análise devolve o exemplo fixo. |
| `PAINEL_ANTHROPIC_MODEL` | não (padrão `claude-sonnet-5-5`) | Modelo da análise. Alternativas: `claude-opus-5-5` (mais caro e preciso), `claude-haiku-5-5` (barato). |
| `PAINEL_ANTHROPIC_EFFORT` | não (padrão `medium`) | Esforço de raciocínio: `low`, `medium`, `high`. |
| `PAINEL_DEMO` | não | `1` libera a senha `demo` mesmo em produção (só para preview). |
| `PAINEL_JETIMOB_ENVIO` | não | `1` ativa o botão "Enviar para o Jetimob" (usa `JETIMOB_PUBLIC_KEY`/`JETIMOB_PRIVATE_KEY`). |
| `PAINEL_WHATSAPP_TOKEN` | não | Token compartilhado com o serviço `servicos/whatsapp`. Sem ele a ponte do WhatsApp fica desligada. Ver `whatsapp.md`. |
| `WHATSAPP_PONTE_URL` | não | Domínio público do serviço na hospedagem. Com ele, os botões da tela do WhatsApp agem na hora e a saúde é em tempo real. |
| `WHATSAPP_HOSPEDAGEM_URL` | não | Link do painel da hospedagem (Railway), mostrado como atalho quando o serviço cai. |

Custo estimado por análise com Sonnet 5.5: uma conversa de WhatsApp típica
(3 a 6 mil tokens de entrada com o padrão de atendimento, 2 a 3 mil de saída)
fica entre US$ 0,03 e US$ 0,05. O valor exato é gravado em cada análise.

## Rodar local

```bash
npm install
cp docs/painel/env.exemplo .env.local   # e preencha o que tiver
npm run dev
```

Abra http://localhost:3000/painel/login. Sem `PAINEL_SENHA`, entre com `demo`.

Verificações:

```bash
npm run lint
npm run build
npm test                     # validador da análise (node:test)
node scripts/qa-painel.mjs   # fluxo das telas; servidor no ar, em modo demo
node scripts/qa-whatsapp.mjs # ponte do WhatsApp; precisa de PAINEL_WHATSAPP_TOKEN
```

Migration mais recente: `20261124120000_painel_whatsapp_por_corretor.sql`
(token e endereço da ponte por corretor).

## Aplicar as migrations no Supabase

1. Crie um projeto em https://supabase.com (ou use o existente).
2. SQL Editor > New query > cole cada arquivo de `supabase/migrations/` em
   ordem de data > Run (todos são idempotentes). Com a CLI:
   `supabase link --project-ref <ref>` e `supabase db push`.
3. Settings > API: copie a URL do projeto e a service role key para
   `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`.
4. Redeploy na Vercel. Em `/painel/configuracoes` a linha "Banco" deve
   aparecer como ativa.

As tabelas ficam com RLS ligado e sem políticas: só a service role key (no
servidor, atrás do login) enxerga os dados.

## Dados pessoais (LGPD)

Clientes, telefones, e-mails e conversas são dados pessoais. No painel:

- Só são acessíveis após login (proxy + checagem nas rotas e no layout).
- Ficam no Supabase do dono (ou em memória em demo), nunca em cache público.
- O texto da conversa é enviado à API da Anthropic só para a análise; a
  chave fica no servidor. Vale citar a finalidade na política de privacidade
  (pendência já conhecida do site).
- Rotas do painel têm `robots: noindex`.
- **Limpeza automática** (`lib/painel/limpeza.ts`, Configurações, só o
  gestor): prazo de 90, 180 ou 365 dias (começa desligada). O que passa do
  prazo tem o texto bruto da conversa trocado por um aviso e as mensagens do
  WhatsApp apagadas; fichas, análises e lembretes ficam. Roda no máximo uma
  vez por dia, puxada pelo pulso da ponte e pela tela inicial; há também o
  botão Limpar agora. Config `retencao_dias` e `limpeza_ultima`.

## Equipe e logins

Cada corretor tem usuário e senha próprios (migration
`20261106120000_painel_corretores.sql`, que já cria `lucas`, `murilo`,
`edmilson`, `marcia` e `juliana`). As senhas ficam só como hash PBKDF2
(`lib/painel/senha.ts`); ninguém vê a senha de ninguém.

- **Gestor** (papel `gestor`): em Configurações > Equipe cria corretores,
  define ou gera senha temporária, ativa/desativa, muda o papel e liga cada
  um ao corretor do Jetimob (para "Meus imóveis"). Não consegue desativar a
  própria conta nem deixar de ser gestor por ela.
- **Corretor**: vê só os próprios clientes, análises e lembretes; troca a
  própria senha em Configurações.
- **Senha mestra**: `PAINEL_SENHA` continua entrando como gestor padrão, com
  ou sem usuário. Assim ninguém fica trancado para fora, mesmo antes de
  aplicar a migration.
- **Sem senha definida** o corretor não entra em produção (a tela diz para
  pedir ao gestor). Em modo demo, qualquer um da equipe entra com `demo`.
- **Desativar** bloqueia o login em até um minuto (cache) e mantém os dados.
- **WhatsApp**: a ponte conecta um número só, o do gestor padrão. Os outros
  corretores veem um aviso na tela e seguem pela análise manual.

Primeiro acesso da equipe: o gestor entra com a senha mestra, abre
Configurações > Equipe e clica em "Definir senha" para cada um (ou deixa em
branco para gerar uma temporária), e passa a senha por um canal seguro.

## Painel do gestor (/painel/equipe)

Só quem tem papel `gestor` vê o item Equipe no menu. Tudo é somente leitura:
o gestor abre a ficha e as análises de qualquer corretor (com aviso de
visualização), mas quem edita, cria lembretes e analisa é o corretor
responsável; a API recusa qualquer escrita do gestor em dados alheios.

- **Números** (`lib/painel/equipe.ts`): por corretor e da equipe, calculados
  dos dados do painel: clientes, quentes, quentes parados (sem contato há
  mais de 3 dias), análises na semana e em 30 dias, nota média do atendimento
  (campo `qualidade_atendimento` que a I.A. já dá em cada análise), lembretes
  atrasados, última atividade, funil por estágio, pontos fortes e "faltou
  perguntar" mais repetidos, e alertas.
- **Relatório pela I.A.** (`lib/painel/relatorio-equipe.ts`): o gestor clica em
  Gerar relatório; a I.A. recebe os números e até 8 análises recentes de cada
  corretor e devolve, em JSON validado: resumo, nota da equipe, pontos fortes,
  pontos fracos, o que falta, prioridades, parecer por corretor e clientes em
  risco. Fica guardado em `config` (chave `relatorio_equipe`) até gerar outro.
  Sem `ANTHROPIC_API_KEY`, monta uma versão só com os números.
- **Filtro** `?corretor=<id>` restringe listas, pontos fortes e lacunas a um
  corretor.
- **Comparação semanal e metas**: análises e clientes novos dos últimos 7 dias
  contra os 7 anteriores, por corretor e da equipe. O gestor define metas
  semanais por corretor (análises e clientes novos) na própria tela; ficam em
  `config` (chave `metas_equipe`, `lib/painel/metas-e-modelo.ts`).
- **Reunião da semana** (`/painel/equipe/reuniao`): página para abrir ou
  imprimir na reunião, com os números da semana, metas, pauta sugerida por
  regras simples (`lib/painel/reuniao.ts`), pendências e as prioridades do
  último relatório da I.A.
- **Custo da I.A.**: custo de 30 dias por corretor na tabela. Em
  Configurações o gestor escolhe o modelo das análises do dia a dia: Padrão
  (`PAINEL_ANTHROPIC_MODEL` ou Sonnet) ou Econômico (Haiku, cerca de 20 vezes
  mais barato). Fica em `config` (chave `modelo_analise`); o relatório da
  equipe usa sempre o padrão.

## Assistente do dia (tela inicial)

`lib/painel/assistente.ts`, rota `/api/painel/assistente`, componente
`AssistenteCorretor`. Olha a carteira inteira do corretor e diz o que fazer
primeiro.

- **Base**: clientes do painel com a última análise (próximos passos,
  orçamento, objeções, imóveis, alertas), lembretes pendentes, conversas do
  WhatsApp ainda não analisadas e, com o Jetimob conectado, leads novos não
  resolvidos, oportunidades paradas ou sem próxima atividade e a agenda
  (atrasadas e de hoje). A mesma pessoa no painel e no CRM vira um item só.
- **Regras** (sem custo): cada item ganha pontos por temperatura, estágio,
  dias sem contato, lembrete vencido, mensagem nova, oportunidade parada e
  lead sem retorno. Os 35 mais relevantes vão para a I.A.; sem chave da
  Anthropic, ou se a chamada falhar, o plano sai só das regras (com aviso).
- **I.A.**: usa o modelo escolhido em Configurações e o padrão de
  atendimento. Devolve resumo, foco do dia, até 12 prioridades (urgência
  agora, hoje ou na semana, ação, motivo concreto, mensagem pronta e tarefa
  sugerida), riscos e oportunidades. A resposta é conferida: só entram
  pessoas da carteira, sem repetir, e sem travessão.
- **Atalhos por item**: abrir a ficha, copiar a mensagem, abrir o WhatsApp
  do cliente com o texto (o corretor envia do próprio aparelho), criar
  lembrete, criar a tarefa na agenda do Jetimob (vinculada à oportunidade) e
  marcar como feito.
- **Quando refaz**: guardado em `config` (chave `assistente:<id>`); refeito
  sozinho na primeira abertura do painel depois das 6h de Brasília e no botão
  Atualizar. Custo típico de centavos de dólar por plano.

## Quem é o corretor no Jetimob

`lib/painel/jetimob-usuario.ts`. A conexão do Jetimob de um corretor pode ter
sido feita com outra conta (a do administrador enxerga os leads de todos). Por
isso o painel nunca filtra por "eu" às cegas: lê `jetimob://me` e
`jetimob://usuarios`, casa o corretor do painel com um usuário do Jetimob
(mesmo e-mail; senão o único cujo nome contém todas as palavras do nome do
painel) e filtra leads, oportunidades e agenda por esse usuário. Tarefas e
oportunidades criadas pelo painel também ficam com ele. "eu" só quando a
conta conectada é a do próprio corretor. Sem par numa conta de
administrador, nada do Jetimob aparece e a tela avisa (ajuste nome ou e-mail
em Configurações > Equipe). Guardado por 12 horas em `config`
(`jetimob_usuario:<id>`) e esquecido ao reconectar.

## Padrão de atendimento

`src/painel/padrao-atendimento.md` é a v0, escrita para imobiliária de praia
(venda e temporada em Garopaba). Pontos marcados **REVISAR**: horários e
janela de resposta, uso de emoji, política de reserva e comissões, prazos de
follow-up e reaproximação, faixas de temperatura, empreendimentos
prioritários. A edição em `/painel/configuracoes` grava no banco e passa a
valer na hora; a versão definitiva deve voltar para o arquivo (versionado).

## Roadmap da fase 2

- **Automações de lembrete**: aviso por WhatsApp (API oficial) ou e-mail no
  dia, e resumo das tarefas pela manhã (Vercel Cron + tabela `lembretes`).
- **Importação em lote**: enviar um .zip de exportações do WhatsApp; fila
  de análises com Batches da Anthropic (50% mais barato).
- **Relatório semanal da carteira**: clientes que esfriaram, promessas não
  cumpridas, previsão de fechamento; gerado pela I.A. a partir das análises.
- **WhatsApp oficial**: migrar a ponte para a Cloud API com modo Coexistence,
  que mantém o mesmo número no celular e elimina o risco de bloqueio. Hoje a
  captura usa a ponte não oficial de `servicos/whatsapp` (ver `whatsapp.md`).
- **Análise automática**: hoje a conversa capturada do WhatsApp é analisada
  quando o corretor clica. O passo seguinte é analisar sozinha a cada tanto de
  mensagens novas, ou quando a conversa fica parada.
- **Jetimob**: quando a Jetimob liberar o MCP ou endpoints de escrita, ligar
  `jetimob-escrita.ts` para anotar histórico, criar tarefa e atualizar o
  funil direto no CRM (hoje só criação de lead, atrás de flag).
- **Painel do gestor, fase 2**: metas por corretor, comparação entre
  períodos, edição das fichas alheias (hoje só leitura) e relatório agendado
  por e-mail.
- **WhatsApp por corretor**: uma ponte por número, cada uma com o token do
  seu corretor.
- **Produto (ONOS)**: tenant por imobiliária, padrão de atendimento por
  tenant, cobrança por análise.
