# Ponte do WhatsApp (somente leitura)

Liga o seu WhatsApp ao Painel do Corretor. As conversas entram sozinhas no
painel, a I.A. analisa quando você pedir, e cada contato vira uma ficha de
cliente com temperatura, fatos e lembretes.

**O painel nunca envia mensagem.** Você continua respondendo pelo WhatsApp
de sempre, no celular ou no WhatsApp Web. Isso é uma decisão de projeto, não
uma limitação técnica, e está explicada na seção de risco abaixo.

## Como funciona

```
WhatsApp  ──QR──▶  servicos/whatsapp   ──HTTP (token)──▶  /api/painel/whatsapp/*
 (celular)         (Railway, sempre on)                   (Vercel)  ──▶ Supabase
```

O serviço da ponte usa a biblioteca Baileys, que fala o mesmo protocolo do
WhatsApp Web. As mensagens ele repassa ao painel, que grava no Supabase. A
sessão do WhatsApp (credenciais e chaves de criptografia) fica em disco no
próprio serviço, num Volume do Railway, para ele reiniciar sem você parear de
novo. Ela nunca passa pelo painel: cresce com o uso, chega a vários megabytes,
e foi reenviá-la à Vercel a cada mudança que estourou a cota de transferência
da conta em novembro de 2026 (ver "Consumo na Vercel" abaixo).

O que a ponte captura:

- mensagens recebidas e as que você envia pelo celular, em conversas de pessoa;
- texto. Foto, áudio e documento viram uma marcação curta, como `[áudio]`,
  para a conversa não ficar com buracos;
- o que ficou na fila enquanto o serviço esteve fora do ar, dentro da janela
  de dias abaixo.

O que ela ignora de propósito: grupos, listas de transmissão, status, canais
e reações.

**Janela de dias.** Ao conectar, o WhatsApp pode entregar de uma vez o que
estava acumulado. A ponte aceita o que for dos últimos 7 dias e descarta o
mais antigo, para não arrastar meses de conversa para dentro do painel. Dá
para mudar com a variável `JANELA_DIAS` no serviço. Conversa anterior a essa
janela não é importada: se quiser uma antiga no painel, exporte pelo WhatsApp
e use a tela de analisar conversa.

**Histórico ao parear.** Quando o número é pareado (ou pareado de novo), o
WhatsApp manda o histórico recente das conversas. A ponte aproveita o que for
dos últimos 15 dias (`HISTORICO_DIAS`); o painel ignora o que já tinha pelo id
da mensagem. É assim que se recupera o que ficou de fora quando a sessão parou
de receber.

**Biblioteca.** A ponte usa a Baileys 7 desde 10/12/2026 (antes, 6.7.24, que
virou a linha antiga). A 7 entende o endereçamento novo do WhatsApp, em que a
pessoa pode vir por um id oculto (`@lid`) em vez do número: a ponte troca pelo
número (que vem junto, ou pela tabela de correspondência da sessão) para a
mesma pessoa não virar duas conversas, e o painel não trata id oculto como
telefone.

**Conectado e mudo.** De 30/11 a 10/12/2026 o WhatsApp deixou de entregar
mensagens à ponte sem derrubar a conexão: a tela dizia "Conectado" e nada
entrava. Três defesas desde então:

- a ponte reconecta sozinha quando passa 4 horas (`SILENCIO_HORAS`) sem ver
  nenhuma mensagem, entre 9h e 20h de Brasília, no máximo uma vez a cada 4 horas;
- conta mensagens que chegam ilegíveis (sinal clássico de sessão
  dessincronizada) e a tela fica vermelha quando elas dominam;
- o painel compara com a última mensagem guardada no banco: pareado e sem
  nada novo há mais de 24 horas, a verificação "Vendo mensagens" fica
  vermelha e a tela inicial avisa para parear de novo.

E o que ela nunca faz: enviar mensagem, entrar em grupo, marcar conversa como
lida ou aparecer como online. Suas notificações continuam indo normalmente
para o celular.

## O risco, em uma linha

