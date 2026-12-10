import type { StrapiApp } from '@strapi/strapi/admin';
import type { DefaultTheme } from 'styled-components';

// Strapi genera su propio index.html de forma fija (DefaultDocument, ver
// @strapi/admin) y nunca añade un <link rel="stylesheet"> a un CSS
// importado desde app.tsx — un `import './x.css'` normal se compila a un
// archivo aparte que Vite jamás enlaza. `?inline` fuerza a Vite a devolver
// el CSS ya procesado (con las rutas de fuentes ya resueltas) como texto,
// que inyectamos nosotros mismos con un <style> en bootstrap().
import fontsCss from './theme/fonts.css?inline';
import chromeCss from './theme/chrome.css?inline';
import MenuLogo from './assets/mark-white.png';
import AuthLogo from './assets/full-black.png';
import { lightTheme, darkTheme } from './theme/tokens';
import { conNoticiaFijadaUnica, type DocumentActionComponent } from './noticia-fijada';

export default {
  config: {
    locales: ['es'],
    // @strapi/admin tipa theme.light/dark como DefaultTheme completo, pero en
    // runtime StrapiApp los aplica con lodash/merge sobre el tema base — un
    // parcial es válido y sólo hace falta este cast para conformar al tipo.
    theme: {
      light: lightTheme as unknown as DefaultTheme,
      dark: darkTheme as unknown as DefaultTheme,
    },
    menu: {
      logo: MenuLogo,
    },
    auth: {
      logo: AuthLogo,
    },
    // Evita el fetch a api.github.com en cada carga del admin (intranet, sin
    // necesidad de avisos de nuevas versiones de Strapi).
    notifications: {
      releases: false,
    },
    translations: {
      es: {
        'app.components.LeftMenu.navbrand.title': 'Intranet JDH',
        'app.components.LeftMenu.navbrand.workplace': 'Panel de contenido',
        // La traducción oficial de @strapi/content-manager no trae esta
        // clave en es.json — sin este override se ve "Content Manager" en
        // inglés aunque el resto del panel esté en español. Misma clave
        // alimenta el enlace del nav y el título de cabecera dentro del
        // plugin (@strapi/content-manager/dist/admin/index.mjs, layout.mjs).
        'content-manager.plugin.name': 'Administrador de contenido',
      },
    },
  },
  bootstrap(app: StrapiApp) {
    const style = document.createElement('style');
    style.setAttribute('data-jdh-admin-theme', '');
    style.textContent = `${fontsCss}\n${chromeCss}`;
    document.head.appendChild(style);

    // Aviso al publicar una segunda noticia fijada (ver ./noticia-fijada.tsx).
    const contentManager = app.getPlugin('content-manager') as unknown as {
      apis: {
        addDocumentAction: (
          reducer: (actions: DocumentActionComponent[]) => DocumentActionComponent[],
        ) => void;
      };
    };
    contentManager.apis.addDocumentAction((actions) =>
      actions.map((action) => (action.type === 'publish' ? conNoticiaFijadaUnica(action) : action)),
    );
  },
};
