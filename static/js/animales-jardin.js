/**
 * Animales coleccionables de "Mi jardín" (data/animales.json): Abby, la jaguarcita de AVIAMAZ, y la guara.
 *
 *  - Desbloqueo: cada animal tiene su condición (Abby: tener plantados 3 árboles épicos). Se revisa al
 *    entrar al jardín (después de la intro y de la caja sorpresa) y cada vez que se planta un árbol. Al
 *    cumplirla, el animal llega caminando desde un borde, saluda ("¡Hola a todos!") con corazones y queda
 *    guardado para siempre en jardinEstado.animales (se sincroniza con la nube como el resto del jardín).
 *  - Vida en el jardín: los animales desbloqueados están siempre en el jardín propio (nunca en modo
 *    visita). Pasean solo por los pasillos, se paran a olfatear árboles (con un globo que cuenta algo del
 *    árbol: plantas.json → info_juego.descripcion), miran al jugador o descansan.
 *  - Jugar: cada `cada_min` minutos (tiempo fijo) un corazón sobre su cabeza avisa que quiere jugar. Al
 *    tocarlo se pone feliz y da su `premio` (Abby: 1 de oro). Tocarlo antes solo lo alegra y dice cuánto falta.
 *
 * Rendimiento: cada modelo se carga al entrar al jardín y se libera por completo (geometría, materiales y
 * texturas) al salir. Los animales no tienen ciclo de dibujo propio: se mueven con el de jardin.js
 * (agregarEfecto, 30 cuadros por segundo, que se detiene al cerrar el jardín).
 *
 * Caminan sobre los pasillos: las líneas a medio PASO del centro de las parcelas nunca cruzan una
 * parcela, así que yendo por ellas (en "L") no atraviesan cercas ni árboles.
 *
 * Cara: si el animal tiene sección "cara" en data/animales.json, cara-animal.js le da parpadeo, boca que se
 * mueve mientras tiene un globo de texto y expresiones (feliz al tocarlo, sorpresa al llegar a un árbol
 * nuevo, guiño al dar el regalo). Sin ella, o si un parche no carga, sigue sin expresiones.
 *
 * Observar (Tienda › Colección › Animales): jardin.js sigue al animal con la cámara cercana (posicion) y
 * muestra un botón por animación (animaciones); al pulsarlo, el animal se detiene y la ejecuta (actuar).
 *
 * Pruebas desde la consola, con el jardín abierto (document.querySelector('.jardin').jardin.animales):
 *   info()            estado y posición en pantalla de cada animal
 *   desbloquear(id)   lo desbloquea ya (sin cumplir la condición) y llega caminando: CAMBIA EL PROGRESO
 *   jugarYa(id)       hace que quiera jugar ahora: CAMBIA EL PROGRESO
 */
import { desbloquearAnimal, esperaParaJugar, jugarConAnimal } from './jardin-estado.js?v=19';
import { crearCara } from './cara-animal.js?v=3';

const RUTA_DATOS = '/data/animales.json';
const CARPETA_IMAGENES = '/static/img/animales/';
const CARPETA_MODELOS = '/static/modelos/mascota/';
const ESPERA_TRAS_INTRO_MS = 1200;
const FUNDIDO = 0.3;              // segundos de mezcla entre animaciones
const FELIZ_SEG = 2.6;
const APARECER_SEG = 0.8;
const GIRO_RAPIDEZ = 7;           // radianes por segundo al voltearse
const DESCANSO_SEG = [3, 6];
const MIRAR_SEG = [1.6, 2.6];
const SALUDO_SEG = 4;
const OLER_SEG = [2, 3];          // si el .glb no trae clip de olfatear (si no, dura lo que el clip)
const DIAS_LOGRO_MAX = 5;         // tope de días que se envían al logro (condición { dias: 5 } en logros.json)
// Nombre visible de cada animación al observar un animal (en este orden)
const PAPELES = [['caminar', 'Caminar'], ['reposo', 'Reposo'], ['oler', 'Olfatear'], ['feliz', 'Feliz']];
const REPOSO_MIN_SEG = 3;         // al pedir "Reposo" desde Observar (es un clip corto en bucle)
// Expresiones de la cara (cara-animal.js) que se ofrecen como botón en Observar, con su nombre visible
const ETIQUETAS_CARA = { tocar: 'Cara feliz', sorpresa: 'Sorpresa', despedida: 'Guiño', cansado: 'Cansado', dormir: 'Dormir', enojada: 'Enojada' };
const SORPRESA_SEG = 1;           // boca en "o" al llegar a un árbol que no había olido en esta visita
const GUINO_SEG = 1.6;            // guiño con lengüita después de dar el regalo
const CARA_OBSERVAR_SEG = 2;      // cuánto dura una expresión pedida desde Observar

// --- Catálogo ---
let catalogo = null;
const entero = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
/** "abby/abby.glb" → cada tramo codificado, sin tocar las barras */
const rutaRelativa = (ruta) => String(ruta).split('/').map(encodeURIComponent).join('/');

