# Schema de Importação — MiNegocio

## Visão geral

Central de importação inteligente com três modalidades:

1. Pesquisa na internet (prompts dinâmicos para IA externa)
2. Conversão de catálogos (PDF, Excel, CSV, Word, Imagens)
3. Importação direta (JSON, Excel, CSV)

## Padrão versionado

O padrão de importação é versionado e documentado. Versão inicial: `v1`.

## Formato JSON (importação direta)

```json
{
  "version": "1",
  "companyId": "string",
  "products": [
    {
      "name": "string",
      "brand": "string",
      "model": "string",
      "description": "string",
      "category": "string",
      "subcategory": "string",
      "sku": "string",
      "barcode": "string",
      "costPrice": 0,
      "marketPrice": 0,
      "salePrice": 0,
      "promoPrice": null,
      "stock": 0,
      "unit": "string",
      "status": "published",
      "images": ["string"],
      "attributes": {},
      "variants": [
        {
          "name": "string",
          "value": "string",
          "sku": "string",
          "barcode": "string",
          "price": 0,
          "stock": 0,
          "image": null
        }
      ]
    }
  ],
  "categories": [
    {
      "name": "string",
      "parent": "string | null",
      "slug": "string"
    }
  ]
}
```

## Regras de importação

- Não inventar informações ausentes
- Validar fontes, imagens e permissões de utilização
- Validação dos dados
- Identificação de duplicidades
- Agrupamento de produtos e variantes
- Associação de imagens
- Cadastro automático em massa
- Atualização de produtos existentes
- Pré-visualização
- Identificação de informações ausentes
- Criação de rascunhos
- Revisão e publicação em massa
- Preços de referência por país e moeda
- Imagens específicas por variante

## Formatos suportados

- JSON versionado (prioritário para estruturas complexas)
- Excel (suporte complementar)
- CSV (suporte complementar)

## Não integrar APIs de inteligência artificial

O sistema gera prompts dinâmicos para uso em ferramentas externas (ChatGPT, Gemini, Claude), mas não integra diretamente com APIs de IA.