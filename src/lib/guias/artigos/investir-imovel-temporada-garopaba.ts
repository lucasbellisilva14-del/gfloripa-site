import type { Guia } from '../tipos'
import { aVenda, doTipo, noBairro } from '../filtros'

export const investirTemporada: Guia = {
  slug: 'investir-imovel-temporada-garopaba',
  titulo: 'Vale a pena investir em imóvel para temporada em Garopaba?',
  tituloSeo: 'Investir em imóvel para temporada em Garopaba vale a pena?',
  descricao:
    'O que pesa na conta de quem compra imóvel para aluguel de temporada em Garopaba: sazonalidade, custos, gestão, regras de condomínio e impostos.',
  resumo:
    'Verão lotado não paga o ano sozinho. Como pensar ocupação, custos fixos, gestão e impostos antes de comprar um imóvel para alugar por temporada.',
  categoria: 'Investimento',
  palavrasChave: ['investir em imóvel garopaba', 'aluguel de temporada garopaba', 'imóvel para airbnb garopaba'],
  publicadoEm: '2026-11-28',
  atualizadoEm: '2026-11-28',
  imagem: '/assets/hero-residencial.webp',
  assuntoLais: 'investimento em temporada',
  avisoProfissional: true,
  relacionados: ['bairros-de-garopaba', 'baleia-franca-garopaba', 'itbi-escritura-registro-custos-santa-catarina'],
  imoveis: {
    titulo: 'Casas e apartamentos à venda na Gamboa',
    filtro: (p) => noBairro(p, 'Gamboa') && aVenda(p) && doTipo(p, 'casa', 'apartamento', 'sobrado'),
    link: '/imoveis?contrato=compra&locais=Gamboa%7CGaropaba',
    linkTexto: 'Ver imóveis à venda na Gamboa',
  },
  corpo: `
A pergunta chega quase toda semana: "se eu comprar uma casa em Garopaba e alugar no verão, o imóvel se paga?". A resposta honesta é que depende, e depende de coisas que dá para calcular antes de assinar. Quem trata o imóvel de temporada como um pequeno negócio costuma se sair bem. Quem compra pensando só em janeiro lotado costuma se frustrar.

## Como funciona a demanda em Garopaba

Garopaba é um destino consolidado de verão no litoral catarinense, com praias conhecidas como Ferrugem, Silveira, Siriú e a própria Gamboa, além da vizinha Praia do Rosa, em Imbituba. Isso garante procura forte entre dezembro e o Carnaval, quando famílias, grupos de amigos e turistas de outros estados e países vêm para a região.

O desafio está no resto do ano. A ocupação cai bastante a partir de março e se mantém baixa no inverno, com algumas janelas que ajudam:

- **Feriados prolongados**, especialmente Páscoa, Corpus Christi e feriados de novembro.
- **Temporada das baleias**, de julho a novembro, que atrai um público que procura hospedagem com vista para o mar. Explicamos esse período no guia da [baleia-franca em Garopaba](/guias/baleia-franca-garopaba).
- **Surf**, que traz visitantes o ano inteiro para Silveira e Ferrugem quando o mar está bom.
- **Trabalho remoto**, que abriu espaço para estadias de um ou dois meses fora do verão.

Não vamos citar taxa de ocupação média ou rentabilidade percentual porque esses números variam muito de imóvel para imóvel e qualquer média genérica engana. Um bom exercício é olhar o calendário de casas parecidas nas plataformas de aluguel e conversar com administradores locais sobre o histórico real de imóveis comparáveis.

## O que faz um imóvel alugar bem

### Localização

Distância a pé da praia é o atributo que mais pesa na escolha do hóspede. Vista para o mar aumenta muito a atratividade. Bairros com perfil diferente atraem públicos diferentes: a Ferrugem atrai jovens e surfistas, a Gamboa atrai famílias e casais que buscam sossego, o Centro atrai quem quer tudo perto. Comparamos os bairros com mais detalhe no guia de [bairros de Garopaba](/guias/bairros-de-garopaba).

### Configuração

Casas com dois ou três quartos, cozinha equipada, estacionamento e área externa com churrasqueira têm demanda constante entre famílias. Ar-condicionado nos quartos virou praticamente obrigatório no verão. Para o inverno, pense em aquecimento e boa vedação contra umidade e vento.

### Apresentação

Fotos profissionais, descrição honesta e avaliações fazem a diferença entre uma casa que aluga e uma que fica parada. Enxoval de qualidade, limpeza impecável e resposta rápida às mensagens são o que gera boas avaliações.

## Os custos que muita gente esquece

A receita do verão precisa cobrir o ano inteiro. Antes de comprar, monte uma planilha com:

1. **IPTU, condomínio e seguro**, que são pagos todo mês, com ou sem hóspede.
2. **Energia, água, internet e gás**, que não zeram no inverno.
3. **Limpeza e lavanderia** a cada troca de hóspede.
4. **Manutenção**: maresia é implacável com metais, eletrodomésticos, portões e pintura. Reserve uma verba anual para isso.
5. **Taxas das plataformas** de reserva.
6. **Gestão**, se você não mora na cidade. Uma administradora local cuida de check-in, limpeza, manutenção e anúncios, e cobra um percentual sobre a receita, que varia conforme o pacote de serviços.
7. **Reposição** de enxoval, louça e pequenos itens que se perdem ou quebram.

## Regras e impostos

### Lei do Inquilinato

A locação para temporada é prevista na Lei 8.245, de 1991, para prazos de até noventa dias. Para estadias mais longas, as regras passam a ser as da locação residencial comum, com outras garantias para o inquilino. Contrato por escrito, mesmo em aluguel curto, evita problemas.

### Condomínio

Em prédios e condomínios, a convenção pode restringir a locação de curta duração, e o Superior Tribunal de Justiça já decidiu casos favoráveis a essas restrições. Se a ideia é alugar por temporada, leia a convenção e as atas recentes antes de comprar. Casa em rua aberta não tem esse problema.

### Imposto de renda e reforma tributária

A renda de aluguel recebida por pessoa física entra no imposto de renda, normalmente pelo carnê-leão. A reforma tributária aprovada em 2025 trouxe regras novas para locação de imóveis, inclusive a de curta duração, com transição prevista para os próximos anos e efeitos que dependem do volume de imóveis e de receita de cada proprietário. Converse com um contador antes de decidir se compra no seu nome ou por empresa.

## Temporada ou aluguel anual?

Nem todo imóvel deve ir para a temporada. Um apartamento longe da praia pode render mais, com muito menos trabalho, num contrato anual com um morador da cidade, já que há procura por aluguel residencial de quem trabalha em Garopaba. Algumas pessoas fazem um modelo misto: aluguel de meses fora do verão e temporada de dezembro a março. Isso exige planejamento, porque o inquilino de inverno precisa saber desde o início quando vai sair.

## Então, vale a pena?

Vale quando o imóvel tem localização forte, quando os números fecham com ocupação conservadora e quando existe uma estrutura para cuidar da casa. Vale também para quem enxerga o imóvel como patrimônio que pode virar casa própria no futuro e aceita uma renda menor no começo. Não vale quando a compra depende de uma ocupação otimista para pagar as parcelas.

Antes de decidir, inclua na conta os custos de aquisição, que explicamos no guia de [ITBI, escritura e registro](/guias/itbi-escritura-registro-custos-santa-catarina). E se quiser ver o que está disponível agora, comece pelos [imóveis à venda na Gamboa](/imoveis?contrato=compra&locais=Gamboa%7CGaropaba) ou pelas [casas de temporada da região](/imoveis?contrato=temporada).
`,
  faq: [
    {
      pergunta: 'Aluguel de temporada em Garopaba dá lucro?',
      resposta:
        'Pode dar, mas depende da localização, do tipo de imóvel, da gestão e de quanto os custos fixos pesam fora do verão. Faça a conta com ocupação conservadora e com todos os custos antes de comprar.',
    },
    {
      pergunta: 'Qual a melhor época para alugar por temporada em Garopaba?',
      resposta:
        'O pico vai de dezembro ao Carnaval. Feriados prolongados, a temporada das baleias entre julho e novembro e o surf ajudam a ocupar o imóvel no restante do ano.',
    },
    {
      pergunta: 'O condomínio pode proibir aluguel por Airbnb?',
      resposta:
        'A convenção do condomínio pode restringir a locação de curta duração, e o STJ já decidiu a favor de condomínios em casos assim. Leia a convenção antes de comprar um imóvel para esse fim.',
    },
    {
      pergunta: 'Preciso declarar aluguel de temporada no imposto de renda?',
      resposta:
        'Sim. A renda de aluguel de pessoa física normalmente é recolhida pelo carnê-leão e entra na declaração anual. A reforma tributária trouxe regras novas para locação, então vale conversar com um contador.',
    },
    {
      pergunta: 'Quanto tempo pode durar um aluguel de temporada?',
      resposta:
        'Pela Lei do Inquilinato, a locação para temporada tem prazo de até noventa dias. Acima disso, valem as regras da locação residencial comum.',
    },
  ],
}
