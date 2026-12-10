/**
 * Cielo y neblina del mundo 3D (solo en calidad Alta; ver configuraciones.js).
 *
 * recorrido.js lo usa así:
 *   const cielo = crearCielo(THREE, scene, caja, sol.position);
 *   ...en cada cuadro: cielo.actualizar(camera, dt);
 *
 * - Cielo: una esfera grande con degradado (azul arriba, blanco celeste en el horizonte) y el
 *   resplandor del sol, que sigue a la cámara para que nunca se alcance su borde.
 * - Niebla: la niebla de la escena toma el color del horizonte (lo lejano se funde con el
 *   cielo) y hay bancos de neblina baja (sprites) flotando sobre el terreno.
 * Nada de esto choca con el caminante ni lleva etiquetas.
 */

const COLOR_CENIT = 0x3f8fdc;     // azul de arriba
const COLOR_HORIZONTE = 0xd6ebf5; // blanco celeste del horizonte (también color de la niebla)

const RADIO_CIELO = 700;          // menor que el "far" de la cámara (900)
const NUM_NEBLINA = 60;
// La niebla de la escena empieza y se cierra más cerca que en Baja y Media. recorrido.js fija
// near/far en cada cuadro (caminando 25-90 m; en vista aérea según la distancia) y aquí se
// multiplican justo antes de dibujar, así que no se acumulan.
const NIEBLA_CERCA = 0.45;
const NIEBLA_LEJOS = 0.7;

// Semilla fija: el cielo sale igual cada vez
function generador(semilla) {
  return () => ((semilla = (semilla * 9301 + 49297) % 233280) / 233280);
}

export function crearCielo(THREE, scene, caja, posSol) {
  const azar = generador(11);
  const centro = caja.getCenter(new THREE.Vector3());
  const tam = caja.getSize(new THREE.Vector3());

  // ---------- Cielo con degradado y sol ----------
  const horizonte = new THREE.Color(COLOR_HORIZONTE);
  scene.background = horizonte.clone();
  if (scene.fog) scene.fog.color.copy(horizonte);

  const dirSol = posSol.clone().normalize();
  const cielo = new THREE.Mesh(
    new THREE.SphereGeometry(RADIO_CIELO, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        cenit: { value: new THREE.Color(COLOR_CENIT) },
        horizonte: { value: horizonte.clone() },
        dirSol: { value: dirSol },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 cenit;
        uniform vec3 horizonte;
        uniform vec3 dirSol;
        varying vec3 vDir;
        void main() {
          float h = max(vDir.y, 0.0);
          vec3 color = mix(horizonte, cenit, pow(h, 0.55));
          // Resplandor amplio y disco del sol
          float s = max(dot(normalize(vDir), dirSol), 0.0);
          color += vec3(1.0, 0.92, 0.75) * (pow(s, 24.0) * 0.35 + pow(s, 900.0) * 1.2);
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  cielo.renderOrder = -1;
  cielo.frustumCulled = false;
  scene.add(cielo);

  // ---------- Bancos de neblina baja ----------
  // Textura: mancha blanca de bordes suaves dibujada en un canvas
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 128;
  const ctx = lienzo.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const texNeblina = new THREE.CanvasTexture(lienzo);
  texNeblina.colorSpace = THREE.SRGBColorSpace;

  const neblinas = [];
  for (let k = 0; k < NUM_NEBLINA; k++) {
    const mat = new THREE.SpriteMaterial({
      map: texNeblina,
      color: 0xf2f8fb,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
    const s = new THREE.Sprite(mat);
    const anchoN = 30 + azar() * 35;
    s.scale.set(anchoN, anchoN * (0.28 + azar() * 0.14), 1);
    s.position.set(
      centro.x + (azar() - 0.5) * (tam.x + 120),
      2 + azar() * 4,
      centro.z + (azar() - 0.5) * (tam.z + 120),
    );
    s.renderOrder = 2;
    scene.add(s);
    neblinas.push({ s, base: 0.38 + azar() * 0.22, fase: azar() * Math.PI * 2, deriva: 0.25 + azar() * 0.4 });
  }

  let tiempo = 0;
  const xMin = centro.x - tam.x / 2 - 60, xMax = centro.x + tam.x / 2 + 60;

  return {
    actualizar(camera, dt) {
      tiempo += dt;
      cielo.position.copy(camera.position);
      if (scene.fog) {
        scene.fog.near *= NIEBLA_CERCA;
        scene.fog.far *= NIEBLA_LEJOS;
      }

      // Neblina: deriva lenta, respira un poco y se desvanece si la cámara se mete en ella
      for (const n of neblinas) {
        n.s.position.x += n.deriva * dt;
        if (n.s.position.x > xMax) n.s.position.x = xMin;
        const d = n.s.position.distanceTo(camera.position);
        const cercania = Math.min(1, Math.max(0, (d - 4) / 12));
        n.s.material.opacity = n.base * (0.8 + 0.2 * Math.sin(tiempo * 0.3 + n.fase)) * cercania;
      }
    },
  };
}
