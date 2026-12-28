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

## Fase 02 — Módulos core (pendente de autorização)

- Autenticação e perfis de usuário (implementação completa)
- Gestão de empresas e planos (superadmin)
- Gestão de produtos, categorias, estoque
- Gestão de clientes e funcionários
- Orçamentos e pedidos (balcão e externa)

## Fase 03 — Loja virtual White Label e personalização (planejado)

- Loja virtual pública:
  - Página principal
  - Catálogo de produtos
  - Pesquisa e filtros
  - Categorias e marcas
  - Página individual do produto
  - Variantes
  - Carrinho
  - Finalização de pedidos
  - Área do comprador
  - Histórico de compras
  - Atendimento pelo WhatsApp
- Personalização White Label controlada:
  - Logotipo
  - Cor principal
  - Cor secundária
  - Banners
  - Informações de contato
  - Produtos em destaque
  - Seções disponíveis na página inicial
  - Domínio próprio
- Modelos de loja reutilizáveis por segmento comercial
- Primeiro segmento: cosméticos, perfumaria, higiene e produtos farmacêuticos multimarcas
- Controles específicos para produtos regulamentados, lotes, validade e restrições de comercialização (sujeito a validação legal)
- Internacionalização (es/pt) — já iniciado na Fase 01

## Fase 04 — Módulos avançados (planejado)

- Central de importação inteligente
- Relatórios e dashboard avançado
- Comissões e metas
- Otimização de imagens
- Armazenamento adicional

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
- Não avançar para a Fase 02 sem autorização
- Não implementar o módulo fiscal na Fase 01
- Não implementar integralmente a loja virtual na Fase 01