# Instruções para agentes de programação — MiNegocio

Este arquivo serve como referência permanente para qualquer agente que trabalhar neste projeto.

## Contexto

MiNegocio é uma plataforma SaaS White Label de comércio eletrônico e gestão comercial, multi-tenant, com isolamento rigoroso de dados por empresa.

## Regras obrigatórias

1. **Não desenvolver todos os módulos de uma vez.** Siga o roadmap em `docs/ROADMAP.md`.
2. **Não conectar banco de dados real nesta fase.** Usar dados simulados (mocks) e uma camada de acesso a dados substituível.
3. **Não integrar gateways de pagamento.**
4. **Não integrar APIs de inteligência artificial.**
5. **Não contratar serviços pagos.**
6. **Não realizar alterações destrutivas em arquivos existentes.**
7. **Não inserir textos fixos nos componentes.** Usar internacionalização (i18n) centralizada com espanhol e português brasileiro desde a Fase 01.
8. **Isolamento de dados por empresa** deve ser garantido no backend, não apenas no front-end.
9. **Atualizar a documentação** sempre que houver mudanças relevantes na arquitetura.
10. **Valores monetários** devem ser armazenados como inteiros nas menores unidades monetárias.
11. **Registros temporais** devem ser armazenados em UTC e apresentados conforme configuração regional da empresa.
12. **Quatro níveis de usuário:** superadministrador, administrador da empresa, funcionário, comprador. Funcionários não se limitam ao perfil de vendedor.
13. **Autenticação simulada** é apenas para desenvolvimento. Não usar credenciais reais. Não disponível em produção.
14. **RBAC granular** por módulo e operação. Impedir elevação de privilégios.
15. **Não avançar para a Fase 03 sem autorização.**

## Stack

- Frontend: React 19 + Vite + TypeScript + React Router DOM
- Backend: Node.js + Express + TypeScript
- Banco: Firestore (multi-tenant por `companyId`) — simulado na Fase 02
- Auth: Firebase Auth — simulado na Fase 02
- Armazenamento: Firebase Storage — simulado na Fase 02
- Testes: Vitest
- Estilização: CSS com variáveis/tokens de design (temas claro e escuro)
- Idiomas: Espanhol (es) e Português brasileiro (pt-BR)
- Moedas: PYG, BRL, USD

## Comandos úteis

Consulte os `package.json` de `client/` e `server/` para scripts disponíveis.

## Documentação

- `docs/ARCHITECTURE.md` — arquitetura geral
- `docs/PROJECT_SCOPE.md` — escopo do projeto
- `docs/DATA_MODEL.md` — modelo de dados
- `docs/DESIGN_SYSTEM.md` — design system
- `docs/PERMISSIONS.md` — perfis e permissões
- `docs/IMPORT_SCHEMA.md` — schema de importação
- `docs/ROADMAP.md` — roadmap
- `docs/CHANGELOG.md` — changelog
- `docs/IMPLEMENTATION_REPORT.md` — relatório de implementação