Isso usa uma biblioteca não oficial e fere os termos de uso do WhatsApp. Há
risco de bloqueio do número. O risco é bem menor neste formato, porque o que
costuma derrubar número é disparo em massa e mensagem para quem nunca
procurou você, e aqui não existe nenhum envio. Mas não é zero, e o número é a
sua carteira. A decisão de usar é sua, com os olhos abertos.

O caminho oficial, sem esse risco, é a Cloud API do WhatsApp Business com o
modo Coexistence, que permite manter o mesmo número no celular. É mais
trabalhoso, exige empresa verificada na Meta e tem custo por mensagem. Está no
roteiro, caso um dia valha a troca.

## Instalação

### 1. Criar o token compartilhado

É a senha entre a ponte e o painel. Gere um valor aleatório:

```bash
openssl rand -hex 32
```

### 2. Aplicar as migrations no Supabase

No Supabase, em SQL Editor, New query, cole e rode, nesta ordem:

1. `supabase/migrations/20261103120000_painel_whatsapp.sql`: cria as quatro
   tabelas (`whatsapp_estado`, `whatsapp_sessao`, `whatsapp_chats`,
   `whatsapp_mensagens`).
2. `supabase/migrations/20261104120000_painel_whatsapp_v2.sql`: adiciona o
   canal de comando, o diagnóstico e o controle de mensagens novas por
   conversa. Sem ela, os botões da tela e a contagem de novas não funcionam.

### 3. Configurar o painel na Vercel

Em Settings, Environment Variables, adicione, marcando Production e Preview:

| Variável | Valor |
| --- | --- |
| `PAINEL_WHATSAPP_TOKEN` | o token do passo 1 |

Faça Redeploy. Sem essa variável a tela `/painel/whatsapp` avisa que a ponte
não está configurada e as rotas da ponte respondem 503.

### 4. Subir o serviço no Railway

1. Em railway.app, New Project, Deploy from GitHub repo, escolha
   `gfloripa-site`.
2. Em Settings do serviço, defina **Root Directory** como `servicos/whatsapp`.
   Isso faz o Railway instalar e rodar só a ponte, não o site.
3. O comando de start já vem do `package.json` (`npm start`). Não precisa mexer.
4. Ainda em Settings, confira que as **implantações automáticas** estão ligadas
   para o branch `main` (Deploy triggers ou Automatic deployments). Em alguns
   fluxos de criação isso vem desligado: o primeiro deploy sobe e os merges
   seguintes são ignorados em silêncio, e o painel passa a acusar "versão
   antiga".
5. Em Variables, adicione:

| Variável | Valor |
| --- | --- |
| `PAINEL_URL` | `https://www.nagamboaimoveis.com.br` |
| `PAINEL_WHATSAPP_TOKEN` | o mesmo token do passo 1 |

6. Opcional: `LOG_LEVEL=info` para ver mais detalhe nos registros, e
   `INTERVALO_ENVIO_MS` para mudar o agrupamento de mensagens (padrão 3000 ms).

O serviço abre uma porta de saúde que responde em `/` com o estado da
conexão. O Railway usa isso para saber que está vivo.

### 5. Parear o celular

Abra `/painel/whatsapp` no painel. Em até um minuto o código QR aparece.
No celular: WhatsApp, três pontinhos, Aparelhos conectados, Conectar um
aparelho, e aponte para o código. O status vira Conectado e as conversas
começam a entrar conforme chegam mensagens novas.

Se o código expirar, a tela busca outro sozinha.

### 6. Criar o Volume da sessão

No Railway, no serviço da ponte: Settings, Volumes, **Add Volume**, caminho
`/dados` (qualquer um serve). O serviço reinicia e passa a guardar a sessão
ali. Sem o volume a ponte funciona, mas a sessão some a cada deploy e o QR
precisa ser lido de novo; a tela do WhatsApp avisa quando isso acontece.

## Um WhatsApp por corretor

Cada corretor pode conectar o próprio número. A regra é **uma instância da
ponte por número**, cada uma com o seu token:

1. Em Configurações, Equipe, o gestor clica em **Token WhatsApp** na linha do
   corretor. O token aparece uma vez; copie.