/** Animales activos de data/animales.json, ya validados (se lee una sola vez) */
export function cargarAnimales() {
  if (!catalogo) {
    catalogo = fetch(RUTA_DATOS)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((d) => {
        const imagenes = typeof d?.carpeta_imagenes === 'string' ? d.carpeta_imagenes : CARPETA_IMAGENES;
        const modelos = typeof d?.carpeta_modelos === 'string' ? d.carpeta_modelos : CARPETA_MODELOS;
        return (Array.isArray(d?.animales) ? d.animales : [])
          .filter((a) => a && a.activo !== false && typeof a.id === 'string' && a.id && typeof a.modelo === 'string')
          .map((a) => ({
            id: a.id,
            nombre: String(a.nombre || 'Animal'),
            descripcion: String(a.descripcion || ''),
            imagen: a.imagen ? imagenes + rutaRelativa(a.imagen) : null,
            modelo: modelos + rutaRelativa(a.modelo),
            cara: a.cara && typeof a.cara === 'object' ? { ...a.cara } : null,
            altura: a.altura > 0 ? a.altura : 1.3,
            velocidad: a.velocidad > 0 ? a.velocidad : 1.7,
            // Rapidez del clip de caminar (1 = la del archivo); sin ella, se ajusta a la velocidad como Abby
            ritmoCaminar: a.ritmo_caminar > 0 ? a.ritmo_caminar : null,
            saltar: a.saltar !== false, // saltitos al ponerse feliz (Negrito, viejito, no salta)
            animaciones: { ...(a.animaciones || {}) },
            condicion: {
              tipo: a.condicion?.tipo,
              rarezas: Array.isArray(a.condicion?.rarezas) ? a.condicion.rarezas : [],
              // Árboles concretos (codigoQR); un elemento puede ser una lista de alternativas: ["A", ["B", "C"]]
              grupos: (Array.isArray(a.condicion?.codigos) ? a.condicion.codigos : [])
                .map((c) => (Array.isArray(c) ? c : [c]).filter((x) => typeof x === 'string'))
                .filter((g) => g.length),
              cadaUno: a.condicion?.cada_uno === true, // pide al menos uno de cada árbol de `codigos`
              cantidad: entero(a.condicion?.cantidad),
            },
            desbloqueado: a.desbloqueado === true, // solo para pruebas: ignora la condición
            condicionTexto: String(a.condicion_texto || ''),
            premio: { plata: entero(a.premio?.plata), oro: entero(a.premio?.oro) },
            cadaMs: (a.cada_min > 0 ? a.cada_min : 30) * 60 * 1000,
            saludo: String(a.saludo || '¡Hola!'),
          }));
      })
      .catch((err) => {
        console.warn('No se pudo cargar', RUTA_DATOS, err);
        catalogo = null; // se reintenta la próxima vez
        return [];
      });
  }
  return catalogo;
}

/** "1 de oro" / "10 de plata" / "5 de plata y 1 de oro" */
export function textoPremio({ plata, oro }) {
  const partes = [];
  if (plata) partes.push(`${plata} de plata`);
  if (oro) partes.push(`${oro} de oro`);
  return partes.join(' y ') || 'nada';
}
/** "30 min" / "1 h" / "1 h 30 min" */
export function textoIntervalo(ms) {
  const min = Math.round(ms / 60000);
  const h = Math.floor(min / 60);
  const resto = min % 60;
  if (!h) return `${min} min`;
  return resto ? `${h} h ${resto} min` : `${h} h`;
}

/** ¿El estado cumple la condición de desbloqueo del animal? */
function cumple(animal, estado, rarezaDe) {
  if (animal.desbloqueado) return true; // `desbloqueado: true` en animales.json (pruebas)
  const { tipo, rarezas, grupos, cadaUno, cantidad } = animal.condicion;
  if (tipo !== 'arboles_plantados') return false;
  const plantados = Object.values(estado.plantados);
  // Ardita: un árbol de cada grupo (un barbasco y un almendro de cualquiera de las dos especies)
  if (cadaUno) return grupos.length > 0 && grupos.every((g) => g.some((c) => plantados.includes(c)));
  const codigos = grupos.flat();
  if (!cantidad) return false;
  // Cuenta el árbol si su rareza está en `rarezas` o su codigoQR en `codigos`
  const n = plantados
    .filter((codigo) => rarezas.includes(rarezaDe(codigo)) || codigos.includes(codigo)).length;
  return n >= cantidad;
}

