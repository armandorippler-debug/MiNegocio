# Permissões — MiNegocio

## Perfis de acesso

### 1. Superadministrador da plataforma

Ambiente exclusivo do proprietário do MiNegocio.

Permissões:
- Gerenciar empresas (cadastro, ativação, suspensão, reativação)
- Gerenciar planos e assinaturas
- Gerenciar pagamentos recorrentes e mensalidades
- Controlar armazenamento e limites de produtos/usuários
- Controlar módulos contratados por empresa
- Gerenciar domínios
- Monitorar recursos
- Configurações gerais da plataforma
- Histórico de atividades (auditoria)

Acesso aos dados comerciais privados das empresas: restrito, autorizado e auditado.

### 2. Administrador da empresa

Permissões:
- Dashboard comercial
- Gerenciar produtos, categorias, marcas, estoque
- Gerenciar clientes, funcionários, comissões
- Gerenciar orçamentos e pedidos
- Financeiro e metas
- CRM comercial
- Relatórios
- Personalização da loja virtual
- Central de importação
- Configurações da empresa
- Assinatura e consumo de recursos

O administrador também pode atuar como funcionário com a mesma conta.

### 3. Funcionário

Não limitado ao perfil de vendedor. Funções personalizáveis definidas pelo administrador:

- Gerente
- Vendedor
- Caixa
- Estoquista
- Financeiro
- Atendimento
- Gerenciador de catálogo

Um funcionário pode possuir uma ou mais funções.

Permissões individuais por função:
- Cadastro e seleção de clientes
- Consulta de produtos e estoque
- Vendas no balcão e externas
- Criação de orçamentos
- Conversão de orçamentos em pedidos
- Aplicação de descontos autorizados
- Compartilhamento pelo WhatsApp
- Histórico de vendas
- Metas e comissões
- Carteira de clientes
- Gestão de estoque
- Gestão financeira

### 4. Comprador

Permissões:
- Acesso à loja virtual
- Catálogo de produtos, pesquisa e filtros
- Seleção de variantes
- Carrinho de compras
- Finalização de pedidos
- Cadastro e autenticação
- Histórico de compras
- Acompanhamento de pedidos

## Controle de acesso

Durante a recuperação, shared/permissions.ts define o catálogo e o tipo Permission. O servidor calcula a união das funções ativas do funcionário dentro da empresa e filtra direitos de plataforma. Somente o administrador da empresa pode administrar os vínculos e funções locais, limitado às suas próprias permissões. O superadministrador não recebe acesso comercial. O comprador fica restrito à loja. A matriz de operações e os limites de teste estão em [RECOVERY_02.md](RECOVERY_02.md).

- RBAC (Role-Based Access Control) no backend
- Permissões granulares por módulo e operação
- Middleware verifica role e permissões por rota
- Isolamento de dados por `companyId` imposto no servidor
- Nunca confiar em dados de permissão enviados pelo cliente
- Princípio do menor privilégio: funcionários não podem elevar seus próprios privilégios
- Impedir que funcionários concedam permissões superiores às que possuem

## Permissões granulares implementadas (Fase 02)

### Dashboard
- `dashboard.view` — Ver dashboard

### Empresas
- `companies.view` — Ver empresas
- `companies.create` — Cadastrar empresas
- `companies.edit` — Editar empresas
- `companies.suspend` — Suspender empresas
- `companies.reactivate` — Reativar empresas

### Usuários
- `users.view` — Ver usuários
- `users.create` — Cadastrar usuários
- `users.edit` — Editar usuários
- `users.deactivate` — Desativar usuários

### Funções (Roles)
- `roles.view` — Ver funções
- `roles.create` — Cadastrar funções
- `roles.edit` — Editar funções
- `roles.delete` — Excluir funções

### Permissões
- `permissions.view` — Ver permissões
- `permissions.configure` — Configurar permissões

### Produtos
- `products.view` — Ver produtos
- `products.create` — Cadastrar produtos
- `products.edit` — Editar produtos
- `products.delete` — Excluir produtos
- `products.import` — Importar produtos
- `products.export` — Exportar produtos
- `products.publish` — Publicar produtos

### Categorias
- `categories.view` — Ver categorias
- `categories.create` — Cadastrar categorias
- `categories.edit` — Editar categorias
- `categories.delete` — Excluir categorias

### Clientes
- `customers.view` — Ver clientes
- `customers.create` — Cadastrar clientes
- `customers.edit` — Editar clientes
- `customers.delete` — Excluir clientes

### Pedidos
- `orders.view` — Ver pedidos
- `orders.create` — Cadastrar pedidos
- `orders.edit` — Editar pedidos
- `orders.cancel` — Cancelar pedidos

### Orçamentos
- `quotes.view` — Ver orçamentos
- `quotes.create` — Cadastrar orçamentos
- `quotes.edit` — Editar orçamentos
- `quotes.approve` — Aprovar orçamentos

### Vendas
- `sales.view` — Ver vendas
- `sales.create` — Cadastrar vendas

### Financeiro
- `finance.view` — Ver financeiro

### Relatórios
- `reports.view` — Ver relatórios

### Configurações
- `settings.view` — Ver configurações
- `settings.edit` — Editar configurações

### Assinatura
- `subscription.view` — Ver assinatura
- `subscription.manage` — Gerenciar assinatura

### Comerciais
- `costPrice.view` — Ver preço de custo
- `margin.view` — Ver margem de lucro
- `salePrice.edit` — Alterar preços de venda
- `discount.apply` — Aplicar descontos
- `discount.limit.set` — Definir limite máximo de desconto
- `commissions.view` — Ver comissões
- `otherEmployeesSales.view` — Ver vendas de outros funcionários

### Estoque
- `stock.move` — Movimentar estoque
- `inventory.manage` — Gerenciar estoque

## Simulado vs Produção

Na Fase 02, autenticação, autorização e dados são simulados. Antes da produção, será necessário:
- Conectar Firebase Auth real
- Conectar Firestore real com regras de segurança
- Implementar validação de permissões no Firebase Admin SDK
- Preparar regras de segurança do Firestore e Firebase Storage