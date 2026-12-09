# Felipex — agendamento da barbearia

App web (instalável no celular) para clientes marcarem horário e para o barbeiro confirmar, ajustar preços e mudar o expediente quando houver imprevisto.

- **Cliente:** cria conta (nome, e-mail, senha), vê serviços e preços, escolhe o dia e um horário livre, pede a reserva e recebe o aviso na hora em que o barbeiro confirma.
- **Barbeiro:** vê os pedidos chegando em tempo real, confirma ou recusa, acompanha a agenda do dia, edita serviços e preços, fecha mais cedo ou não abre num dia específico, e muda o expediente da semana.
- **Expediente padrão:** terça a sábado, 10:00 às 18:00 (fuso de São Paulo).

## Funções extras

- **De novo?** Na tela inicial, o último serviço com o próximo horário livre, para reservar com um toque.
- **Lista de espera:** quando um dia está cheio, o cliente pede para ser avisado. Se alguém desmarcar, aparece "Vagou um horário" no app (e por e-mail, com os lembretes ligados).
- **Galeria de cortes:** o barbeiro envia fotos pelo celular (reduzidas antes do envio); aparecem na aba Barbearia.
- **Entrar com Google.**
- **Resumo do mês** para o barbeiro: faturamento, atendimentos, ticket médio, serviços mais pedidos e clientes sumidos há mais de 45 dias, com botão para chamar no WhatsApp.
- **Lembretes por e-mail** 1 dia e 2 horas antes (o cliente pode desligar na aba Conta).

## Stack

| Parte | Escolha | Por quê |
|---|---|---|
| Front-end | React 19 + Vite, CSS puro, Motion | Bundle pequeno, abre rápido, animações com mola e interrompíveis |
| Back-end | Supabase (Postgres + Auth + Realtime) | Senhas com hash (bcrypt) pelo Auth, regras de acesso no próprio banco (RLS), avisos em tempo real |
| Hospedagem | Vercel (ou qualquer host estático) | CDN global, cabeçalhos de segurança em `vercel.json` |

## Colocando no ar

