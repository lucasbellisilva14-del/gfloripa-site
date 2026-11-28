import type { Guia } from '../tipos'
import { doTipo, noBairro } from '../filtros'

export const comprarTerreno: Guia = {
  slug: 'comprar-terreno-em-loteamento',
  titulo: 'Como comprar terreno em loteamento: documentos e cuidados',
  tituloSeo: 'Comprar terreno em loteamento: documentos e cuidados',
  descricao:
    'Passo a passo para comprar terreno em loteamento com segurança: registro do loteamento, matrícula, certidões, contrato e as armadilhas mais comuns no litoral.',
  resumo:
    'Registro do loteamento, matrícula individual, certidões do vendedor e as pegadinhas de terreno no litoral. O checklist que usamos antes de qualquer sinal.',
  categoria: 'Compra e documentação',
  palavrasChave: ['comprar terreno em loteamento', 'documentação de terreno', 'loteamento registrado'],
  publicadoEm: '2026-11-28',
  atualizadoEm: '2026-11-28',
  imagem: '/assets/mapa-gamboa.jpg',
  assuntoLais: 'terrenos',
  avisoProfissional: true,
  relacionados: ['itbi-escritura-registro-custos-santa-catarina', 'financiamento-imobiliario-passo-a-passo', 'praia-da-gamboa-garopaba'],
  imoveis: {
    titulo: 'Terrenos à venda na Gamboa',
    filtro: (p) => noBairro(p, 'Gamboa') && doTipo(p, 'terreno', 'lote'),
    link: '/imoveis?locais=Gamboa%7CGaropaba&tipo=Terreno',
    linkTexto: 'Ver terrenos na Gamboa',
  },
  corpo: `
Terreno parece o imóvel mais simples de comprar. Não tem infiltração, não tem reforma, não tem vizinho de parede. Na prática, é onde mais aparecem problemas de documentação, principalmente no litoral, onde muita área foi dividida informalmente ao longo de décadas. A boa notícia é que quase todos esses problemas aparecem nos papéis, desde que você saiba quais papéis pedir.

O roteiro abaixo é o que seguimos com nossos clientes antes de qualquer sinal. Ele vale para Garopaba e, com pequenas diferenças, para qualquer cidade do Brasil.

## Loteamento registrado: a primeira pergunta

O parcelamento do solo urbano no Brasil é regido pela Lei 6.766, de 1979. Ela exige que o loteamento tenha projeto aprovado pela prefeitura e seja registrado no Cartório de Registro de Imóveis antes de qualquer lote ser vendido. Vender lote de loteamento não registrado é proibido pela própria lei.

Na prática, isso significa que cada lote de um loteamento regular tem **matrícula própria** no cartório. Se o vendedor diz que o lote "ainda está na matrícula mãe" ou que "a escritura sai depois", acenda o alerta. Pode ser um loteamento em fase de regularização, pode ser um parcelamento clandestino. Em ambos os casos o risco é seu.

### Loteamento aberto ou condomínio de lotes

Existem dois modelos comuns:

- **Loteamento tradicional**: as ruas, praças e áreas verdes passam a ser públicas depois da aprovação. A manutenção é da prefeitura, mesmo que exista uma associação de moradores.
- **Condomínio de lotes**: previsto no Código Civil desde 2017. As áreas comuns pertencem aos condôminos, há convenção, taxa condominial e regras próprias de construção.

Nenhum é melhor que o outro, mas as obrigações são diferentes. No condomínio, leia a convenção e o regulamento de obras antes de comprar: eles podem definir recuos, altura, padrão de muro e até prazo para construir.

## Os documentos do terreno

### Matrícula atualizada

É o documento mais importante. Peça a certidão de inteiro teor da matrícula, com no máximo trinta dias, no Cartório de Registro de Imóveis da comarca. Nela você confere:

- quem é o proprietário registrado, que precisa ser quem está vendendo;
- a área e as medidas do lote, que devem bater com o que existe no chão;
- se há ônus: hipoteca, alienação fiduciária, penhora, usufruto, indisponibilidade;
- se há averbações de ações judiciais.

### Certidões do vendedor

Um terreno limpo pode ser alcançado por dívidas do dono. Por isso pedimos certidões em nome do vendedor (e do cônjuge, se houver): distribuidores cíveis e de execuções fiscais da Justiça Estadual e Federal, Justiça do Trabalho, protestos e, quando o vendedor é empresa, certidões da pessoa jurídica. Se ele mora em outra cidade, as certidões do domicílio dele também importam.

### Débitos do imóvel

Peça a certidão negativa de débitos municipais do lote, que mostra se há IPTU ou taxas em atraso. Em condomínio de lotes, peça também a declaração de quitação das taxas condominiais.

### Consulta de viabilidade

É o documento que pouca gente pede e que mais evita frustração. Na prefeitura, a consulta de viabilidade informa o zoneamento do lote pelo Plano Diretor: quantos pavimentos você pode construir, taxa de ocupação, recuos e usos permitidos. Em Garopaba, como em todo o litoral, ela também ajuda a identificar restrições ambientais.

## Cuidados específicos de terreno no litoral

### Áreas de preservação

Restinga, dunas, margens de rio e de lagoa e encostas íngremes podem ser Área de Preservação Permanente pelo Código Florestal. Um lote inteiro, ou parte dele, pode ser inutilizável para construção. A matrícula nem sempre mostra isso; a consulta de viabilidade e, em casos de dúvida, um levantamento técnico mostram.

### Terreno de marinha

A faixa de terra próxima ao mar, medida a partir de uma linha de referência histórica, pertence à União e é administrada pela Secretaria do Patrimônio da União. Quem compra um imóvel nessa faixa paga taxas anuais e, na venda, o laudêmio. Não impede a compra, mas precisa estar no preço.

### Posse sem matrícula

Ainda é comum, no litoral catarinense, a venda de "direitos de posse". É um negócio juridicamente diferente da compra de um imóvel registrado: você não vira proprietário no cartório e depende de usucapião ou regularização para ter a escritura. Pode até fazer sentido em alguns casos, com preço compatível e assessoria jurídica, mas nunca deve ser tratado como se fosse a mesma coisa.

## O contrato e o pagamento

Em lote de loteamento é comum a venda parcelada direto com a loteadora, por compromisso de compra e venda. Leia com atenção:

1. O valor total, o índice de correção das parcelas e os juros.
2. O que acontece em caso de atraso ou desistência, e quanto do valor pago é devolvido.
3. O prazo para entrega das obras de infraestrutura: rua, drenagem, energia e água.
4. Quem paga o IPTU até a escritura.
5. Quando e como a escritura definitiva será outorgada.

Se o pagamento for à vista ou com financiamento bancário, o caminho é escritura pública e registro, com pagamento do ITBI. Explicamos esses custos no guia sobre [ITBI, escritura e registro](/guias/itbi-escritura-registro-custos-santa-catarina). Para quem pretende usar banco, o guia de [financiamento imobiliário passo a passo](/guias/financiamento-imobiliario-passo-a-passo) mostra como se preparar, lembrando que nem todo banco financia terreno sem construção.

## Antes de construir

Com o terreno no seu nome, o caminho até a obra passa por projeto arquitetônico, aprovação na prefeitura, alvará de construção e, dependendo da área, licença ambiental. Sondagem do solo e levantamento topográfico evitam surpresas no orçamento das fundações, e no litoral o tipo de solo varia bastante de uma quadra para outra.

Se você está olhando terrenos em Garopaba, comece pelos [terrenos disponíveis na Gamboa](/imoveis?locais=Gamboa%7CGaropaba&tipo=Terreno) ou pelo [Loteamento Mares de Garopaba](/empreendimento/386780). E se quiser entender a praia antes de decidir, o [guia da Praia da Gamboa](/guias/praia-da-gamboa-garopaba) ajuda a ter uma visão do dia a dia por lá.
`,
  faq: [
    {
      pergunta: 'Quais documentos pedir antes de comprar um terreno?',
      resposta:
        'O básico é a certidão de inteiro teor da matrícula atualizada, certidões negativas do vendedor (cíveis, fiscais, trabalhistas e de protesto), certidão negativa de débitos municipais do lote e a consulta de viabilidade na prefeitura.',
    },
    {
      pergunta: 'Como saber se um loteamento é regular?',
      resposta:
        'Um loteamento regular tem projeto aprovado pela prefeitura e registro no Cartório de Registro de Imóveis, e cada lote tem matrícula própria. Peça o número da matrícula do lote e consulte no cartório.',
    },
    {
      pergunta: 'Posso financiar a compra de um terreno?',
      resposta:
        'Alguns bancos têm linhas para terreno, e outros só financiam terreno junto com a construção. As condições costumam ser diferentes das do financiamento de imóvel pronto, então vale simular em mais de uma instituição.',
    },
    {
      pergunta: 'O que é terreno de marinha?',
      resposta:
        'É uma faixa próxima ao mar que pertence à União e é administrada pela Secretaria do Patrimônio da União. Quem ocupa paga taxas anuais e, na venda, há cobrança de laudêmio.',
    },
    {
      pergunta: 'Comprar posse de terreno é seguro?',
      resposta:
        'A posse não dá a propriedade registrada. Você depende de usucapião ou de regularização para ter escritura. Pode ser viável em casos específicos, mas exige preço compatível com o risco e orientação de um advogado.',
    },
    {
      pergunta: 'Qual a diferença entre loteamento e condomínio de lotes?',
      resposta:
        'No loteamento as ruas e áreas verdes se tornam públicas. No condomínio de lotes elas pertencem aos condôminos, que pagam taxa condominial e seguem convenção e regras próprias de construção.',
    },
  ],
}
