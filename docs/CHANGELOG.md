# Changelog — MiNegocio

## [0.1.0] — 2026-12-28

### Adicionado
- Documentação inicial do projeto (README.md, AGENTS.md)
- docs/ARCHITECTURE.md — arquitetura geral
- docs/PROJECT_SCOPE.md — escopo do projeto
- docs/DATA_MODEL.md — modelo de dados multi-tenant
- docs/DESIGN_SYSTEM.md — design system e tokens
- docs/PERMISSIONS.md — perfis e permissões
- docs/IMPORT_SCHEMA.md — schema de importação
- docs/ROADMAP.md — roadmap por fases
- docs/CHANGELOG.md — este arquivo

### Observações
- Fase 01 em planejamento. Nenhuma implementação de código ainda.
- Stack recomendada: React 19 + Vite + TypeScript (frontend), Node.js + Express + TypeScript (backend), Firestore (banco).
- Idiomas: espanhol e português brasileiro desde a Fase 01.
- Moedas: PYG, BRL, USD (valores inteiros nas menores unidades).
- Quatro níveis de usuário: superadministrador, administrador da empresa, funcionário, comprador.

## [0.1.1] — 2026-12-28

### Atualizado
- docs/ARCHITECTURE.md — adicionados idiomas, configurações regionais, moedas, planos, armazenamento, SEO, controle de custos
- docs/PROJECT_SCOPE.md — atualizados perfis (funcionário em vez de vendedor), idiomas, configurações regionais
- docs/DATA_MODEL.md — atualizados User e Company com regionalSettings, language, monetary fields
- docs/DESIGN_SYSTEM.md — adicionados seletor de idioma, seletor de tema, seção de i18n
- docs/PERMISSIONS.md — funcionário com funções personalizáveis, RBAC granular, implementação completa na Fase 02
- docs/IMPORT_SCHEMA.md — preços por país/moeda, imagens por variante, não integrar APIs de IA
- docs/ROADMAP.md — adicionados itens de i18n, configurações regionais, utilitários monetários, auth simulada
- docs/AGENTS.md — atualizadas regras obrigatórias
- docs/README.md — atualizada stack e estrutura de pastas

## [0.1.2] — 2026-12-28

### Adicionado
- Estrutura básica do projeto (client/, server/, shared/)
- shared/types.ts — tipos centrais (UserRole, Company, RegionalSettings, Product, Order, Quote, Plan, ActivityLog)
- shared/regional.ts — presets PY/BR, decimais e símbolos de moeda
- shared/monetary.ts — utilitários monetários (toMinorUnits, fromMinorUnits, formatAmount, add, subtract, multiply, calculateTotal)
- shared/locales/es.json e pt-BR.json — arquivos de tradução centralizados
- client/src/contexts/I18nContext.tsx — sistema de i18n funcional com carregamento de traduções
- client/src/contexts/AuthContext.tsx — autenticação simulada com hasPermission/hasRole
- client/src/contexts/AppContext.tsx — contexto de empresa e tema
- client/src/layouts/AdminLayout.tsx, PublicLayout.tsx, AuthLayout.tsx
- client/src/pages/LandingPage.tsx, LoginPage.tsx, DashboardPage.tsx
- client/src/components/auth/ProtectedRoute.tsx — rotas protegidas com verificação de papel
- client/src/App.tsx — sistema de rotas com React Router DOM
- client/src/index.css — design tokens e temas claro/escuro
- server/src/index.ts — servidor Express com CORS, JSON, rotas e health check
- server/src/middleware/auth.ts — authMiddleware + tenantMiddleware (validação de companyId)
- server/src/middleware/rbacMiddleware — middleware de permissões RBAC granular
- server/src/repositories/mockRepository.ts — camada de dados simulada com filtro por companyId
- server/src/routes/companies.ts, products.ts, users.ts, orders.ts, quotes.ts, customers.ts, categories.ts
- Testes unitários: monetary.test.ts, regional.test.ts, i18n.test.ts (10 testes passando)

### Corrigido
- i18n t() agora carrega traduções de shared/locales/es.json e pt-BR.json (antes retornava a chave)
- MockRepository.findAll() agora respeita filtros (antes ignorava, quebrando isolamento multi-tenant)
- tenantMiddleware agora valida que o cabeçalho x-company-id corresponde ao companyId do token de autenticação (antes permitia spoofing)
- Removido tenant.ts duplicado (consolidado em auth.ts)
- GET-by-ID endpoints agora verificam propriedade por companyId (antes retornavam qualquer recurso)
- hasPermission agora lida com permissions undefined (antes causava crash)
- Removido cast as any em ProtectedRoute (tipado com UserRole)
- AdminLayout conectado na rota /dashboard (antes não utilizado)
- Removido código morto client/src/router/index.ts
- Textos fixos substituídos por t() em DashboardPage e LandingPage
- DashboardPage utiliza utilitários monetários compartilhados para formatação de moeda

