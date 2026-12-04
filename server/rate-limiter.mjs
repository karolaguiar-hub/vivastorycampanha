// Limitador de tentativas por janela deslizante, apoiado em vivastory.rate_limit_hits (mesma tabela que o app
// principal da VivaStory ja usa para /api/auth/*, migration 0004_auth_serverless_support.sql do repo principal).
// Copia deliberada de server/postgres/rate-limiter.mjs do app principal: este servico roda como um projeto Vercel
// a parte (sem Deployment Protection) e nao importa arquivos de outro repo/deploy, so compartilha a MESMA string
// de conexao Postgres (VIVASTORY_POSTGRES_URL) e portanto as MESMAS tabelas.
export function createPostgresRateLimiter(pool, { scope, windowMs, max, clock = Date.now }) {
  if (!scope) throw new Error('rate_limiter_scope_required');

  async function withClient(work) {
    const client = await pool.connect();
    try { return await work(client); } finally { client.release(); }
  }

  return Object.freeze({
    async check(key) {
      const since = new Date(clock() - windowMs);
      return withClient(async (client) => {
        const { rows } = await client.query(
          'SELECT count(*)::int AS count, min(hit_at) AS oldest FROM vivastory.rate_limit_hits WHERE scope = $1 AND key = $2 AND hit_at > $3',
          [scope, key, since]
        );
        const { count, oldest } = rows[0];
        if (count < max) return { allowed: true, retryAfterSeconds: 0 };
        const retryAfterSeconds = Math.max(1, Math.ceil((oldest.getTime() + windowMs - clock()) / 1000));
        return { allowed: false, retryAfterSeconds };
      });
    },

    async hit(key) {
      const now = new Date(clock());
      const since = new Date(clock() - windowMs);
      await withClient(async (client) => {
        await client.query('INSERT INTO vivastory.rate_limit_hits (scope, key, hit_at) VALUES ($1, $2, $3)', [scope, key, now]);
        await client.query('DELETE FROM vivastory.rate_limit_hits WHERE scope = $1 AND key = $2 AND hit_at <= $3', [scope, key, since]);
      });
    },

    /** Devolve uma vaga: apaga so a tentativa mais recente desta scope/key (ex.: gravacao falhou depois do hit). */
    async forgive(key) {
      await withClient((client) => client.query(
        `DELETE FROM vivastory.rate_limit_hits WHERE id = (
           SELECT id FROM vivastory.rate_limit_hits WHERE scope = $1 AND key = $2 ORDER BY hit_at DESC, id DESC LIMIT 1
         )`,
        [scope, key]
      ));
    }
  });
}
