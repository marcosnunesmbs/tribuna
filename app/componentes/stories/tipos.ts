// Uma citação como o leitor de stories precisa: só os campos que aparecem na tela, já formatados
// no servidor (data por extenso, nomes dos temas, links de compartilhar prontos).
import type { linksDeCompartilhamento } from '@/lib/compartilhar.mjs';

export type Story = {
  id: string;
  parlamentarId: string;
  casa: 'camara' | 'senado';
  parlamentar: string;
  partido: string; // da época da fala
  uf: string;
  data: string; // AAAA-MM-DDTHH:MM (ordena as falas)
  quando: string; // "04/12/2026 às 12:32"
  publicadaEm: number; // ms desde 1970
  trecho: string;
  temas: { slug: string; nome: string }[];
  projetos: { href: string; nome: string; titulo: string }[]; // acompanhados, como no cartão do feed
  fonte: { href: string; rotulo: string } | null; // texto oficial
  video: string | null; // vídeo só da fala, ou a sessão no ponto
  links: ReturnType<typeof linksDeCompartilhamento>;
};
