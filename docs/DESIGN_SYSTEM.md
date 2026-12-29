# Design System — MiNegocio

## Princípios e Referência Visual

Moderno, profissional, minimalista e responsivo. Funciona em computadores, tablets e celulares, com temas claro e escuro.

A **Landing Page** (`client/src/pages/LandingPage.tsx` e `client/src/pages/landing.css`) é a identidade visual oficial do produto. Todo o Design System da aplicação (`client/src/index.css` e `client/src/system.css`) deriva diretamente dela:

- **Azul primário:** `#244fe1` (hover `#1539b7`)
- **Texto principal (Navy):** `#101f42`
- **Texto secundário (Muted):** `#50607c`
- **Superfície sutil:** `#f5f8ff`
- **Bordas suaves:** `#e0e7f3` e `#cad5ec`
- **Foco acessível:** `#ea8c15` (`outline: 3px solid var(--color-focus)`)
- **Tipografia:** `Inter, system-ui, sans-serif`, com títulos usando `letter-spacing` negativo (`-0.04em` a `-0.05em`)
- **Raios:** `0.625rem` (`10px`) para inputs/botões secundários/links de menu e `0.75rem` (`12px`) a `1rem` (`16px`) para botões primários e cartões

## Tokens de design (`client/src/index.css`)

### Cores (variáveis CSS)

```css
:root {
  --color-primary: #244fe1;
  --color-primary-hover: #1539b7;
  --color-primary-soft: #e8efff;
  --color-secondary: #50607c;
  --color-success: #087862;
  --color-success-soft: #d9f5ee;
  --color-warning: #b45309;
  --color-warning-soft: #fef3c7;
  --color-error: #dc2626;
  --color-error-soft: #fee2e2;
  --color-focus: #ea8c15;

  --color-bg: #ffffff;
  --color-bg-secondary: #f5f8ff;
  --color-surface: #ffffff;
  --color-surface-subtle: #f5f8ff;
  --color-text: #101f42;
  --color-text-secondary: #50607c;
  --color-border: #e0e7f3;
  --color-border-strong: #cad5ec;
}

[data-theme="dark"] {
  color-scheme: dark;
  --color-primary: #94b5ff;
  --color-primary-hover: #aec8ff;
  --color-primary-soft: rgb(148 181 255 / 0.14);
  --color-bg: #0b1220;
  --color-bg-secondary: #111b2e;
  --color-surface: #152138;
  --color-surface-subtle: #1a2842;
  --color-text: #f8fafc;
  --color-text-secondary: #94a3b8;
  --color-border: #263552;
  --color-border-strong: #35496e;
}
```

### Espaçamentos e Raios

- Espaçamentos: `--space-1` (`0.25rem`) até `--space-8` (`2rem`).
- Raios: `--radius-sm` (`0.375rem`), `--radius-md` (`0.625rem`), `--radius-lg` (`0.75rem`), `--radius-xl` (`1rem`), `--radius-full` (`9999px`).

## Componentes reutilizáveis (`client/src/components/ui/System.tsx`)

- `Brand` — Logotipo oficial (ícone em caixa arredondada azul + nome da plataforma)
- `Preferences` — Seletor de idioma (`es` / `pt-BR`) e alternador de tema (`light` / `dark`)
- `Button` — Botão base (`ds-btn`) com variantes `quiet` / `secondary` e `danger`
- `Field` — Campo de formulário acessível com rótulo e slot de ação lateral (ex.: mostrar/ocultar senha)
- `Metric` — Cartão de indicador numérico para dashboards
- `Badge` — Indicador de status (`active`, `suspended`, `inactive`, `cancelled`, `pending`, `trial`)
- `DataTable` — Tabela responsiva com busca integrada, estado vazio e modal `<dialog>` de detalhes

## Estruturas compartilhadas

- **Autenticação (`client/src/layouts/AuthLayout.tsx` + `LoginPage.tsx`):** cabeçalho com `Brand` e `Preferences`, grade em duas colunas no desktop com `ShopIllustration` e formulário em cartão centralizado no mobile, incluindo contas de demonstração apenas em `DEV`.
- **Painel Administrativo (`client/src/layouts/AdminLayout.tsx` + `navigation.ts`):** sidebar retrátil (`compact`) no desktop, drawer `<dialog>` no mobile, busca rápida de navegação, cabeçalho fixo com `Preferences` e perfil do usuário, além de breadcrumb dinâmico.

## Personalização White Label (Fase 03)

Cada empresa poderá personalizar logotipo, cores, tipografia, banners e domínio próprio usando os tokens de design sem duplicar código-fonte.

## Internacionalização (i18n)

- Sistema centralizado de traduções (`shared/locales/es.json` e `shared/locales/pt-BR.json`).
- Espanhol (`es`) como idioma inicial, português brasileiro (`pt-BR`) desde a Fase 01.
- Não utilizar textos fixos diretamente nos componentes.
