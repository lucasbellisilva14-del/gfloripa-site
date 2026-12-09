@AGENTS.md

# Nagamboa Imóveis — contexto do projeto

Site da Nagamboa Imóveis (Garopaba / Praia da Gamboa, SC), em produção em
https://www.nagamboaimoveis.com.br (Vercel, deploy automático da branch main).
Objetivo: autoridade da marca e tráfego pago no Google Ads.

## Regras do dono (obrigatórias)

- NUNCA usar travessão (—) ou meia-risca (–) em textos do site, titles,
  descriptions ou nas respostas da assistente Lia. Pontuação natural.
- Identidade visual: navy #0A1430 (fundos #0B1738/#10204A), dourado #E8B23A,
  fontes Marcellus (títulos) e Jost (texto). Estilos inline nos componentes;
  utilitárias e media queries em src/app/globals.css (breakpoint mobile 860px).
- Localização de imóvel no mapa é sempre aproximada (pino + raio); nunca
  mostrar endereço exato nem rota. O corretor envia a localização na negociação.
- Commits em português, claros. Sem dependências novas sem motivo forte.

## Arquitetura

- Next.js 16 (App Router) + Tailwind 4. Imagens com unoptimized: true (a cota
  do otimizador da Vercel estourava, HTTP 402); fotos vêm do CDN da Jetimob.
- Dados: API Jetimob webservice via src/lib/jetimob.ts (lista com cache de 10
  min via unstable_cache + memória; detalhe usa ?v=6 que embrulha em {data}).
- /imoveis filtra no NAVEGADOR (src/components/ImoveisBrowser.tsx) para
  fluidez; o servidor só entrega a lista enxuta. URL sincronizada com
  history.replaceState.
- Assistente "Lia" (src/app/api/chat/route.ts + ChatWidget): Claude Haiku com
  streaming NDJSON, ferramentas de busca e registro de lead no CRM Jetimob
  (corretor responsável + origem).
- Rastreamento pelo Google Tag Manager, contêiner GTM-TFSJCXG (conta
  NaGamboa Imóveis), mantido por marfelipeac@gmail.com, que cuida do Google
  Ads. O site não carrega gtag direto: src/lib/gtag.ts só faz dataLayer.push.
  Lead (formulário do imóvel e Laís) envia o evento
  nagamboa_lead_submit_success, que dispara a conversão "Formulário enviado"
  (Ads 18509417111, rótulo NFcrCJWq6b4dEJeV_flE). Outros eventos:
  captacao_enviada, alerta_criado, whatsapp_aberto, imovel_compartilhado,
  favorito_adicionado, simulador_lais. GA4 se configura no GTM, não
  no código; nunca reintroduzir gtag direto (contaria em dobro).
- Pixel da Meta 894762695348374 instalado DIRETO no código (layout.tsx), por
  pedido do dono; não adicionar também no GTM (contaria em dobro). Eventos:
  PageView automático, Lead (formulário e Laís, com content_ids do imóvel;
  captação de proprietário com content_category captacao_proprietario),
  Contact (WhatsApp), Subscribe (alerta), AddToWishlist (favorito).
- Empreendimentos: condomínios da Jetimob; unidades casadas por vínculo do
  painel + heurística por nome/bairro. Carro-chefe fixado: Loteamento Mares de
  Garopaba (id_condominio 386780).
- Destaques da home ranqueiam: exclusividade > terrenos > Mares > Gamboa.
- Selo ★ EXCLUSIVO automático via campo exclusividade do painel.

## Painel do Corretor com I.A. (/painel)

- Área interna separada do site: src/app/(painel)/painel, src/app/api/painel,
  src/lib/painel, src/components/painel. Protegida por src/proxy.ts (cookie
  assinado). Em produção o painel roda no Railway, em
  painel.nagamboaimoveis.com.br (variável PAINEL_HOST faz o site redirecionar
  /painel para lá); o site segue na Vercel Hobby. Ver docs/painel/hospedagem.md. Login por usuário e senha (tabela corretores, hash PBKDF2,
  papéis gestor/corretor, Equipe em Configurações); PAINEL_SENHA segue como
  senha mestra do gestor padrão. Painel do gestor em /painel/equipe (somente
  leitura: números por corretor, funil, relatório da equipe pela I.A.).
  Documentação completa em docs/painel/README.md;
  padrão de atendimento que treina a I.A. em src/painel/padrao-atendimento.md.