// --- Utilidades ---
const azarEntre = ([a, b]) => a + Math.random() * (b - a);
const elegir = (lista) => lista[Math.floor(Math.random() * lista.length)];
/** Ángulo b llevado al mismo giro que a (la vuelta más corta) */
function giroCorto(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
/** Primera frase (máx. ~110 caracteres) de un texto */
function primeraFrase(texto) {
  const t = String(texto || '').trim();
  if (!t) return '';
  const m = t.match(/^.*?[.!?](\s|$)/);
  const frase = (m ? m[0] : t).trim();
  return frase.length > 110 ? `${frase.slice(0, 107).trim()}…` : frase;
}
function textoDeArbol(planta) {
  const nombre = planta?.nombre ? planta.nombre.charAt(0) + planta.nombre.slice(1).toLowerCase() : '';
  const dato = primeraFrase(planta?.info_juego?.descripcion);
  if (dato) return nombre ? `${nombre}: ${dato}` : dato;
  return nombre ? `*olfatea* ${nombre} 🌿` : '*olfatea* 🌿';
}

/**
 * Pone en el jardín propio los animales desbloqueados y vigila los que faltan por desbloquear.
 * @param {THREE.Scene} escena
 * @param {object} ctx contexto de jardin.js:
 *   THREE, cargador (GLTFLoader), raiz (elemento .jardin), estado (jardinEstado), reducirMovimiento,
 *   camara() (la que dibuja), parcelas() [{x, z}], limites() {minX,maxX,minZ,maxZ}, paso, tamParcela,
 *   sueloCamino, arboles() Map(indice → objeto 3D), plantaEn(indice), rarezaDe(codigoQR),
 *   agregarEfecto(fn), dibujar(), corazones(x, z, alto), aviso(titulo, texto),
 *   guardar(), alJugar({ plata, oro }, x, z) (refresca las monedas en pantalla y guarda)
 * @returns {{ iniciar, revisar, tocar, detener, posicion, animaciones, actuar, info, desbloquear, jugarYa }}
 */
export function montarAnimales(escena, ctx) {
  const vivos = new Map(); // id → animal en escena (o cargándose)
  let detenido = false;
  let listo = null;        // promesa: catálogo cargado y la intro terminada

  const temporizadores = [];
  const esperar = (ms) => new Promise((r) => temporizadores.push(setTimeout(r, ms)));

  /** Espera a que termine la intro del jardín (transicion-jardin.js quita .tj-capa al acabar) */
  async function esperarIntro() {
    while (!detenido && document.querySelector('.tj-capa')) await esperar(250);
    if (!detenido) await esperar(ESPERA_TRAS_INTRO_MS);
  }

  /** Al entrar: aparecen los ya desbloqueados y se revisa si toca desbloquear alguno */
  function iniciar() {
    if (!listo) listo = Promise.all([cargarAnimales(), esperarIntro()]).then(([lista]) => lista);
    return listo.then((lista) => {
      if (detenido) return;
      for (const animal of lista) {
        if (ctx.estado.animales[animal.id]) aparecer(animal, { llega: false });
      }
      return revisar();
    });
  }

  /** Desbloquea (y hace llegar) los animales cuya condición ya se cumple. Se llama al plantar */
  async function revisar() {
    if (!listo) return iniciar();
    const lista = await listo;
    if (detenido) return;
    for (const animal of lista) {
      if (ctx.estado.animales[animal.id] || !cumple(animal, ctx.estado, ctx.rarezaDe)) continue;
      llegarNuevo(animal);
    }
  }

  function llegarNuevo(animal) {
    desbloquearAnimal(ctx.estado, animal.id);
    ctx.guardar(); // queda desbloqueado aunque se salga del jardín antes de que termine de llegar
    aparecer(animal, { llega: true });
  }

  function aparecer(def, { llega }) {
    if (vivos.has(def.id) || detenido) return;
    const a = { def, ctx, escena, llega, detenido: false };
    vivos.set(def.id, a);
    cargarModelo(a).catch((err) => {
      console.warn(`${def.nombre} no pudo entrar al jardín:`, err);
      quitar(a);
    });
  }

  function quitar(a) {
    if (vivos.get(a.def.id) === a) vivos.delete(a.def.id);
    a.detenido = true;
    a.globo?.remove();
    a.cara?.liberar();
    if (a.mezclador) {
      a.mezclador.stopAllAction();
      a.mezclador.uncacheRoot(a.modelo);
    }
    if (a.grupo) {
      escena.remove(a.grupo);
      liberar(a.grupo);
    }
    a.texturaCorazon?.dispose();
  }

  /** Al salir del jardín: quita todos los animales, libera sus modelos y cancela los temporizadores */
  function detener() {
    detenido = true;
    temporizadores.forEach(clearTimeout);
    [...vivos.values()].forEach(quitar);
    ctx.dibujar();
  }

  /** ¿El toque en (cx, cy) cae sobre un animal? Si es así, reacciona y devuelve true (jardin.js no sigue) */
  function tocar(cx, cy) {
    const { THREE, camara } = ctx;
    const rayo = new THREE.Raycaster();
    rayo.setFromCamera(new THREE.Vector2((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1), camara());
    for (const a of vivos.values()) {
      if (!a.toque || a.estado === 'llegando') continue;
      if (rayo.intersectObject(a.toque, false).length) { tocarAnimal(a); return true; }
    }
    return false;
  }

  // --- Observar un animal (jardin.js) ---
  /** Centro del animal en el mundo (para que la cámara lo siga), o null si no está en el jardín */
  function posicion(id) {
    const a = vivos.get(id);
    if (!a?.grupo) return null;
    const { x, z } = a.grupo.position;
    return { x, y: a.grupo.position.y + a.def.altura * 0.5, z, altura: a.def.altura, def: a.def };
  }
  /** Animaciones que trae su .glb: [{ papel, etiqueta }] */
  function animaciones(id) {
    const a = vivos.get(id);
    if (!a?.acciones) return [];
    const lista = PAPELES.filter(([papel]) => a.acciones[papel]).map(([papel, etiqueta]) => ({ papel, etiqueta }));
    // Expresiones de la cara (si tiene): solo cambian la cara, el animal sigue con lo que hacía
    for (const nombre of a.cara?.nombresExpresiones || []) {
      lista.push({ papel: `cara:${nombre}`, etiqueta: ETIQUETAS_CARA[nombre] || nombre });
    }
    return lista;
  }
  /** Ejecuta una animación a pedido: se detiene, mira a la cámara y la hace completa; luego sigue paseando */
  function actuar(id, papel) {
    const a = vivos.get(id);
    if (papel.startsWith('cara:')) {
      if (!a?.cara) return false;
      a.cara.expresion(papel.slice(5), CARA_OBSERVAR_SEG);
      return true;
    }
    if (!a?.acciones?.[papel] || a.estado === 'llegando') return false;
    ocultarGlobo(a);
    a.ruta = [];
    a.plan = { tipo: 'actuar', papel };
    mirarCamara(a);
    if (papel === 'caminar') {
      // Caminar se ve mejor andando de verdad: va a otro cruce de pasillos
      a.plan = { tipo: 'mirar' };
      a.estado = 'caminando';
      a.ruta = rutaHacia(a, a.grupo.position, destinoDe(a, a.plan));
      reproducir(a, 'caminar');
      return true;
    }
    const duracion = a.acciones[papel].getClip().duration;
    a.estado = 'actuando';
    a.espera = papel === 'reposo' ? Math.max(REPOSO_MIN_SEG, duracion) : duracion;
    reproducir(a, papel, { unaVez: papel !== 'reposo' });
    if (papel === 'feliz') a.cara?.expresion('tocar', duracion);
    return true;
  }

  // --- Solo pruebas ---
  function info() {
    return [...vivos.values()].map((a) => {
      if (!a.grupo) return { id: a.def.id, estado: 'cargando' };
      const p = a.grupo.position.clone();
      p.y += a.def.altura * 0.5;
      p.project(ctx.camara());
      return {
        id: a.def.id,
        estado: a.estado,
        clip: a.accion?.getClip().name || null,
        apoyo: +a.modelo.position.y.toFixed(3),
        plan: a.plan?.tipo + (a.plan?.indice ?? ''),
        quiereJugar: a.corazon?.visible || false,
        cara: a.cara?.combinacion() ?? null, // "ojos|boca" dibujados ahora (null: sin expresiones)
        faltaMin: Math.ceil((esperaParaJugar(ctx.estado, a.def.id, a.def.cadaMs) || 0) / 60000),
        x: Math.round(((p.x + 1) / 2) * window.innerWidth),
        y: Math.round(((1 - p.y) / 2) * window.innerHeight),
        globo: a.globo && !a.globo.hidden ? a.globo.textContent : null,
      };
    });
  }
  async function desbloquear(id) {
    const lista = await (listo || iniciar().then(() => listo));
    const animal = lista.find((x) => x.id === id);
    if (!animal || ctx.estado.animales[id]) return false;
    llegarNuevo(animal);
    return true;
  }
  function jugarYa(id) {
    const guardado = ctx.estado.animales[id];
    if (!guardado) return false;
    guardado.jugo = 1;
    ctx.guardar();
    return true;
  }

  return { iniciar, revisar, tocar, detener, posicion, animaciones, actuar, info, desbloquear, jugarYa };
}

// --- Un animal en el jardín ---

async function cargarModelo(a) {
  const { def, ctx } = a;
  const { THREE } = ctx;
  const gltf = await ctx.cargador.loadAsync(def.modelo);
  if (a.detenido) { liberar(gltf.scene); return; }

  const modelo = gltf.scene;
  const clipDe = (papel) => (def.animaciones[papel] ? THREE.AnimationClip.findByName(gltf.animations, def.animaciones[papel]) : null);
  // Medidas de cada animación sin escalar; la escala sale de la altura de pie (reposo), no de la pose
  // del archivo, que puede venir encogida
  const clips = [...new Set(['caminar', 'reposo', 'oler', 'feliz'].map(clipDe).filter(Boolean))];
  const medidas = medirPoses(THREE, modelo, clips);
  const reposo = medidas.get(clipDe('reposo'));
  const alto = reposo ? Math.max(...reposo.maximos) - Math.min(...reposo.valores) : 0;
  const escala = def.altura / (alto > 0 ? alto : new THREE.Box3().setFromObject(modelo).getSize(new THREE.Vector3()).y);
  modelo.scale.setScalar(escala);
  medidas.forEach((m) => { m.valores = m.valores.map((y) => y * escala); });
  // Su frente es +Z, como en three.js. La altura sobre el suelo la pone cada cuadro según la pose
  const materiales = new Set();
  modelo.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false; // la caja de la pose del archivo no cubre todas las animaciones
    [].concat(o.material).forEach((m) => materiales.add(m));
  });

  // Cara: parches de expresión sobre la textura de color (si falta o falla, sigue sin expresiones)
  const cara = await crearCara(THREE, modelo, def.cara).catch((err) => {
    console.warn(`${def.nombre}: no se pudo preparar la cara`, err);
    return null;
  });
  if (a.detenido) { cara?.liberar(); liberar(modelo); return; }

  const grupo = new THREE.Group();
  grupo.add(modelo);
  // Zona de toque invisible y generosa (más fácil de acertar con el dedo que la malla)
  const toque = new THREE.Mesh(
    new THREE.SphereGeometry(def.altura * 0.55, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  toque.position.y = def.altura * 0.5;
  grupo.add(toque);

  // Corazón sobre la cabeza: "quiere jugar"
  const texturaCorazon = texturaEmoji(THREE, '❤️');
  const corazon = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaCorazon, transparent: true, depthTest: false }));
  corazon.renderOrder = 11;
  corazon.scale.setScalar(0.7);
  corazon.visible = false;
  grupo.add(corazon);

  const mezclador = new THREE.AnimationMixer(modelo);
  const acciones = {};
  for (const papel of ['caminar', 'reposo', 'oler', 'feliz']) {
    const clip = clipDe(papel);
    if (clip) acciones[papel] = acciones[papel] || Object.values(acciones).find((x) => x.getClip() === clip) || mezclador.clipAction(clip);
    else if (def.animaciones[papel]) console.warn(`${def.nombre}: falta la animación "${def.animaciones[papel]}" (${papel})`);
  }

  Object.assign(a, {
    grupo, modelo, toque, corazon, texturaCorazon, mezclador, acciones, suelos: medidas,
    materiales: [...materiales], accion: null, ruta: [], plan: null, estado: 'quieto', espera: 0,
    salto: 0, opacidad: 0, giroObjetivo: 0, ultimoArbol: null, reloj: 0,
    cara, olidos: new Set(), // árboles que ya olió en esta visita (la sorpresa es solo la primera vez)
  });

  a.globo = document.createElement('div');
  a.globo.className = 'animal-globo';
  a.globo.setAttribute('role', 'status');
  a.globo.hidden = true;
  ctx.raiz.appendChild(a.globo);

  if (a.llega) {
    // Recién desbloqueado: entra desde un borde hasta el centro del jardín y saluda
    const inicio = puntoDeBorde(a);
    grupo.position.set(inicio.x, alturaSuelo(a, inicio.x, inicio.z), inicio.z);
    a.plan = { tipo: 'saludar' };
    a.ruta = rutaHacia(a, inicio, destinoDe(a, a.plan));
    a.estado = 'llegando';
    reproducir(a, 'caminar');
    if (a.ruta[0]) grupo.rotation.y = Math.atan2(a.ruta[0].x - inicio.x, a.ruta[0].z - inicio.z);
  } else {
    // Ya era suyo: aparece en un cruce de pasillos al azar y empieza descansando
    const { horizontales, verticales } = pasillosDentro(a);
    const x = elegir(verticales);
    const z = elegir(horizontales);
    grupo.position.set(x, alturaSuelo(a, x, z), z);
    grupo.rotation.y = Math.random() * Math.PI * 2;
    descansar(a, [1, 2.5]);
  }
  a.giroObjetivo = grupo.rotation.y;

  a.escena.add(grupo);
  a.materiales.forEach((m) => { m.transparent = true; m.opacity = 0; m.needsUpdate = true; });
  ctx.agregarEfecto((segundos) => cuadro(a, segundos));
}

