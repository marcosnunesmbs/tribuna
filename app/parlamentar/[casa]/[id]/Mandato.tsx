// Aba "Mandato" do perfil: dados oficiais do ano na Casa (lib/mandato.ts, cópia de até 12 h) e as contagens do
// próprio Tribuna, sempre ao vivo. Cada seção só aparece se a Casa publicou e a leitura deu certo.
import type { ReactNode } from 'react';
import { type Mandato as DadosMandato, dadosDoMandato } from '@/lib/mandato';
import { urlOficialParlamentar } from '@/lib/site';

type Props = {
  casa: 'camara' | 'senado';
  id: number;
  tribuna: { citacoes: number; votos: number; diferentes: number };
};

type Trio = { presente: number; justificadas: number; naoJustificadas: number };
type Cargo = { cargo: string; orgao: string; desde: string | null; ate: string | null };

const n = (v: number) => v.toLocaleString('pt-BR');
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const pct = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : 0);
const largura = (parte: number, total: number) => `${total > 0 ? Math.max(0, Math.min(100, (parte / total) * 100)) : 0}%`;
const dataBr = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const LETRAS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const NOME_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function Secao({ titulo, nota, children }: { titulo: string; nota?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-b border-base-300 px-4 py-4">
      <h2 className="flex flex-wrap items-baseline justify-between gap-x-3 font-semibold">
        {titulo}
        {nota && <span className="text-sm font-normal text-base-content/60">{nota}</span>}
      </h2>
      {children}
    </section>
  );
}

/** Barra empilhada (com 2 px entre as partes) e a legenda com os números escritos. */
function Barra({ partes }: { partes: { valor: number; cor: string; rotulo: string }[] }) {
  const total = partes.reduce((s, p) => s + p.valor, 0);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-base-200">
        {partes.filter((p) => p.valor > 0).map((p) => (
          <span key={p.rotulo} className={`h-full ${p.cor}`} style={{ width: largura(p.valor, total) }} />
        ))}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-base-content/70">
        {partes.map((p) => (
          <span key={p.rotulo} className="inline-flex items-center gap-1.5">
            <span className={`inline-block size-2.5 rounded-sm ${p.cor}`} aria-hidden="true" />
            <strong className="tabular-nums text-base-content">{n(p.valor)}</strong> {p.rotulo}
          </span>
        ))}
      </p>
    </div>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-3 text-sm">
      <span className="pt-0.5">{rotulo}</span>
      {children}
    </div>
  );
}

function Numeros({ itens }: { itens: [number | null | undefined, string][] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {itens.filter(([v]) => v != null).map(([v, rotulo]) => (
        <div key={rotulo}>
          <strong className="block text-2xl font-bold tabular-nums">{n(v as number)}</strong>
          <span className="block text-sm leading-tight text-base-content/60">{rotulo}</span>
        </div>
      ))}
    </div>
  );
}

function trio(t: Trio, unidade: string): { valor: number; cor: string; rotulo: string }[] {
  return [
    { valor: t.presente, cor: 'bg-voto-sim', rotulo: `${unidade} com presença` },
    { valor: t.justificadas, cor: 'bg-voto-abs', rotulo: 'ausências justificadas' },
    { valor: t.naoJustificadas, cor: 'bg-voto-nao', rotulo: 'não justificadas' },
  ];
}

function Presenca({ m }: { m: DadosMandato }) {
  const p = m.presenca as Record<string, unknown> | undefined;
  if (!p) return null;
  if (m.casa === 'camara') {
    const { plenario, comissoes } = p as { plenario: Trio; comissoes: Trio };
    return (
      <Secao titulo={`Presença em ${m.ano}`} nota="como a Câmara registra">
        <Linha rotulo="Plenário"><Barra partes={trio(plenario, 'dias')} /></Linha>
        <Linha rotulo="Comissões"><Barra partes={trio(comissoes, 'reuniões')} /></Linha>
      </Secao>
    );
  }
  const { votacoes: v, licencas } = p as { votacoes: { total: number; votou: number; afastado: number; ausente: number };
    licencas?: { licencas: number; dias: number } };
  if (!v.total) return null;
  return (
    <Secao titulo={`Votações nominais em ${m.ano}`} nota="Plenário do Senado">
      <p className="text-sm">Votou em <strong className="tabular-nums">{n(v.votou)}</strong> de {n(v.total)} votações nominais ({pct(v.votou, v.total)}%).</p>
      <Barra partes={[
        { valor: v.votou, cor: 'bg-voto-sim', rotulo: 'votou' },
        { valor: v.afastado, cor: 'bg-voto-abs', rotulo: 'em licença ou missão' },
        { valor: v.ausente, cor: 'bg-voto-nao', rotulo: 'não compareceu' },
      ]} />
      <p className="text-sm text-base-content/60">
        O Senado não publica contagem de presença em sessões; esta é a participação nas votações nominais.
        {licencas && licencas.licencas > 0 && <> Licenças oficiais no ano: {n(licencas.licencas)}, somando {n(licencas.dias)} {licencas.dias === 1 ? 'dia' : 'dias'}.</>}
      </p>
    </Secao>
  );
}

