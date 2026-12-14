---
version: alpha
name: KuroTech BR
description: Sistema editorial de hardware e periféricos nos temas Obsidian e Alabaster.
colors:
  dark:
    surface: "#09090B"
    on-surface: "#F4F4F5"
    surface-container-low: "#111114"
    surface-container: "#16161A"
    surface-container-high: "#1F1F25"
    on-surface-variant: "#A1A1AA"
    primary: "#FFFFFF"
    primary-hover: "#D4D4D8"
    on-primary: "#09090B"
    secondary: "#18181B"
    on-secondary: "#F4F4F5"
    outline: "#3F3F46"
    outline-variant: "#232329"
    success: "#10B981"
    on-success: "#09090B"
    success-container: "#064E3B"
    on-success-container: "#6EE7B7"
    info: "#60A5FA"
    on-info: "#09090B"
    warning: "#F59E0B"
    on-warning: "#09090B"
    error: "#EF4444"
    on-error: "#09090B"
    outline-control: "#71717A"
    error-text: "#F87171"
    disabled: "#16161A"
    on-disabled: "#A1A1AA"
  light:
    surface: "#FAFAFA"
    on-surface: "#09090B"
    surface-container-low: "#FFFFFF"
    surface-container: "#F4F4F5"
    surface-container-high: "#E4E4E7"
    on-surface-variant: "#52525B"
    primary: "#09090B"
    primary-hover: "#3F3F46"
    on-primary: "#FFFFFF"
    secondary: "#F4F4F5"
    on-secondary: "#09090B"
    outline: "#D4D4D8"
    outline-variant: "#E4E4E7"
    success: "#065F46"
    on-success: "#FFFFFF"
    success-container: "#ECFDF5"
    on-success-container: "#065F46"
    info: "#1D4ED8"
    on-info: "#FFFFFF"
    warning: "#D97706"
    on-warning: "#09090B"
    error: "#DC2626"
    on-error: "#FFFFFF"
    outline-control: "#71717A"
    error-text: "#B91C1C"
    disabled: "#E4E4E7"
    on-disabled: "#52525B"
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 56px
    fontWeight: 600
    lineHeight: 62px
    letterSpacing: -1.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.75px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.8px
  headline-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.4px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 26px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-lg:
    fontFamily: "JetBrains Mono"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.5px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: -0.2px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-xs:
    fontFamily: "JetBrains Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 32px
rounded:
  sm: 6px
  control: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
