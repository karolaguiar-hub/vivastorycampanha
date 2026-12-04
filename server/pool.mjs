// Pool Postgres deste servico. Separado de proposito do server/postgres/pool.mjs do app principal da VivaStory:
// este e um projeto Vercel a parte (sem Deployment Protection) porque a VivaStory em si ainda esta em revisao
// privada (ver docs/VERCEL-PRODUCAO-PRIVADA.md e docs/launch/PENDING_DANILO.md do repo principal — lancamento
// publico do app ainda NAO foi aprovado). A landing da campanha precisa ser publica mesmo assim, entao fica num
// deploy proprio que so compartilha o MESMO banco Postgres de producao via a MESMA string de conexao
// (VIVASTORY_POSTGRES_URL, copiada manualmente para as variaveis de ambiente deste projeto na Vercel).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

// Certificado publico da CA do Supabase (nao e segredo) — copia de server/postgres/supabase-ca.pem do app
// principal. Sem ele, o Node nao reconhece a cadeia e a conexao falha com "self-signed certificate in chain".
const CA_PATH = resolve('server/supabase-ca.pem');

export function createPool() {
  const connectionString = process.env.VIVASTORY_POSTGRES_URL;
  if (!connectionString) {
    throw new Error('VIVASTORY_POSTGRES_URL nao definida nas variaveis de ambiente deste projeto Vercel.');
  }
  const ssl = existsSync(CA_PATH) ? { ca: readFileSync(CA_PATH, 'utf8') } : true;
  return new pg.Pool({ connectionString, ssl });
}
