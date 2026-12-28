# Escopo do Projeto — MiNegocio

## Objetivo

Plataforma SaaS White Label de comércio eletrônico e gestão comercial, comercializada por assinatura mensal. Cada empresa tem sua própria loja virtual, identidade visual, painel administrativo, produtos, clientes, vendedores e operações comerciais.

## Fora do escopo (Fase 01)

- Não desenvolver marketplace integrado.
- Não conectar banco de dados real (usar mocks).
- Não integrar gateways de pagamento.
- Não integrar APIs de inteligência artificial.
- Não contratar serviços pagos.
- Não implementar funcionalidades avançadas antes de validar a fundação.
- Não implementar integralmente os módulos comerciais (Fase 02).
- Não avançar para a Fase 02 sem autorização.

## Perfis de acesso

1. Superadministrador da plataforma
2. Administrador da empresa
3. Funcionário (gerente, vendedor, caixa, estoquista, financeiro — não limitado a vendedor)
4. Comprador

## Idiomas e configurações regionais

- Espanhol e português brasileiro desde a Fase 01.
- Idioma padrão configurável por empresa; preferência individual por usuário.
- Configurações regionais: país, idioma, moeda, fuso horário, formato de datas/números, identificação fiscal.
- Preenchimento automático por país (Paraguai e Brasil).
- Valores monetários como inteiros nas menores unidades (PYG, BRL, USD).

## Módulos previstos (roadmap)

- Gestão de empresas e planos (superadmin)
- Gestão de produtos, categorias, marcas, estoque
- Gestão de clientes, funcionários, comissões
- Orçamentos e pedidos
- Loja virtual White Label (catálogo, carrinho, checkout, área do comprador, WhatsApp)
- Central de importação inteligente
- Personalização White Label controlada (logo, cores, banners, contato, produtos em destaque, seções, domínio)
- Relatórios e dashboard
- Internacionalização (es/pt)
- Facturación Electrónica (módulo opcional — SIFEN/DNIT Paraguai, RUC, timbrado, certificados, KuDE PDF, QR)

## Restrições

- Código-fonte único e reutilizável
- Isolamento rigoroso de dados por empresa
- Domínios e subdomínios personalizados
- Controle de recursos conforme o plano contratado
- Preparação para futuras integrações fiscais (Paraguai e Brasil)
- Não inserir credenciais no repositório
- Não realizar alterações destrutivas
- Não implementar o módulo fiscal na Fase 01
- Não implementar integralmente a loja virtual na Fase 01