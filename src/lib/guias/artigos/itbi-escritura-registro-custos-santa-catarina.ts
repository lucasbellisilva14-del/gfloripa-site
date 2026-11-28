import type { Guia } from '../tipos'
import { aVenda, noBairro } from '../filtros'

export const itbiEscrituraRegistro: Guia = {
  slug: 'itbi-escritura-registro-custos-santa-catarina',
  titulo: 'ITBI, escritura e registro: os custos de comprar imóvel em Santa Catarina',
  tituloSeo: 'ITBI, escritura e registro: custos para comprar imóvel em SC',
  descricao:
    'Quais são os custos para comprar imóvel além do preço: ITBI, escritura, registro, certidões e laudêmio. Como cada um é calculado e onde confirmar em Garopaba.',
  resumo:
    'O preço do imóvel não é o preço da compra. ITBI, escritura, registro e certidões explicados, com o que muda quando há financiamento ou terreno de marinha.',
  categoria: 'Compra e documentação',
  palavrasChave: ['itbi garopaba', 'custos para comprar imóvel', 'escritura e registro de imóvel'],
  publicadoEm: '2026-11-28',
  atualizadoEm: '2026-11-28',
  imagem: '/assets/mapa-gamboa.jpg',
  assuntoLais: 'os custos da compra',
  avisoProfissional: true,
  relacionados: ['financiamento-imobiliario-passo-a-passo', 'comprar-terreno-em-loteamento', 'investir-imovel-temporada-garopaba'],
  imoveis: {
    titulo: 'Imóveis à venda na Gamboa, no Centro e no Siriú',
    filtro: (p) => noBairro(p, 'Gamboa', 'Centro', 'Praia do Siriú') && aVenda(p),
    link: '/imoveis?contrato=compra&locais=Gamboa%7CGaropaba,Centro%7CGaropaba,Praia%20do%20Siri%C3%BA%7CGaropaba',
    linkTexto: 'Ver imóveis nesses bairros',
  },
  corpo: `
Quem compra imóvel pela primeira vez costuma se assustar com uma conta que ninguém mostrou no anúncio: além do preço, há imposto, cartório e certidões. Esses valores não são pequenos e, na maioria dos casos, saem do bolso do comprador e não podem ser financiados. Planejar com antecedência evita ter que correr atrás de dinheiro na semana da escritura.

Cada custo tem uma regra própria e alguns dependem do município. Por isso, em vez de oferecer uma porcentagem mágica, mostramos como cada um funciona e onde você confirma o valor exato.

## A ordem das etapas

Para entender os custos, ajuda saber a sequência de uma compra típica:

1. Proposta aceita e contrato de compromisso de compra e venda, com sinal.
2. Levantamento de certidões do imóvel e do vendedor.
3. Pagamento do ITBI à prefeitura.
4. Escritura pública no Tabelionato de Notas, ou assinatura do contrato bancário quando há financiamento.
5. Registro no Cartório de Registro de Imóveis, que é o que efetivamente transfere a propriedade.

## ITBI: o imposto municipal

O Imposto sobre Transmissão de Bens Imóveis é cobrado pelo município onde fica o imóvel. Cada prefeitura define sua alíquota em lei própria. Na maior parte das cidades brasileiras ela fica na faixa de 2% a 3% do valor do negócio, mas a regra não é uniforme: há municípios com alíquota diferente e com descontos para a parte financiada pelo Sistema Financeiro da Habitação.

### ITBI em Garopaba

Para saber a alíquota e as condições vigentes em Garopaba, consulte o setor de tributos da prefeitura ou peça ao tabelionato que vai lavrar a escritura. O pedido da guia geralmente é feito com os dados do imóvel, do comprador e do vendedor e o valor da transação. Não confie em tabelas antigas encontradas na internet: alíquotas e procedimentos mudam.

### Sobre qual valor o ITBI é calculado

Em 2022 o Superior Tribunal de Justiça definiu que a base de cálculo do ITBI é o valor da transação declarado pelo contribuinte, que se presume compatível com o valor de mercado. A prefeitura pode questionar esse valor em processo administrativo próprio, mas não pode impor de antemão um valor de referência criado por ela. Na prática, declarar o valor real do negócio é a forma segura de evitar problemas.

## Escritura pública

O Código Civil exige escritura pública para a compra de imóveis com valor acima de trinta salários mínimos, o que na prática inclui quase todos os casos. A escritura é feita no Tabelionato de Notas, que você pode escolher livremente, e o tabelião confere documentos, certidões e o pagamento do ITBI.

Os emolumentos dos cartórios em Santa Catarina seguem uma tabela oficial definida em lei estadual, então o valor para um mesmo ato é o mesmo em qualquer tabelionato do estado. Ele varia conforme o valor do imóvel, por faixas. Peça um orçamento ao cartório com o valor do negócio.

### Quando há financiamento

O contrato de financiamento emitido pelo banco tem força de escritura pública. Nesse caso você não paga escritura no tabelionato, mas o banco pode cobrar tarifa de avaliação e de análise. Para a primeira aquisição de imóvel residencial financiado pelo SFH, a lei de registros públicos prevê desconto nos emolumentos; pergunte ao cartório se você se enquadra. O passo a passo do crédito está no guia de [financiamento imobiliário](/guias/financiamento-imobiliario-passo-a-passo).

## Registro no Cartório de Imóveis

Aqui está o ponto mais mal compreendido de toda a compra: **só é dono quem registra**. A escritura sozinha não transfere a propriedade. É o registro na matrícula, no Cartório de Registro de Imóveis da comarca, que torna você proprietário perante todos.

Os emolumentos do registro também seguem tabela estadual por faixa de valor. Se houver financiamento, o registro da alienação fiduciária em favor do banco é um ato adicional.

Deixar para registrar depois é um risco real: enquanto o registro não sai, o imóvel continua no nome do vendedor e pode ser alcançado por dívidas dele.

## Outros custos da compra

### Certidões

As certidões do imóvel e do vendedor têm custo individual. Somadas, não pesam tanto quanto ITBI e cartório, mas precisam entrar no orçamento. O guia sobre [como comprar terreno em loteamento](/guias/comprar-terreno-em-loteamento) lista quais pedir e por quê.

### Laudêmio, quando há terreno de marinha

Imóveis em terreno de marinha, comuns perto do mar, exigem autorização da Secretaria do Patrimônio da União para a transferência e o pagamento de laudêmio, calculado sobre o valor do terreno em percentual definido em lei federal. Na prática de mercado esse custo costuma ser do vendedor, mas o contrato pode dispor diferente. Verifique a situação antes de assinar.

### Despesas do imóvel em dia

IPTU e condomínio atrasados acompanham o imóvel. Exija as certidões de quitação e combine no contrato quem paga cada débito até a data da posse.

### Comissão de corretagem

É negociada entre as partes e, pelo costume do mercado, normalmente fica com o vendedor. O importante é que esteja escrita no contrato para não haver dúvida.

## Como estimar o total

Para ter uma estimativa realista antes de fazer proposta:

- peça à prefeitura a alíquota do ITBI e as regras de desconto, se houver financiamento;
- peça ao tabelionato e ao registro de imóveis um orçamento com o valor do negócio;
- pergunte ao corretor se o imóvel tem terreno de marinha, débitos ou pendências que gerem custo extra;
- some as certidões e eventuais tarifas bancárias.

Com esses números em mãos, você sabe exatamente quanto dinheiro precisa ter disponível além da entrada. Se ainda está escolhendo, os [imóveis à venda na Gamboa](/imoveis?contrato=compra&locais=Gamboa%7CGaropaba) trazem o preço e a indicação de financiamento de cada um. Se o objetivo é comprar para alugar, lembre que esses custos entram no cálculo de retorno, tema do guia sobre [investir em imóvel para temporada em Garopaba](/guias/investir-imovel-temporada-garopaba).
`,
  faq: [
    {
      pergunta: 'Qual a alíquota do ITBI em Garopaba?',
      resposta:
        'A alíquota é definida por lei municipal e pode mudar. Confirme o valor vigente com o setor de tributos da Prefeitura de Garopaba ou com o tabelionato que vai lavrar a escritura.',
    },
    {
      pergunta: 'Quem paga o ITBI, o comprador ou o vendedor?',
      resposta:
        'Pela regra geral o ITBI é pago pelo comprador. As partes podem combinar diferente no contrato, mas isso precisa estar escrito.',
    },
    {
      pergunta: 'Dá para financiar o ITBI e os custos de cartório?',
      resposta:
        'Normalmente não. Alguns bancos já ofereceram linhas que incluem parte dessas despesas, mas o mais comum é o comprador pagar com recursos próprios. Pergunte ao seu banco.',
    },
    {
      pergunta: 'Escritura e registro são a mesma coisa?',
      resposta:
        'Não. A escritura é o documento lavrado no Tabelionato de Notas. O registro é feito no Cartório de Registro de Imóveis e é ele que transfere a propriedade para o comprador.',
    },
    {
      pergunta: 'Quanto custa a escritura de um imóvel em Santa Catarina?',
      resposta:
        'Os emolumentos seguem uma tabela oficial do estado, por faixa de valor do imóvel, e são iguais em qualquer cartório catarinense. Peça um orçamento ao tabelionato com o valor do negócio.',
    },
    {
      pergunta: 'Preciso de escritura se o imóvel for financiado?',
      resposta:
        'Não. O contrato de financiamento bancário tem força de escritura pública e é levado diretamente ao Registro de Imóveis, depois do pagamento do ITBI.',
    },
  ],
}
