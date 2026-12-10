'use client';

import Image from 'next/image';
import { useState } from 'react';
import { iniciais, urlFoto } from '@/lib/site';

type Props = {
  casa: 'camara' | 'senado';
  id: number | string;
  nome: string;
  tamanho?: number; // px
};

// Sem foto (id fictício ou fora do ar): iniciais na cor da Casa.
export function Avatar({ casa, id, nome, tamanho = 40 }: Props) {
  const [falhou, setFalhou] = useState(false);
  const anel = casa === 'camara' ? 'ring-primary' : 'ring-secondary';
  return (
    <div className="avatar shrink-0">
      <div className={`rounded-full ring-2 ring-offset-2 ring-offset-base-100 ${anel}`} style={{ width: tamanho, height: tamanho }}>
        {falhou ? (
          <span
            className={`flex h-full w-full items-center justify-center font-semibold ${casa === 'camara' ? 'bg-primary text-primary-content' : 'bg-secondary text-secondary-content'}`}
            style={{ fontSize: tamanho * 0.38 }}
            aria-label={nome}
            role="img"
          >
            {iniciais(nome)}
          </span>
        ) : (
          <Image
            src={urlFoto(casa, id)}
            alt={`Foto oficial de ${nome}`}
            width={tamanho}
            height={tamanho}
            className="object-cover object-top"
            onError={() => setFalhou(true)}
          />
        )}
      </div>
    </div>
  );
}
