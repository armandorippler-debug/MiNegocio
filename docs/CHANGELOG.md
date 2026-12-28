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