2. No Railway, duplique o serviço da ponte (botão direito no cartão, Duplicate)
   ou crie outro a partir do mesmo repositório com Root Directory
   `servicos/whatsapp`. Nas variáveis, coloque o token do corretor em
   `PAINEL_WHATSAPP_TOKEN` e o mesmo `PAINEL_URL`. Crie o Volume (passo 6).
3. Opcional: Networking, Generate Domain, e cole o endereço em **Endereço da
   ponte** na Equipe. Com ele a tela do corretor age na hora; sem ele, pela
   fila, em até 30 segundos.
4. O corretor abre a tela WhatsApp do painel e lê o QR com o celular dele.

As mensagens entram na carteira de quem tem o token; o gestor vê o status de
cada ponte na coluna WhatsApp da tela Equipe. **Revogar WhatsApp** derruba a
instância na hora (ela passa a receber 401) e **Novo token** troca o segredo.

Sobre o risco de bloqueio: cinco números da mesma imobiliária saindo da mesma
hospedagem parecem, para o WhatsApp, um escritório com cinco pessoas no
WhatsApp Web, o que é normal. O que evitar: parear todos no mesmo dia (um
por dia), reconectar em ciclo (a ponte já espaça as tentativas) e, acima de
tudo, enviar mensagens (a ponte nunca envia).

## Consumo na Vercel

Tudo que a ponte manda ao painel passa pelas funções da Vercel e conta como
Fast Origin Transfer. O que ela manda hoje é pequeno: mensagens de texto em
lotes (poucos KB, texto limitado a 4.000 caracteres por mensagem), um pulso
de 1 KB por minuto e uma consulta de comandos a cada 30 segundos. A agenda de
contatos vai ao painel uma vez só por número (o que já foi entregue fica
gravado no volume). Estimativa: menos de 20 MB por mês por número.

O que nunca é capturado: grupos, canais, status, listas de transmissão,
conversas com a Meta AI, reações e mídia (foto, áudio, documento viram uma
marcação de texto, como `[áudio]`). Conversa **arquivada** no painel deixa de
guardar mensagens novas: use para contatos pessoais. A tela lista as 150
conversas mais recentes.

O que não pode voltar a acontecer: enviar a sessão do WhatsApp ao painel. A
rota `PUT /api/painel/whatsapp/sessao` recusa corpos acima de 256 KB por
isso, e o proxy do painel não roda nas rotas da ponte. Se um dia o consumo
subir de novo, o primeiro lugar a olhar é Observability, Functions, na Vercel,
ordenado por invocações.

## Controle pela tela

A tela `/painel/whatsapp` mostra a situação real do serviço e tem três botões:

- **Verificar agora**: pede um sinal de vida imediato.
- **Reconectar**: derruba e refaz a conexão com o WhatsApp, sem novo QR.
- **Parear de novo**: encerra a sessão atual e gera um QR novo. Use quando
  trocar de celular ou quando a sessão ficar inválida.

Os comandos chegam ao serviço de dois jeitos. Pela **fila**, que funciona
sempre: a tela grava o pedido e o serviço pergunta a cada 5 segundos se há
algo. Ou **direto**, imediato: se o serviço tiver um domínio público na
hospedagem e ele estiver em `WHATSAPP_PONTE_URL` na Vercel, o painel chama o
serviço na hora e ainda mostra a saúde em tempo real, sem esperar o pulso.

Para ligar o modo direto no Railway: no serviço, Settings, Networking,
**Generate Domain**. Copie o endereço gerado (algo como
`nagamboa-whatsapp-ponte-production.up.railway.app`) e coloque na Vercel:

| Variável | Valor |
| --- | --- |
| `WHATSAPP_PONTE_URL` | `https://<dominio-gerado>` |
| `WHATSAPP_HOSPEDAGEM_URL` | opcional: link do painel do Railway, vira o botão "abrir" quando o serviço cai |

Redeploy na Vercel depois. O endereço de saúde do serviço (`/saude`) responde
sem token e não expõe mensagem nenhuma, só status e contadores. O comando
(`POST /comando`) exige o token.

