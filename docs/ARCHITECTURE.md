# Arquitetura — MiNegocio

## Visão geral

Plataforma SaaS White Label multi-tenant com código-fonte único e infraestrutura centralizada. Cada empresa (tenant) tem seus dados rigorosamente isolados, identidade visual própria e operações comerciais independentes.

## Princípios arquiteturais

- **Multi-tenant:** código único, dados isolados por `companyId`.
- **Modular e escalável:** separação entre interface, regras de negócio e acesso a dados.
- **Componentes reutilizáveis:** design system com tokens de design.
- **Separação de responsabilidades:** camada de acesso a dados substituível (mock → real).
- **Segurança:** validação no servidor, controle de acesso por permissões, isolamento de dados.
- **Internacionalização:** espanhol inicial, português e outros idiomas futuramente.
- **Desempenho:** carregamento sob demanda, paginação, cache, otimização de imagens.

## Camadas

### 1. Apresentação (Frontend)

- React 19 + Vite + TypeScript
- React Router DOM para rotas
- Design system com variáveis CSS (tokens de design)
- Internacionalização (i18n) centralizada — espanhol e português brasileiro desde a Fase 01
- Componentes reutilizáveis (botões, campos, tabelas, modais, etc.)
- Temas claro e escuro
- Estados de carregamento, vazios e erro

### 2. API (Backend)

- Node.js + Express + TypeScript
- Rotas REST organizadas por domínio (empresa, produto, pedido, usuário, papel, permissão, assinatura, etc.)
- Middleware de autenticação simulada (desenvolvimento) / Firebase Auth (produção)
- Middleware de isolamento multi-tenant (injeção e validação de `companyId`)
- Middleware de autorização RBAC com permissões granulares
- Middleware de status da empresa e limites de plano
- Validação de entrada com Zod
- Camada de acesso a dados substituível

### 3. Dados

- Firestore como banco de dados principal (produção)
- Firebase Storage para arquivos (imagens, documentos), organizados por empresa/produto/variante
- Firebase Auth para autenticação (produção)
- Camada mock para desenvolvimento e testes (Fase 01 e 02)
- Estrutura de coleções por empresa com isolamento via `companyId`
- Registros temporais armazenados em UTC

### Novas entidades na Fase 02

- **Role (Papel):** funções personalizáveis por empresa com permissões granulares
- **Employee (Funcionário):** associação usuário → empresa → papéis, com status e idioma individual
- **CompanyPlan:** plano contratado por empresa com datas de vigência
- **Subscription:** assinatura ativa com consumo de recursos e módulos habilitados
- **DemoAccount:** contas de demonstração apenas em ambiente de desenvolvimento

## Isolamento multi-tenant

O ponto de entrada index.ts exporta o Express sem abrir portas. start.ts escuta somente no loopback. dev.ts habilita desenvolvimento quando não há modo definido. Apenas development e test importam os mocks. Sem provedor real, a produção recusa o login.

O servidor emite um identificador opaco aleatório por uma hora. O navegador guarda apenas esse identificador na sessão da aba. A restauração consulta /api/auth/session. Cada requisição revalida usuário, vínculo, estado e permissões. A suspensão revoga as sessões da empresa. O cliente não seleciona a empresa pelo cabeçalho.

As rotas usam esquemas estritos por operação e o repositório tenant(id) restringe leitura e mutação ao vínculo resolvido. A plataforma possui rotas próprias. Consulte [o relatório](RECOVERY_02.md) para as exceções e os testes.

Todas as consultas ao banco devem filtrar por `companyId`. O `companyId` é injetado pelo middleware de autenticação com base no token do usuário logado. Nunca confiar em `companyId` enviado pelo cliente. Validar permissões também nas operações realizadas pelo Firebase Admin SDK.

## Idiomas e configurações regionais

