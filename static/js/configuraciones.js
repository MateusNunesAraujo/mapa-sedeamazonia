/**
 * Configuraciones de la app (menú lateral → Configuraciones).
 *
 * Abre una ventana (SweetAlert2) con:
 *   - Idioma: las banderas de idioma.js (idioma.htmlSelector()).
 *   - Calidad del 3D: baja, media (por defecto, igual que antes) o alta. recorrido.js la lee
 *     al abrir el mundo 3D con window.configuracion.ajustes3d(); un cambio se nota la
 *     siguiente vez que se abre.
 *
 * Cada ajuste se guarda en localStorage. Carga después de idioma.js (usa window.t).
 */
(function () {
  const t = (c) => (window.t ? window.t(c) : c);

  // ---------- Calidad del 3D ----------
  const CLAVE_CALIDAD = 'calidad3d';
  const CALIDADES = ['baja', 'media', 'alta'];

  // Qué cambia cada nivel en recorrido.js:
  //  resolucion: tope de píxeles por píxel de pantalla (lo que más pesa en un celular)
  //  suavizado:  antialias de los bordes
  //  arboles:    árboles de relleno alrededor de los edificios (no los del sendero ni los del álbum)
  //  energia:    preferencia de GPU que se le pide al navegador
  //  hojas:      hojas por árbol de relleno (ramas y hojas una por una); 0 = copa simple
  //  cielo:      cielo con degradado y neblina baja (recorrido-cielo.js)
  const AJUSTES_3D = {
    baja: { resolucion: 1, suavizado: true, arboles: 150, hojas: 0, energia: 'low-power' },
    media: { resolucion: 1.5, suavizado: true, arboles: 450, hojas: 320, energia: 'default' },
    alta: { resolucion: 2, suavizado: true, arboles: 650, hojas: 600, energia: 'high-performance', cielo: true },
  };

  function calidad3d() {
    try {
      const v = localStorage.getItem(CLAVE_CALIDAD);
      return CALIDADES.includes(v) ? v : 'media';
    } catch (e) {
      return 'media';
    }
  }

  function cambiarCalidad3d(nivel) {
    if (!CALIDADES.includes(nivel)) return;
    try { localStorage.setItem(CLAVE_CALIDAD, nivel); } catch (e) { /* solo esta sesión no se guarda */ }
    pintarCalidad();
  }

  window.configuracion = {
    calidad3d,
    ajustes3d: () => AJUSTES_3D[calidad3d()],
  };

  // ---------- Ventana ----------
  function htmlCalidad() {
    const actual = calidad3d();
    const botones = CALIDADES.map((n) =>
      `<button type="button" class="config-opcion" data-calidad3d="${n}" aria-pressed="${n === actual}"
        data-i18n="calidad.${n}">${t('calidad.' + n)}</button>`).join('');
    return `<div class="config-seccion config-seccion--columna">
        <span class="config-etiqueta" data-i18n="config.calidad3d">${t('config.calidad3d')}</span>
        <div class="config-opciones" role="group" aria-label="${t('config.calidad3d')}" data-i18n-aria="config.calidad3d">${botones}</div>
        <small class="config-ayuda" id="configAyuda3d" data-i18n="calidad.ayuda.${actual}">${t('calidad.ayuda.' + actual)}</small>
      </div>`;
  }

  // Marca el nivel elegido y cambia el texto de ayuda (si la ventana está abierta)
  function pintarCalidad() {
    const actual = calidad3d();
    document.querySelectorAll('[data-calidad3d]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.calidad3d === actual));
    });
    const ayuda = document.getElementById('configAyuda3d');
    if (ayuda) {
      ayuda.dataset.i18n = 'calidad.ayuda.' + actual;
      ayuda.textContent = t(ayuda.dataset.i18n);
    }
  }

  function abrir() {
    if (!window.Swal) return;
    const selectorIdioma = window.idioma ? window.idioma.htmlSelector() : '';
    Swal.fire({
      title: `<span data-i18n="config.titulo">${t('config.titulo')}</span>`,
      html: `<div class="config-lista">
          <div class="config-seccion">
            <span class="config-etiqueta" data-i18n="menu.idioma">${t('menu.idioma')}</span>
            ${selectorIdioma}
          </div>
          ${htmlCalidad()}
        </div>`,
      // Cada ajuste ya se guarda al tocarlo; "Guardar" solo confirma y cierra, igual que la X
      confirmButtonText: `<span data-i18n="config.guardar">${t('config.guardar')}</span>`,
      confirmButtonColor: '#025928',
      showCloseButton: true,
      closeButtonAriaLabel: t('config.cerrar'),
      // Anclada arriba (no centrada): al cambiar de idioma los textos cambian de largo y, si
      // estuviera centrada, la ventana saltaría al recentrarse. Así solo crece hacia abajo.
      position: 'top',
      customClass: { container: 'config-swal', popup: 'config-popup' },
    });
  }

  function iniciar() {
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-calidad3d]');
      if (b) cambiarCalidad3d(b.dataset.calidad3d);
    });
    const btn = document.getElementById('menuConfigBtn');
    if (btn) btn.addEventListener('click', abrir);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
