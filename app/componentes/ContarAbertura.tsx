'use client';
// Conta uma abertura da página (citação, parlamentar ou tema), de forma anônima: envia só o tipo de
// página, o alvo e a origem (rótulo, nunca o endereço de onde o visitante veio). Recarregar a mesma
// página na mesma aba não conta de novo. Robôs de prévia não executam JavaScript; buscadores que
// executam são descartados no servidor pelo user-agent.
import { useEffect } from 'react';
import { canalDaAbertura } from '@/lib/estatisticas.mjs';

export function enviarEvento(dados: { evento: 'abertura' | 'compartilhamento'; pagina: string; alvo: string; canal: string }) {
  try {
    const corpo = JSON.stringify(dados);
    if (!navigator.sendBeacon?.('/api/evento', corpo)) {
      void fetch('/api/evento', { method: 'POST', body: corpo, keepalive: true }).catch(() => {});
    }
  } catch {
    // Estatística nunca atrapalha a página.
  }
}

type Pagina = 'citacao' | 'parlamentar' | 'tema' | 'partido' | 'uf' | 'projeto' | 'votacao';

// Uma abertura por alvo e por aba: a mesma chave vale para a página e para o leitor de stories,
// então ver nos stories e depois abrir a página da citação conta uma vez só.
export function contarAberturaUmaVez(pagina: Pagina, alvo: string, canal: string) {
  const chave = `visto:${pagina}:${alvo}`;
  try {
    if (sessionStorage.getItem(chave)) return;
    sessionStorage.setItem(chave, '1');
  } catch {
    // Sem sessionStorage (modo restrito): conta mesmo assim.
  }
  enviarEvento({ evento: 'abertura', pagina, alvo, canal });
}

export function ContarAbertura({ pagina, alvo }: { pagina: Pagina; alvo: string }) {
  useEffect(() => {
    const url = new URL(location.href);
    contarAberturaUmaVez(pagina, alvo, canalDaAbertura(url.searchParams.get('de'), document.referrer, location.host));
    // Tira a marca ?de= da barra de endereço: quem copiar o endereço daqui não herda a origem.
    if (url.searchParams.has('de')) {
      url.searchParams.delete('de');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
  }, [pagina, alvo]);
  return null;
}
