// Unidades da federação: sigla -> nome, com a preposição usada em frases ("no Distrito Federal").
export const ESTADOS: Record<string, { nome: string; em: string }> = {
  AC: { nome: 'Acre', em: 'no Acre' }, AL: { nome: 'Alagoas', em: 'em Alagoas' }, AP: { nome: 'Amapá', em: 'no Amapá' },
  AM: { nome: 'Amazonas', em: 'no Amazonas' }, BA: { nome: 'Bahia', em: 'na Bahia' }, CE: { nome: 'Ceará', em: 'no Ceará' },
  DF: { nome: 'Distrito Federal', em: 'no Distrito Federal' }, ES: { nome: 'Espírito Santo', em: 'no Espírito Santo' },
  GO: { nome: 'Goiás', em: 'em Goiás' }, MA: { nome: 'Maranhão', em: 'no Maranhão' }, MT: { nome: 'Mato Grosso', em: 'em Mato Grosso' },
  MS: { nome: 'Mato Grosso do Sul', em: 'em Mato Grosso do Sul' }, MG: { nome: 'Minas Gerais', em: 'em Minas Gerais' },
  PA: { nome: 'Pará', em: 'no Pará' }, PB: { nome: 'Paraíba', em: 'na Paraíba' }, PR: { nome: 'Paraná', em: 'no Paraná' },
  PE: { nome: 'Pernambuco', em: 'em Pernambuco' }, PI: { nome: 'Piauí', em: 'no Piauí' }, RJ: { nome: 'Rio de Janeiro', em: 'no Rio de Janeiro' },
  RN: { nome: 'Rio Grande do Norte', em: 'no Rio Grande do Norte' }, RS: { nome: 'Rio Grande do Sul', em: 'no Rio Grande do Sul' },
  RO: { nome: 'Rondônia', em: 'em Rondônia' }, RR: { nome: 'Roraima', em: 'em Roraima' }, SC: { nome: 'Santa Catarina', em: 'em Santa Catarina' },
  SP: { nome: 'São Paulo', em: 'em São Paulo' }, SE: { nome: 'Sergipe', em: 'em Sergipe' }, TO: { nome: 'Tocantins', em: 'no Tocantins' },
};

export const nomeDoEstado = (uf: string) => ESTADOS[uf.toUpperCase()]?.nome ?? uf.toUpperCase();

// "no Distrito Federal" -> "do Distrito Federal" / "pelo Distrito Federal"; "em Goiás" -> "de Goiás" / "por Goiás".
const trocar = (uf: string, mapa: Record<string, string>) => {
  const e = ESTADOS[uf.toUpperCase()];
  if (!e) return `${mapa.em}${uf.toUpperCase()}`;
  const [prep, ...resto] = e.em.split(' ');
  return `${mapa[`${prep} `] ?? mapa.em}${resto.join(' ')}`;
};
export const doEstado = (uf: string) => trocar(uf, { 'no ': 'do ', 'na ': 'da ', 'em ': 'de ' });
export const peloEstado = (uf: string) => trocar(uf, { 'no ': 'pelo ', 'na ': 'pela ', 'em ': 'por ' });