- Espanhol como idioma inicial, português brasileiro como segundo idioma desde a Fase 01.
- Idioma padrão configurável por empresa.
- Preferência individual de idioma por usuário.
- Configurações regionais por empresa: país, idioma, moeda, fuso horário, formato de datas/números, identificação fiscal.
- Ao selecionar o país, preencher automaticamente as configurações recomendadas (Paraguai: espanhol, PYG, America/Asuncion, RUC; Brasil: português brasileiro, BRL, America/Sao_Paulo, CPF/CNPJ).
- Permitir alterações manuais das configurações regionais.
- Registros temporais armazenados em UTC, apresentados conforme fuso horário da empresa.

## Moedas

- Valores monetários armazenados como inteiros nas menores unidades monetárias (evitando erros de precisão).
- Moedas suportadas: PYG (0 casas decimais), BRL (2 casas decimais), USD (2 casas decimais).
- Funções centralizadas de cálculo, arredondamento e formatação monetária.
- Preparação para múltiplas moedas, tabelas de preços e taxas de câmbio.

## Rotas principais

### Públicas
- `/` — Landing page
- `/login` — Login
- `/c/:companySlug` — Loja virtual da empresa (pública)
- `/c/:companySlug/produto/:id` — Detalhe do produto

### Privadas (autenticadas)
- `/dashboard` — Dashboard comercial
- `/admin/*` — Painel administrativo (superadmin e admin da empresa)
- `/funcionario/*` — Área do funcionário (gerente, vendedor, caixa, estoquista, financeiro)
- `/comprador/*` — Área do comprador

## Perfis de acesso

1. **Superadministrador da plataforma** — gerencia empresas, planos, assinaturas, domínios.
2. **Administrador da empresa** — gerencia produtos, estoque, clientes, funcionários, pedidos, financeiro.
3. **Funcionário** — funções personalizáveis (gerente, vendedor, caixa, estoquista, financeiro), não limitado a vendedor.
4. **Comprador** — loja virtual, catálogo, carrinho, pedidos.

Consulte `docs/PERMISSIONS.md` para detalhes.

## Planos e assinaturas

- Estrutura para assinaturas mensais com limites configuráveis: armazenamento, produtos, usuários, vendedores, módulos, recursos adicionais.
- Permitir futuramente contratação de armazenamento adicional.
- Não definir preços ou limites comerciais definitivos nesta etapa.
- Separar assinaturas da plataforma das operações financeiras das empresas.

## Armazenamento

- Firebase Storage organizado por empresa, produto e variante.
- Controle de consumo individual, limites de armazenamento.
- Compressão de imagens, conversão para WebP, miniaturas.
- Carregamento sob demanda, validação de arquivos, exclusão segura.

## Modelo de dados

Consulte `docs/DATA_MODEL.md`.

## Design system

Consulte `docs/DESIGN_SYSTEM.md`.

## Importação

Consulte `docs/IMPORT_SCHEMA.md`.

## Roadmap

Consulte `docs/ROADMAP.md`.

## Segurança

- Validação de dados no servidor (nunca confiar apenas no front-end)
- Isolamento de dados entre empresas (backend impõe `companyId`)
- Controle de acesso por permissões (RBAC com permissões granulares por módulo e operação)
- Impedir acesso entre empresas
- Impedir elevação indevida de privilégios
- Registro de atividades (auditoria)
- Proteger informações sensíveis
- Validar permissões também nas operações realizadas pelo Firebase Admin SDK
- Preparar regras de segurança do Firestore e Firebase Storage
- Preparação para backups e recuperação

## Controle de custos e desempenho

- Paginação, cache, consultas indexadas
- Carregamento sob demanda, operações em lote
- Indicadores agregados, monitoramento de consumo por empresa
- Evitar consultas repetitivas e listeners desnecessários

## Loja virtual e SEO

- Domínios próprios e subdomínios individuais
- URLs amigáveis, indexação no Google
- Metadados por produto, Open Graph
- Compartilhamento pelo WhatsApp
- Sitemap, Robots.txt
- Dados estruturados de produtos, URLs canônicas
- Estratégia futura de renderização no servidor ou pré-renderização das páginas públicas
- Manter React e Vite nos painéis administrativos