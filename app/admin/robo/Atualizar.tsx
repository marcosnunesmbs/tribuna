'use client';
// Enquanto uma execução roda, recarrega os dados da página a cada 4 s (sem recarregar a página).
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function Atualizar({ ativo }: { ativo: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [ativo, router]);
  return null;
}
