/**
 * Overrides parciales del tema de @strapi/design-system (v2.2.3), siguiendo
 * .claude/DESIGN.md: monocromo disciplinado (negro/blanco/grises cálidos),
 * sin azul ni ningún acento en primary/secondary/alternative.
 *
 * Strapi tipa `theme.light`/`theme.dark` como `DefaultTheme` completo (no
 * parcial) en StrapiApp.d.ts, así que estos objetos se castean en app.tsx.
 * En runtime, StrapiApp los aplica con `lodash/merge` sobre el tema base, por
 * lo que sólo hace falta declarar lo que cambia.
 *
 * La rampa `neutral` de Strapi tiene 12 pasos; DESIGN.md define 7 primitivos
 * JDH (marcados "JDH" abajo). Los 5 restantes son interpolaciones cromáticas
 * entre esos primitivos, marcadas "derivado" — no son nuevos colores de
 * marca, sólo rellenan los escalones que Strapi necesita para separar
 * superficies/bordes/hover en la UI de administración.
 */

type PartialTheme = Record<string, unknown>;

const lightNeutral = {
  neutral0: '#FFFFFF', // JDH — Blanco
  neutral100: '#F2F2F2', // JDH
  neutral150: '#EBEBE9', // derivado
  neutral200: '#D9D9D9', // JDH
  neutral300: '#C8C8C4', // JDH
  neutral400: '#ACACA6', // derivado
  neutral500: '#919189', // JDH
  neutral600: '#74746D', // derivado
  neutral700: '#575751', // derivado
  neutral800: '#343430', // JDH
  neutral900: '#262623', // derivado
  neutral1000: '#1D1D1B', // JDH — Negro
};

const darkNeutral = {
  neutral0: '#1D1D1B', // JDH — Negro
  neutral100: '#262623', // derivado
  neutral150: '#2E2E2A', // derivado
  neutral200: '#343430', // JDH
  neutral300: '#454540', // derivado
  neutral400: '#575751', // derivado
  neutral500: '#74746D', // derivado
  neutral600: '#919189', // JDH
  neutral700: '#ACACA6', // derivado
  neutral800: '#C8C8C4', // JDH
  neutral900: '#D9D9D9', // JDH
  neutral1000: '#FFFFFF', // JDH — Blanco
};

/**
 * `primary`/`secondary`/`alternative` son idénticos y monocromos — Strapi
 * usa 3 familias de acento distintas para roles distintos, pero DESIGN.md
 * §2 prohíbe cualquier matiz fuera del logo, así que las 3 colapsan a la
 * misma rampa negra/gris.
 *
 * Nota: `*700` es MÁS CLARO que `*600` a propósito. DESIGN.md §4.3 define
 * el hover del botón primario como `--color-ink-hover` (#343430), más claro
 * que el `--color-ink` (#1D1D1B) de reposo, y Strapi usa el escalón 700
 * para los estados hover/active de sus botones de acento.
 */
const monochromeAccentLight = {
  100: '#F2F2F2',
  200: '#D9D9D9',
  500: '#575751',
  600: '#1D1D1B', // --color-ink
  700: '#343430', // --color-ink-hover
};

const monochromeAccentDark = {
  100: '#2E2E2A',
  200: '#343430',
  500: '#74746D',
  600: '#FFFFFF', // "ink" invertido: el tono más prominente sobre fondo oscuro
  700: '#D9D9D9', // hover: un paso hacia el gris medio, simétrico al claro
};

function accentRamp(prefix: 'primary' | 'secondary' | 'alternative', ramp: typeof monochromeAccentLight) {
  return {
    [`${prefix}100`]: ramp[100],
    [`${prefix}200`]: ramp[200],
    [`${prefix}500`]: ramp[500],
    [`${prefix}600`]: ramp[600],
    [`${prefix}700`]: ramp[700],
  };
}

/**
 * Tintes semánticos (danger/success/warning) — única excepción de color en
 * todo el sistema, ya documentada y usada en INTRANET-JDH-UI/src/app/globals.css.
 * Strapi los usa para "eliminar" (danger), "publicado" (success) y avisos
 * (warning); sin ellos el botón "Eliminar" sería visualmente idéntico al de
 * "Guardar". El escalón 600 se porta literal desde el repo UI; el resto se
 * deriva manteniendo el mismo matiz.
 */
