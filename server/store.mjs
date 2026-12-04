// Grava a inscricao validada (server/validate.mjs) em vivastory.campaign_submissions — tabela definida na
// migration server/postgres/migrations/0012_campaign_submissions.sql do repo principal da VivaStory (mesmo banco,
// aplicada com o mesmo npm run postgres:migrate de la).
const INSERT_SQL = `
  INSERT INTO vivastory.campaign_submissions
    (campaign, titulo, genero, ep1, ep2, ep3, nome, email, whatsapp, social, cidade,
     ja_tem_conta, clicou_criar_conta, maior_18, aceite_regulamento, optin_novidades,
     utm_source, utm_medium, utm_campaign, utm_content, ref)
  VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
`;

export function createCampaignStore(pool) {
  return Object.freeze({
    async insert(value) {
      const client = await pool.connect();
      try {
        await client.query(INSERT_SQL, [
          value.campanha, value.titulo, value.genero, value.ep1, value.ep2, value.ep3,
          value.nome, value.email, value.whatsapp, value.social, value.cidade,
          value.ja_tem_conta, value.clicou_criar_conta, value.maior_18, value.aceite_regulamento,
          value.optin_novidades, value.utm_source, value.utm_medium, value.utm_campaign,
          value.utm_content, value.ref
        ]);
      } finally {
        client.release();
      }
    }
  });
}
