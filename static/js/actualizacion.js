/**
 * Aviso de nueva versión de la APK (se distribuye por fuera de la Play Store).
 *
 * Todo lo que se ve sale del documento de Firestore config/actualizacion, que se edita a mano en la
 * consola de Firebase en cada versión (ver NOTIFICACIONES.md → "Publicar una versión nueva"):
 *   { activo, versionCode, versionNombre, titulo, mensaje, imagenUrl, urlDescarga, textoBoton,
 *     obligatoria, recordarCadaDias, novedades: [ ... ] }
 *
 * - Solo en la app nativa; en el navegador (FastAPI) no hace nada.
 * - Una sola lectura de Firestore por arranque, sin listeners. Sin internet no lee ni muestra nada.
 *   Funciona sin cuenta (las reglas permiten leer config/ a todos).
 * - Se muestra si activo === true y versionCode remoto > versionCode instalado (App.getInfo().build).
 * - "Más tarde" guarda aviamaz_actualizacionPospuesta = { versionCode, fecha (ms) } y esa versión no
 *   vuelve a salir hasta pasados recordarCadaDias días; una versión más nueva sale de inmediato.
 * - La imagen se precarga; si falla o tarda más de ESPERA_IMAGEN_MS se usa la ilustración local
 *   RESPALDO, que va dentro de la APK. Nunca se muestra una imagen rota.
 * - Espera a que la pantalla esté libre (sin SweetAlert, intro del jardín, cuenta ni otros modales).
 * - Nada de esto bloquea el arranque: corre después de 'load' y todo va en try/catch.
 *
 * Al tocar la push con data.seccion = 'actualizacion' (o el aviso en Novedades), novedades.js llama a
 * window.actualizacion.mostrar({ forzar: true }), que ignora el "Más tarde".
 * Expone window.actualizacion = { mostrar, visible, esperarCierre }.
 */