const dangerLight = {
  danger100: '#FEF2F2',
  danger200: '#FECACA',
  danger500: '#DC2626',
  danger600: '#B91C1C', // = --color-error (INTRANET-JDH-UI/globals.css)
  danger700: '#991B1B',
};
const dangerDark = {
  danger100: 'rgba(239, 68, 68, 0.14)', // = --color-error-subtle (dark, UI repo)
  danger200: '#7F1D1D',
  danger500: '#EF4444',
  danger600: '#F87171', // = --color-error (dark, UI repo)
  danger700: '#FCA5A5',
};

const successLight = {
  success100: '#F0FDF4',
  success200: '#BBF7D0',
  success500: '#16A34A',
  success600: '#15803D', // = --color-success (UI repo)
  success700: '#166534',
};
const successDark = {
  success100: 'rgba(34, 197, 94, 0.12)', // = --color-success-subtle (dark, UI repo)
  success200: '#14532D',
  success500: '#22C55E',
  success600: '#4ADE80', // = --color-success (dark, UI repo)
  success700: '#86EFAC',
};

const warningLight = {
  warning100: '#FFFBEB',
  warning200: '#FDE68A',
  warning500: '#D97706',
  warning600: '#B45309', // = --color-warning (UI repo)
  warning700: '#92400E',
};
const warningDark = {
  warning100: 'rgba(245, 158, 11, 0.12)', // = --color-warning-subtle (dark, UI repo)
  warning200: '#78350F',
  warning500: '#F59E0B',
  warning600: '#FBBF24', // = --color-warning (dark, UI repo)
  warning700: '#FCD34D',
};

/**
 * `focus`/`focusShadow` traen azul hardcodeado (`rgb(39, 31, 224)`) en
 * ambos temas por defecto en @strapi/design-system — sin este override el
 * anillo de foco seguiría azul aunque el resto del tema sea monocromo.
 */
const shadowsLight = {
  filterShadow: '0px 1px 2px rgba(29, 29, 27, 0.06)', // = --shadow-sm
  tableShadow: '0px 1px 2px rgba(29, 29, 27, 0.06)', // = --shadow-sm
  popupShadow: '0px 12px 32px rgba(29, 29, 27, 0.12)', // = --shadow-lg
  focus: [
    'inset 2px 0px 0px #1D1D1B',
    'inset 0px 2px 0px #1D1D1B',
    'inset -2px 0px 0px #1D1D1B',
    'inset 0px -2px 0px #1D1D1B',
  ].join(', '),
  focusShadow: '0px 0px 6px rgba(29, 29, 27, 0.4)',
};

const shadowsDark = {
  filterShadow: '0px 1px 4px rgba(0, 0, 0, 0.35)',
  tableShadow: '0px 1px 4px rgba(0, 0, 0, 0.35)',
  popupShadow: '0px 12px 32px rgba(0, 0, 0, 0.24)',
  focus: [
    'inset 2px 0px 0px #FFFFFF',
    'inset 0px 2px 0px #FFFFFF',
    'inset -2px 0px 0px #FFFFFF',
    'inset 0px -2px 0px #FFFFFF',
  ].join(', '),
  focusShadow: '0px 0px 6px rgba(255, 255, 255, 0.4)',
};

// Centrale Sans sólo licencia 300/400/500/700 — Strapi por defecto usa 600
// para "bold", que no existe en la fuente y forzaría una síntesis del navegador.
const fontWeights = {
  regular: 400,
  semiBold: 500,
  bold: 700,
};

export const lightTheme: PartialTheme = {
  colors: {
    ...lightNeutral,
    ...accentRamp('primary', monochromeAccentLight),
    ...accentRamp('secondary', monochromeAccentLight),
    ...accentRamp('alternative', monochromeAccentLight),
    ...dangerLight,
    ...successLight,
    ...warningLight,
    buttonPrimary500: monochromeAccentLight[700],
    buttonPrimary600: monochromeAccentLight[600],
    buttonNeutral0: '#FFFFFF',
  },
  shadows: shadowsLight,
  fontWeights,
};

export const darkTheme: PartialTheme = {
  colors: {
    ...darkNeutral,
    ...accentRamp('primary', monochromeAccentDark),
    ...accentRamp('secondary', monochromeAccentDark),
    ...accentRamp('alternative', monochromeAccentDark),
    ...dangerDark,
    ...successDark,
    ...warningDark,
    buttonPrimary500: monochromeAccentDark[700],
    buttonPrimary600: monochromeAccentDark[600],
    buttonNeutral0: '#1D1D1B', // texto/icono sobre el botón primario (fondo blanco en oscuro)
  },
  shadows: shadowsDark,
  fontWeights,
};