/** Cambia de animación con fundido */
function reproducir(a, papel, { unaVez = false } = {}) {
  const nueva = a.acciones[papel];
  if (!nueva) return;
  if (a.accion === nueva && !unaVez) return;
  nueva.reset();
  nueva.setLoop(unaVez ? a.ctx.THREE.LoopOnce : a.ctx.THREE.LoopRepeat, Infinity);
  nueva.clampWhenFinished = unaVez;
  nueva.timeScale = papel === 'caminar' ? a.def.ritmoCaminar || a.def.velocidad / 1.7 : 1;
  nueva.play();
  if (a.accion && a.accion !== nueva) a.accion.crossFadeTo(nueva, FUNDIDO, false);
  a.accion = nueva;
}

// --- Pasillos y rutas ---

/** Líneas de pasillo (a medio PASO de los centros de las parcelas): nunca cruzan una parcela */
function pasillos(a) {
  const medio = a.ctx.paso / 2;
  const h = new Set();
  const v = new Set();
  for (const p of a.ctx.parcelas()) {
    h.add(+(p.z - medio).toFixed(3)); h.add(+(p.z + medio).toFixed(3));
    v.add(+(p.x - medio).toFixed(3)); v.add(+(p.x + medio).toFixed(3));
  }
  return { horizontales: [...h], verticales: [...v] };
}
/** Los pasillos sin los del borde exterior (para no pararse en la orilla del jardín) */
function pasillosDentro(a) {
  const { horizontales, verticales } = pasillos(a);
  const interior = (l) => {
    const orden = [...l].sort((x, y) => x - y);
    return orden.length > 2 ? orden.slice(1, -1) : orden;
  };
  return { horizontales: interior(horizontales), verticales: interior(verticales) };
}
const masCercano = (lista, valor) => lista.reduce((x, y) => (Math.abs(y - valor) < Math.abs(x - valor) ? y : x));
const enLista = (lista, valor) => lista.some((l) => Math.abs(l - valor) < 0.01);