(function () {
  const CLAVE_POSPUESTA = 'aviamaz_actualizacionPospuesta';
  const REFERENCIA = 'config/actualizacion';
  const RESPALDO = '/static/img/actualizacion-respaldo.png';
  const ESPERA_ARRANQUE_MS = 2500; // deja que la app termine de abrir
  const ESPERA_RED_MS = 8000;      // tiempo máximo para la lectura de Firestore
  const ESPERA_IMAGEN_MS = 5000;   // tiempo máximo para la imagen remota
  const REVISAR_PANTALLA_MS = 500;
  const MAX_ESPERA_PANTALLA_MS = 10 * 60 * 1000; // si nunca se libera, se deja para otro arranque
  const DIA_MS = 86400000;

  const cap = window.Capacitor;
  const nativo = !!cap?.isNativePlatform?.();
  const Store = nativo ? cap.Plugins?.FirebaseFirestore : null;
  const AppNativa = nativo ? cap.Plugins?.App : null;

  let configPromesa = null;   // una sola lectura por arranque
  let versionPromesa = null;
  let enCurso = null;         // revisión en marcha (evita dos anuncios a la vez)
  let forzarPendiente = false;
  let abierto = false;
  const esperandoCierre = [];

  const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const hayInternet = () => navigator.onLine !== false;

  function conTiempo(promesa, ms) {
    return Promise.race([
      promesa,
      new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms)),
    ]);
  }

  // localStorage puede fallar; eso no debe afectar la app
  function leerPospuesta() {
    try {
      const p = JSON.parse(localStorage.getItem(CLAVE_POSPUESTA) || 'null');
      return p && Number.isFinite(p.versionCode) && Number.isFinite(p.fecha) ? p : null;
    } catch { return null; }
  }
  function guardarPospuesta(versionCode) {
    try {
      localStorage.setItem(CLAVE_POSPUESTA, JSON.stringify({ versionCode, fecha: Date.now() }));
    } catch { /* sin almacenamiento: se ignora */ }
  }

  // ---------- Datos ----------

  const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const esWeb = (v) => typeof v === 'string' && /^https?:\/\//i.test(v.trim());

  /** Valida el documento; devuelve null si no sirve para mostrar un anuncio */
  function normalizar(d) {
    if (!d || typeof d !== 'object') return null;
    const versionCode = Number(d.versionCode);
    if (!Number.isInteger(versionCode)) {
      console.warn('Actualización: versionCode no es un número entero', d.versionCode);
      return null;
    }
    if (!esWeb(d.urlDescarga)) {
      console.warn('Actualización: falta urlDescarga (http/https)');
      return null;
    }
    const dias = Number(d.recordarCadaDias);
    return {
      activo: d.activo === true,
      versionCode,
      versionNombre: texto(String(d.versionNombre ?? ''), 20),
      titulo: texto(d.titulo, 80) || '¡Hay una nueva versión de AVIAMAZ!',
      mensaje: texto(d.mensaje, 300),
      imagenUrl: esWeb(d.imagenUrl) ? d.imagenUrl.trim() : '',
      urlDescarga: d.urlDescarga.trim(),
      textoBoton: texto(d.textoBoton, 40) || '¡Actualizar ahora!',
      obligatoria: d.obligatoria === true,
      recordarCadaDias: Number.isFinite(dias) && dias >= 0 ? dias : 2,
      novedades: Array.isArray(d.novedades)
        ? d.novedades.map((n) => texto(n, 80)).filter(Boolean).slice(0, 5)
        : [],
    };
  }

  /** Lee config/actualizacion una sola vez por arranque; null si no hay red, plugin o documento */
  function leerConfig() {
    if (!Store || !hayInternet()) return Promise.resolve(null);
    if (!configPromesa) {
      configPromesa = conTiempo(Store.getDocument({ reference: REFERENCIA }), ESPERA_RED_MS)
        .then(({ snapshot } = {}) => normalizar(snapshot?.data))
        .catch((err) => {
          console.warn('Actualización: no se pudo leer la configuración', err);
          configPromesa = null; // un fallo (p. ej. sin red) se puede reintentar al tocar la push
          return null;
        });
    }
    return configPromesa;
  }

  /** versionCode instalado (en Android, App.getInfo().build es el versionCode como texto) */
  function versionInstalada() {
    if (!AppNativa?.getInfo) return Promise.resolve(null);
    if (!versionPromesa) {
      versionPromesa = AppNativa.getInfo()
        .then((info) => {
          const v = parseInt(info?.build, 10);
          return Number.isInteger(v) ? v : null;
        })
        .catch((err) => {
          console.warn('Actualización: no se pudo leer la versión instalada', err);
          return null;
        });
    }
    return versionPromesa;
  }

  function pospuestaVigente(cfg) {
    const p = leerPospuesta();
    if (!p || p.versionCode !== cfg.versionCode) return false; // otra versión (más nueva): se muestra
    return Date.now() - p.fecha < cfg.recordarCadaDias * DIA_MS;
  }

  /** Precarga la imagen; si falla o tarda, devuelve la ilustración local de respaldo */
  function precargar(url) {
    if (!url) return Promise.resolve(RESPALDO);
    return new Promise((ok) => {
      const img = new Image();
      let listo = false;
      const fin = (src) => {
        if (listo) return;
        listo = true;
        clearTimeout(reloj);
        if (src === RESPALDO) img.src = ''; // corta la descarga lenta
        ok(src);
      };
      const reloj = setTimeout(() => fin(RESPALDO), ESPERA_IMAGEN_MS);
      img.onload = () => fin(img.naturalWidth > 0 ? url : RESPALDO);
      img.onerror = () => fin(RESPALDO);
      img.src = url;
    });
  }

  // ---------- Pantalla libre ----------

  function seVe(el) {
    if (!el || el.hidden) return false;
    const s = getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0;
  }

  /** ¿Se puede mostrar el anuncio sin tapar otra ventana? (forzar: lo pidió la persona) */
  function pantallaLibre(forzar) {
    if (typeof Swal !== 'undefined' && Swal.isVisible?.()) return false;
    if (document.querySelector('.tj-capa')) return false; // intro del jardín (transicion-jardin.js)
    if (seVe(document.getElementById('qrScannerModal'))) return false;
    for (const el of document.querySelectorAll('[aria-modal="true"]')) {
      if (seVe(el)) return false; // álbum, ficha de árbol, cuenta, prueba de RA…
    }
    if (!forzar) {
      // Por iniciativa propia tampoco se interrumpe el menú ni el panel de Novedades
      if (document.getElementById('notificationSidebar')?.classList.contains('active')) return false;
      if (document.getElementById('menuLateral')?.classList.contains('activo')) return false;
    }
    return true;
  }

  /** Espera a que la pantalla esté libre dos revisiones seguidas (entre dos ventanas seguidas no cuenta) */
  async function esperarPantallaLibre(forzar) {
    const limite = Date.now() + MAX_ESPERA_PANTALLA_MS;
    let seguidas = 0;
    while (Date.now() < limite) {
      seguidas = pantallaLibre(forzar) ? seguidas + 1 : 0;
      if (seguidas >= 2) return true;
      await esperar(REVISAR_PANTALLA_MS);
    }
    return false;
  }

  // ---------- Vista ----------

  function estilos() {
    if (document.getElementById('actualizacionEstilos')) return;
    const css = document.createElement('style');
    css.id = 'actualizacionEstilos';
    css.textContent = `
      .act-capa { position: fixed; inset: 0; z-index: 99980; display: flex; align-items: center;
        justify-content: center; padding: 16px; box-sizing: border-box;
        padding-top: max(16px, env(safe-area-inset-top)); padding-bottom: max(16px, env(safe-area-inset-bottom));
        background: rgba(15, 23, 18, .68); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
        animation: act-fundido .25s ease both; font-family: inherit; }
      .act-tarjeta { position: relative; width: min(100%, 400px); max-height: 100%; overflow-y: auto;
        background: #fff; border-radius: 22px; box-shadow: 0 18px 50px rgba(0,0,0,.4);
        animation: act-sube .55s cubic-bezier(.34, 1.56, .64, 1) both; }
      .act-ilustracion { display: block; width: 100%; aspect-ratio: 4 / 5; max-height: 52vh; padding: 0;
        border: 0; cursor: pointer; overflow: hidden; background: linear-gradient(160deg, #d9efc8, #7fbf7f);
        -webkit-tap-highlight-color: transparent; }
      .act-ilustracion img { display: block; width: 100%; height: 100%; object-fit: cover; }
      .act-ilustracion.respaldo img { object-fit: contain; padding: 8%; box-sizing: border-box; }
      .act-ilustracion:active img { transform: scale(.98); transition: transform .1s; }
      .act-cuerpo { padding: 16px 20px 20px; text-align: center; color: #1d2b20; }
      .act-version { display: inline-block; margin-bottom: 8px; padding: 3px 10px; border-radius: 999px;
        background: #e3f1e6; color: #025928; font-size: 12px; font-weight: 700; letter-spacing: .02em; }
      .act-titulo { margin: 0 0 6px; font-size: 20px; font-weight: 800; line-height: 1.25; }
      .act-mensaje { margin: 0 0 10px; font-size: 15px; line-height: 1.4; color: #3c4a40; }
      .act-lista { margin: 0 auto 12px; padding: 0; list-style: none; text-align: left; max-width: 300px;
        font-size: 14px; color: #3c4a40; }
      .act-lista li { margin: 4px 0; padding-left: 24px; position: relative; }
      .act-lista li::before { content: "🌱"; position: absolute; left: 0; }
      .act-boton { display: block; width: 100%; margin-top: 6px; padding: 13px 16px; border: 0;
        border-radius: 14px; background: #025928; color: #fff; font: inherit; font-size: 16px;
        font-weight: 700; cursor: pointer; box-shadow: 0 4px 0 #013d1b; }
      .act-boton:active { transform: translateY(2px); box-shadow: 0 2px 0 #013d1b; }
      .act-luego { display: block; width: 100%; margin-top: 8px; padding: 10px; border: 0;
        background: none; color: #5b6a5f; font: inherit; font-size: 14px; cursor: pointer; }
      .act-capa.saliendo { animation: act-fundido .2s ease reverse both; }
      @keyframes act-fundido { from { opacity: 0; } to { opacity: 1; } }
      @keyframes act-sube {
        0% { opacity: 0; transform: translateY(60px) scale(.94); }
        60% { opacity: 1; transform: translateY(-8px) scale(1.01); }
        100% { opacity: 1; transform: none; } }
      @media (prefers-reduced-motion: reduce) {
        .act-capa, .act-tarjeta, .act-capa.saliendo { animation: none; } }`;
    document.head.appendChild(css);
  }

  /** Abre la descarga en el navegador del sistema, que baja el APK y Android pide instalarlo */
  function abrirDescarga(url) {
    try {
      const browser = cap?.Plugins?.Browser;
      if (browser?.open) { browser.open({ url }).catch(() => { window.location.href = url; }); return; }
    } catch { /* sin plugin Browser */ }
    // En Capacitor, navegar a un dominio externo no cambia la página: se abre con un intent en el navegador
    window.location.href = url;
  }

  function pintar(cfg, imagen) {
    estilos();
    abierto = true;
    let manejadorAtras = null;

    const capa = document.createElement('div');
    capa.className = 'act-capa';
    const tarjeta = document.createElement('div');
    tarjeta.className = 'act-tarjeta';
    tarjeta.setAttribute('role', 'dialog');
    tarjeta.setAttribute('aria-modal', 'true');
    tarjeta.setAttribute('aria-labelledby', 'actTitulo');

    const etiqueta = cfg.versionNombre ? `Versión ${cfg.versionNombre}` : 'Nueva versión';

    // Ilustración: toda es tocable y abre la descarga
    const ilustracion = document.createElement('button');
    ilustracion.type = 'button';
    ilustracion.className = 'act-ilustracion' + (imagen === RESPALDO ? ' respaldo' : '');
    ilustracion.setAttribute('aria-label', `Descargar ${etiqueta.toLowerCase()}`);
    const img = document.createElement('img');
    img.alt = '';
    img.src = imagen;
    img.onerror = () => { // por si acaso: nunca una imagen rota
      if (img.src.endsWith(RESPALDO)) { img.remove(); return; }
      ilustracion.classList.add('respaldo');
      img.src = RESPALDO;
    };
    ilustracion.appendChild(img);

    const cuerpo = document.createElement('div');
    cuerpo.className = 'act-cuerpo';
    const version = document.createElement('span');
    version.className = 'act-version';
    version.textContent = etiqueta;
    const titulo = document.createElement('h2');
    titulo.className = 'act-titulo';
    titulo.id = 'actTitulo';
    titulo.textContent = cfg.titulo;
    cuerpo.append(version, titulo);
    if (cfg.mensaje) {
      const mensaje = document.createElement('p');
      mensaje.className = 'act-mensaje';
      mensaje.textContent = cfg.mensaje;
      cuerpo.appendChild(mensaje);
    }
    if (cfg.novedades.length) {
      const lista = document.createElement('ul');
      lista.className = 'act-lista';
      for (const n of cfg.novedades) {
        const li = document.createElement('li');
        li.textContent = n;
        lista.appendChild(li);
      }
      cuerpo.appendChild(lista);
    }
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'act-boton';
    boton.textContent = cfg.textoBoton;
    cuerpo.appendChild(boton);

    const cerrar = () => {
      if (!abierto) return;
      abierto = false;
      try { manejadorAtras?.remove?.(); } catch { /* se ignora */ }
      capa.classList.add('saliendo');
      setTimeout(() => capa.remove(), 220);
      esperandoCierre.splice(0).forEach((ok) => ok());
    };
    const posponer = () => { guardarPospuesta(cfg.versionCode); cerrar(); };
    const descargar = () => {
      abrirDescarga(cfg.urlDescarga);
      // Si no es obligatoria se cierra (sin posponer: si no se instala, sale en el siguiente arranque)
      if (!cfg.obligatoria) cerrar();
    };
    ilustracion.addEventListener('click', descargar);
    boton.addEventListener('click', descargar);

    if (!cfg.obligatoria) {
      const luego = document.createElement('button');
      luego.type = 'button';
      luego.className = 'act-luego';
      luego.textContent = 'Más tarde';
      luego.addEventListener('click', posponer);
      cuerpo.appendChild(luego);
      // Tocar fuera de la tarjeta cuenta como "Más tarde"
      capa.addEventListener('click', (e) => { if (e.target === capa) posponer(); });
    }

    // Botón atrás de Android: mientras haya un listener, Capacitor no cierra la app ni retrocede.
    // Obligatoria: no hace nada. Si no: cuenta como "Más tarde". Al cerrar se quita y vuelve lo normal.
    try {
      const h = AppNativa?.addListener?.('backButton', () => { if (!cfg.obligatoria) posponer(); });
      Promise.resolve(h).then((handle) => {
        if (abierto) manejadorAtras = handle; else handle?.remove?.();
      }).catch(() => {});
    } catch { /* sin plugin App */ }

    tarjeta.append(ilustracion, cuerpo);
    capa.appendChild(tarjeta);
    document.body.appendChild(capa);
    try { boton.focus({ preventScroll: true }); } catch { /* se ignora */ }
  }

  // ---------- Flujo ----------

  /** Aviso breve cuando la persona pidió ver la actualización y no hay nada que mostrar */
  function avisoBreve(textoAviso) {
    if (typeof Swal === 'undefined' || Swal.isVisible?.()) return;
    Swal.fire({ toast: true, position: 'top', icon: 'info', title: textoAviso,
      showConfirmButton: false, timer: 3000 });
  }

  /** Devuelve true si mostró el anuncio */
  async function intentar(forzar) {
    if (forzar && !hayInternet()) { avisoBreve('Necesitas conexión para ver la nueva versión'); return false; }
    const [cfg, instalada] = await Promise.all([leerConfig(), versionInstalada()]);
    if (!cfg || instalada === null) return false;
    if (!cfg.activo || cfg.versionCode <= instalada) {
      if (forzar) avisoBreve('Ya tienes la versión más reciente de AVIAMAZ');
      return false;
    }
    if (!forzar && !forzarPendiente && pospuestaVigente(cfg)) return false;

    const imagen = precargar(cfg.imagenUrl); // se precarga mientras se espera la pantalla libre
    if (!(await esperarPantallaLibre(forzar || forzarPendiente))) return false;
    const src = await imagen;
    if (abierto) return true;
    if (!(await esperarPantallaLibre(forzar || forzarPendiente))) return false; // por si algo se abrió
    pintar(cfg, src);
    return true;
  }

  /**
   * Revisa y, si corresponde, muestra el anuncio. forzar: lo pidió la persona (tocó la push o el aviso
   * en Novedades), así que se ignora el "Más tarde". Si ya hay una revisión en marcha, se le avisa.
   */
  function mostrar({ forzar = false } = {}) {
    if (!nativo) return Promise.resolve(false);
    if (forzar) forzarPendiente = true;
    if (abierto) return Promise.resolve(true);
    if (enCurso) return enCurso;
    enCurso = (async () => {
      let mostrado = false;
      try {
        let f = forzar;
        do {
          forzarPendiente = false;
          mostrado = await intentar(f);
          f = true; // si se pidió forzar mientras tanto, se repite ignorando el "Más tarde"
        } while (!mostrado && forzarPendiente);
      } catch (err) {
        console.warn('Actualización: no se pudo mostrar el aviso', err);
      } finally {
        forzarPendiente = false;
        enCurso = null;
      }
      return mostrado;
    })();
    return enCurso;
  }

  window.actualizacion = {
    mostrar,
    visible: () => abierto,
    /** Se cumple cuando el anuncio no está a la vista (notificaciones.js pregunta después) */
    esperarCierre: () => (abierto ? new Promise((ok) => esperandoCierre.push(ok)) : Promise.resolve()),
  };

  if (!nativo) return;
  window.addEventListener('load', () => {
    setTimeout(() => { mostrar().catch(() => {}); }, ESPERA_ARRANQUE_MS);
  });
})();
