# MiNegocio

**Tu negocio, a tu manera.**

Plataforma SaaS White Label de comércio eletrônico e gestão comercial, comercializada por assinatura mensal. Cada empresa tem sua própria loja virtual, identidade visual, painel administrativo, produtos, clientes, vendedores e operações comerciais, com isolamento rigoroso de dados por empresa.

## Status

✅ Fase 01 — Fundação (concluída, commit 750dbcc)  
✅ Fase 02 — Empresas, usuários, funções e permissões (concluída)  
🚧 Fase 03 — Loja virtual White Label e personalização (planejado, aguardando autorização)

## Stack recomendada

- **Frontend:** React 19 + Vite + TypeScript + React Router DOM
- **Estilização:** CSS com variáveis/tokens de design (temas claro e escuro)
- **Backend:** Node.js + Express + TypeScript
- **Banco de dados:** Firestore (multi-tenant por `companyId`)
- **Autenticação:** Firebase Auth
- **Armazenamento:** Firebase Storage
- **Testes:** Vitest
- **Lint/Type check:** TypeScript strict + Prettier
- **Internacionalização:** Espanhol (es) e Português brasileiro (pt-BR) desde a Fase 01

## Estrutura de pastas

```
MiNegocio/
├── client/                 # Frontend (React + Vite)
│   ├── src/
│   │   ├── components/     # Componentes reutilizáveis (design system)
│   │   ├── layouts/        # Layouts (admin, public, auth)
│   │   ├── pages/          # Páginas por rota
│   │   ├── features/       # Módulos de negócio
│   │   ├── hooks/          # Hooks customizados
│   │   ├── contexts/       # Contextos React (auth, i18n, app, regional)
│   │   ├── services/       # Camada de acesso a dados
│   │   ├── utils/          # Utilitários (i18n, monetary, regional)
│   │   ├── types/          # Tipos TypeScript
│   │   ├── locales/        # Arquivos de tradução (es, pt-BR)
│   │   ├── router/         # Configuração de rotas
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── server/                 # Backend (Node.js + Express)
│   ├── src/
│   │   ├── routes/         # Rotas REST por domínio
│   │   ├── middleware/     # Auth, tenant isolation, validation
│   │   ├── services/       # Regras de negócio
│   │   ├── repositories/   # Camada de acesso a dados
│   │   ├── utils/          # Utilitários (monetary, regional)
│   │   ├── types/          # Tipos TypeScript
│   │   └── index.ts
│   ├── package.json
│   └── tsconfig.json
├── shared/                 # Tipos, schemas e validadores compartilhados
├── docs/                   # Documentação permanente
├── AGENTS.md               # Instruções para agentes de programação
├── README.md               # Este arquivo
├── package.json            # Workspace raiz (opcional)
└── .gitignore
```

## Idiomas e configurações regionais

- Espanhol como idioma inicial, com suporte a português brasileiro desde a Fase 01.
- Idioma padrão configurável por empresa e preferência individual por usuário.
- Configurações regionais por empresa: país, idioma, moeda, fuso horário, formato de datas/números, identificação fiscal.
- Valores monetários armazenados como inteiros nas menores unidades (evitando erros de precisão).
- Moedas suportadas: PYG, BRL, USD.

## Documentação

Consulte a pasta `docs/` para arquitetura, modelo de dados, design system, permissões, schema de importação, roadmap e changelog.

## Licença

Privado — MiNegocio.