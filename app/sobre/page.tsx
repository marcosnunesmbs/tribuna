import type { Metadata } from 'next';
import Link from 'next/link';
import { type Parlamentar, alvosPublicados, carregarParlamentares, carregarTemas } from '@/lib/dados';
import { OG_BASE, urlParlamentar, urlTema } from '@/lib/site';
import { Avatar } from '../componentes/Avatar';
import { AVISO, Cadeado } from '../componentes/Cadeado';

const description = 'Como a Tribuna escolhe e confere as falas de deputados e senadores.';
export const metadata: Metadata = {
  title: 'Sobre',
  description,
  alternates: { canonical: '/sobre' },
  openGraph: { ...OG_BASE, type: 'website', url: '/sobre', title: 'Sobre a Tribuna', description },
};

// A lista acompanha o painel: quem está ativo agora (lida do banco a cada pedido).
export const dynamic = 'force-dynamic';

const CASAS: { casa: Parlamentar['casa']; titulo: string; cargo: [string, string] }[] = [
  { casa: 'camara', titulo: 'Câmara dos Deputados', cargo: ['deputado', 'deputados'] },
  { casa: 'senado', titulo: 'Senado Federal', cargo: ['senador', 'senadores'] },
];

export default async function Sobre() {
  const [parlamentares, temas, publicados] = await Promise.all([carregarParlamentares(), carregarTemas(), alvosPublicados()]);
  const ativos = parlamentares.filter((p) => p.ativo);
  const temasAtivos = temas.filter((t) => t.ativo && t.tipo === 'tema').sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const projetos = temas.filter((t) => t.ativo && t.tipo === 'projeto').sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  // Só vira link quem já tem citação publicada (as páginas sem citação não existem).
  const temPagina = (pagina: 'parlamentar' | 'tema', alvo: string) => publicados[pagina].has(alvo);

  return (
    <article className="card border border-base-300 bg-base-100">
      <div className="card-body gap-4 leading-relaxed">
        <h1 className="font-serif text-3xl font-bold">Sobre</h1>
        <p>
          A Tribuna reúne falas de parlamentares escolhidos pela equipe do projeto. Não é uma amostra de todo o
          Congresso.
        </p>
        <h2 className="font-serif text-xl font-bold">Como as citações são escolhidas</h2>
        <p>
          Um programa, em geral um modelo de inteligência artificial, lê a transcrição oficial e escolhe um trecho sobre
          um dos temas acompanhados. O trecho é conferido palavra por palavra contra a transcrição e nunca é reescrito.
          Quando a IA explica a escolha, a explicação aparece em &ldquo;Por que esta fala&rdquo;: é uma nota
          automática, não a opinião da equipe. Antes de aparecer aqui, cada citação é revisada e aprovada por uma
          pessoa da equipe. Abra o contexto antes de compartilhar.
        </p>
        <h2 className="font-serif text-xl font-bold">De onde vêm os dados</h2>
        <p>
          Tudo vem de fontes públicas e oficiais do Congresso. A Tribuna não usa notícias, redes sociais nem
          transcrições feitas por terceiros, e cada citação traz o link para o documento de onde foi tirada.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="flex flex-col gap-2">
            <h3 className="flex items-center gap-2 font-semibold">
              Câmara dos Deputados <span className="badge badge-sm badge-primary">Câmara</span>
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              <li>
                <a href="https://dadosabertos.camara.leg.br" target="_blank" rel="noreferrer" className="link link-primary">Dados Abertos da Câmara ↗</a>:
                lista de discursos de cada deputado, com a transcrição oficial e o horário da fala.
              </li>
              <li>
                <b>Notas taquigráficas</b>: o texto registrado pelos taquígrafos da Casa, publicado no mesmo dia. É o link
                principal do texto de cada citação.
              </li>
              <li>
                <b>Diário da Câmara</b>: a versão impressa oficial, que costuma sair alguns dias depois.
              </li>
              <li>
                <b>Vídeo</b>: o trecho da fala cortado pela própria Câmara na página da sessão e a transmissão da sessão
                no canal oficial da Câmara no YouTube. A Tribuna só aponta para o vídeo; não baixa nem republica.
              </li>
            </ul>
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="flex items-center gap-2 font-semibold">
              Senado Federal <span className="badge badge-sm badge-secondary">Senado</span>
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              <li>
                <a href="https://legis.senado.leg.br/dadosabertos" target="_blank" rel="noreferrer" className="link link-primary">Dados Abertos do Senado ↗</a>:
                lista de pronunciamentos de cada senador e o texto integral oficial de cada um.
              </li>
              <li>
                <b>Página do pronunciamento</b> no site do Senado: o link do texto de cada citação.
              </li>
              <li>
                O Senado não informa o horário exato da fala nem um vídeo por pronunciamento: por isso as citações do
                Senado mostram só a data e não têm link de vídeo.
              </li>
            </ul>
          </section>
        </div>
        <p className="text-sm text-base-content/70">
          As fotos dos parlamentares são as fotos oficiais publicadas por cada Casa. Partido e UF vêm das Casas e são
          conferidos a cada coleta: cada citação mostra o partido do parlamentar na época da fala, e a página dele
          mostra o partido atual. Os textos oficiais podem ter correções
          posteriores das próprias Casas; em caso de diferença, vale sempre o documento oficial.
        </p>
        <h2 className="font-serif text-xl font-bold">Quem é acompanhado agora</h2>
        <p>
          O robô busca, a cada execução, as falas destes parlamentares nos sites oficiais da Câmara e do Senado.
          Parlamentares retirados da lista deixam de ser acompanhados, mas as citações já publicadas continuam no site.
          Quem já tem citação publicada tem o nome como link para a página dele.
        </p>
        {ativos.length === 0 ? <p className="text-base-content/70">Nenhum parlamentar acompanhado no momento.</p> : (
          <div className="grid gap-4 sm:grid-cols-2">
            {CASAS.map(({ casa, titulo, cargo }) => {
              const daCasa = ativos.filter((p) => p.casa === casa);
              if (daCasa.length === 0) return null;
              return (
                <section key={casa} className="flex flex-col gap-2">
                  <h3 className="flex items-center gap-2 font-semibold">
                    {titulo}
                    <span className={`badge badge-sm ${casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{daCasa.length} {cargo[daCasa.length === 1 ? 0 : 1]}</span>
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {daCasa.map((p) => {
                      const conteudo = (
                        <>
                          <Avatar casa={p.casa} id={p.id} nome={p.nome} tamanho={32} />
                          <span><span className="font-semibold">{p.nome}</span> <span className="text-sm text-base-content/70">{p.partido}-{p.uf}</span></span>
                        </>
                      );
                      return (
                        <li key={`${p.casa}:${p.id}`}>
                          {temPagina('parlamentar', `${p.casa}:${p.id}`)
                            ? <Link href={urlParlamentar(p.casa, p.id, p.nome)} className="flex items-center gap-2 hover:underline">{conteudo}</Link>
                            : <span className="flex items-center gap-2">{conteudo}</span>}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}

        <h2 className="font-serif text-xl font-bold">Temas acompanhados</h2>
        <p>
          A seleção só escolhe trechos sobre estes temas. A IA não cria temas: a lista é definida pela equipe. Os temas com
          borda já têm citações publicadas; clique para vê-las.
        </p>
        {temasAtivos.length === 0 ? <p className="text-base-content/70">Nenhum tema acompanhado no momento.</p> : (
          <ul className="flex flex-wrap gap-2">
            {temasAtivos.map((t) => (
              <li key={t.slug}>
                {temPagina('tema', t.slug)
                  ? <Link href={urlTema(t.slug)} className="badge badge-outline hover:badge-primary" title={t.descricao}>{t.nome}</Link>
                  : <span className="badge badge-ghost" title={t.descricao}>{t.nome}</span>}
              </li>
            ))}
          </ul>
        )}
        {projetos.length > 0 && (
          <>
            <h3 className="font-semibold">Projetos de lei acompanhados</h3>
            <ul className="flex flex-col gap-2">
              {projetos.map((t) => (
                <li key={t.slug}>
                  {temPagina('tema', t.slug)
                    ? <Link href={urlTema(t.slug)} className="link link-hover font-semibold">{t.nome}</Link>
                    : <span className="font-semibold">{t.nome}</span>}
                  {t.ementa && <span className="text-sm text-base-content/70"> — {t.ementa}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
        <h2 className="font-serif text-xl font-bold">Privacidade</h2>
        <p>
          A Tribuna não pede cadastro, não usa cookies no seu navegador e não carrega scripts de redes sociais ou de
          empresas de análise. Os botões de compartilhar são links comuns.
        </p>
        <p>
          Para saber o que é lido e compartilhado, o site conta, de forma anônima, quando uma citação, um parlamentar ou
          um tema é aberto, de onde a visita veio (por exemplo, um link do WhatsApp, uma busca ou outro site) e qual
          opção de compartilhar foi usada. Guardamos só o total de cada dia, como &ldquo;12 aberturas vindas do
          WhatsApp&rdquo;. Não guardamos seu IP, seu navegador, o endereço de onde você veio nem o horário da visita. O
          IP é usado só para não contar cliques repetidos no mesmo minuto e é esquecido logo em seguida. Esses números
          são vistos apenas pela equipe.
        </p>
        <p>
          As novidades no topo do feed mostram só as citações que você ainda não viu. Para isso, a lista das citações
          que você já viu fica guardada no seu próprio navegador e nunca é enviada ao site. Para apagá-la, basta limpar
          os dados do site no navegador.
        </p>
        <h2 className="font-serif text-xl font-bold">Correções</h2>
        <p>[Defina aqui o e-mail de contato para correções.]</p>
        {/* No celular o rodapé das páginas não existe: o aviso e a entrada do painel ficam só aqui. */}
        <footer className="mt-2 flex items-start justify-between gap-4 border-t border-base-300 pt-4 text-sm text-base-content/60 md:hidden">
          <span>{AVISO}</span>
          <Cadeado />
        </footer>
      </div>
    </article>
  );
}