### 1. Supabase
1. Crie um projeto em [supabase.com](https://supabase.com) (região São Paulo).
2. Em **SQL Editor**, rode os arquivos de `supabase/migrations/` em ordem.
   (Ou, com a CLI: `supabase link` e `supabase db push`.)
3. Em **Authentication > Sign In / Providers > Email**:
   - mantenha **Confirm email** ligado;
   - **Minimum password length**: 8, com letras e dígitos;
   - ligue **Leaked password protection** (bloqueia senhas vazadas).
4. Em **Authentication > URL Configuration**, coloque a URL do site em **Site URL** e em **Redirect URLs**.
5. Crie a conta do barbeiro pelo próprio app e depois rode no SQL Editor:
   ```sql
   update public.profiles set role = 'barber'
   where id = (select id from auth.users where email = 'EMAIL-DO-BARBEIRO');
   ```
   Ao entrar de novo, ele vê o painel do barbeiro. Ninguém consegue se dar esse papel pelo app.

### Login com Google (opcional)
Em **Authentication > Sign In / Providers > Google**, ative e cole o Client ID e o Client Secret criados no Google Cloud Console (tipo "Web application", com a URL de callback que o Supabase mostra). O segredo fica só no Supabase.

### Lembretes e lista de espera por e-mail (opcional)
1. Crie uma conta no [Resend](https://resend.com) e verifique o domínio de envio.
2. Publique a função e cadastre os segredos (nunca no código):
   ```bash
   supabase functions deploy reminders --no-verify-jwt
   supabase secrets set RESEND_API_KEY=... REMINDER_FROM="Felipex <agenda@seudominio.com>" CRON_SECRET=$(openssl rand -hex 24) APP_URL=https://seu-site
   ```
3. No SQL Editor, guarde o mesmo `CRON_SECRET` no Vault e agende a chamada a cada 15 minutos:
   ```sql
   select vault.create_secret('VALOR-DO-CRON_SECRET', 'cron_secret');
   select cron.schedule('lembretes', '*/15 * * * *', $$
     select net.http_post(
       url := 'https://SEU-PROJETO.supabase.co/functions/v1/reminders',
       headers := jsonb_build_object('x-cron-secret',
         (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'))
     );
   $$);
   ```
   (Ative antes as extensões `pg_cron` e `pg_net` em Database > Extensions.)

### 2. Front-end
```bash
cp .env.example .env.local   # preencha com a URL e a chave publishable do projeto
npm install
npm run dev
```
Na Vercel, importe o repositório e cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` em **Settings > Environment Variables**.

## Segurança

- **Nenhum segredo no código.** O repositório só tem `.env.example`; `.env*` está no `.gitignore`.
- A chave usada no navegador é a **publishable/anon**, feita para ser pública. O que protege os dados é o **RLS** no Postgres. A chave `service_role` não é usada em lugar nenhum, e o app **se recusa a iniciar** se alguém configurar uma chave secreta por engano.
- **Senhas** nunca passam pelo nosso código no servidor: o Supabase Auth guarda só o hash (bcrypt). Login com PKCE, sessão renovada automaticamente.
- **Clientes não escrevem direto na tabela de reservas.** Tudo passa por funções no banco que conferem: horário dentro do expediente, não está no passado, não conflita com outro (garantido também por uma *exclusion constraint*, então nem dois cliques simultâneos geram conflito) e no máximo 3 horários ativos por cliente.
- Cada cliente vê **só as próprias reservas e o próprio perfil**. A função de horários livres devolve apenas os horários, nunca quem reservou.
- Só o barbeiro altera preços, expediente e status. O papel `barber` não pode ser alterado pelo navegador (sem permissão de UPDATE na coluna).
- Funções `SECURITY DEFINER` com `search_path` vazio; permissões de tabela e de função fechadas por padrão e liberadas uma a uma.
- Cabeçalhos HTTP: CSP restrita, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.

### Testes do banco
`npm run db:test` roda a migração num Postgres local descartável e confere as regras acima (cliente não vê dados de outro, não vira barbeiro, não muda preço, não reserva horário ocupado, fechar mais cedo/fechar o dia remove os horários etc.).

## Desempenho

- Serviços, expediente e contato aparecem na hora a partir do cache local e atualizam em segundo plano.
- O painel do barbeiro é um pedaço separado do código: o celular do cliente nem baixa.
- Os recursos de animação carregam depois da primeira pintura.
- Fontes auto-hospedadas (sem Google Fonts), assets com cache imutável.

## Animações usadas

| Princípio | Onde |
|---|---|
| Resposta rápida | Todo botão encolhe no instante do toque |
| Origem do toque | A onda do botão nasce exatamente onde o dedo tocou |
| Escalonamento | Serviços e horários entram em sequência curta |
| Achatar e esticar | O horário escolhido "amassa" e volta ao ser tocado |
| Efeito elástico | Pílula da barra de abas, seletor de dia, interruptores |
| Continuidade | O nome do serviço viaja do cartão para o topo da folha de agendamento |
| Movimento em curva | Depois de pedir, uma gota vermelha voa em arco até a aba Horários |
| Regra do pico e do fim | O ticket "Pedido enviado" entra com mola e carimbo |
| Destaque do diferente | O primeiro horário livre leva a marca "mais cedo" |
| Antecipação | O botão principal recua antes de enviar |
| Animação interrompível | A folha pode ser arrastada para fechar no meio da animação |
| Ação secundária | Faixas vermelhas do fundo se movem devagar |
| Profundidade | Camadas de vidro com desfoque e reflexo |
| Lei de Fitts | Botões principais largos, na zona do polegar |
| Lei de Hick | Um passo por vez: serviço, dia, horário |
| Frequência de uso | No painel do barbeiro as transições são mínimas, porque ele usa o tempo todo |
| Tempo certo / entrada e saída suaves | Curvas de saída rápida (150–350 ms) |

Tudo respeita a opção "reduzir movimento" do sistema.

## Prévia sem backend
`npm run build:demo` gera em `dist-demo/` uma versão com dados de exemplo em memória (sem Supabase), com uma chave no topo para alternar entre cliente e barbeiro. Nessa prévia, o pedido do cliente é confirmado sozinho alguns segundos depois. O código da prévia não entra no build real.