/** Punto fuera del jardín, sobre la prolongación de un pasillo horizontal o vertical */
function puntoDeBorde(a) {
  const { minX, maxX, minZ, maxZ } = a.ctx.limites();
  const { horizontales, verticales } = pasillos(a);
  const fuera = 5;
  const lado = Math.floor(Math.random() * 4);
  if (lado === 0) return { x: minX - fuera, z: elegir(horizontales) };
  if (lado === 1) return { x: maxX + fuera, z: elegir(horizontales) };
  if (lado === 2) return { x: elegir(verticales), z: minZ - fuera };
  return { x: elegir(verticales), z: maxZ + fuera };
}

/** Dónde se para el animal en cada plan: frente a la puerta de la parcela (+Z) o en un cruce de pasillos */
function destinoDe(a, plan) {
  const { paso, tamParcela } = a.ctx;
  if (plan.tipo === 'oler') {
    const p = a.ctx.parcelas()[plan.indice];
    if (p) return { x: p.x, z: p.z + tamParcela / 2 + 1.1, pasillo: { x: p.x, z: p.z + paso / 2 }, mira: { x: p.x, z: p.z } };
  }
  if (plan.tipo === 'saludar') {
    // El cruce de pasillos más cercano al centro del jardín
    const { minX, maxX, minZ, maxZ } = a.ctx.limites();
    const { horizontales, verticales } = pasillos(a);
    return { x: masCercano(verticales, (minX + maxX) / 2), z: masCercano(horizontales, (minZ + maxZ) / 2) };
  }
  // 'mirar': un cruce al azar
  const { horizontales, verticales } = pasillosDentro(a);
  return { x: elegir(verticales), z: elegir(horizontales) };
}