function Atividade({ m }: { m: DadosMandato }) {
  const a = m.atividade as { autoria: number; relatorias: number; votacoesNominais: number | null; discursos: number } | undefined;
  if (!a) return null;
  return (
    <Secao titulo={`Atividade em ${m.ano}`}>
      <Numeros itens={[
        [a.autoria, m.casa === 'senado' ? 'propostas de autoria ou coautoria' : 'propostas de autoria'],
        [a.relatorias, m.casa === 'senado' ? 'relatorias' : 'propostas relatadas'],
        [a.votacoesNominais, 'votações nominais no Plenário'],
        [a.discursos, m.casa === 'senado' ? 'discursos' : 'discursos no Plenário'],
      ]} />
    </Secao>
  );
}

function Cota({ m }: { m: DadosMandato }) {
  const c = m.cota as { gasto: number; limite?: number; meses?: { mes: number; valor: number; pct: number }[];
    categorias?: { nome: string; valor: number }[]; foraDaCota?: number } | undefined;
  if (!c) return null;
  if (c.limite) {
    const meses = c.meses ?? [];
    const maior = Math.max(1, ...meses.map((x) => x.valor));
    return (
      <Secao titulo="Cota parlamentar" nota={`${reais(c.gasto)} de ${reais(c.limite)} · ${pct(c.gasto, c.limite)}%`}>
        <div className="h-3.5 overflow-hidden rounded-full bg-base-200">
          <span className="block h-full bg-secondary" style={{ width: largura(c.gasto, c.limite) }} />
        </div>
        {meses.length > 0 && (
          <>
            <div className="mt-2 grid h-16 grid-cols-12 items-end gap-1" role="img"
              aria-label={meses.map((x) => `${NOME_MES[x.mes - 1]}: ${reais(x.valor)}`).join('; ')}>
              {Array.from({ length: 12 }, (_, i) => meses.find((x) => x.mes === i + 1)).map((x, i) => (
                <span key={i} title={x ? `${NOME_MES[i]}: ${reais(x.valor)} (${n(x.pct)}% do limite do mês)` : undefined}
                  className={`block rounded-t-sm ${x && x.pct > 100 ? 'bg-warning' : 'bg-secondary'}`}
                  style={{ height: x ? `${Math.max(2, (x.valor / maior) * 100)}%` : '0' }} />
              ))}
            </div>
            <div className="grid grid-cols-12 gap-1 text-center text-xs text-base-content/60" aria-hidden="true">
              {LETRAS.map((l, i) => <span key={i}>{l}</span>)}
            </div>
            {meses.some((x) => x.pct > 100) && (
              <p className="flex items-center gap-1.5 text-sm text-base-content/60">
                <span className="inline-block size-2.5 rounded-sm bg-warning" aria-hidden="true" />
                Mês acima do limite mensal: a cota acumula o que sobrou nos meses anteriores.
              </p>
            )}
          </>
        )}
      </Secao>
    );
  }
  const cats = c.categorias ?? [];
  const maior = Math.max(1, ...cats.map((x) => x.valor));
  return (
    <Secao titulo="Cota parlamentar (CEAPS)" nota={`${reais(c.gasto)} no ano`}>
      {cats.map((x) => (
        <div key={x.nome} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] items-center gap-3 text-sm max-sm:grid-cols-1 max-sm:gap-1">
          <span>{x.nome}</span>
          <div className="flex items-center gap-2">
            <span className="block h-3 rounded-full bg-secondary" style={{ width: largura(x.valor, maior) }} />
            <strong className="shrink-0 tabular-nums">{reais(x.valor)}</strong>
          </div>
        </div>
      ))}
      {c.foraDaCota != null && c.foraDaCota > 0 && (
        <p className="text-sm text-base-content/60">Fora da cota (passagens oficiais, correios, material): {reais(c.foraDaCota)}.</p>
      )}
    </Secao>
  );
}

