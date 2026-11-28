import type { Guia } from '../tipos'
import { aVenda, emGaropaba } from '../filtros'

export const financiamento: Guia = {
  slug: 'financiamento-imobiliario-passo-a-passo',
  titulo: 'Financiamento imobiliário: como funciona e como se preparar',
  tituloSeo: 'Financiamento imobiliário passo a passo: como se preparar',
  descricao:
    'Como funciona o financiamento imobiliário: entrada, SAC ou Price, uso do FGTS, análise de crédito, avaliação do imóvel e o caminho até a assinatura.',
  resumo:
    'Entrada, renda, SAC ou Price, FGTS e a ordem certa das etapas. O que fazer antes de procurar o imóvel para o banco não travar a compra no meio.',
  categoria: 'Financiamento',
  palavrasChave: ['financiamento imobiliário passo a passo', 'como financiar um imóvel', 'usar fgts na compra'],
  publicadoEm: '2026-11-28',
  atualizadoEm: '2026-11-28',
  imagem: '/assets/hero-residencial.webp',
  assuntoLais: 'financiamento',
  avisoProfissional: true,
  relacionados: ['itbi-escritura-registro-custos-santa-catarina', 'comprar-terreno-em-loteamento', 'morar-em-garopaba'],
  imoveis: {
    titulo: 'Imóveis em Garopaba que aceitam financiamento',
    filtro: (p) => emGaropaba(p) && aVenda(p) && p.financiavel === 1,
    link: '/imoveis?contrato=compra',
    linkTexto: 'Ver imóveis à venda',
  },
  corpo: `
Financiar um imóvel é, para a maioria das famílias, a maior dívida da vida. Ainda assim, muita gente começa pelo fim: encontra a casa, se apaixona, dá sinal e só depois descobre que o banco aprova menos do que o esperado ou que o imóvel tem uma pendência que impede o financiamento. Invertendo a ordem, o processo fica muito mais tranquilo.

## Como funciona o financiamento imobiliário

No financiamento, o banco paga ao vendedor a parte do preço que você não tem e você devolve esse valor em parcelas mensais, com juros, ao longo de muitos anos. Na grande maioria dos contratos o imóvel fica em **alienação fiduciária**: você mora e usa o imóvel, mas a propriedade fica com o banco como garantia até a última parcela. Se as parcelas não forem pagas, o banco pode retomar o imóvel seguindo um procedimento previsto em lei.

### SFH e SFI

Os financiamentos se dividem em dois grandes sistemas. O **Sistema Financeiro da Habitação** tem regras mais protetivas e permite usar o FGTS, mas tem limite de valor do imóvel. O **Sistema de Financiamento Imobiliário** atende imóveis acima desse limite, com condições livremente negociadas. Os tetos e regras mudam de tempos em tempos, então confirme a situação atual com o banco.

### SAC ou Price

São as duas tabelas de amortização mais usadas:

- **SAC**: a amortização é igual todo mês, então a parcela começa mais alta e vai caindo. No total, paga-se menos juros.
- **Price**: a parcela é mais estável, começa menor, mas a dívida cai mais devagar no início e o total de juros tende a ser maior.

A escolha depende do seu orçamento hoje e da expectativa de renda no futuro. Simule as duas.

## Passo a passo do financiamento

### 1. Organize a entrada

Os bancos financiam apenas uma parte do valor do imóvel, e o percentual máximo varia por instituição, linha de crédito e tipo de imóvel, além de ter mudado várias vezes nos últimos anos. Além da entrada, separe dinheiro para ITBI, escritura e registro, que normalmente não entram no financiamento. Detalhamos esses custos no guia de [ITBI, escritura e registro](/guias/itbi-escritura-registro-custos-santa-catarina).

### 2. Entenda quanto você pode pagar

Os bancos limitam a parcela a uma fatia da renda familiar comprovada, e um teto em torno de 30% é uma referência comum no mercado. Mais importante do que o limite do banco é o seu: a parcela precisa caber com folga junto com as outras despesas, inclusive condomínio, IPTU e manutenção.

### 3. Arrume a casa financeira

Antes de pedir crédito, vale:

- quitar ou renegociar dívidas em atraso e limpar o nome;
- reduzir o uso do limite do cartão e do cheque especial;
- reunir comprovantes de renda: holerites, declaração de imposto de renda, extratos e, para autônomos, documentos que mostrem a renda de forma consistente.

Autônomos e empresários costumam ter mais trabalho para comprovar renda. Começar com antecedência evita correria.

### 4. Simule em mais de um banco

Compare o **Custo Efetivo Total**, não só a taxa de juros. O CET inclui seguros obrigatórios (de morte e invalidez e de danos ao imóvel), tarifas e outros encargos. Pergunte também sobre a possibilidade de amortizar antecipadamente e se há desconto na taxa por relacionamento, como conta salário ou débito automático, e quanto custam esses produtos.

### 5. Faça a pré-aprovação

Com a pré-aprovação de crédito em mãos, você sabe exatamente qual faixa de preço procurar e negocia com mais força, porque o vendedor sabe que a compra é viável.

### 6. Escolha o imóvel e confira se ele é financiável

Nem todo imóvel passa no banco. Pendências na matrícula, construção não averbada, área diferente da registrada ou imóvel em posse sem escritura costumam travar o processo. No nosso site, a página de cada um dos [imóveis à venda](/imoveis?contrato=compra) informa quando ele é financiável segundo o cadastro, mas a confirmação final é sempre do banco.

Terrenos têm regras próprias: nem todo banco financia lote sem construção. Falamos disso no guia sobre [como comprar terreno em loteamento](/guias/comprar-terreno-em-loteamento).

### 7. Avaliação do imóvel

O banco manda um engenheiro ou arquiteto avaliar o imóvel. O valor de avaliação pode ficar abaixo do preço combinado, e o banco financia com base no menor dos dois. Se isso acontecer, a diferença sai do seu bolso ou precisa ser renegociada com o vendedor.

### 8. Análise jurídica, assinatura e registro

O banco analisa a documentação do imóvel e do vendedor. Aprovado, você assina o contrato de financiamento, que tem força de escritura pública, e leva ao Registro de Imóveis depois de pagar o ITBI. Só depois do registro o banco libera o dinheiro ao vendedor.

## Usando o FGTS

O FGTS pode ser usado na entrada, para amortizar o saldo ou para reduzir parcelas, desde que você e o imóvel cumpram as regras. Entre as exigências mais conhecidas estão tempo mínimo de contribuição, o imóvel ser residencial e destinado à sua moradia, estar dentro dos limites do SFH e você não ter outro imóvel residencial na cidade onde mora ou trabalha, além de outras condições. As regras são detalhadas e mudam, então confirme com o banco antes de contar com esse dinheiro.

## Erros que mais vemos

- Dar sinal antes de ter o crédito aprovado e o imóvel analisado.
- Esquecer os custos de ITBI e cartório no planejamento.
- Escolher a parcela no limite máximo aprovado.
- Comparar bancos só pela taxa nominal, ignorando o CET.
- Não ler as regras de amortização antecipada e de portabilidade.

Se você está planejando a mudança para o litoral, o guia [morar em Garopaba](/guias/morar-em-garopaba) ajuda a pensar no custo de vida além da parcela.
`,
  faq: [
    {
      pergunta: 'Quanto preciso ter de entrada para financiar um imóvel?',
      resposta:
        'Depende do banco, da linha de crédito e do tipo de imóvel, e esse percentual já mudou várias vezes. Faça simulações atualizadas e lembre de separar também o dinheiro de ITBI, escritura e registro.',
    },
    {
      pergunta: 'Qual é melhor, SAC ou Price?',
      resposta:
        'No SAC a parcela começa mais alta e cai com o tempo, com menos juros no total. Na Price a parcela é mais estável e começa menor, mas o total de juros tende a ser maior. A melhor escolha depende do seu orçamento.',
    },
    {
      pergunta: 'Posso usar o FGTS para comprar imóvel na praia?',
      resposta:
        'O FGTS é para imóvel residencial destinado à moradia do trabalhador, dentro das regras do SFH. Casa de veraneio ou imóvel para investimento normalmente não se enquadra. Confirme sua situação com o banco.',
    },
    {
      pergunta: 'Quanto tempo demora um financiamento imobiliário?',
      resposta:
        'Varia com o banco, a documentação e a agilidade do cartório. Ter crédito pré-aprovado e documentos do imóvel e do vendedor em ordem é o que mais encurta o prazo.',
    },
    {
      pergunta: 'O que é alienação fiduciária?',
      resposta:
        'É a garantia usada na maioria dos financiamentos: o comprador mora e usa o imóvel, mas a propriedade fica transferida ao banco em garantia até a quitação. Pago o contrato, o banco emite o termo de quitação e a garantia é cancelada na matrícula.',
    },
  ],
}
