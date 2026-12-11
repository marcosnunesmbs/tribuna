// Mensagens dos toasts do painel. As ações redirecionam com ?aviso=<código>.
export const AVISOS = {
  publicada: { texto: 'Citação publicada no feed.', tipo: 'sucesso' },
  descartada: { texto: 'Citação descartada.', tipo: 'info' },
  retirada: { texto: 'Citação retirada do feed.', tipo: 'info' },
  pendente: { texto: 'Citação voltou para pendentes.', tipo: 'info' },
  'todas-publicadas': { texto: 'Todas as pendentes foram publicadas no feed.', tipo: 'sucesso' },
  'fila-mudou': { texto: 'A fila mudou desde que você abriu a página (o robô trouxe ou trocou citações). Nada foi publicado: confira e tente de novo.', tipo: 'erro' },
  excluida: { texto: 'Citação excluída permanentemente.', tipo: 'info' },
  'descartadas-excluidas': { texto: 'Descartadas excluídas permanentemente.', tipo: 'info' },
  'tema-criado': { texto: 'Tema criado.', tipo: 'sucesso' },
  'tema-salvo': { texto: 'Tema salvo.', tipo: 'sucesso' },
  'tema-ativado': { texto: 'Tema reativado.', tipo: 'sucesso' },
  'tema-desativado': { texto: 'Tema desativado. As citações já publicadas continuam no feed.', tipo: 'info' },
  'parlamentar-acompanhado': { texto: 'Parlamentar acompanhado. Entra na próxima importação.', tipo: 'sucesso' },
  'parlamentar-ativado': { texto: 'Parlamentar reativado.', tipo: 'sucesso' },
  'parlamentar-desativado': { texto: 'Parlamentar desativado. As citações já publicadas continuam no feed.', tipo: 'info' },
  'robo-salvo': { texto: 'Configuração do robô salva.', tipo: 'sucesso' },
  'execucao-iniciada': { texto: 'Execução iniciada. Acompanhe abaixo.', tipo: 'sucesso' },
  'execucao-ocupada': { texto: 'Já há uma execução rodando. Espere ela terminar.', tipo: 'info' },
  'analise-iniciada': { texto: 'Análise iniciada, sem coleta. Acompanhe abaixo.', tipo: 'sucesso' },
  'avulsa-iniciada': { texto: 'Execução avulsa iniciada. Acompanhe abaixo.', tipo: 'sucesso' },
  'avulsa-invalida': { texto: 'Execução avulsa não iniciada: filtros inválidos. Calcule a prévia de novo.', tipo: 'erro' },
  'reanalise-iniciada': { texto: 'Falas devolvidas à seleção. Execução iniciada.', tipo: 'sucesso' },
  'reanalise-agendada': { texto: 'Falas devolvidas à seleção. Entram quando a execução atual terminar ou na próxima.', tipo: 'info' },
  'teste-ok': { texto: 'O motor respondeu. Veja o resultado no painel.', tipo: 'sucesso' },
  'teste-erro': { texto: 'O teste do motor falhou. Veja o motivo no painel.', tipo: 'erro' },
  'preco-salvo': { texto: 'Preço salvo. O custo das chamadas sem preço desse modelo foi recalculado.', tipo: 'sucesso' },
  'configuracoes-salvas': { texto: 'Configurações salvas.', tipo: 'sucesso' },
  'configuracao-invalida': { texto: 'Nada foi salvo: há um valor inválido. Confira o campo marcado.', tipo: 'erro' },
  'preco-invalido': { texto: 'Preço inválido: informe números maiores ou iguais a zero.', tipo: 'erro' },
  'reset-feito': { texto: 'Dados apagados. Parlamentares, temas e configurações continuam: a próxima execução do robô começa do zero.', tipo: 'sucesso' },
  'reset-ocupado': { texto: 'Nada foi apagado: o robô está rodando. Espere a execução terminar e tente de novo.', tipo: 'erro' },
  'reset-nao-confirmado': { texto: 'Nada foi apagado: a frase de confirmação não confere.', tipo: 'erro' },
} as const satisfies Record<string, { texto: string; tipo: 'sucesso' | 'info' | 'erro' }>;

export type CodigoAviso = keyof typeof AVISOS;

// Acrescenta ?aviso= a um caminho interno, mantendo os outros parâmetros e a âncora (#).
export function comAviso(caminho: string, aviso: CodigoAviso) {
  const url = new URL(caminho, 'http://interno');
  url.searchParams.set('aviso', aviso);
  return `${url.pathname}${url.search}${url.hash}`;
}
