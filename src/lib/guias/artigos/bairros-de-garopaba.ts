import type { Guia } from '../tipos'
import { aVenda, noBairro } from '../filtros'

export const bairrosDeGaropaba: Guia = {
  slug: 'bairros-de-garopaba',
  titulo: 'Bairros de Garopaba: Gamboa, Siriú, Centro, Ferrugem e Silveira comparados',
  tituloSeo: 'Bairros de Garopaba: Gamboa, Siriú, Centro, Ferrugem e mais',
  descricao:
    'Comparativo dos bairros de Garopaba para morar ou investir: perfil, rotina, vantagens e cuidados na Gamboa, Siriú, Centro, Ferrugem e Silveira.',
  resumo:
    'Cinco bairros, cinco jeitos de viver Garopaba. Quem combina com cada um, o que se encontra de imóvel e o que observar antes de escolher.',
  categoria: 'Garopaba',
  palavrasChave: ['bairros de garopaba', 'melhor bairro de garopaba', 'onde morar em garopaba'],
  publicadoEm: '2026-11-28',
  atualizadoEm: '2026-11-28',
  imagem: '/assets/hero-ondas.webp',
  assuntoLais: 'os bairros de Garopaba',
  relacionados: ['morar-em-garopaba', 'praia-da-gamboa-garopaba', 'investir-imovel-temporada-garopaba'],
  imoveis: {
    titulo: 'Imóveis nos bairros deste guia',
    filtro: (p) => noBairro(p, 'Gamboa', 'Praia do Siriú', 'Centro', 'Praia da Ferrugem', 'Praia do Silveira') && aVenda(p),
    link:
      '/imoveis?locais=Gamboa%7CGaropaba,Praia%20do%20Siri%C3%BA%7CGaropaba,Centro%7CGaropaba,Praia%20da%20Ferrugem%7CGaropaba,Praia%20do%20Silveira%7CGaropaba',
    linkTexto: 'Ver imóveis nesses bairros',
  },
  corpo: `
Garopaba é pequena no mapa e grande na variedade. Em poucos quilômetros você passa de uma vila de pescadores silenciosa para uma praia de surf com pousadas e bares cheios no verão. Escolher o bairro certo pesa mais na sua satisfação do que escolher a casa certa, porque a casa você reforma e o entorno não.

Comparamos aqui os cinco bairros que mais aparecem nas conversas com nossos clientes. A ordem segue o mapa, de norte a sul.

## Gamboa: sossego e natureza no norte

A Praia da Gamboa fica no extremo norte do município, perto da divisa com Paulo Lopes. É uma praia de pescadores, com morros de mata atlântica e pouquíssima construção em altura.

- **Para quem**: famílias que querem tranquilidade, quem trabalha de casa, aposentados, investidores em terreno.
- **Imóveis**: terrenos em loteamentos e lotes avulsos, casas térreas e sobrados, casas de temporada.
- **Pontos fortes**: silêncio, natureza preservada, vista para o mar em muitos pontos, baleias da janela no inverno.
- **Cuidados**: comércio pequeno, dependência de carro, atenção redobrada à documentação dos imóveis mais antigos.

Escrevemos um guia inteiro sobre ela: [Praia da Gamboa, Garopaba](/guias/praia-da-gamboa-garopaba).

## Siriú: praia extensa e bairro em crescimento

Entre a Gamboa e o centro, o Siriú tem uma praia longa e as dunas que são cartão-postal da cidade. O bairro cresceu bastante nos últimos anos, com casas novas e loteamentos, e virou opção para quem quer morar perto do centro sem estar no meio do movimento.

- **Para quem**: famílias com filhos em idade escolar, quem trabalha no centro, quem quer praia sem a lotação da Ferrugem.
- **Imóveis**: casas, sobrados e terrenos, com alguns condomínios.
- **Pontos fortes**: proximidade com o centro, praia ampla, perfil residencial.
- **Cuidados**: áreas próximas às dunas e à restinga têm restrições ambientais; confira a viabilidade de construção antes de comprar terreno.

## Centro: tudo perto, inclusive o mar

O centro de Garopaba nasceu em torno da enseada da praia central, protegida e de mar geralmente calmo, com barcos de pesca ancorados e a igreja no alto do morro. É onde ficam comércio, bancos, restaurantes, escolas e serviços públicos.

- **Para quem**: quem quer resolver a vida a pé, quem não quer depender tanto do carro, quem gosta de movimento.
- **Imóveis**: a maior oferta de apartamentos da cidade, além de casas e salas comerciais.
- **Pontos fortes**: praticidade, serviços, mar calmo para crianças, Morro da Vigia para ver baleias.
- **Cuidados**: no verão o trânsito e o estacionamento complicam bastante; ruas comerciais têm mais barulho.

## Silveira: costão, vista e onda forte

Vizinha do centro pelo sul, a Praia do Silveira é conhecida pelas ondas fortes, procuradas por surfistas experientes, e pelo costão de pedra que vira mirante de baleias no inverno. Muitas casas ficam em encosta, com vista elevada para o mar.

- **Para quem**: surfistas, quem valoriza vista, quem quer estar perto do centro com cara de praia afastada.
- **Imóveis**: casas em encosta, casas de alto padrão, pousadas e alguns terrenos.
- **Pontos fortes**: vista, proximidade com o centro, natureza.
- **Cuidados**: ruas íngremes, mar perigoso para banho em muitos dias, obras em encosta exigem projeto e fundação mais caros.

## Ferrugem: surf e vida noturna de verão

Mais ao sul, depois do Silveira, a Praia da Ferrugem é uma das mais famosas do litoral catarinense. Ondas consistentes, natureza bonita e uma vida noturna que, no verão, atrai gente de todo o país.

- **Para quem**: surfistas, público jovem, investidores em hospedagem de temporada.
- **Imóveis**: casas, pousadas, apartamentos pequenos e terrenos em encosta.
- **Pontos fortes**: demanda forte de temporada, natureza, cultura de surf.
- **Cuidados**: verão muito movimentado e barulhento em alguns trechos; acesso congestionado na alta temporada; fora do verão, muitos estabelecimentos fecham.

Se a ideia é investir, veja o que pesa na conta no guia sobre [investir em imóvel para temporada em Garopaba](/guias/investir-imovel-temporada-garopaba).

## Comparando lado a lado

Uma forma rápida de decidir é pensar no que você vai fazer todos os dias:

- **Trabalha de casa e quer silêncio**: Gamboa.
- **Tem filhos e precisa de escola e mercado perto**: Centro ou Siriú.
- **Surfa todo dia**: Silveira ou Ferrugem.
- **Quer alugar para turistas no verão**: Ferrugem, Gamboa e Centro têm públicos diferentes, e todos funcionam com o imóvel certo.
- **Quer construir do zero**: Gamboa e Siriú concentram boa parte dos terrenos.

Garopaba tem outros bairros que também merecem visita, como Encantada, Ouvidor, Areias de Palhocinha e Campo D'Una, cada um com perfil próprio. Se você ainda está decidindo se a cidade combina com você, o guia [morar em Garopaba](/guias/morar-em-garopaba) fala de clima, custo de vida, escolas e trabalho remoto.

## E o preço, muda muito de um bairro para outro?

Muda, mas menos por causa do nome do bairro e mais por três fatores que aparecem em todos eles: distância a pé da praia, vista para o mar e situação da documentação. Uma casa sem vista no alto do Silveira pode valer menos do que uma casa de frente para o mar na Gamboa, e o contrário também acontece.

Por isso não publicamos tabela de preço médio por bairro. Com poucos negócios por mês em cada praia, qualquer média é puxada por um ou dois imóveis fora da curva e acaba enganando quem está comprando. O que funciona é comparar imóveis parecidos que estão à venda agora e entender por que um custa mais do que o outro. Os [imóveis à venda na Gamboa](/imoveis?contrato=compra&locais=Gamboa%7CGaropaba) são um bom ponto de partida para esse exercício.

## Antes de escolher

Visite o bairro em dias diferentes: num sábado de janeiro e numa terça-feira de julho, se puder. Ande pelas ruas de manhã e à noite, teste o sinal de celular, cronometre o trajeto até onde você vai todos os dias. E converse com quem mora lá. Em cidade pequena as pessoas contam tudo, e esse conhecimento vale mais do que qualquer anúncio.
`,
  faq: [
    {
      pergunta: 'Qual o melhor bairro de Garopaba para morar?',
      resposta:
        'Depende do estilo de vida. O Centro é o mais prático, o Siriú é residencial e perto do centro, a Gamboa oferece sossego e natureza, e Ferrugem e Silveira são as preferidas de quem surfa.',
    },
    {
      pergunta: 'Qual a praia mais tranquila de Garopaba?',
      resposta:
        'A Praia da Gamboa, no norte do município, é uma das mais tranquilas, principalmente fora do verão. A enseada do centro também costuma ter mar calmo.',
    },
    {
      pergunta: 'A Praia do Rosa fica em Garopaba?',
      resposta:
        'Não. A Praia do Rosa pertence a Imbituba, município vizinho ao sul de Garopaba. Fica perto e muita gente que mora em Garopaba frequenta.',
    },
    {
      pergunta: 'Onde ficar em Garopaba sem carro?',
      resposta:
        'O Centro é a melhor opção para quem não tem carro, porque reúne comércio, restaurantes e serviços a pé, além da praia central.',
    },
    {
      pergunta: 'Qual bairro de Garopaba é melhor para investir em temporada?',
      resposta:
        'Ferrugem tem a demanda mais forte de verão, a Gamboa atrai famílias que buscam sossego e o Centro atende quem quer tudo perto. O retorno depende mais do imóvel e da gestão do que só do bairro.',
    },
  ],
}
