'use server';
// Toda ação confere o login antes de fazer qualquer coisa: o layout não protege ações.
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { abrirSessao, exigirAdmin, fecharSessao, senhaCorreta } from '@/lib/admin';
import { comAviso } from '@/lib/avisos';
import { slugificar } from '@/lib/site';
import {
  STATUS, Status, Tema, Parlamentar,
  alternarParlamentar, alternarTema, ativarParlamentar, mudarStatus, salvarTema,
  carregarRobo, guardarTesteMotor, salvarConfigRobo,
} from '@/lib/dados';
import {
  type AjustesAvulsa, type EntradaFiltros, type Motor, type Previa,
  calcularPreviaAvulsa, dispararAvulsa, dispararExecucao, testarMotor,
} from '@/lib/robo';
import { excluirDescartadas, marcarParaReanalise, publicarPendentes, salvarPrecoIa } from '@/lib/dados';
import { carregarParametros, resetarBanco, salvarParametros, salvarConfigVotacoes } from '@/lib/dados';
import {
  TIPOS_VOTACAO, type StatusResultado, type TemaNovoSugerido, type TipoVotacao, corrigirTipoVotacao, decidirResultado,
  definirProjetosDaCitacao, removerVinculo, salvarProjeto,
} from '@/lib/dados';
import {
  PERIODO_MAXIMO, atualizarSituacaoAgora, buscarVotosDaVotacao, classificarProjetoAgora, dispararColeta,
} from '@/lib/votacoes';
import { lerPalavras, slugTema } from '@/scripts/projetos-ia.mjs';
import { dispararVinculo } from '@/lib/vinculos';
import { validarValor } from '@/lib/parametros.mjs';
import { FRASE_RESET } from '@/lib/reset';
import { CONFIG_PADRAO } from '@/scripts/execucao.mjs';
import { MODELO_VALIDO, MOTORES, rotuloMotor } from '@/scripts/ia.mjs';
import { PARALELO_MAX } from '@/scripts/selecao.mjs';

const texto = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const lista = (s: string) => [...new Set(s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean))];
const voltar = (f: FormData, padrao: string) => {
  const destino = texto(f, 'voltar');
  // Só caminhos internos do painel.
  return destino.startsWith('/admin') && !destino.startsWith('//') ? destino : padrao;
};

export async function entrar(form: FormData) {
  if (!senhaCorreta(texto(form, 'senha'))) {
    await new Promise((ok) => setTimeout(ok, 1000)); // freia tentativas em série
    redirect('/admin/login?erro=1');
  }
  await abrirSessao();
  redirect('/admin/estatisticas');
}

export async function sair() {
  await fecharSessao();
  redirect('/admin/login');
}

export async function definirStatus(form: FormData) {
  await exigirAdmin();
  const status = texto(form, 'status') as Status;
  if (!STATUS.includes(status)) throw new Error('Status inválido');
  await mudarStatus(texto(form, 'id'), status);
  revalidatePath('/', 'layout');
  const retirada = status === 'descartada' && texto(form, 'de') === 'publicada';
  redirect(comAviso(voltar(form, '/admin'), retirada ? 'retirada' : status));
}

export async function publicarTodas(form: FormData) {
  await exigirAdmin();
  const n = await publicarPendentes(texto(form, 'assinatura'));
  revalidatePath('/', 'layout');
  redirect(comAviso('/admin?status=pendente', n === null ? 'fila-mudou' : 'todas-publicadas'));
}

// Sem `id`: todas as descartadas.
export async function projetosDaCitacaoAcao(form: FormData) {
  await exigirAdmin();
  await definirProjetosDaCitacao(texto(form, 'id'), form.getAll('projetos').map(Number));
  revalidatePath('/', 'layout');
  redirect(comAviso(voltar(form, '/admin'), 'citacao-projetos'));
}

export async function vincularAcao(form: FormData) {
  await exigirAdmin();
  const dias = ['30', '90', '365'].includes(texto(form, 'dias')) ? Number(texto(form, 'dias')) : null;
  const r = await dispararVinculo({ dias, todas: form.get('todas') === 'on' });
  revalidatePath('/admin/projetos');
  redirect(comAviso('/admin/projetos?aba=citacoes', r === 'iniciada' ? 'vinculo-iniciado' : 'vinculo-ocupado'));
}

export async function removerVinculoAcao(form: FormData) {
  await exigirAdmin();
  await removerVinculo(texto(form, 'citacao'), Number(texto(form, 'projeto')));
  revalidatePath('/', 'layout');
  redirect(comAviso('/admin/projetos?aba=citacoes', 'vinculo-removido'));
}