- Sem PAINEL_SENHA, SUPABASE_* e ANTHROPIC_API_KEY roda em modo demo (senha
  "demo", dados de exemplo, análise fixa). Nunca pode quebrar o site público.
- A análise aceita texto colado e até 10 arquivos juntos: prints (lidos pela
  visão do Claude, que devolve a transcrição no campo transcricao), .txt do
  WhatsApp, .zip da exportação, .pdf, .md e .docx. Limite de 4 MB no total,
  que é o teto de corpo das funções da Vercel.
- Ponte do WhatsApp em servicos/whatsapp (Baileys, somente leitura, roda fora
  da Vercel porque precisa de socket aberto). Repassa mensagens ao painel por
  token (PAINEL_WHATSAPP_TOKEN). Nunca envia mensagem: é o que mais provoca
  bloqueio de número. A sessão do WhatsApp fica em disco no serviço (Volume
  do Railway), NUNCA no painel: reenviá-la à Vercel estourou o Fast Origin
  Transfer da conta em 11/2026. Ver docs/painel/whatsapp.md.
- Um WhatsApp por corretor: cada um tem token próprio (corretores.whatsapp_token,
  gerado em Configurações > Equipe) e roda a própria instância da ponte;
  PAINEL_WHATSAPP_TOKEN segue valendo para o gestor padrão.
- A tela do WhatsApp comanda o serviço (reconectar, parear de novo, pulso):
  direto se o corretor tiver whatsapp_ponte_url (ou WHATSAPP_PONTE_URL para o
  padrão), senão por fila que o serviço consulta a cada 30 s. O serviço manda pulso a cada 60 s com diagnóstico e
  versão; a tela acusa quando ele some. No deploy, a instância substituída
  encerra em vez de reconectar (duas disputariam a sessão).
- Testes: npm test (validador, filtros e situação), node scripts/qa-painel.mjs
  (telas, Playwright), node scripts/qa-whatsapp.mjs (rotas da ponte) e
  node scripts/qa-ponte.mjs (o serviço real contra o painel), servidor no ar.

## Variáveis de ambiente (.env.local, NUNCA commitar)

- JETIMOB_API_URL=https://api.jetimob.com/webservice
- JETIMOB_API_KEY= (painel Jetimob → Integrações → Chaves API → Webservice)
- JETIMOB_PUBLIC_KEY= / JETIMOB_PRIVATE_KEY= (mesma tela, Pública e Privada;
  usadas pelo registro de leads)
- JETIMOB_LEAD_ORIGEM_ID=1597360 (origem oficial do CRM)
- ANTHROPIC_API_KEY= (console.anthropic.com; alimenta a Lia)
- NEXT_PUBLIC_GTM_ID= (opcional; padrão GTM-TFSJCXG)
- NEXT_PUBLIC_GOOGLE_RATING= / NEXT_PUBLIC_GOOGLE_REVIEWS_COUNT= /
  NEXT_PUBLIC_GOOGLE_PROFILE_URL= (opcionais; nota, ex. 4.9, total de
  avaliações e link https do Perfil da Empresa no Google. Copiar do perfil
  real, nunca inventar. Só com as três o bloco GoogleReviews aparece na home
  e no Sobre)
- Painel: PAINEL_SENHA, PAINEL_SESSION_SECRET, SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY, PAINEL_ANTHROPIC_MODEL (opcionais; ver
  docs/painel/README.md)

As mesmas variáveis existem na Vercel (Settings → Environment Variables);
variável nova lá exige Redeploy.

## Comandos e verificação

- Dev: npm run dev (porta 3000)
- QA mobile (obrigatório após mexer em layout): suba o dev e rode
  `node scripts/qa-mobile.mjs` (50 testes em viewport de iPhone com Playwright;
  aceita URL de produção como argumento). Meta: 50/50.
- Build e lint precisam passar antes de push: npm run build / npm run lint.

## Pendências conhecidas (2026-10-28)

- Publicar o contêiner GTM-TFSJCXG (alterações pendentes) e criar o GA4 da
  Nagamboa dentro do GTM.
- Política de privacidade LGPD (falta CNPJ/razão social do dono).
- Landing pages por região para campanhas.
- CRECI da corretora Marcia está vazio no painel Jetimob (o site oculta o
  rótulo nesse caso).
