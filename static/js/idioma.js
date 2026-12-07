/**
 * Idioma de la interfaz: español (por defecto), portugués e inglés.
 *
 * - Los textos fijos de index.html se marcan con atributos y aquí se reemplazan:
 *     data-i18n="clave"              -> textContent
 *     data-i18n-placeholder="clave"  -> placeholder
 *     data-i18n-aria="clave"         -> aria-label
 *     data-i18n-title="clave"        -> title
 *     data-i18n-proximamente="clave" -> data-proximamente (texto del aviso "Próximamente")
 * - Los textos que arma el JS se piden con window.t('clave').
 * - Al cambiar de idioma se avisa con el evento 'idiomaCambiado' en document, para que cada
 *   script vuelva a pintar lo suyo (ej. cuenta.js con "Mi cuenta").
 * - La elección se guarda en localStorage ('idioma').
 *
 * El idioma se elige en menú lateral → Configuraciones (configuraciones.js pone ahí el
 * selector de banderas de idioma.htmlSelector()).
 * Por ahora se traduce la interfaz principal (buscador, menú lateral y avisos del menú). Los
 * datos de edificios y árboles, las fichas, el jardín y el 3D siguen en español (pendiente).
 */
(function () {
  const IDIOMAS = ['es', 'pt', 'en'];
  const CLAVE_GUARDADO = 'idioma';

  const TEXTOS = {
    es: {
      'splash.cargando': 'Cargando mapa...',
      'splash.credito': 'Desarrollado con ❤️ por Mateus Nunes y Felix Salgado',
      'buscar.placeholder': 'Buscar un lugar en el campus...',
      'qr.titulo': 'Escanear Código QR',
      'menu.abrir': 'Abrir menú',
      'menu.titulo': 'Menú',
      'menu.subtitulo': 'Sede Amazonia',
      'menu.cerrar': 'Cerrar menú',
      'menu.idioma': 'Idioma',
      'cuenta.titulo': 'Mi cuenta',
      'cuenta.entrar': 'Iniciar sesión o crear cuenta',
      'cuenta.completar': 'Completa tu perfil',
      'album.titulo': 'Árboles recolectados',
      'album.sub': 'Tu herbario del campus',
      'jardin.titulo': 'Mi jardín',
      'jardin.sub': 'Tus árboles en 3D',
      'mapa3d.titulo': 'Mapa 3D',
      'mapa3d.sub': 'Recorre el campus en 3D',
      'biblio.titulo': 'Bibliografía',
      'biblio.sub': 'Fuentes y documentos de los árboles',
      'biblio.prox': 'Aquí encontrarás las referencias de donde se tomó la información de los árboles, y podrás descargar los documentos (Word o PDF) disponibles.',
      'config.titulo': 'Configuraciones',
      'config.sub': 'Preferencias de la app',
      'config.cerrar': 'Cerrar',
      'config.guardar': 'Guardar',
      'config.calidad3d': 'Calidad del 3D',
      'calidad.baja': 'Baja',
      'calidad.media': 'Media',
      'calidad.alta': 'Alta',
      'calidad.ayuda.baja': 'Más fluido en celulares sencillos: menos árboles y menos detalle.',
      'calidad.ayuda.media': 'Equilibrio entre detalle y fluidez (recomendado).',
      'calidad.ayuda.alta': 'Máximo detalle, con neblina; puede ir lento en celulares sencillos.',
      'acerca.titulo': 'Acerca del aplicativo',
      'acerca.sub': 'Propósito y agradecimientos',
      'acerca.prox': 'Aquí encontrarás información sobre la aplicación, para qué fue creada y los agradecimientos a quienes contribuyeron a su desarrollo.',
      'prox.footer': 'Próximamente',
      'prox.ok': 'Entendido',
    },
    pt: {
      'splash.cargando': 'Carregando mapa...',
      'splash.credito': 'Desenvolvido com ❤️ por Mateus Nunes e Felix Salgado',
      'buscar.placeholder': 'Buscar um lugar no campus...',
      'qr.titulo': 'Escanear código QR',
      'menu.abrir': 'Abrir menu',
      'menu.titulo': 'Menu',
      'menu.subtitulo': 'Sede Amazônia',
      'menu.cerrar': 'Fechar menu',
      'menu.idioma': 'Idioma',
      'cuenta.titulo': 'Minha conta',
      'cuenta.entrar': 'Entrar ou criar conta',
      'cuenta.completar': 'Complete seu perfil',
      'album.titulo': 'Árvores coletadas',
      'album.sub': 'Seu herbário do campus',
      'jardin.titulo': 'Meu jardim',
      'jardin.sub': 'Suas árvores em 3D',
      'mapa3d.titulo': 'Mapa 3D',
      'mapa3d.sub': 'Percorra o campus em 3D',
      'biblio.titulo': 'Bibliografia',
      'biblio.sub': 'Fontes e documentos das árvores',
      'biblio.prox': 'Aqui você encontrará as referências de onde foram tiradas as informações das árvores e poderá baixar os documentos (Word ou PDF) disponíveis.',
      'config.titulo': 'Configurações',
      'config.sub': 'Preferências do aplicativo',
      'config.cerrar': 'Fechar',
      'config.guardar': 'Salvar',
      'config.calidad3d': 'Qualidade do 3D',
      'calidad.baja': 'Baixa',
      'calidad.media': 'Média',
      'calidad.alta': 'Alta',
      'calidad.ayuda.baja': 'Mais fluido em celulares simples: menos árvores e menos detalhes.',
      'calidad.ayuda.media': 'Equilíbrio entre detalhe e fluidez (recomendado).',
      'calidad.ayuda.alta': 'Máximo detalhe, com neblina; pode ficar lento em celulares simples.',
      'acerca.titulo': 'Sobre o aplicativo',
      'acerca.sub': 'Propósito e agradecimentos',
      'acerca.prox': 'Aqui você encontrará informações sobre o aplicativo, para que foi criado e os agradecimentos a quem contribuiu para o seu desenvolvimento.',
      'prox.footer': 'Em breve',
      'prox.ok': 'Entendi',
    },
    en: {
      'splash.cargando': 'Loading map...',
      'splash.credito': 'Made with ❤️ by Mateus Nunes and Felix Salgado',
      'buscar.placeholder': 'Search for a place on campus...',
      'qr.titulo': 'Scan QR code',
      'menu.abrir': 'Open menu',
      'menu.titulo': 'Menu',
      'menu.subtitulo': 'Amazonia Campus',
      'menu.cerrar': 'Close menu',
      'menu.idioma': 'Language',
      'cuenta.titulo': 'My account',
      'cuenta.entrar': 'Sign in or create an account',
      'cuenta.completar': 'Complete your profile',
      'album.titulo': 'Collected trees',
      'album.sub': 'Your campus herbarium',
      'jardin.titulo': 'My garden',
      'jardin.sub': 'Your trees in 3D',
      'mapa3d.titulo': '3D map',
      'mapa3d.sub': 'Explore the campus in 3D',
      'biblio.titulo': 'Bibliography',
      'biblio.sub': 'Tree sources and documents',
      'biblio.prox': 'Here you will find the references for the tree information, and you will be able to download the available documents (Word or PDF).',
      'config.titulo': 'Settings',
      'config.sub': 'App preferences',
      'config.cerrar': 'Close',
      'config.guardar': 'Save',
      'config.calidad3d': '3D quality',
      'calidad.baja': 'Low',
      'calidad.media': 'Medium',
      'calidad.alta': 'High',
      'calidad.ayuda.baja': 'Smoother on basic phones: fewer trees and less detail.',
      'calidad.ayuda.media': 'Balance between detail and smoothness (recommended).',
      'calidad.ayuda.alta': 'Maximum detail, with mist; may be slow on basic phones.',
      'acerca.titulo': 'About the app',
      'acerca.sub': 'Purpose and acknowledgments',
      'acerca.prox': 'Here you will find information about the app, why it was created, and thanks to everyone who contributed to its development.',
      'prox.footer': 'Coming soon',
      'prox.ok': 'Got it',
    },
  };

  function leerGuardado() {
    try {
      const v = localStorage.getItem(CLAVE_GUARDADO);
      return IDIOMAS.includes(v) ? v : 'es';
    } catch (e) {
      return 'es';
    }
  }

  let actual = leerGuardado();

  // Texto de una clave en el idioma actual; si falta, en español; si tampoco existe, la clave
  function t(clave) {
    return (TEXTOS[actual] && TEXTOS[actual][clave]) || TEXTOS.es[clave] || clave;
  }

  function aplicar(raiz = document) {
    document.documentElement.lang = actual;
    raiz.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    raiz.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    raiz.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    raiz.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    raiz.querySelectorAll('[data-i18n-proximamente]').forEach((el) => { el.dataset.proximamente = t(el.dataset.i18nProximamente); });
    // Botones de idioma: marca el elegido
    raiz.querySelectorAll('[data-idioma]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.idioma === actual));
    });
  }

  function cambiar(idioma) {
    if (!IDIOMAS.includes(idioma) || idioma === actual) return;
    actual = idioma;
    try { localStorage.setItem(CLAVE_GUARDADO, idioma); } catch (e) { /* sin almacenamiento: solo esta sesión */ }
    aplicar();
    document.dispatchEvent(new CustomEvent('idiomaCambiado', { detail: { idioma } }));
  }

  // Selector de idioma para la ventana de Configuraciones (configuraciones.js): una bandera
  // por idioma, sin texto (el nombre va en title y aria-label).
  const BANDERAS = {
    es: ['Español', '<rect width="30" height="10" fill="#FCD116"/><rect y="10" width="30" height="5" fill="#003893"/><rect y="15" width="30" height="5" fill="#CE1126"/>'],
    pt: ['Português', '<rect width="30" height="20" fill="#009C3B"/><path d="M15 2.5 27 10 15 17.5 3 10z" fill="#FFDF00"/><circle cx="15" cy="10" r="4.4" fill="#002776"/>'],
    en: ['English', '<rect width="30" height="20" fill="#012169"/><path d="M0 0 30 20M30 0 0 20" stroke="#fff" stroke-width="4"/><path d="M0 0 30 20M30 0 0 20" stroke="#C8102E" stroke-width="1.6"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6"/><path d="M15 0v20M0 10h30" stroke="#C8102E" stroke-width="3.4"/>'],
  };

  function htmlSelector() {
    const botones = IDIOMAS.map((id) => {
      const [nombre, svg] = BANDERAS[id];
      return `<button type="button" class="idioma-btn" data-idioma="${id}" aria-pressed="${id === actual}"
        title="${nombre}" aria-label="${nombre}" lang="${id}">
        <svg viewBox="0 0 30 20" aria-hidden="true">${svg}</svg></button>`;
    }).join('');
    return `<div class="idiomas" role="group" aria-label="${t('menu.idioma')}" data-i18n-aria="menu.idioma">${botones}</div>`;
  }

  window.t = t;
  window.idioma = { actual: () => actual, cambiar, aplicar, htmlSelector };

  function iniciar() {
    // Delegado: las banderas se crean al abrir la ventana de Configuraciones
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-idioma]');
      if (b) cambiar(b.dataset.idioma);
    });
    aplicar();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