components:
  page-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.on-surface}"
  card-dark:
    backgroundColor: "{colors.dark.surface-container-low}"
    textColor: "{colors.dark.on-surface}"
    rounded: "{rounded.lg}"
  card-detail-dark:
    backgroundColor: "{colors.dark.surface-container}"
    textColor: "{colors.dark.on-surface-variant}"
  card-highlight-dark:
    backgroundColor: "{colors.dark.surface-container-high}"
    textColor: "{colors.dark.on-surface}"
  button-primary-dark:
    backgroundColor: "{colors.dark.primary}"
    textColor: "{colors.dark.on-primary}"
    rounded: "{rounded.control}"
  button-primary-hover-dark:
    backgroundColor: "{colors.dark.primary-hover}"
    textColor: "{colors.dark.on-primary}"
  button-neutral-dark:
    backgroundColor: "{colors.dark.secondary}"
    textColor: "{colors.dark.on-secondary}"
    rounded: "{rounded.control}"
  button-danger-hover-dark:
    backgroundColor: "{colors.dark.error}"
    textColor: "{colors.dark.on-error}"
    rounded: "{rounded.control}"
  control-disabled-dark:
    backgroundColor: "{colors.dark.disabled}"
    textColor: "{colors.dark.on-disabled}"
    rounded: "{rounded.control}"
  input-error-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.error-text}"
    rounded: "{rounded.control}"
  status-success-dark:
    backgroundColor: "{colors.dark.success}"
    textColor: "{colors.dark.on-success}"
  status-success-soft-dark:
    backgroundColor: "{colors.dark.success-container}"
    textColor: "{colors.dark.on-success-container}"
  status-info-dark:
    backgroundColor: "{colors.dark.info}"
    textColor: "{colors.dark.on-info}"
  status-warning-dark:
    backgroundColor: "{colors.dark.warning}"
    textColor: "{colors.dark.on-warning}"
  divider-dark:
    backgroundColor: "{colors.dark.outline}"
  card-border-dark:
    backgroundColor: "{colors.dark.outline-variant}"
  input-border-dark:
    backgroundColor: "{colors.dark.outline-control}"
  page-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.on-surface}"
  card-light:
    backgroundColor: "{colors.light.surface-container-low}"
    textColor: "{colors.light.on-surface}"
    rounded: "{rounded.lg}"
  card-detail-light:
    backgroundColor: "{colors.light.surface-container}"
    textColor: "{colors.light.on-surface-variant}"
  card-highlight-light:
    backgroundColor: "{colors.light.surface-container-high}"
    textColor: "{colors.light.on-surface}"
  button-primary-light:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.on-primary}"
    rounded: "{rounded.control}"
  button-primary-hover-light:
    backgroundColor: "{colors.light.primary-hover}"
    textColor: "{colors.light.on-primary}"
  button-neutral-light:
    backgroundColor: "{colors.light.secondary}"
    textColor: "{colors.light.on-secondary}"
    rounded: "{rounded.control}"
  button-danger-hover-light:
    backgroundColor: "{colors.light.error}"
    textColor: "{colors.light.on-error}"
    rounded: "{rounded.control}"
  control-disabled-light:
    backgroundColor: "{colors.light.disabled}"
    textColor: "{colors.light.on-disabled}"
    rounded: "{rounded.control}"
  input-error-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.error-text}"
    rounded: "{rounded.control}"
  status-success-light:
    backgroundColor: "{colors.light.success}"
    textColor: "{colors.light.on-success}"
  status-success-soft-light:
    backgroundColor: "{colors.light.success-container}"
    textColor: "{colors.light.on-success-container}"
  status-info-light:
    backgroundColor: "{colors.light.info}"
    textColor: "{colors.light.on-info}"
  status-warning-light:
    backgroundColor: "{colors.light.warning}"
    textColor: "{colors.light.on-warning}"
  divider-light:
    backgroundColor: "{colors.light.outline}"
  card-border-light:
    backgroundColor: "{colors.light.outline-variant}"
  input-border-light:
    backgroundColor: "{colors.light.outline-control}"
---

## Overview

KuroTech BR apresenta hardware com linguagem editorial. O produto e seus dados ocupam o primeiro plano. Use espaços generosos na vitrine, alinhamento rigoroso na bancada e uma ação principal por grupo de decisões.

O CSS em [src/styles/tokens.css](src/styles/tokens.css) define os valores usados na aplicação. O YAML acima registra os equivalentes sRGB e as combinações que o linter verifica. Ao mudar um papel, atualize os dois temas aqui e no CSS na mesma alteração.

## Colors

Obsidian é o padrão em `:root` e `.dark`. A classe `.light` ativa Alabaster. Os grupos `colors.dark` e `colors.light` descrevem os mesmos papéis. Escreva `bg-surface text-on-surface` uma vez e deixe o tema resolver as cores.

- Use `surface-container-low` nos cards, `surface-container` nos blocos internos e `surface-container-high` para destaque. Metadados usam `on-surface-variant`.
- Reserve `primary` para a ação principal e `secondary` para alternativas. Pareie o fundo com o respectivo `on-*`. Para texto de erro sobre fundo neutro, use `error-text`.
- Verde comunica sucesso, azul indica informação e foco, âmbar exige atenção e vermelho identifica erro. Acompanhe estados com texto ou ícone de significado acessível.
- Para legibilidade, `on-warning` no tema claro e `on-error` no tema escuro usam tinta escura. As bordas de campos usam `outline-control`. Estados desabilitados usam `disabled`, `on-disabled` e borda `outline`, sem reduzir opacidade. Mantenha contraste mínimo de 4,5 para 1 em texto normal e 3 para 1 em limites funcionais e foco.

## Typography

