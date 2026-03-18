# SENAI Hub - Sistema de Gestão de Laboratórios de Energia

Este é um sistema completo para gerenciamento de laboratórios, instrumentos, professores, insumos e segurança do SENAI Hub.

## Tecnologias Utilizadas

- **Frontend**: React, Tailwind CSS, Lucide React, Motion, Chart.js.
- **Backend**: Express.js (integrado com Vite).
- **Banco de Dados**: SQLite (local) com Prisma ORM.
- **Autenticação**: JWT (JSON Web Tokens).

## Como Executar Localmente

1. **Instalar dependências**:
   ```bash
   npm install
   ```

2. **Configurar Banco de Dados**:
   O sistema já vem com um banco SQLite configurado. Para resetar ou atualizar:
   ```bash
   npx prisma db push
   npx tsx prisma/seed.ts
   ```

3. **Rodar em modo desenvolvimento**:
   ```bash
   npm run dev
   ```
   O sistema estará disponível em `http://localhost:3000`.

## Credenciais de Acesso (Seed)

- **E-mail**: `admin@senai.br`
- **Senha**: `admin123`

## Estrutura do Projeto

- `/server.ts`: Servidor Express com rotas API e integração Vite.
- `/prisma/schema.prisma`: Definição do banco de dados.
- `/src/App.tsx`: Roteamento e estrutura principal do frontend.
- `/src/pages/`: Páginas do sistema (Dashboard, Laboratórios, etc).
- `/src/lib/`: Contextos de autenticação e utilitários.

## Deploy na Vercel

1. Conecte seu repositório GitHub à Vercel.
2. Configure as variáveis de ambiente conforme `.env.example`.
3. A Vercel executará automaticamente o script `build` definido no `package.json`.
4. Nota: Para produção real, recomenda-se trocar o SQLite por PostgreSQL alterando o `provider` no `schema.prisma`.
