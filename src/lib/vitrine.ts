import type { Property } from '@/lib/jetimob'

// Campos que a vitrine (/imoveis, /favoritos) usa no navegador; o resto fica
// fora do payload enviado à página
export function paraVitrine(p: Property): Property {
  return {
    codigo: p.codigo,
    exclusividade: p.exclusividade,
    titulo_anuncio: p.titulo_anuncio,
    contrato: p.contrato,
    status: p.status,
    tipo: p.tipo,
    subtipo: p.subtipo,
    dormitorios: p.dormitorios,
    suites: p.suites,
    banheiros: p.banheiros,
    garagens: p.garagens,
    area_total: p.area_total,
    area_privativa: p.area_privativa,
    area_util: p.area_util,
    medida: p.medida,
    valor_venda: p.valor_venda,
    valor_locacao: p.valor_locacao,
    valor_temporada: p.valor_temporada,
    valor_venda_visivel: p.valor_venda_visivel,
    valor_locacao_visivel: p.valor_locacao_visivel,
    endereco_bairro: p.endereco_bairro,
    endereco_cidade: p.endereco_cidade,
    data_cadastro: p.data_cadastro,
    data_atualizacao: p.data_atualizacao,
    imagens: p.imagens?.length ? [p.imagens[0]] : [],
  } as Property
}