export async function excluirDescartada(form: FormData) {
  await exigirAdmin();
  const id = texto(form, 'id');
  await excluirDescartadas(id || undefined);
  revalidatePath('/', 'layout');
  redirect(comAviso(voltar(form, '/admin?status=descartada'), id ? 'excluida' : 'descartadas-excluidas'));
}

export async function gravarTema(form: FormData) {
  await exigirAdmin();
  const original = texto(form, 'original') || undefined;
  const nome = texto(form, 'nome');
  const tipo = texto(form, 'tipo') === 'projeto' ? 'projeto' : 'tema';
  const palavrasChave = lista(texto(form, 'palavrasChave'));
  const slug = original ?? slugificar(texto(form, 'slug') || nome);
  const erro = !nome ? 'nome' : !slug ? 'slug' : !palavrasChave.length ? 'palavras' : '';
  const aqui = original ? `/admin/temas?editar=${encodeURIComponent(original)}` : '/admin/temas?novo=1';
  if (erro) redirect(`${aqui}&erro=${erro}`);

  const tema: Tema = { slug, nome, tipo, ativo: true, palavrasChave };
  const opcional = { descricao: texto(form, 'descricao'), ementa: texto(form, 'ementa'), link: texto(form, 'link') };
  if (opcional.descricao) tema.descricao = opcional.descricao;
  if (tipo === 'projeto' && opcional.ementa) tema.ementa = opcional.ementa;
  if (tipo === 'projeto' && /^https?:\/\//.test(opcional.link)) tema.link = opcional.link;

  try {
    await salvarTema(tema, original);
  } catch {
    redirect(`${aqui}&erro=duplicado`);
  }
  revalidatePath('/', 'layout');
  redirect(comAviso('/admin/temas', original ? 'tema-salvo' : 'tema-criado'));
}

export async function trocarTema(form: FormData) {
  await exigirAdmin();
  const ativo = await alternarTema(texto(form, 'slug'));
  revalidatePath('/', 'layout');
  redirect(comAviso('/admin/temas', ativo ? 'tema-ativado' : 'tema-desativado'));
}

export async function adicionarParlamentar(form: FormData) {
  await exigirAdmin();
  const id = Number(texto(form, 'id'));
  if (!Number.isInteger(id) || id <= 0) throw new Error('Id inválido');
  await ativarParlamentar({
    id,
    casa: texto(form, 'casa') === 'senado' ? 'senado' : 'camara',
    nome: texto(form, 'nome'),
    partido: texto(form, 'partido'),
    uf: texto(form, 'uf'),
  });
  // Sem isto, o roteador reaproveita a tela guardada do mesmo endereço (?aviso=...) a partir do segundo
  // clique, e o botão não vira "acompanhado".
  revalidatePath('/', 'layout');
  redirect(comAviso(voltar(form, '/admin/parlamentares'), 'parlamentar-acompanhado'));
}

export async function trocarParlamentar(form: FormData) {
  await exigirAdmin();
  const casa = texto(form, 'casa') as Parlamentar['casa'];
  const ativo = await alternarParlamentar(casa === 'senado' ? 'senado' : 'camara', Number(texto(form, 'id')));
  revalidatePath('/', 'layout');
  redirect(comAviso(voltar(form, '/admin/parlamentares'), ativo ? 'parlamentar-ativado' : 'parlamentar-desativado'));
}

// ---------- Robô e IA ----------

const inteiro = (f: FormData, k: string, min: number, max: number, padrao: number) => {
  const n = Math.floor(Number(texto(f, k)));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
};
const motorDoForm = (f: FormData): Motor => {
  const m = texto(f, 'motor');
  if (!(m in MOTORES)) throw new Error('Motor inválido');
  return m as Motor;
};

export async function salvarRobo(form: FormData) {
  await exigirAdmin();
  const { config } = await carregarRobo(CONFIG_PADRAO);
  // Cada aba do painel salva só a sua parte: "motor" (motor, modelos, paralelo) ou "agendamento"
  // (agendamento, dias, limite). O resto fica como estava.
  const secao = texto(form, 'secao') === 'agendamento' ? 'agendamento' : 'motor';
  const nova = { ...config, modelos: { ...config.modelos } };
  if (secao === 'motor') {
    for (const id of Object.keys(MOTORES)) {
      const valor = texto(form, `modelo_${id}`);
      if (form.has(`modelo_${id}`)) nova.modelos[id] = MODELO_VALIDO.test(valor) ? valor : nova.modelos[id];
    }
    nova.motor = motorDoForm(form);
    nova.paralelo = inteiro(form, 'paralelo', 1, PARALELO_MAX, config.paralelo);
  } else {
    nova.agendamento = { ativo: form.get('agendado') === 'on', intervaloHoras: inteiro(form, 'intervalo', 1, 168, 6) };
    nova.dias = inteiro(form, 'dias', 1, 60, config.dias);
    nova.limite = inteiro(form, 'limite', 1, 500, config.limite);
  }
  await salvarConfigRobo({
    motor: nova.motor, modelos: nova.modelos, agendamento: nova.agendamento,
    dias: nova.dias, limite: nova.limite, paralelo: nova.paralelo,
  });
  revalidatePath('/admin/robo');
  redirect(comAviso(`/admin/robo?aba=${secao}`, 'robo-salvo'));
}

export async function executarAgora(form: FormData) {
  await exigirAdmin();
  const r = await dispararExecucao('manual', { dias: inteiro(form, 'dias', 1, 60, 3) });
  revalidatePath('/admin/robo');
  redirect(comAviso('/admin/robo', r === 'iniciada' ? 'execucao-iniciada' : 'execucao-ocupada'));
}

export async function testarMotorAcao(form: FormData) {
  await exigirAdmin();
  const motor = motorDoForm(form);
  const { config } = await carregarRobo(CONFIG_PADRAO);
  // O botão fica dentro do formulário de configuração: testa o que está na tela, mesmo sem salvar.
  const r = await testarMotor(motor, texto(form, `modelo_${motor}`) || config.modelos[motor] || '');
  const quando = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  await guardarTesteMotor({ ...r, quando });
  revalidatePath('/admin/robo');
  redirect(comAviso('/admin/robo?aba=motor', r.ok ? 'teste-ok' : 'teste-erro'));
}

// Só a seleção: analisa as falas que já aguardam análise, sem coletar (até o limite configurado).
export async function analisarPendentes() {
  await exigirAdmin();
  const r = await dispararExecucao('manual', { semColeta: true });
  revalidatePath('/admin/robo');
  redirect(comAviso('/admin/robo', r === 'iniciada' ? 'analise-iniciada' : 'execucao-ocupada'));
}

// ---------- Coleta de votações (aba Votações) ----------

const DIA = /^\d{4}-\d{2}-\d{2}$/;

export async function coletarVotacoesAgora(form: FormData) {
  await exigirAdmin();
  const voltar = '/admin/robo?aba=votacoes';
  const rotina = texto(form, 'rotina');
  let r: 'iniciada' | 'ocupada';
  if (rotina === 'pauta' || rotina === 'situacao') {
    r = await dispararColeta({ rotina, origem: 'manual' });
  } else {
    const de = texto(form, 'de');
    const ate = texto(form, 'ate');
    const dias = (Date.parse(ate) - Date.parse(de)) / 86_400_000;
    if (!DIA.test(de) || !DIA.test(ate) || !(dias >= 0 && dias < PERIODO_MAXIMO)) redirect(comAviso(voltar, 'votacoes-periodo'));
    r = await dispararColeta({ rotina: 'votacoes', origem: 'manual', de, ate });
  }
  revalidatePath('/admin/robo');
  redirect(comAviso(voltar, r === 'iniciada' ? 'votacoes-iniciada' : 'votacoes-ocupada'));
}

export async function salvarVotacoes(form: FormData) {
  await exigirAdmin();
  await salvarConfigVotacoes({ agendamento: { ativo: form.get('agendado') === 'on' } });
  revalidatePath('/admin/robo');
  redirect(comAviso('/admin/robo?aba=votacoes', 'votacoes-salvo'));
}

// ---------- Projetos e resultados (/admin/projetos) ----------

export async function salvarProjetoAcao(form: FormData) {
  await exigirAdmin();
  const id = Number(texto(form, 'id'));
  const acompanhar = form.get('acompanhar') === 'on';
  const antes = texto(form, 'acompanharAntes') === '1';
  // Tema novo sugerido pela IA, como o admin deixou: desmarcado = recusado; sem nome ou palavras, fica como estava.
  let temaNovo: TemaNovoSugerido | null | undefined;
  if (texto(form, 'temSugestao') === '1') {
    const nome = texto(form, 'temaNome').slice(0, 80);
    const palavrasChave = lerPalavras(texto(form, 'temaPalavras'));
    temaNovo = form.get('criarTema') !== 'on' ? null
      : nome && slugTema(nome) && palavrasChave.length
        ? { nome, slug: slugTema(nome), descricao: texto(form, 'temaDescricao').slice(0, 300), palavrasChave }
        : undefined;
  }
  const { criado } = await salvarProjeto(id, {
    acompanhar,
    apelido: texto(form, 'apelido').slice(0, 200),
    resumo: texto(form, 'resumo').slice(0, 2000),
    temas: form.getAll('temas').map(String),
    temaNovo,
  });
  // Começou a acompanhar: a situação nas Casas é lida agora (falha só gera aviso no log; a rotina das 6h tenta de novo).
  if (acompanhar && !antes) {
    await atualizarSituacaoAgora(id).catch((e) => console.error('[projetos] situação:', (e as Error).message));
  }
  revalidatePath('/admin/projetos');
  revalidatePath('/', 'layout'); // página pública, lista de projetos e feed mudam com "acompanhar"
  redirect(comAviso(`/admin/projetos/${id}`,
    criado ? 'projeto-tema-criado' : acompanhar && !antes ? 'projeto-acompanhado' : 'projeto-salvo'));
}

export async function classificarProjetoAcao(form: FormData) {
  await exigirAdmin();
  const id = Number(texto(form, 'id'));
  const r = await classificarProjetoAgora(id).catch((e) => {
    console.error('[projetos] classificar:', (e as Error).message);
    return null;
  });
  revalidatePath('/admin/projetos');
  redirect(comAviso(`/admin/projetos/${id}`, r && r.feitos ? 'projeto-classificado' : 'projeto-classificacao-erro'));
}

export async function corrigirVotacaoAcao(form: FormData) {
  await exigirAdmin();
  const tipo = texto(form, 'tipo') as TipoVotacao;
  if (!(tipo in TIPOS_VOTACAO)) throw new Error('Tipo inválido.');
  const votacaoId = Number(texto(form, 'votacao'));
  const { projetoId, buscarVotos } = await corrigirTipoVotacao(votacaoId, tipo);
  let aviso: 'votacao-corrigida' | 'votacao-com-votos' | 'votacao-sem-votos' = 'votacao-corrigida';
  if (buscarVotos) {
    aviso = await buscarVotosDaVotacao(votacaoId).then((n) => (n > 0 ? 'votacao-com-votos' : 'votacao-sem-votos'),
      (e) => { console.error('[votações] buscar votos:', (e as Error).message); return 'votacao-sem-votos'; });
  }
  revalidatePath('/admin/projetos');
  revalidatePath('/', 'layout');
  redirect(comAviso(projetoId ? `/admin/projetos/${projetoId}` : '/admin/projetos', aviso));
}

const AVISO_RESULTADO = {
  publicar: 'resultado-publicado', descartar: 'resultado-descartado', retirar: 'resultado-retirado', salvar: 'resultado-salvo',
} as const;

export async function decidirResultadoAcao(form: FormData) {
  await exigirAdmin();
  const acao = texto(form, 'acao');
  const status: StatusResultado | null =
    acao === 'publicar' ? 'publicada' : acao === 'descartar' ? 'descartada' : acao === 'retirar' ? 'pendente' : null;
  const atual = texto(form, 'status') as StatusResultado;
  if (!(acao in AVISO_RESULTADO)) throw new Error('Ação inválida.');
  await decidirResultado(Number(texto(form, 'id')), status ?? atual, texto(form, 'titulo') || undefined);
  revalidatePath('/admin/projetos');
  revalidatePath('/', 'layout');
  redirect(comAviso(`/admin/projetos?aba=resultados&status=${atual}`, AVISO_RESULTADO[acao as keyof typeof AVISO_RESULTADO]));
}

// ---------- Execução avulsa (parlamentares e/ou temas, período próprio) ----------

async function lerAvulsa(form: FormData) {
  const { config } = await carregarRobo(CONFIG_PADRAO);
  const motor = motorDoForm(form);
  const modelo = texto(form, 'modelo');
  const entrada: EntradaFiltros = {
    parlamentares: form.getAll('parlamentares').map(String),
    temas: form.getAll('temas').map(String),
    de: texto(form, 'de'),
    ate: texto(form, 'ate'),
  };
  const ajustes: AjustesAvulsa = {
    motor,
    modelo: MODELO_VALIDO.test(modelo) ? modelo : (config.modelos[motor] ?? ''),
    limite: inteiro(form, 'limite', 1, 500, config.limite),
    paralelo: inteiro(form, 'paralelo', 1, PARALELO_MAX, config.paralelo),
  };
  return { entrada, ajustes };
}

export type ResultadoPrevia =
  | { ok: true; previa: Previa; resumo: string; motor: string; assinatura: string }
  | { ok: false; erro: string; assinatura: string }
  | null;

// Prévia (useActionState no painel): não executa nada. Devolve a assinatura do formulário que a
// pediu: o painel só libera "Executar" enquanto o formulário continuar igual.
export async function calcularPreviaAcao(_anterior: ResultadoPrevia, form: FormData): Promise<ResultadoPrevia> {
  await exigirAdmin();
  const assinatura = texto(form, 'assinatura');
  const { entrada, ajustes } = await lerAvulsa(form);
  const r = await calcularPreviaAvulsa(entrada, ajustes);
  return r.ok ? { ...r, motor: rotuloMotor(ajustes.motor, ajustes.modelo), assinatura } : { ...r, assinatura };
}

export async function executarAvulsaAcao(form: FormData) {
  await exigirAdmin();
  const { entrada, ajustes } = await lerAvulsa(form);
  const r = await dispararAvulsa(entrada, ajustes);
  revalidatePath('/admin/robo');
  const aviso = r.estado === 'iniciada' ? 'avulsa-iniciada' : r.estado === 'ocupada' ? 'execucao-ocupada' : 'avulsa-invalida';
  redirect(comAviso('/admin/robo?aba=avulsa', aviso));
}

// Devolve à seleção as falas de um período (exceto as de citação já decidida) e já dispara a execução.
export async function reanalisar(form: FormData) {
  await exigirAdmin();
  await marcarParaReanalise(inteiro(form, 'dias', 1, 365, 30));
  const r = await dispararExecucao('manual', { dias: 1 });
  revalidatePath('/admin/robo');
  redirect(comAviso('/admin/robo', r === 'iniciada' ? 'reanalise-iniciada' : 'reanalise-agendada'));
}

// Preço por milhão de tokens para um modelo sem preço (ou para corrigir o preço manual).
export async function salvarPrecoIaAcao(form: FormData) {
  await exigirAdmin();
  const destino = voltar(form, '/admin/robo');
  const motor = texto(form, 'motor');
  const modelo = texto(form, 'modelo');
  const numero = (k: string) => {
    const v = texto(form, k).replace(',', '.');
    return v === '' ? NaN : Number(v);
  };
  const entrada = numero('entrada');
  const saida = numero('saida');
  const cacheBruto = texto(form, 'entrada_cache');
  const entradaCache = cacheBruto === '' ? entrada : numero('entrada_cache');
  const valido = (n: number) => Number.isFinite(n) && n >= 0 && n < 10_000;
  if (!(motor in MOTORES) || !modelo || !MODELO_VALIDO.test(modelo) || ![entrada, saida, entradaCache].every(valido)) {
    redirect(comAviso(destino, 'preco-invalido'));
  }
  await salvarPrecoIa(motor, modelo, { entrada, entradaCache, saida });
  revalidatePath('/admin/robo');
  redirect(comAviso(destino, 'preco-salvo'));
}

// Configurações do site: confere todos os campos antes de gravar; um inválido e nada é salvo.
export async function salvarConfiguracoes(form: FormData) {
  await exigirAdmin();
  const valores: Record<string, string> = {};
  for (const p of await carregarParametros()) {
    const r = validarValor(p, form.get(`p:${p.chave}`) as string | null);
    if (!r.ok) redirect(comAviso(`/admin/configuracoes?erro=${encodeURIComponent(p.chave)}`, 'configuracao-invalida'));
    valores[p.chave] = r.valor;
  }
  await salvarParametros(valores);
  revalidatePath('/', 'layout');
  redirect(comAviso('/admin/configuracoes', 'configuracoes-salvas'));
}

// Reset geral: só com a frase digitada (conferida aqui também, não só no navegador).
export async function resetarTudo(form: FormData) {
  await exigirAdmin();
  if (String(form.get('confirmacao') ?? '').trim() !== FRASE_RESET) {
    redirect(comAviso('/admin/configuracoes', 'reset-nao-confirmado'));
  }
  const r = await resetarBanco();
  revalidatePath('/', 'layout');
  redirect(comAviso('/admin/configuracoes', r === 'ok' ? 'reset-feito' : 'reset-ocupado'));
}