/**
 * Puntos para ir de 'desde' a 'hasta' sin salirse de los pasillos. El destino siempre queda sobre un
 * pasillo horizontal (o a un paso de él, frente a una puerta).
 *   - Frente a una puerta (fuera de todo pasillo): primero vuelve al pasillo horizontal de enfrente.
 *   - Sobre un pasillo vertical (entró por arriba o por abajo): por él hasta el horizontal del destino.
 *   - Sobre un horizontal: por él hasta un vertical, por este hasta el horizontal del destino.
 */
function rutaHacia(a, desde, hasta) {
  const { horizontales, verticales } = pasillos(a);
  const ruta = [];
  let p = { x: desde.x, z: desde.z };
  if (!enLista(horizontales, p.z) && !enLista(verticales, p.x)) {
    p = { x: p.x, z: masCercano(horizontales, p.z) };
    ruta.push(p);
  }
  const b = hasta.pasillo || { x: hasta.x, z: hasta.z };
  if (Math.abs(p.z - b.z) > 0.01) {
    if (enLista(horizontales, p.z)) {
      const x = masCercano(verticales, (p.x + b.x) / 2);
      ruta.push({ x, z: p.z });
      p = { x, z: p.z };
    }
    ruta.push({ x: p.x, z: b.z });
  }
  ruta.push({ x: b.x, z: b.z });
  if (hasta.pasillo) ruta.push({ x: hasta.x, z: hasta.z });
  return ruta;
}

function alturaSuelo(a, x, z) {
  const { minX, maxX, minZ, maxZ } = a.ctx.limites();
  return x >= minX && x <= maxX && z >= minZ && z <= maxZ ? a.ctx.sueloCamino : 0;
}

// --- Comportamiento ---

/** Un cuadro del ciclo de jardin.js; devuelve false cuando el animal ya no está */
function cuadro(a, segundos) {
  if (a.detenido) return false;
  const { grupo } = a;
  a.reloj += segundos;
  a.mezclador.update(segundos);
  if (a.estado === 'feliz' && a.def.saltar) {
    // Dos saltitos al inicio de la alegría (el .glb no trae animación de celebración)
    const t = FELIZ_SEG - a.espera;
    a.salto = t < 1 ? Math.abs(Math.sin(t * Math.PI * 2)) * 0.35 : 0;
  } else a.salto = 0;
  // Apoyado justo en la superficie: el punto más bajo de la pose actual queda en y = 0 del grupo
  a.modelo.position.y = -sueloDePose(a) + a.salto;

  // Aparece con un fundido
  if (a.opacidad < 1) {
    a.opacidad = Math.min(1, a.opacidad + segundos / APARECER_SEG);
    a.materiales.forEach((m) => { m.opacity = a.opacidad; });
    if (a.opacidad === 1) a.materiales.forEach((m) => { m.transparent = false; m.needsUpdate = true; });
  }

  if (a.estado === 'caminando' || a.estado === 'llegando') caminar(a, segundos);
  else if (a.espera > 0) {
    a.espera -= segundos;
    if (a.espera <= 0) siguientePlan(a);
  }

  // Giro suave hacia donde va o hacia lo que mira
  const d = giroCorto(grupo.rotation.y, a.giroObjetivo);
  const max = GIRO_RAPIDEZ * segundos;
  grupo.rotation.y += Math.abs(d) <= max ? d : Math.sign(d) * max;

  // ¿Quiere jugar? Corazón que flota y late sobre su cabeza
  const quiere = a.estado !== 'llegando' && a.estado !== 'feliz' && esperaParaJugar(a.ctx.estado, a.def.id, a.def.cadaMs) === 0;
  a.corazon.visible = quiere;
  if (quiere) {
    a.corazon.position.y = a.def.altura + 0.45 + Math.sin(a.reloj * 3) * 0.08;
    a.corazon.scale.setScalar(0.7 * (1 + 0.1 * Math.sin(a.reloj * 8)));
  }

  // Cara: parpadeo, boca al hablar (mientras se ve su globo) y fin de las expresiones
  a.cara?.actualizar(segundos, { hablando: !!a.globo && !a.globo.hidden, descansando: a.estado === 'descansando' || a.estado === 'mirando' });
  ubicarGlobo(a);
  return true;
}

