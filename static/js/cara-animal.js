/**
 * Expresiones de la cara de un animal del jardín (parpadeo, boca y emociones) con parches de textura.
 *
 * Los ojos y la boca de Abby están pintados en su textura (no hay huesos ni morph targets en la cara).
 * Para cambiar la expresión se dibujan parches PNG transparentes sobre la textura base en un <canvas>
 * que reemplaza a material.map. Los parches están hechos para la distribución UV de UN .glb concreto
 * (abby.glb y guara.glb exportados de Meshy el 27/11/2026, negrito.glb el 29/11/2026): si el modelo se vuelve a
 * generar, hay que rehacerlos.
 *
 * Configuración: data/animales.json → animal.cara (ver crearCara). Reglas: a lo sumo un parche de ojos
 * y uno de boca a la vez; un parche puede tener varias capas (lista de archivos dibujados en orden).
 *
 * No usa temporizadores: animales-jardin.js llama a actualizar(segundos) en cada cuadro del ciclo de
 * jardin.js, así que al cerrar el jardín nada sigue corriendo. Solo se vuelve a subir la textura a la GPU
 * cuando cambia la combinación de ojos y boca.
 */

// Parches de Abby: solo se usan en la zona (ojos o boca) que la configuración no trae.
// No se mezclan con los del animal: un animal sin guiño (Negrito) no debe intentar cargar abby_guino.png.
const PARCHES_POR_DEFECTO = {
  ojos: { cerrados: 'abby_ojos_cerrados.png', felices: 'abby_ojos_felices.png', guino: 'abby_guino.png' },
  boca: { abierta: 'abby_boca_abierta.png', o: 'abby_boca_o.png', lengua: 'abby_boca_lengua.png' },
};
const DOBLE_PARPADEO = 0.2; // probabilidad por defecto de que un parpadeo sea doble

/**
 * Dibuja las capas de un parche al tamaño de la textura y se queda solo con el rectángulo pintado.
 * @returns {{ lienzo: HTMLCanvasElement, x: number, y: number }}
 */
