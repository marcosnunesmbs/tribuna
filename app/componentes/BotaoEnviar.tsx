'use client';
// Botão de formulário que mostra "carregando" e bloqueia clique duplo enquanto a ação roda.
import { useFormStatus } from 'react-dom';

type Props = React.ButtonHTMLAttributes<HTMLButtonElement>;

export function BotaoEnviar({ children, className = 'btn', disabled, ...resto }: Props) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || disabled} aria-busy={pending} {...resto}>
      {pending && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
      {children}
    </button>
  );
}