function caminar(a, segundos) {
  const { grupo } = a;
  let avance = a.def.velocidad * segundos;
  while (avance > 0 && a.ruta.length) {
    const p = a.ruta[0];
    const dx = p.x - grupo.position.x;
    const dz = p.z - grupo.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.01) a.giroObjetivo = Math.atan2(dx, dz);
    if (dist <= avance) {
      grupo.position.x = p.x; grupo.position.z = p.z;
      a.ruta.shift();
      avance -= dist;
    } else {
      grupo.position.x += (dx / dist) * avance;
      grupo.position.z += (dz / dist) * avance;
      avance = 0;
    }
  }
  grupo.position.y = alturaSuelo(a, grupo.position.x, grupo.position.z);
  if (!a.ruta.length) llegar(a);
}

/** Llegó al destino de su plan */
function llegar(a) {
  const { plan } = a;
  if (plan?.tipo === 'saludar') {
    // Recién desbloqueado: mira al jugador, corazones y "¡Hola a todos!"
    mirarCamara(a);
    a.estado = 'saludando';
    a.espera = SALUDO_SEG;
    reproducir(a, 'feliz', { unaVez: true });
    const { x, z } = a.grupo.position;
    a.ctx.corazones?.(x, z, a.def.altura + 0.4);
    mostrarGlobo(a, a.def.saludo); // habla: la boca se mueve mientras se ve el globo
    a.ctx.aviso(`¡${a.def.nombre} llegó a tu jardín!`,
      `Nuevo animal en tu colección: te dará ${textoPremio(a.def.premio)} cada ${textoIntervalo(a.def.cadaMs)}`);
    return;
  }
  if (plan?.tipo === 'oler') {
    const destino = destinoDe(a, plan);
    a.giroObjetivo = Math.atan2(destino.mira.x - a.grupo.position.x, destino.mira.z - a.grupo.position.z);
    a.estado = 'oliendo';
    // Olfatea una vez completa (sin repetir) y sigue su camino
    a.espera = a.acciones.oler ? a.acciones.oler.getClip().duration : azarEntre(OLER_SEG);
    // Sin animación de olfatear (la guara), se queda en reposo frente al árbol
    if (a.acciones.oler) reproducir(a, 'oler', { unaVez: true }); else reproducir(a, 'reposo');
    // Primera vez que huele este árbol en esta visita: sorpresa (boca en "o")
    const codigo = a.ctx.plantaEn(plan.indice)?.codigoQR || plan.indice;
    if (!a.olidos.has(codigo)) { a.olidos.add(codigo); a.cara?.expresion('sorpresa', SORPRESA_SEG); }
    // Si el árbol ya no está (se movió con la pala), solo se queda un momento
    if (a.ctx.arboles().has(plan.indice)) mostrarGlobo(a, textoDeArbol(a.ctx.plantaEn(plan.indice)));
    return;
  }
  // 'mirar': voltea hacia el jugador
  mirarCamara(a);
  a.estado = 'mirando';
  a.espera = azarEntre(MIRAR_SEG);
  reproducir(a, 'reposo');
}

function descansar(a, segundos = DESCANSO_SEG) {
  a.plan = { tipo: 'descansar' };
  a.estado = 'descansando';
  a.espera = azarEntre(segundos);
  reproducir(a, 'reposo');
}

/**
 * Elige qué hacer después: olfatear un árbol (lo más común), ir a mirar al jugador desde otro cruce o
 * descansar. Con "reducir movimiento" solo descansa, sin caminar.
 */
function siguientePlan(a) {
  ocultarGlobo(a);
  if (a.ctx.reducirMovimiento) { descansar(a); return; }
  const arboles = [...a.ctx.arboles().keys()].filter((i) => i !== a.ultimoArbol);
  const r = Math.random();
  if (arboles.length && r < 0.6) {
    const indice = elegir(arboles);
    a.ultimoArbol = indice;
    a.plan = { tipo: 'oler', indice };
  } else if (r < 0.85) {
    a.plan = { tipo: 'mirar' };
  } else {
    descansar(a);
    return;
  }
  a.estado = 'caminando';
  a.ruta = rutaHacia(a, a.grupo.position, destinoDe(a, a.plan));
  reproducir(a, 'caminar');
}

function mirarCamara(a) {
  const c = a.ctx.camara().position;
  a.giroObjetivo = Math.atan2(c.x - a.grupo.position.x, c.z - a.grupo.position.z);
}

/** Tocado: si quiere jugar, juega y da su premio; si no, se alegra y dice cuánto falta */
function tocarAnimal(a) {
  const { def, ctx } = a;
  const { x, z } = a.grupo.position;
  mirarCamara(a);
  a.estado = 'feliz';
  a.plan = { tipo: 'feliz' };
  a.espera = FELIZ_SEG;
  reproducir(a, 'feliz', { unaVez: true });
  ctx.corazones?.(x, z, def.altura + 0.4);
  const resultado = jugarConAnimal(ctx.estado, def.id, { premio: def.premio, cadaMs: def.cadaMs });
  // Cara feliz mientras salta; si dio el regalo, después un guiño con la lengüita (si el animal tiene guiño)
  a.cara?.expresion('tocar', FELIZ_SEG, resultado ? ['despedida', GUINO_SEG] : null);
  if (!resultado) {
    const falta = esperaParaJugar(ctx.estado, def.id, def.cadaMs) || 0;
    mostrarGlobo(a, `¡Quiero jugar en ${textoIntervalo(Math.max(60000, falta))}! 💚`);
    return;
  }
  ctx.alJugar(resultado, x, z);
  const monedas = [resultado.plata && `+${resultado.plata} de plata`, resultado.oro && `+${resultado.oro} de oro`].filter(Boolean).join(' ');
  ctx.aviso(`¡${def.nombre} jugó contigo! ${monedas}`, `Volverá a querer jugar en ${textoIntervalo(def.cadaMs)}`);
  mostrarGlobo(a, '¡Qué divertido! 💚');
  // Logros de amistad (data/logros.json, evento 'animal_jugado'): días distintos jugando con cada animal
  window.logros?.registrar?.('animal_jugado', { animal: def.id, dias: Math.min(resultado.dias, DIAS_LOGRO_MAX) });
}

