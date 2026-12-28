# Design System — MiNegocio

## Princípios

Moderno, profissional, minimalista e responsivo. Funciona em computadores, tablets e celulares. Temas claro e escuro.

## Tokens de design

### Cores (variáveis CSS)

```css
:root {
  --color-primary: #2563eb;
  --color-primary-hover: #1d4ed8;
  --color-secondary: #64748b;
  --color-success: #16a34a;
  --color-warning: #ca8a04;
  --color-error: #dc2626;
  --color-bg: #ffffff;
  --color-bg-secondary: #f8fafc;
  --color-text: #0f172a;
  --color-text-secondary: #64748b;
  --color-border: #e2e8f0;
  --color-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
}

[data-theme="dark"] {
  --color-bg: #0f172a;
  --color-bg-secondary: #1e293b;
  --color-text: #f8fafc;
  --color-text-secondary: #94a3b8;
  --color-border: #334155;
}
```

### Espaçamentos

`--space-1: 0.25rem`, `--space-2: 0.5rem`, `--space-3: 0.75rem`, `--space-4: 1rem`, `--space-6: 1.5rem`, `--space-8: 2rem`.

### Tipografia

Família: sistema (Inter, system-ui, sans-serif). Tamanhos de `--text-xs` a `--text-6xl`.

### Bordas e raios

`--radius-sm: 0.25rem`, `--radius-md: 0.375rem`, `--radius-lg: 0.5rem`, `--radius-full: 9999px`.

## Componentes base

- Botão (primário, secundário, fantasma, perigo)
- Campo de formulário (input, select, textarea, checkbox)
- Tabela
- Cartão
- Modal
- Menu lateral
- Cabeçalho
- Filtro
- Indicador (badge, alerta)
- Gráfico
- Notificação (toast)
- Estado de carregamento (skeleton, spinner)
- Estado vazio
- Mensagem de erro
- Seletor de idioma
- Seletor de tema (claro/escuro)

## Personalização White Label

Cada empresa pode personalizar: logotipo, cores, tipografia, banners, ícones, formato de cartões, bordas, espaçamentos, botões, apresentação de produtos, organização da vitrine, domínio próprio.

A personalização usa tokens de design e não duplica código-fonte.

## Internacionalização (i18n)

- Sistema centralizado de traduções.
- Espanhol (es) como idioma inicial, português brasileiro (pt-BR) desde a Fase 01.
- Idioma padrão configurável por empresa.
- Preferência individual de idioma por usuário.
- Seletor de idiomas na interface.
- Preparação para novos idiomas.
- Não utilizar textos fixos diretamente nos componentes.