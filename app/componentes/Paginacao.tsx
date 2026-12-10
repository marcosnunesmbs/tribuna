import Link from 'next/link';

// Navegação "mais recentes / mais antigas" das listas públicas. `url(p)` monta o endereço da página p.
export function Paginacao({ pagina, paginas, url }: { pagina: number; paginas: number; url: (p: number) => string }) {
  if (paginas <= 1) return null;
  return (
    <nav className="join self-center" aria-label="Páginas">
      {pagina > 1 ? <Link href={url(pagina - 1)} className="join-item btn btn-sm">← Mais recentes</Link>
        : <span className="join-item btn btn-sm btn-disabled">← Mais recentes</span>}
      <span className="join-item btn btn-sm pointer-events-none">{pagina} de {paginas}</span>
      {pagina < paginas ? <Link href={url(pagina + 1)} className="join-item btn btn-sm">Mais antigas →</Link>
        : <span className="join-item btn btn-sm btn-disabled">Mais antigas →</span>}
    </nav>
  );
}

// Página pedida na URL, limitada ao que existe (além do fim mostra a última).
export function paginaPedida(valor: string | undefined, total: number, porPagina: number) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  return { paginas, pagina: Math.min(paginas, Math.max(1, Math.floor(Number(valor)) || 1)) };
}
