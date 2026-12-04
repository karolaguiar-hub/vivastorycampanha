# vivastorycampanha — landing "Vira Série" (pública)

Landing da busca por embaixadores VivaStory ("conte sua história em 3 episódios"). É um **repositório e projeto
Vercel separados** do app principal da VivaStory (repo `VivaStory`), de propósito: a VivaStory ainda está em
revisão privada, atrás de Vercel Deployment Protection (ver `docs/VERCEL-PRODUCAO-PRIVADA.md` e
`docs/launch/PENDING_DANILO.md` naquele repo — lançamento público do app ainda **não** foi aprovado). Essa
proteção é por projeto inteiro, não por rota, então não dá pra deixar só esta landing pública dentro do mesmo
projeto. Esta landing precisa ser pública mesmo assim, então vive aqui, num repositório e deploy próprios, sem
Deployment Protection, que só compartilha o **mesmo banco Postgres de produção** da VivaStory (mesma
`VIVASTORY_POSTGRES_URL`), via tabela própria (`vivastory.campaign_submissions`).

Adaptado do protótipo local (`index.html` em Apps Script + emulador Node) para gravar direto em Postgres, com
rate limit e validação de verdade, em vez do Google Apps Script original.

## Estrutura

```
index.html         landing (chat-wizard em 3 episódios, sem JS framework)
api/submit.js       função serverless (Node, não Edge — usa `pg`)
server/             pool Postgres, rate limiter, validação e gravação — tudo autocontido (não importa nada
                    do repo principal da VivaStory, pra este repo poder deployar sozinho)
tests/              testes unitários da validação (node --test)
vercel.json         rewrites (SPA de 1 página) + headers de segurança
```

## Deploy (novo projeto Vercel)

1. Na Vercel, **Add New → Project**, importando este repositório (`karolaguiar-hub/vivastorycampanha`). Sem
   Root Directory especial — a raiz do repo já é a raiz do site.
2. **Não** ative Deployment Protection neste projeto (ele precisa ficar público — é o oposto do app principal).
3. Environment Variables (Production, e Preview se for usar):

   | Variável | Valor |
   | --- | --- |
   | `VIVASTORY_POSTGRES_URL` | **A mesma** connection string já usada no projeto principal da VivaStory (copiar o valor de lá). |

4. Deploy. A função fica em `/api/submit` (mesma origem da landing, sem CORS) e `/api/health` responde
   `{"ok":true}`.
5. Depois do primeiro deploy, pegue o domínio real (`https://<algo>.vercel.app` ou domínio próprio) e:
   - Atualize `setFooterCampaignLink()` em `web/app.js` do repo **VivaStory** (procure `TROCAR pelo domínio real`)
     com essa URL, e republique aquele branch/app.
   - Se usar domínio próprio (ex. `vira-serie.vivastory.com`), configure-o nas configurações do projeto.

## Banco de dados

A tabela (`vivastory.campaign_submissions`) está na migration do **app principal**, não aqui:
`server/postgres/migrations/0012_campaign_submissions.sql`. Aplique com o fluxo já existente de lá, contra o
mesmo Postgres de produção:

```
npm run postgres:migrate   # roda no repo principal, com postgres.env apontando pra produção
```

Ela fica no histórico de migrations do app principal porque é o **mesmo banco** — manter um único histórico de
schema evita duas fontes de verdade sobre a forma do banco.

## Conta real e planos (ligação com o app principal)

- **"Criar conta" / "Já tenho conta"** abrem a tela de cadastro/login de **verdade** da VivaStory (não uma cópia):
  o link usa `?account=register` ou `?account=login`, que o app principal lê em `handleAccountDeepLink()`
  (`web/app.js` do repo principal) e abre o mesmo diálogo que os botões internos `[data-auth-open]` abrem. O que
  for preenchido lá é gravado de verdade quando `VIVASTORY_PROD_ACCOUNTS_ENABLED=1` estiver ligado naquele
  projeto Vercel — não há lógica de conta própria aqui.
- **Seção "Os planos da VivaStory"** (`index.html`, `#planos`) mostra os mesmos 4 valores já exibidos hoje dentro
  do app (`web/modules/economy-v4.js`, `SUBSCRIPTION_PRODUCTS`, no repo principal): Gratuito, US$ 6,99/semana,
  US$ 19,99/mês e US$ 149,99/ano — todos em modo de teste do Stripe, sem cobrança real. É uma **cópia estática**
  dos números, não uma consulta ao vivo: o app principal ainda não tem um endpoint público pra isso, e ele mesmo
  responde `503` fora da revisão privada (ver `docs/VERCEL-PRODUCAO-PRIVADA.md`), então uma busca entre domínios
  não funcionaria de forma confiável agora. **Se o preço mudar num lado, atualize o outro.**

## Limites desta primeira versão (de propósito, para reduzir dependências de um serviço que precisa ficar simples)

- **Sem anexo de arquivo.** O protótipo original tinha um passo opcional de anexar foto/PDF (até 5 MB, salvo no
  Drive). Removido aqui: aceitar upload exigiria configurar armazenamento S3-compatível só para este serviço
  (mais uma credencial, mais uma superfície). Se quiser isso de volta, dá pra reaproveitar
  `server/object-storage.mjs` do app principal (adaptado, autocontido, do mesmo jeito que `server/pool.mjs`
  aqui).
- **Sem painel de revisão.** As inscrições ficam só na tabela. Para ver/avaliar, uma consulta direta:
  ```sql
  SELECT received_at, titulo, nome, email, whatsapp, cidade
  FROM vivastory.campaign_submissions
  WHERE campaign = 'vivastory-vira-serie'
  ORDER BY received_at DESC;
  ```
  Um painel de verdade (lista/ficha, like the admin panel) é trabalho futuro, não incluído aqui.
- **Rate limit**: 10 envios por e-mail por hora (`vivastory.rate_limit_hits`, escopo
  `campaign:vira-serie:submit`), igual ao limite do protótipo original em Apps Script.
- **Honeypot**: campo oculto `website` — se vier preenchido, a API finge sucesso e descarta (não grava nada).

## Testes

```
npm test
```

Cobre só a validação pura (`server/validate.mjs`) — sem Postgres real. Não há teste de integração contra o
banco nesta versão.
