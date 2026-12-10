// Conexão dos scripts de linha de comando. O Next lê o .env.local sozinho; aqui é preciso carregar.
import mysql from 'mysql2/promise';

for (const arquivo of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(new URL(`../${arquivo}`, import.meta.url));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}

export function conectar(opcoes = {}) {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error('DATABASE_URL não definida. Veja .env.example.');
  return mysql.createConnection({ uri, dateStrings: true, charset: 'utf8mb4', ...opcoes });
}

export { paraDatetime } from './extrair.mjs';
