# Roadmap — MiNegocio

## Fase 01 — Fundação (concluída)

- [x] Análise do ambiente existente
- [x] Recomendação de tecnologias
- [x] Definição da arquitetura geral
- [x] Planejamento da estrutura de pastas
- [x] Definição de módulos e relacionamentos
- [x] Planejamento do modelo de dados
- [x] Definição de perfis e permissões
- [x] Planejamento de navegação e rotas
- [x] Documentação inicial (AGENTS.md, README.md, docs/)
- [x] Estrutura básica do projeto
- [x] Componentes reutilizáveis (design system base)
- [x] Dados simulados para desenvolvimento inicial
- [x] Camada de acesso a dados substituível (mock → real)
- [x] Internacionalização (es/pt-BR)
- [x] Configurações regionais por empresa
- [x] Utilitários monetários (PYG, BRL, USD)
- [x] Autenticação simulada
- [x] Páginas iniciais dos ambientes previstos

## Fase 02 — Concluída

- [x] Autenticação simulada funcional (login, logout, persistência de sessão, redirecionamento)
- [x] Contas de demonstração para todos os perfis (superadmin, admin empresa, gerente, vendedor, caixa, estoquista, financeiro, comprador)
- [x] Seletor de contas de demonstração (apenas em desenvolvimento)
- [x] Painel do superadministrador (dashboard, cadastro/listagem/edição de empresas, ativação/suspensão/reativação)
- [x] Gerenciamento de planos e assinaturas simulados
- [x] Controle de limites de armazenamento, produtos e usuários
- [x] Controle de módulos habilitados por empresa
- [x] Cadastro de empresas com dados completos e preenchimento automático regional (Paraguai e Brasil)
- [x] Painel administrativo da empresa e gestão de usuários, funcionários, múltiplas funções e permissões RBAC
- [x] Princípio do menor privilégio e isolamento multi-tenant no backend
- [x] Configurações gerais da empresa, domínios e auditoria
- [x] Interface em espanhol e português brasileiro com Design System oficial

## Fase 03 — Loja virtual White Label e personalização (em andamento)

- Loja virtual pública (`/loja/:slug` e `/loja/:slug/produto/:id`):
  - [x] Página principal e catálogo de produtos
  - [x] Pesquisa e filtros (categoria e marca)
  - [x] Página individual do produto e variantes
  - [x] Carrinho, finalização de pedidos simulada e atendimento pelo WhatsApp
  - [x] Área do comprador (`/store` com histórico de compras, favoritos e perfil)
- Personalização White Label controlada:
  - [x] Logotipo, cor principal, cor secundária, produtos em destaque e seções configuráveis
  - [x] Modelos de loja reutilizáveis por segmento comercial (Padrão, Cosméticos/Perfumaria, Tecnologia)
  - [x] Primeiro segmento: cosméticos, perfumaria, higiene e produtos farmacêuticos multimarcas (`bellezapara`)
  - [x] Controles específicos para produtos regulamentados (lote, validade e registro sanitário)
  - [x] Internacionalização (es/pt-BR) — concluído na Fase 01/02
  - [ ] Upload de banners promocionais e publicação em domínio próprio (DNS)

## Fase 04 — Módulos avançados (em andamento)

- [x] Central de importação estruturada (CSV/JSON com pré-visualização, deduplicação por SKU e limites de plano)
- [x] Relatórios e dashboard avançado (`/reports` com vendas, ticket médio, canais e estoque baixo)
- [ ] Comissões e metas
- [ ] Otimização de imagens
- [ ] Armazenamento adicional

## Fase 05 — Facturación Electrónica (módulo opcional, planejado)

- Integração futura com SIFEN/DNIT no Paraguai
- Configurações fiscais independentes por empresa
- RUC e timbrado
- Certificados digitais
- Documentos fiscais eletrônicos
- Notas de crédito
- Cancelamentos
- Histórico de documentos fiscais
- Geração de KuDE em PDF
- Código QR
- Envio de documentos ao cliente
- Controle de permissões fiscais
- Possibilidade de contratação do módulo como adicional da assinatura
- Arquitetura preparada para futuras integrações fiscais em outros países, incluindo o Brasil

## Regras

- Não desenvolver todos os módulos de uma vez
- Validar a fundação antes de avançar
- Não conectar banco real na Fase 01
- Não integrar pagamentos na Fase 01
- Não integrar IA na Fase 01
- Não avançar para a Fase 03 sem autorização
- Não implementar o módulo fiscal na Fase 01
- Não implementar integralmente a loja virtual na Fase 01