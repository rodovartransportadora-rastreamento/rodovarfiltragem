# Rodovar Email Security

Sistema profissional de monitoramento operacional para a conta `jairobahia@rodovar.com.br` utilizando IMAP Hostinger e Supabase.

## 🚀 Tecnologias
- **Frontend/Backend:** Next.js (App Router) + Express (Full-stack)
- **Banco de Dados:** Supabase (PostgreSQL)
- **Email:** node-imapflow + mailparser
- **Estilização:** Tailwind CSS (Tema Sophisticated Dark)
- **Segurança:** JWT + Cookies HttpOnly

## 🛠️ Como Configurar

### 1. Supabase
1. Crie um projeto no [Supabase](https://supabase.com).
2. Vá em **SQL Editor** e cole o conteúdo do arquivo `supabase.sql` que está na raiz deste projeto. Execute para criar as tabelas.

### 2. Vercel (Deploy)
1. Conecte seu repositório na Vercel.
2. Nas **Environment Variables**, adicione as seguintes chaves:

| Variável | Valor Exemplo | Observação |
| :--- | :--- | :--- |
| `ADMIN_PASSWORD` | `sua_senha_aqui` | Senha para entrar no sistema |
| `JWT_SECRET` | `qualquer_frase_longa` | Chave de segurança para o token |
| `IMAP_HOST` | `imap.hostinger.com` | Padrão Hostinger |
| `IMAP_PORT` | `993` | |
| `IMAP_SECURE` | `true` | |
| `JAIRO_IMAP_USER` | `jairobahia@rodovar.com.br` | |
| `JAIRO_IMAP_PASSWORD` | `******` | Senha real do e-mail Jairo |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xyz.supabase.co` | Pegue no painel do Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `ey...` | API Key (Anon) |
| `SUPABASE_SERVICE_ROLE_KEY` | `ey...` | Service Role (Secret) |

### 3. Primeiro Acesso
1. Acesse a URL da sua aplicação na Vercel.
2. Use a senha definida em `ADMIN_PASSWORD` (ou `admin123` se não definiu).
3. Vá em **Configurações** e clique em **Testar Conexão IMAP**.
4. Se der sucesso, clique no botão verde **Sincronizar Caixa Jairo** no topo da tela.

## ⚠️ Limitações Técnicas
"O sistema monitora somente a caixa jairobahia@rodovar.com.br. Ele não confirma leitura real pelos funcionários, pois não acessa as caixas individuais. O status de leitura aparecerá sempre como **Não confirmada**."

## 🔒 Segurança
- As senhas nunca são enviadas ao navegador.
- A conexão IMAP ocorre 100% no servidor (Backend).
- Acesso protegido por JWT com expiração de 7 dias.