### Como a tela decide se o serviço está vivo

Duas fontes: o sinal de vida que o serviço grava no banco a cada 30 segundos
(pela fila, sempre funciona) e a resposta do endereço direto, quando
configurado. **Qualquer uma das duas prova que está vivo.** Só é "Serviço
fora do ar" quando nenhuma responde. Se o endereço direto falhar mas o pulso
estiver recente, a tela mostra o estado real (inclusive o QR) e acusa o
endereço direto como problema de configuração, sem bloquear nada.

Enquanto a conexão não está estável, a tela consulta a cada 2 segundos; nos
25 segundos seguintes a um botão, a cada segundo, com um contador visível. O
serviço, por sua vez, consulta a fila a cada 1,5 segundo durante os dois
minutos seguintes a qualquer comando ou mudança de conexão, e a cada 5 fora
disso.

### A lista de verificações

Abaixo do status aparecem as verificações, cada uma com o motivo:

1. **Serviço no ar**: respondeu no endereço direto ou mandou sinal de vida
   nos últimos 95 segundos (ele avisa a cada 30).
1. **Endereço direto do serviço** (só aparece com `WHATSAPP_PONTE_URL`):
   se responde. Quando falha com o serviço vivo pela outra via, o problema é
   o domínio ou a porta configurados no Railway, e os botões seguem
   funcionando pela fila.
2. **Pareado com o WhatsApp**: há sessão aberta com o número.
3. **Apontando para este painel**: o `PAINEL_URL` do serviço é o endereço da
   tela aberta. Se estiver mandando para um preview ou para o endereço errado,
   acusa aqui.
4. **Vendo mensagens**: quantas a biblioteca entregou ao serviço desde que
   subiu. Conectado há mais de dois minutos sem ver nenhuma é suspeito.
5. **Entregando ao painel**: quantas chegaram ao painel e quantas falharam,
   com o último erro.

Com essas cinco é possível dizer onde a corrente quebrou sem abrir os
registros da hospedagem. A linha de rodapé mostra a versão (commit) que o
serviço está rodando, o que responde se o deploy novo já subiu.

## Uso no dia a dia

Cada conversa mostra nome, telefone, a temperatura do cliente vinculado,
quantas mensagens chegaram desde a última análise ("novas") e a última
mensagem. **Ler** abre a conversa ali mesmo, em balões, para você conferir
antes de gastar uma análise. **Analisar** monta a transcrição e manda para a
I.A., exatamente como se você tivesse colado o texto na tela de análise. O
resultado é o mesmo: temperatura, fatos, insights, próxima mensagem, nota
para o Jetimob e lembretes. **Analisar todas com novidades** faz isso em
sequência para todas as conversas com mensagens novas, com confirmação do
custo antes. Há uma busca por nome, telefone ou trecho.

Depois da primeira análise, a conversa fica ligada à ficha do cliente. As
análises seguintes caem na mesma ficha, e a evolução da temperatura aparece
na página dele.

**Arquivar** tira a conversa da lista, para contatos pessoais e grupos de
amigos não poluírem o painel. Nada é apagado.

## Custo

Railway cobra por uso; um serviço pequeno como esse fica na casa de cinco
dólares por mês. Cada análise da I.A. custa o mesmo de sempre, entre três e
cinco centavos de dólar, e só acontece quando você clica em Analisar. A
captura das mensagens em si não custa nada de I.A.

## Privacidade (LGPD)

A ponte transporta conversas de clientes, que são dados pessoais. Pontos de
atenção:

- O serviço não grava nada em disco; tudo vai para o seu Supabase.
- A tabela `whatsapp_sessao` guarda as credenciais da sua conta do WhatsApp.
  Trate como segredo: quem tiver acesso a ela pode ler suas conversas.
- As rotas da ponte são autenticadas por token, e as telas, por login.
- Vale citar a finalidade na política de privacidade do site.

## No deploy, duas instâncias por alguns segundos

