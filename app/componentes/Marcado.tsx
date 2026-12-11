// Texto com as palavras da busca marcadas. `marcas`: pares [início, fim) em ordem, sem sobreposição.
export function Marcado({ texto, marcas = [] }: { texto: string; marcas?: [number, number][] }) {
  if (!marcas.length) return <>{texto}</>;
  const partes: React.ReactNode[] = [];
  let i = 0;
  for (const [a, b] of marcas) {
    if (a > i) partes.push(texto.slice(i, a));
    partes.push(<mark key={a} className="rounded-sm bg-warning/40 px-0.5 text-inherit">{texto.slice(a, b)}</mark>);
    i = b;
  }
  if (i < texto.length) partes.push(texto.slice(i));
  return <>{partes}</>;
}