function Gabinete({ m }: { m: DadosMandato }) {
  const g = m.gabinete as { gasto?: number; limite?: number; pessoasAtivas?: number } | undefined;
  if (!g) return null;
  const pessoas = g.pessoasAtivas != null && (
    <p className="text-sm text-base-content/70"><strong className="tabular-nums text-base-content">{n(g.pessoasAtivas)}</strong> {g.pessoasAtivas === 1 ? 'pessoa' : 'pessoas'} no gabinete</p>
  );
  if (!g.limite || g.gasto == null) return <Secao titulo="Gabinete">{pessoas}</Secao>;
  return (
    <Secao titulo="Verba de gabinete" nota={`${reais(g.gasto)} de ${reais(g.limite)} · ${pct(g.gasto, g.limite)}%`}>
      <div className="h-3.5 overflow-hidden rounded-full bg-base-200">
        <span className="block h-full bg-secondary" style={{ width: largura(g.gasto, g.limite) }} />
      </div>
      {pessoas}
    </Secao>
  );
}

function Emendas({ m, id }: { m: DadosMandato; id: number }) {
  const e = m.emendas as { descricao: string; autorizado: number; empenhado: number; pago: number }[] | undefined;
  if (!e?.length) return null;
  const maior = Math.max(1, ...e.map((x) => x.autorizado));
  return (
    <Secao titulo="Emendas ao Orçamento" nota={`as ${e.length} maiores de ${m.ano}`}>
      {e.map((x) => (
        <div key={x.descricao} className="flex flex-col gap-1 pb-1 text-sm">
          <p>{x.descricao}</p>
          <div className="relative h-3 rounded-full bg-base-200" style={{ width: largura(x.autorizado, maior) }}>
            <span className="absolute inset-y-0 left-0 rounded-full bg-primary/40" style={{ width: largura(x.empenhado, x.autorizado) }} />
            <span className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: largura(x.pago, x.autorizado) }} />
          </div>
          <p className="flex flex-wrap gap-x-4 text-base-content/70">
            <span>autorizado <strong className="tabular-nums text-base-content">{reais(x.autorizado)}</strong></span>
            <span>empenhado <strong className="tabular-nums text-base-content">{reais(x.empenhado)}</strong></span>
            <span>pago <strong className="tabular-nums text-base-content">{reais(x.pago)}</strong></span>
          </p>
        </div>
      ))}
      <a href={`https://www.camara.leg.br/deputados/${id}/todas-emendas?ano=${m.ano}`} target="_blank" rel="noopener" className="link text-sm">
        Todas as emendas no site da Câmara
      </a>
    </Secao>
  );
}

const MAX_COMISSOES = 8;

function Comissoes({ m }: { m: DadosMandato }) {
  const c = (m.comissoes as { nome: string; titulo: string }[] | undefined) ?? [];
  const cargos = (m.cargos as Cargo[] | undefined) ?? [];
  if (!c.length && !cargos.length) return null;
  const tag = (t: string, forte: boolean) => (
    <span className={`badge badge-sm shrink-0 ${forte ? 'badge-primary badge-soft' : 'badge-ghost'}`}>{t}</span>
  );
  return (
    <Secao titulo="Comissões e cargos">
      <ul className="flex flex-col gap-1.5 text-sm">
        {c.slice(0, MAX_COMISSOES).map((x) => <li key={x.nome + x.titulo} className="flex items-baseline gap-2">{tag(x.titulo, x.titulo === 'Titular')}{x.nome}</li>)}
        {cargos.map((x) => (
          <li key={x.cargo + x.orgao + x.desde} className="flex items-baseline gap-2">
            {tag('Cargo', true)}
            <span>{x.cargo}, {x.orgao}
              <span className="text-base-content/60"> · {x.ate ? `${x.desde ? `${dataBr(x.desde)} a ` : 'até '}${dataBr(x.ate)}` : x.desde ? `desde ${dataBr(x.desde)}` : ''}</span>
            </span>
          </li>
        ))}
      </ul>
      {c.length > MAX_COMISSOES && <p className="text-sm text-base-content/60">E mais {c.length - MAX_COMISSOES} {c.length - MAX_COMISSOES === 1 ? 'comissão' : 'comissões'}.</p>}
      {typeof m.frentes === 'number' && m.frentes > 0 && (
        <p className="text-sm text-base-content/60">Membro de {n(m.frentes)} {m.frentes === 1 ? 'frente parlamentar' : 'frentes parlamentares'}.</p>
      )}
    </Secao>
  );
}