// --- Globo de texto (HTML sobre el lienzo) ---

function mostrarGlobo(a, texto) {
  if (!a.globo) return;
  a.globo.textContent = texto;
  a.globo.hidden = false;
  ubicarGlobo(a);
}
function ocultarGlobo(a) {
  if (a.globo) a.globo.hidden = true;
}
function ubicarGlobo(a) {
  if (!a.globo || a.globo.hidden) return;
  const p = a.grupo.position.clone();
  p.y += a.def.altura + 0.3;
  p.project(a.ctx.camara());
  a.globo.style.left = `${((p.x + 1) / 2) * window.innerWidth}px`;
  a.globo.style.top = `${((1 - p.y) / 2) * window.innerHeight}px`;
}

// --- Modelo ---

/** Textura con un emoji (para el corazón de "quiere jugar") */
function texturaEmoji(THREE, emoji) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 128; lienzo.height = 128;
  const g = lienzo.getContext('2d');
  g.font = '96px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#e0245e'; // por si el sistema no tiene emojis a color
  g.fillText(emoji, 64, 70);
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

/**
 * Punto más bajo y más alto del modelo (en el espacio del grupo, sin desplazar) en cada momento de
 * cada clip. Las animaciones estiran o bajan el cuerpo respecto a la pose del archivo, así que
 * apoyarlo con la caja de esa pose lo deja hundido. Se mide una sola vez al cargar, con uno de cada
 * SUBMUESTRA vértices deformados por los huesos, en MUESTRAS_POR_SEG instantes por segundo.
 * Devuelve Map(clip → { duracion, valores[] (mínimos), maximos[] }).
 */
const SUBMUESTRA = 12;
const MUESTRAS_POR_SEG = 12;
function medirPoses(THREE, modelo, clips) {
  const mallas = [];
  modelo.traverse((o) => { if (o.isSkinnedMesh) mallas.push(o); });
  const mezclador = new THREE.AnimationMixer(modelo);
  const v = new THREE.Vector3();
  const suelos = new Map();
  for (const clip of clips) {
    const accion = mezclador.clipAction(clip);
    accion.play();
    const n = Math.max(2, Math.ceil(clip.duration * MUESTRAS_POR_SEG) + 1);
    const valores = [];
    const maximos = [];
    for (let i = 0; i < n; i++) {
      accion.time = (clip.duration * i) / (n - 1);
      mezclador.update(0);
      modelo.updateMatrixWorld(true);
      let minimo = Infinity;
      let maximo = -Infinity;
      for (const malla of mallas) {
        const pos = malla.geometry.attributes.position;
        for (let k = 0; k < pos.count; k += SUBMUESTRA) {
          malla.applyBoneTransform(k, v.fromBufferAttribute(pos, k));
          v.applyMatrix4(malla.matrixWorld);
          if (v.y < minimo) minimo = v.y;
          if (v.y > maximo) maximo = v.y;
        }
      }
      valores.push(minimo);
      maximos.push(maximo);
    }
    accion.stop();
    suelos.set(clip, { duracion: clip.duration, valores, maximos });
  }
  mezclador.uncacheRoot(modelo);
  return suelos;
}

/** Punto más bajo de la pose actual: el de cada animación activa, mezclado según su peso en el fundido */
function sueloDePose(a) {
  let suma = 0;
  let pesos = 0;
  for (const accion of new Set(Object.values(a.acciones))) {
    const peso = accion.getEffectiveWeight(); // 0 si está apagada
    const tabla = a.suelos.get(accion.getClip());
    if (!(peso > 0) || !tabla || !(tabla.duracion > 0)) continue;
    // Una sola vez (oler, feliz): se queda en el último cuadro; en bucle, se repite
    const t = accion.loop === a.ctx.THREE.LoopOnce ? Math.min(accion.time, tabla.duracion) : accion.time % tabla.duracion;
    const u = Math.min(1, Math.max(0, t / tabla.duracion));
    const f = u * (tabla.valores.length - 1);
    const i = Math.min(tabla.valores.length - 2, Math.floor(f));
    suma += (tabla.valores[i] + (tabla.valores[i + 1] - tabla.valores[i]) * (f - i)) * peso;
    pesos += peso;
  }
  return pesos ? suma / pesos : 0;
}

/** Libera geometrías, materiales y texturas de un objeto (el animal no comparte nada con el jardín) */
function liberar(objeto) {
  objeto.traverse((o) => {
    o.geometry?.dispose();
    [].concat(o.material || []).forEach((m) => {
      for (const valor of Object.values(m)) {
        if (valor?.isTexture) {
          valor.dispose();
          valor.source?.data?.close?.(); // ImageBitmap del GLTFLoader
        }
      }
      m.dispose();
    });
  });
}
