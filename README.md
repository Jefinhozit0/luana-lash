# Luana Ribeiro · Lash Designer — Sistema de agendamento

Site + agendamento online + painel administrativo + área da cliente.
Next.js 15 (App Router) · Supabase (Postgres + Auth) · Mercado Pago Pix · WhatsApp (Z-API).

## Funcionalidades

**Site público**
- Página inicial com serviços, preços, horários de funcionamento e políticas
- Agendamento em 3 passos: serviço → dia/horário (disponibilidade em tempo real) → dados
- Sinal via Pix com QR Code e "copia e cola"; confirmação automática quando o pagamento cai
- Link exclusivo do agendamento para consultar, remarcar ou cancelar (sem precisar de login)

**Área da cliente** (`/minha-conta`)
- Cadastro/login com e-mail e senha, recuperação de senha
- Próximos horários, histórico, remarcação/cancelamento dentro do prazo da política
- Aviso de "hora da manutenção"

**Painel da Luana** (`/admin`)
- Início: atendimentos de hoje, próximos 7 dias, faturamento do mês, novas clientes, sinais pendentes
- Agenda por dia/semana: confirmar sinal, concluir, marcar falta, remarcar, cancelar, WhatsApp com mensagem pronta
- Encaixe/agendamento manual (aceita horários fora do expediente)
- Serviços: preço, duração, categoria, prazo de manutenção, ocultar/exibir
- Horários: expediente semanal com pausa de almoço + bloqueios (folgas, feriados)
- Clientes: busca, ficha técnica (mapping, curvatura, alergias), histórico, total gasto, faltas
- Configurações: sinal (% / fixo / sem sinal), antecedência, prazo de cancelamento, intervalo entre atendimentos, políticas

**Automações** (rota diária `/api/cron/daily`)
- Libera horários com Pix não pago no prazo
- Lembrete de véspera pelo WhatsApp
- Lembrete de manutenção (dias configuráveis por serviço) para quem não tem horário marcado
- Marca como concluídos os atendimentos que já passaram

**Garantias**
- O banco impede dois agendamentos sobrepostos (constraint `exclude using gist`), mesmo com duas clientes clicando ao mesmo tempo
- Todo acesso aos dados passa pelo servidor; RLS ligado sem políticas públicas

## Como colocar no ar

### 1. Supabase
1. Crie um projeto em https://supabase.com (região São Paulo).
2. **SQL Editor** → cole e rode todo o arquivo [`supabase/schema.sql`](supabase/schema.sql).
3. **Authentication → URL Configuration**: em *Site URL* coloque a URL do site e adicione `https://SEU-SITE/auth/callback` em *Redirect URLs*.
4. Mantenha **Confirm email** ligado (é o que garante que a cliente só vê o próprio histórico). Configure um SMTP próprio em *Authentication → Emails* (ex.: Resend, Brevo) para enviar e-mails às clientes. O servidor padrão do Supabase envia apenas para membros da equipe do projeto e tem limite de dois e-mails por hora.

Para testar o envio após configurar o SMTP, faça um cadastro com um endereço fora da equipe do Supabase. Se o cadastro já estiver pendente, use **Reenviar link de confirmação** na tela de cadastro ou de login. Se o e-mail não chegar, consulte os logs de Auth e o status de entrega no provedor SMTP.

Para recuperação de senha, inclua também `https://SEU-SITE/auth/callback?next=/nova-senha` em **Redirect URLs**. Em desenvolvimento, use a origem configurada em `NEXT_PUBLIC_SITE_URL`. Peça o link e abra-o no mesmo navegador.

### 2. Variáveis de ambiente
Copie `.env.example` para `.env.local` e preencha (Supabase → Project Settings → API).

### 3. Rodar localmente
```bash
npm install
npm run dev
```
Acesse http://localhost:3000, crie a conta da Luana em **/cadastro** e torne-a administradora no SQL Editor:
```sql
update public.profiles set role = 'admin' where email = 'email-da-luana@exemplo.com';
```

### 4. Deploy na Vercel
1. Suba o projeto para o GitHub e importe na https://vercel.com.
2. Cadastre as mesmas variáveis de ambiente (com `NEXT_PUBLIC_SITE_URL` = domínio final).
3. O `vercel.json` já agenda a rotina diária às 9h (horário de Brasília). Defina `CRON_SECRET` — a Vercel envia esse valor automaticamente.

### 5. Mercado Pago (Pix automático) — opcional
1. Em [Suas integrações](https://www.mercadopago.com.br/developers/panel/app), selecione a aplicação de Checkout Transparente da conta que receberá o sinal. Para receber por Pix, a conta precisa ter uma chave Pix cadastrada.
2. Na Vercel, defina `NEXT_PUBLIC_SITE_URL` com o domínio público do site em HTTPS e informe o **Access Token de produção** em `MP_ACCESS_TOKEN`.
3. Na aplicação do Mercado Pago, cadastre `https://SEU-SITE/api/webhooks/mercadopago` em *Webhooks*, selecione **Pagamentos** e salve. Defina `MP_WEBHOOK_SECRET` na Vercel com a assinatura secreta gerada.
4. Faça um novo deploy para aplicar as variáveis. Em **Admin → Configurações**, confira se o Mercado Pago aparece ativo e se o sinal é maior que zero.

O prazo efetivo do Pix automático é de pelo menos 31 minutos, com margem para que a API aceite seu mínimo de 30 minutos no momento da emissão.

Sem Mercado Pago, a cliente vê a chave Pix das Configurações e um botão para enviar o comprovante; a Luana confirma em "Sinal recebido" no painel.

### 6. WhatsApp automático (Z-API) — opcional
1. Crie uma instância em https://z-api.io e conecte o WhatsApp da Luana pelo QR Code.
2. Preencha `ZAPI_INSTANCE_ID`, `ZAPI_TOKEN` e `ZAPI_CLIENT_TOKEN` (token de segurança da conta).

Sem Z-API, nada quebra: o painel mostra botões "WhatsApp" que abrem a conversa com a mensagem pronta.

### Notificações no dispositivo

Aplique a [migração de Web Push](supabase/migrations/20261211000000_web_push.sql) no Supabase.
Gere um par VAPID com `npx web-push generate-vapid-keys` e configure `WEB_PUSH_PUBLIC_KEY`,
`WEB_PUSH_PRIVATE_KEY` e `WEB_PUSH_SUBJECT` no ambiente do site. Use um e-mail de contato
no formato `mailto:contato@seudominio.com.br`. Mantenha a chave privada no servidor
e use o mesmo par de chaves nos próximos deploys para preservar as inscrições.

Em produção, o site precisa de HTTPS. No iPhone ou iPad, adicione o site à Tela de Início
e abra pelo ícone. Entre na conta e toque em **Ativar notificações** em **Minha conta**
ou no **Painel**. A permissão é concedida em cada dispositivo.

## Estrutura
```
supabase/schema.sql          banco, regras e dados iniciais
src/lib/                     regras de negócio (disponibilidade, reservas, Pix, WhatsApp)
src/app/(site)/              site público, agendamento, área da cliente, login
src/app/admin/               painel da Luana
src/app/api/                 disponibilidade, reservas, webhook Mercado Pago, rotina diária
```

Fuso horário fixo em America/Sao_Paulo (UTC-3, sem horário de verão desde 2019) — ver `src/lib/format.ts`.
