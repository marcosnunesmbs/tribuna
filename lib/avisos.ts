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
  'votacoes-iniciada': { texto: 'Coleta de votações iniciada. Acompanhe no histórico abaixo.', tipo: 'sucesso' },
  'votacoes-ocupada': { texto: 'Já há uma coleta de votações rodando. Espere ela terminar.', tipo: 'info' },
  'votacoes-periodo': { texto: 'Período inválido: até 30 dias, com a data inicial antes da final.', tipo: 'erro' },
  'vinculo-iniciado': { texto: 'Conferindo as citações publicadas. Os vínculos aparecem abaixo conforme a IA responde.', tipo: 'sucesso' },
  'vinculo-ocupado': { texto: 'Já há uma vinculação rodando. Espere terminar.', tipo: 'erro' },
  'vinculo-removido': { texto: 'Vínculo desfeito.', tipo: 'info' },
  'citacao-projetos': { texto: 'Projetos da citação salvos.', tipo: 'sucesso' },
  'projeto-salvo': { texto: 'Projeto salvo.', tipo: 'sucesso' },
  'projeto-acompanhado': { texto: 'Projeto acompanhado: a página dele está no ar. Resultados de votações principais entram na fila.', tipo: 'sucesso' },
  'projeto-tema-criado': { texto: 'Projeto salvo. O tema sugerido foi criado, ativo, e ligado ao projeto (o robô de falas já passa a usá-lo).', tipo: 'sucesso' },
  'projeto-classificado': { texto: 'Projeto classificado. Confira os temas sugeridos e salve.', tipo: 'sucesso' },
  'projeto-classificacao-erro': { texto: 'Não consegui classificar o projeto: veja o motor do robô em /admin/robo e tente de novo.', tipo: 'erro' },
  'votacao-corrigida': { texto: 'Tipo da votação corrigido. A coleta não muda mais essa escolha.', tipo: 'sucesso' },
  'votacao-com-votos': { texto: 'Tipo corrigido e votos de cada parlamentar buscados na Casa.', tipo: 'sucesso' },
  'votacao-sem-votos': { texto: 'Tipo corrigido, mas não consegui buscar os votos na Casa agora. Salve o tipo de novo mais tarde para tentar outra vez.', tipo: 'erro' },
  'resultado-publicado': { texto: 'Resultado publicado no feed.', tipo: 'sucesso' },
  'resultado-descartado': { texto: 'Resultado descartado.', tipo: 'info' },
  'resultado-retirado': { texto: 'Resultado retirado do feed e de volta à fila.', tipo: 'info' },
  'resultado-salvo': { texto: 'Título do resultado salvo.', tipo: 'sucesso' },
  'votacoes-salvo': { texto: 'Agendamento da coleta de votações salvo.', tipo: 'sucesso' },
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
  'reset-feito': { texto: 'Dados apagados. Parlamentares, temas, projetos e configurações continuam: a próxima execução do robô começa do zero.', tipo: 'sucesso' },
  'reset-ocupado': { texto: 'Nada foi apagado: o robô ou a coleta de votações está rodando. Espere terminar e tente de novo.', tipo: 'erro' },
  'reset-nao-confirmado': { texto: 'Nada foi apagado: a frase de confirmação não confere.', tipo: 'erro' },
} as const satisfies Record<string, { texto: string; tipo: 'sucesso' | 'info' | 'erro' }>;

export type CodigoAviso = keyof typeof AVISOS;

// Acrescenta ?aviso= a um caminho interno, mantendo os outros parâmetros e a âncora (#).
export function comAviso(caminho: string, aviso: CodigoAviso) {
  const url = new URL(caminho, 'http://interno');
  url.searchParams.set('aviso', aviso);
  return `${url.pathname}${url.search}${url.hash}`;
}
