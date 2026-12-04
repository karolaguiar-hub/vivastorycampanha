// Validacao do envio da campanha "Vira Serie". Espelha as regras do code.gs original (protoripo em Apps Script):
// so os campos abaixo sao aceitos, e-mail valido, maior de 18 e aceite do regulamento sao obrigatorios, e cada
// campo tem um teto de tamanho para nao aceitar payload absurdo. Funcao pura (sem Postgres) para poder testar sem
// banco — ver tests/validate.test.mjs.
export const CAMPAIGN = 'vivastory-vira-serie';

const MAX_SHORT = 200;
const MAX_EPISODE = 2000;

function str(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function cap(value, max) {
  return value.slice(0, max);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSubmission(body) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'invalid_body' };
  if (body.campanha !== CAMPAIGN) return { ok: false, error: 'unknown_campaign' };

  const email = cap(str(body.email).toLowerCase(), MAX_SHORT);
  if (!EMAIL_RE.test(email)) return { ok: false, error: 'invalid_email' };
  if (body.maior_18 !== true) return { ok: false, error: 'maior_18_required' };
  if (body.aceite_regulamento !== true) return { ok: false, error: 'aceite_required' };

  const nome = cap(str(body.nome), MAX_SHORT);
  if (!nome) return { ok: false, error: 'nome_required' };

  const ep1 = cap(str(body.ep1), MAX_EPISODE);
  const ep2 = cap(str(body.ep2), MAX_EPISODE);
  const ep3 = cap(str(body.ep3), MAX_EPISODE);
  if (!ep1 || !ep2 || !ep3) return { ok: false, error: 'episodios_required' };

  return {
    ok: true,
    value: {
      campanha: CAMPAIGN,
      titulo: cap(str(body.titulo), MAX_SHORT),
      genero: cap(str(body.genero), 60),
      ep1, ep2, ep3,
      nome, email,
      whatsapp: cap(str(body.whatsapp), 40),
      social: cap(str(body.social), 120),
      cidade: cap(str(body.cidade), 120),
      ja_tem_conta: body.ja_tem_conta === true,
      clicou_criar_conta: body.clicou_criar_conta === true,
      maior_18: true,
      aceite_regulamento: true,
      optin_novidades: body.optin_novidades !== false,
      utm_source: cap(str(body.utm_source), MAX_SHORT),
      utm_medium: cap(str(body.utm_medium), MAX_SHORT),
      utm_campaign: cap(str(body.utm_campaign), MAX_SHORT),
      utm_content: cap(str(body.utm_content), MAX_SHORT),
      ref: cap(str(body.ref), MAX_SHORT)
    }
  };
}