Inter distingue títulos, corpo e rótulos. Para a chamada principal, use `text-display-lg-mobile md:text-display-lg`. Para um título de seção, use `text-headline-lg-mobile md:text-headline-lg`. Reserve `text-title-lg` para o nome de um produto e `text-body-md` para descrições.

Use JetBrains Mono com `font-mono tabular-nums` em valores comparáveis. Combine com `text-mono-lg` para o preço em destaque ou `text-mono-sm` na tabela. Alinhe valores numéricos à direita.

## Layout & Spacing

Limite a área editorial a 1280 px. Comece em uma coluna, com margens de 16 px em telas estreitas e 32 px quando houver espaço. Use 24 px entre cards e 64 px entre seções principais. Em tabelas, preserve a associação entre cabeçalhos e valores. Limite a rolagem horizontal à própria tabela quando necessário.

## Elevation & Depth

Separe os planos por tom, contorno de 1 px e reflexo superior discreto. Use `outline-variant` em divisórias decorativas e `outline` para separação mais forte. Reserve superfícies translúcidas para elementos sobrepostos e confira a leitura sobre o conteúdo real.

## Shapes

Use `rounded-control` nos campos e botões, `rounded-md` em painéis internos e `rounded-lg` em cards. Reserve `rounded-full` para indicadores circulares e controles em formato de cápsula.

## Motion & Micro-interaction

Use `ease-ui` com `duration-state-change` para resposta ao toque e `duration-surface-enter` para entrada de superfícies. Restrinja movimentos a `motion-safe:`. Preserve o indicador de foco mesmo sem animação.

## Voice & Content Strategy

Escreva em pt-BR e siga [GLOSSARY.md](GLOSSARY.md). Prefira verbos que antecipem o resultado, como “Ver na loja” ou “Comparar ofertas”. Formate preços em BRL com `Intl.NumberFormat` e preserve as unidades técnicas ao lado dos números.

## Components

Importe diretamente do módulo em `src/components/ui/`. Os nomes de combinações no YAML documentam exemplos de uso e contraste. A API pública das primitivas está nos arquivos abaixo.

- [Button](src/components/ui/button.tsx) recebe `tone` (`primary`, `neutral`, `danger`) e `size` (`sm`, `md`, `lg`). O tipo padrão é `button`. Para enviar um formulário, declare `type="submit"`. Use links para navegar.
- [Input](src/components/ui/input.tsx) exige `name` e `label`. Informe `id` apenas quando outro elemento precisar referenciar o campo. Use `hint` para orientação e `error` para indicar como corrigir uma entrada. O componente associa os textos ao campo.
- [Card](src/components/ui/card.tsx) recebe `tone` (`default`, `highlight`) e aceita `CardHeader`, `CardBody` e `CardFooter` por composição. Escolha o nível do título conforme a página e mantenha a lógica de negócio na feature.

Prefira HTML nativo. Se um componente complexo exigir gestão de foco, navegação por teclado e posicionamento, avalie [Base UI](https://base-ui.com/react/overview/quick-start) sob demanda. Para calendários ou internacionalização avançada, avalie [React Aria](https://react-aria.adobe.com/). Documente o caso de uso antes de adicionar uma dependência.

## Do's and Don'ts

A borda interna `inset-shadow-specular` usa um traço superior de 1 px com 6% da cor `on-surface` do tema.

- Use classes completas e estáticas em mapas TypeScript com sufixo `Classes`, como `toneClasses`, para que o ESLint valide as variantes. Reserve `className` para a posição do componente no layout. Expresse variações visuais por propriedades semânticas.
- Se faltar um token reutilizável, defina-o no CSS e atualize o contrato. Evite cores literais, classes da paleta padrão e medidas arbitrárias.
- Ao mudar uma primitiva, atualize [o catálogo](<src/app/(dev)/design-system/page.dev.tsx>) e confira em `/design-system` os dois temas, a ordem de foco, os estados de erro e desabilitado e a leitura em tela estreita.
- Antes de entregar, execute `npm run design:lint`, `npm run lint`, `npm run typecheck` e `npm run format:check`. O linter verifica os pares de texto e fundo declarados. Confira também opacidades, bordas e foco no navegador.