### Atualizado
- docs/ROADMAP.md — Fase 01 marcada como concluída; adicionadas Fase 03 (loja virtual White Label, personalização controlada) e Fase 05 (Facturación Electrónica)
- docs/PROJECT_SCOPE.md — adicionados módulos de loja virtual, personalização White Label e Facturación Electrónica
- docs/CHANGELOG.md — este arquivo

### Observações
- Fase 01 concluída e validada. Todas as validações passaram: TypeScript, build de produção, testes unitários, testes de API (isolamento multi-tenant, RBAC, acesso não autorizado, propriedade por companyId).
- Autenticação, banco de dados e armazenamento são simulados (mocks). Não conectar serviços reais antes da Fase 02.
- Commit: 750dbcc — feat: complete and validate MiNegocio phase 01 foundation

## [0.2.0] — 2026-12-28

### Adicionado
- Autenticação simulada funcional (login, logout, persistência de sessão via localStorage, redirecionamento por papel)
- Contas de demonstração para todos os perfis: superadmin, administrador da empresa, gerente, vendedor, caixa, estoquista, financeiro, comprador
- Seletor de contas de demonstração (exclusivo do ambiente de desenvolvimento)
- Painel do superadministrador: dashboard geral, cadastro/listagem/edição de empresas, ativação/suspensão/reativação
- Gerenciamento de planos e assinaturas simulados
- Controle de limites de armazenamento, produtos e usuários por empresa
- Controle de módulos habilitados por empresa
- Cadastro de empresas com dados completos: nome comercial, razão social, logotipo, identificação fiscal, país, endereço, telefone, WhatsApp, e-mail, idioma padrão, moeda principal, fuso horário, domínio, subdomínio, plano, status, limites, administrador responsável
- Preenchimento automático de configurações regionais por país (Paraguai: es/PYG/America/Asuncion/RUC; Brasil: pt-BR/BRL/America/Sao_Paulo/CPF-CNPJ)
- Painel administrativo da empresa com navegação para todos os módulos previstos no roadmap
- Gerenciamento de funcionários: cadastro, pesquisa, edição, ativação/desativação, associação de funções, idioma individual
- Funções personalizáveis: gerente, vendedor, caixa, estoquista, financeiro, atendimento, gerenciador de catálogo
- Um funcionário pode possuir uma ou mais funções
- Permissões granulares RBAC por módulo e operação (visualizar, cadastrar, editar, excluir, importar, exportar, aprovar, publicar, cancelar)
- Interface visual de configuração de permissões organizada por módulos com caixas de seleção
- Princípio do menor privilégio: impedir elevação de privilégios e concessão de permissões superiores
- Perfil do comprador (estrutura inicial: cadastro, login, perfil, endereços, pedidos, favoritos)
- Configurações gerais da empresa: informações comerciais, identidade visual, regional, idioma/moeda, funcionários/permissões, plano/assinatura, armazenamento, módulos
- Segurança multi-tenant: isolamento de dados, validação de companyId no servidor, proteção contra manipulação de headers, restrição de empresas suspensas, separação de permissões da plataforma e das empresas
- Interface em espanhol e português brasileiro em todas as páginas implementadas
- Dados simulados: duas empresas independentes (PY cosméticos/perfumaria/farmacêuticos multimarcas; BR outro segmento comercial)
- Novos tipos compartilhados: Role, Employee, CompanyPlan, Subscription, DemoAccount, CompanySettings
- Novas rotas de API: roles, employees, plans, subscriptions, permissions
- Novas páginas do cliente: CompaniesPage, UsersPage, RolesPage, PermissionsPage, SettingsPage
- Testes unitários da Fase 02 (13 testes)

### Corrigido
- tenantMiddleware agora permite companyId nulo para superadministrador
- rbacMiddleware consolidado para re-exportar de auth.ts
- AuthContext atualizado para autenticação baseada em token com persistência

### Atualizado
- docs/ARCHITECTURE.md — entidades da Fase 02 e middlewares
- docs/DATA_MODEL.md — Role, Employee, CompanyPlan, Subscription, ActivityLog
- docs/PERMISSIONS.md — permissões granulares implementadas na Fase 02
- docs/ROADMAP.md — Fase 02 marcada como concluída
- docs/CHANGELOG.md — este arquivo

### Observações
- Fase 02 concluída e validada. TypeScript passa para cliente e servidor. Todos os 23 testes Vitest passam.
- Backend API verificado: empresas, roles, employees, permissions, isolamento multi-tenant, RBAC (403 para não autorizado).
- Autenticação, banco de dados e armazenamento continuam simulados (mocks). Não conectar serviços reais.
- Não publicar remotamente sem autorização.
- Commit pendente: feat: complete MiNegocio phase 02 companies users and permissions