A hospedagem sobe a versão nova antes de derrubar a antiga. As duas tentam
usar a mesma sessão, e o WhatsApp só aceita uma: a outra recebe "conexão
substituída". A antiga, ao receber isso, **encerra em vez de reconectar**,
senão derrubaria a nova e as duas ficariam se revezando para sempre. Nos
registros aparece "outra instância do serviço assumiu a conexão". É normal
uma vez por deploy.

## Problemas comuns

**A tela diz que o serviço está numa versão antiga.** O serviço responde,
mas sem número de versão e sem diagnóstico: a hospedagem está servindo um
build anterior aos últimos deploys, e versões antigas descartam as mensagens
que você envia do celular. No Railway, aba Deployments: a última implantação
bem-sucedida tem que ser do dia do último merge. Se houver implantações com
falha, o registro do build diz por quê. Use Redeploy. Em Settings, confira
Source: branch `main` e Root Directory `servicos/whatsapp`. Para conferir à
mão, abra `https://<dominio-do-servico>/saude` no navegador: o serviço atual
devolve um campo `versao` com o commit em execução.

**Conversas com o meu próprio nome.** Versões anteriores batizavam a conversa
pelo nome de quem enviou a primeira mensagem capturada; quando era o corretor,
a conversa ficava com o nome dele. Agora o nome vem da agenda do celular ou da
outra pessoa, nunca de mensagem enviada por você, e as conversas antigas são
corrigidas sozinhas quando o contato escreve ou quando a agenda chega. Para
resolver na hora, use **Renomear** na linha da conversa; se a ficha do cliente
nasceu com o nome errado, ela é corrigida junto.

**A tela avisa "sem disco persistente".** Falta o Volume no serviço do
Railway (passo 6 da instalação). Até criar, cada deploy pede QR de novo.

**O código QR não aparece.** O serviço não está no ar, ou `PAINEL_URL` e
`PAINEL_WHATSAPP_TOKEN` não batem entre o Railway e a Vercel. Veja os
registros no Railway: a ponte imprime o motivo.

**Status fica em Conectando e volta para Desconectado.** Normalmente é sessão
inválida. Use **Parear de novo** na tela, ou desconecte o aparelho pelo
celular, em Aparelhos conectados.

**Desconectei pelo celular e a tela não oferece o QR.** O serviço gera o QR
sozinho em poucos segundos ao perceber a desconexão. Se a tela não mostrar,
clique em **Parear de novo**; o contador abaixo do aviso acompanha a resposta.
Se o aviso vermelho disser que o serviço não responde, aí é na hospedagem.

**Conectou mas não chega mensagem.** Primeiro confira os registros do Railway:
a cada lote a ponte escreve uma linha como `lote notify: 1 aceita(s)`, ou diz
o motivo de ter ignorado (`nao e conversa de pessoa`, `sem texto`, `fora da
janela de dias`). Se não aparecer linha nenhuma, a conexão caiu. Lembre que
grupos não entram, e que conversa mais antiga que a janela de dias é
descartada.

**Mensagens duplicadas.** Não acontece: o painel ignora pelo id da mensagem no
WhatsApp.

## Verificação

Com o painel rodando em modo demonstração e o token configurado:

```bash
node scripts/qa-whatsapp.mjs http://localhost:3000 token-de-teste   # rotas do painel, simulando o serviço
node scripts/qa-ponte.mjs http://localhost:3000 token-de-teste      # o serviço de verdade, sem WhatsApp
```

O segundo sobe `servicos/whatsapp/index.mjs` apontando para o painel local e
confere pulso com diagnóstico, versão, endereço de saúde, comando direto e
comando pela fila. A conexão com o WhatsApp falha de propósito; o que se testa
é a conversa entre serviço e painel. Com `ESPERA_DIRETO=1` e o painel subido
com `WHATSAPP_PONTE_URL=http://localhost:18080`, testa o caminho direto.

São 23 verificações cobrindo recusa sem token, gravação de estado e sessão,
descarte de grupos e mensagens vazias, bloqueio de duplicadas, análise de uma
conversa e vínculo com a ficha do cliente. O `scripts/qa-painel.mjs` cobre a
tela.