function Recursos({ m }: { m: DadosMandato }) {
  const r = m.recursos as { salario?: number; imovelFuncional?: boolean | null; imovelFuncionalDesde?: string | null;
    auxilioMoradia?: boolean | null; viagens?: number } | undefined;
  if (!r) return null;
  const itens: [string, string][] = [];
  if (r.salario != null) itens.push(['Salário bruto', reais(r.salario)]);
  if (r.imovelFuncional != null) itens.push(['Imóvel funcional', r.imovelFuncional ? (r.imovelFuncionalDesde ? `Usa desde ${dataBr(r.imovelFuncionalDesde).slice(-4)}` : 'Usa') : 'Não usa']);
  if (r.auxilioMoradia != null) itens.push(['Auxílio-moradia', r.auxilioMoradia ? 'Recebe' : 'Não recebe']);
  if (r.viagens != null) itens.push(['Viagens em missão oficial', n(r.viagens)]);
  if (!itens.length) return null;
  return (
    <Secao titulo="Recursos do mandato">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {itens.map(([k, v]) => <div key={k}><dt className="text-base-content/60">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
      </dl>
    </Secao>
  );
}

function NoTribuna({ t }: { t: Props['tribuna'] }) {
  return (
    <Secao titulo="No Tribuna">
      <Numeros itens={[
        [t.citacoes, t.citacoes === 1 ? 'citação publicada' : 'citações publicadas'],
        [t.votos, 'votos em projetos acompanhados'],
        [t.diferentes, 'votos diferentes do partido'],
      ]} />
    </Secao>
  );
}

const NOME_CASA = { camara: 'Câmara dos Deputados', senado: 'Senado Federal' } as const;
const CURTO_CASA = { camara: 'A Câmara', senado: 'O Senado' } as const;

/** "2026-12-11T07:20" ou "2026-12-11 07:20:00" → "11/12/2026 às 07:20". */
const quando = (s: string) => `${dataBr(s)} às ${s.slice(11, 16)}`;

export async function Mandato({ casa, id, tribuna }: Props) {
  const { dados: m, em, falhou } = await dadosDoMandato(casa, id);
  const oficial = urlOficialParlamentar(casa, id);
  if (!m) {
    return (
      <div className="-mx-4 -mt-4">
        <div role="status" className="alert alert-soft m-4">
          <span>Não conseguimos buscar os dados do mandato agora. Eles estão no{' '}
            <a href={oficial} target="_blank" rel="noopener" className="link">perfil oficial {casa === 'camara' ? 'na Câmara' : 'no Senado'}</a>.</span>
        </div>
        <NoTribuna t={tribuna} />
      </div>
    );
  }
  const data = (m.atualizadoNaCasa as string | null) ?? em;
  return (
    <div className="-mx-4 -mt-4">
      {falhou && em && (
        <div role="status" className="alert alert-soft m-4 text-sm">
          {CURTO_CASA[casa]} não respondeu agora. Mostrando os dados de {quando(em)}.
        </div>
      )}
      <Presenca m={m} />
      <Atividade m={m} />
      <Cota m={m} />
      <Gabinete m={m} />
      {casa === 'camara' && <Emendas m={m} id={id} />}
      <Comissoes m={m} />
      <Recursos m={m} />
      <NoTribuna t={tribuna} />
      <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm text-base-content/60">
        <span>Fonte: {NOME_CASA[casa]}{data ? ` · dados de ${quando(data)}` : ''}</span>
        <a href={oficial} target="_blank" rel="noopener" className="link">Perfil no site {casa === 'camara' ? 'da Câmara' : 'do Senado'}</a>
      </p>
    </div>
  );
}