function recortar(imgs, ancho, alto) {
  const todo = document.createElement('canvas');
  todo.width = ancho; todo.height = alto;
  const g = todo.getContext('2d', { willReadFrequently: true });
  for (const img of imgs) g.drawImage(img, 0, 0, ancho, alto);
  const datos = g.getImageData(0, 0, ancho, alto).data;
  let x0 = ancho, y0 = alto, x1 = -1, y1 = -1;
  for (let y = 0; y < alto; y++) {
    for (let x = 0, i = (y * ancho) * 4 + 3; x < ancho; x++, i += 4) {
      if (datos[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  const lienzo = document.createElement('canvas');
  if (x1 < 0) { lienzo.width = 1; lienzo.height = 1; } // parche vacío
  else {
    lienzo.width = x1 - x0 + 1; lienzo.height = y1 - y0 + 1;
    lienzo.getContext('2d').drawImage(todo, x0, y0, lienzo.width, lienzo.height, 0, 0, lienzo.width, lienzo.height);
  }
  todo.width = 0; todo.height = 0;
  return { lienzo, x: Math.max(0, x0), y: Math.max(0, y0) };
}

const cargarImagen = (src) => new Promise((listo, falla) => {
  const img = new Image();
  img.onload = () => listo(img);
  img.onerror = () => falla(new Error(`No cargó ${src}`));
  img.src = src;
});

/**
 * Prepara la cara de un modelo ya cargado. Devuelve null (y avisa en consola) si la configuración falta,
 * está apagada, el modelo no tiene textura de color o algún parche no carga: el animal sigue sin expresiones.
 * @param {object} THREE
 * @param {THREE.Object3D} modelo escena del .glb
 * @param {object} config animal.cara de data/animales.json:
 *   { activo, carpeta, parches: { ojos: { cerrados, felices, guino }, boca: { abierta, o, lengua, ... } },
 *     bocaNormal (parche de boca de siempre; opcional),
 *     bocaHablar (parche que se alterna con la boca normal al hablar; por defecto "abierta"),
 *     parpadeoMinSeg, parpadeoMaxSeg, duracionParpadeoMs, dobleParpadeo (probabilidad, 0 a 1; por defecto 0,2),
 *     hablarIntervaloMs,
 *     expresiones: { "<nombre>": { ojos, boca, seg (duración propia; opcional) } },
 *     reposo (opcional): { expresion, cadaMinSeg, cadaMaxSeg, duracionSeg }: expresión que pone de vez en
 *       cuando mientras el animal descansa (Negrito: ojos cansados y sonrisa) }
 * @returns {Promise<null | { actualizar, expresion, liberar, nombresExpresiones }>}
 */
export async function crearCara(THREE, modelo, config) {
  if (!config) { console.warn('Cara: el animal no tiene sección "cara"; sigue sin expresiones'); return null; }
  if (config.activo === false) return null;

  // Material con la textura de color (en Abby, uno solo: BakedMaterial)
  let material = null;
  modelo.traverse((o) => {
    if (!material && o.isMesh) material = [].concat(o.material).find((m) => m?.map?.image) || null;
  });
  const original = material?.map;
  if (!original) { console.warn('Cara: el modelo no tiene textura de color; sigue sin expresiones'); return null; }
  const base = original.image;
  const ancho = base.width;
  const alto = base.height;

  // Parches: se cargan una vez, se escalan al tamaño de la textura (así encajan aunque esté a 1024 o 4096 px)
  // y se recortan a su parte pintada (el resto del PNG es transparente y solo gastaría memoria).
  // Un parche puede ser una lista de archivos que se dibujan en orden (p. ej. boca ":3" y encima la lengua).
  const carpeta = String(config.carpeta || '');
  const rutas = { ojos: config.parches?.ojos || PARCHES_POR_DEFECTO.ojos, boca: config.parches?.boca || PARCHES_POR_DEFECTO.boca };
  const parches = { ojos: {}, boca: {} };
  try {
    await Promise.all(Object.entries(rutas).flatMap(([zona, lista]) => Object.entries(lista).map(async ([nombre, archivos]) => {
      const imgs = await Promise.all([].concat(archivos).map((archivo) => cargarImagen(carpeta + String(archivo).split('/').map(encodeURIComponent).join('/'))));
      parches[zona][nombre] = recortar(imgs, ancho, alto);
    })));
  } catch (err) {
    console.warn('Cara: un parche no cargó; el animal sigue sin expresiones.', err);
    return null;
  }
  // Boca de siempre cuando ninguna expresión ni el habla deciden la boca (la guara casi no tiene boca pintada)
  const bocaNormal = config.bocaNormal && parches.boca[config.bocaNormal] ? config.bocaNormal : null;
  // Boca que se alterna al hablar (Abby y la guara: "abierta"; Negrito: "jadeo")
  const bocaHablar = parches.boca[config.bocaHablar || 'abierta'] ? config.bocaHablar || 'abierta' : null;

  // Lienzo que reemplaza a la textura de color, con los mismos ajustes que la original
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho; lienzo.height = alto;
  const g = lienzo.getContext('2d');
  g.drawImage(base, 0, 0);
  const textura = new THREE.CanvasTexture(lienzo);
  textura.flipY = original.flipY; // false en los .glb
  textura.colorSpace = original.colorSpace;
  textura.wrapS = original.wrapS;
  textura.wrapT = original.wrapT;
  textura.magFilter = original.magFilter;
  textura.minFilter = original.minFilter;
  textura.anisotropy = original.anisotropy;
  textura.channel = original.channel;
  material.map = textura;
  material.needsUpdate = true;
  original.dispose(); // ya no se dibuja; su imagen se sigue usando como base

  const expresiones = config.expresiones && typeof config.expresiones === 'object' ? config.expresiones : {};
  const parpadeoMin = config.parpadeoMinSeg > 0 ? config.parpadeoMinSeg : 2;
  const parpadeoMax = config.parpadeoMaxSeg >= parpadeoMin ? config.parpadeoMaxSeg : parpadeoMin + 4;
  const duracionParpadeo = (config.duracionParpadeoMs > 0 ? config.duracionParpadeoMs : 120) / 1000;
  const intervaloHablar = (config.hablarIntervaloMs > 0 ? config.hablarIntervaloMs : 150) / 1000;
  const dobleParpadeo = config.dobleParpadeo >= 0 && config.dobleParpadeo <= 1 ? config.dobleParpadeo : DOBLE_PARPADEO;
  // Expresión ocasional en reposo (solo si la expresión existe)
  const reposo = config.reposo && expresiones[config.reposo.expresion] ? {
    nombre: config.reposo.expresion,
    min: config.reposo.cadaMinSeg > 0 ? config.reposo.cadaMinSeg : 12,
    max: config.reposo.cadaMaxSeg >= config.reposo.cadaMinSeg ? config.reposo.cadaMaxSeg : 25,
    seg: config.reposo.duracionSeg > 0 ? config.reposo.duracionSeg : 3,
  } : null;
  if (config.reposo && !reposo) console.warn(`Cara: no existe la expresión de reposo "${config.reposo.expresion}"`);
  const azarReposo = () => reposo.min + Math.random() * (reposo.max - reposo.min);

  // Estado
  let actual = 'nada|nada';  // combinación dibujada ahora ("ojos|boca")
  let expresion = null;      // { ojos, boca } que manda sobre el parpadeo y el habla
  let restoExpresion = 0;    // segundos que le quedan (Infinity = hasta que se cambie)
  let siguiente = null;      // [nombre, segundos] para encadenar (p. ej. feliz → guiño)
  let paraParpadear = parpadeoMin + Math.random() * (parpadeoMax - parpadeoMin);
  let parpadeo = 0;          // segundos de ojos cerrados que quedan
  let parpadeosExtra = 0;    // doble parpadeo: uno más después de una pausa corta
  let faseHablar = 0;
  let paraReposo = reposo ? azarReposo() : Infinity; // segundos que faltan para la expresión de reposo
  let enReposoActivo = false; // la expresión actual es la de reposo (se quita si el animal deja de descansar)
  let liberada = false;

  function dibujar(ojos, boca) {
    const clave = `${ojos || 'nada'}|${boca || 'nada'}`;
    if (clave === actual) return; // misma combinación: no se vuelve a subir la textura
    actual = clave;
    g.drawImage(base, 0, 0);
    for (const p of [parches.ojos[ojos], parches.boca[boca]]) if (p) g.drawImage(p.lienzo, p.x, p.y);
    textura.needsUpdate = true;
  }

  return {
    /** Nombres de las expresiones configuradas (para los botones de Observar) */
    nombresExpresiones: Object.keys(expresiones),
    /** Solo pruebas: combinación dibujada ahora ("ojos|boca") */
    combinacion: () => actual,

    /**
     * Pone una expresión de la configuración por `segundos` (Infinity: hasta otra). `luego`: [nombre, segundos]
     * para encadenar otra al terminar. Con nombre null vuelve a la cara normal.
     */
    expresion(nombre, segundos = Infinity, luego = null) {
      const e = nombre ? expresiones[nombre] : null;
      if (nombre && !e) { console.warn(`Cara: no existe la expresión "${nombre}"`); return; }
      expresion = e ? { ojos: e.ojos || null, boca: e.boca || null } : null;
      restoExpresion = e ? (e.seg > 0 ? e.seg : segundos) : 0; // `seg` propio de la expresión manda
      // Encadenar solo si la siguiente existe (Negrito no tiene guiño de despedida)
      siguiente = luego && expresiones[luego[0]] ? luego : null;
      enReposoActivo = false;
    },

    /**
     * Cada cuadro: parpadeo automático, boca al hablar, expresión ocasional de reposo y fin de las expresiones.
     * `descansando`: el animal está quieto en reposo (no camina, ni huele, ni juega).
     */
    actualizar(segundos, { hablando = false, descansando = false } = {}) {
      if (liberada) return;
      if (expresion && (restoExpresion -= segundos) <= 0) {
        expresion = null;
        enReposoActivo = false;
        if (siguiente) { const [n, s] = siguiente; siguiente = null; this.expresion(n, s); }
      }
      // Reposo: si deja de descansar, se quita la cara cansada; si lleva rato descansando, se pone
      if (enReposoActivo && (!descansando || hablando)) { expresion = null; enReposoActivo = false; }
      if (reposo) paraReposo -= segundos; // corre siempre; se pone en el siguiente descanso
      if (reposo && paraReposo <= 0 && descansando && !hablando && !expresion) {
        this.expresion(reposo.nombre, reposo.seg);
        enReposoActivo = true;
        paraReposo = azarReposo();
      }
      // Parpadeo: cada parpadeoMin-Max s; no mientras una expresión ya decide los ojos (feliz, guiño)
      if (parpadeo > 0) parpadeo -= segundos;
      else if ((paraParpadear -= segundos) <= 0) {
        parpadeo = duracionParpadeo;
        if (parpadeosExtra > 0) { parpadeosExtra--; paraParpadear = parpadeoMin + Math.random() * (parpadeoMax - parpadeoMin); }
        else if (Math.random() < dobleParpadeo) { parpadeosExtra = 1; paraParpadear = duracionParpadeo + 0.12; }
        else paraParpadear = parpadeoMin + Math.random() * (parpadeoMax - parpadeoMin);
      }
      // Hablar: mientras haya globo, la boca alterna entre bocaHablar y la normal cada hablarIntervaloMs
      faseHablar = hablando ? faseHablar + segundos : 0;
      const bocaHablando = hablando && Math.floor(faseHablar / intervaloHablar) % 2 === 0 ? bocaHablar : null;

      const ojos = expresion?.ojos || (parpadeo > 0 ? 'cerrados' : null);
      const boca = expresion?.boca || bocaHablando || bocaNormal;
      dibujar(ojos, boca);
    },

    /** Libera la textura del lienzo y los parches (al quitar el animal o salir del jardín) */
    liberar() {
      if (liberada) return;
      liberada = true;
      textura.dispose();
      base.close?.(); // ImageBitmap del GLTFLoader
      for (const zona of Object.values(parches)) for (const p of Object.values(zona)) { p.lienzo.width = 0; p.lienzo.height = 0; }
      lienzo.width = 0; lienzo.height = 0;
    },
  };
}
