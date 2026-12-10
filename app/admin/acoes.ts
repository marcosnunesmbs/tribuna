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
import { type Motor, dispararExecucao, testarMotor } from '@/lib/robo';
import { excluirDescartadas, marcarParaReanalise, publicarPendentes, salvarPrecoIa } from '@/lib/dados';
import { carregarParametros, salvarParametros } from '@/lib/dados';
import { validarValor } from '@/lib/parametros.mjs';
import { CONFIG_PADRAO } from '@/scripts/execucao.mjs';
import { MODELO_VALIDO, MOTORES } from '@/scripts/ia.mjs';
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
  redirect(comAviso(voltar(form, '/admin/parlamentares'), 'parlamentar-acompanhado'));
}

export async function trocarParlamentar(form: FormData) {
  await exigirAdmin();
  const casa = texto(form, 'casa') as Parlamentar['casa'];
  const ativo = await alternarParlamentar(casa === 'senado' ? 'senado' : 'camara', Number(texto(form, 'id')));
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
  const modelos = { ...config.modelos };
  for (const id of Object.keys(MOTORES)) {
    const valor = texto(form, `modelo_${id}`);
    if (form.has(`modelo_${id}`)) modelos[id] = MODELO_VALIDO.test(valor) ? valor : modelos[id];
  }
  await salvarConfigRobo({
    motor: motorDoForm(form),
    modelos,
    agendamento: { ativo: form.get('agendado') === 'on', intervaloHoras: inteiro(form, 'intervalo', 1, 168, 6) },
    dias: inteiro(form, 'dias', 1, 60, 3),
    limite: inteiro(form, 'limite', 1, 500, 40),
    paralelo: inteiro(form, 'paralelo', 1, PARALELO_MAX, 1),
  });
  revalidatePath('/admin/robo');
  redirect(comAviso('/admin/robo', 'robo-salvo'));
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
  redirect(comAviso('/admin/robo', r.ok ? 'teste-ok' : 'teste-erro'));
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
