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

- RBAC (Role-Based Access Control) no backend
- Permissões granulares por módulo e operação
- Middleware verifica role e permissões por rota
- Isolamento de dados por `companyId` imposto no servidor
- Nunca confiar em dados de permissão enviados pelo cliente
- A implementação completa do gerenciamento de usuários e permissões será realizada na Fase 02