# Tarea: Expresiones faciales de Abby (parpadeo, boca y emociones) con parches de textura

## Contexto
Abby (`abby.glb`, generado en Meshy) tiene los ojos y la boca **pintados en la textura**: no hay huesos ni morph targets en la cara. Para darle expresiones se superponen **parches PNG** sobre su textura base (`baseColorTexture`).

Los parches ya están hechos para **este GLB** (versión con boca cerrada en forma de ":3", exportado el 27/11/2026 desde Meshy). Si el modelo se vuelve a generar en Meshy, la distribución UV cambia y **hay que rehacer los parches**.

## Archivos (carpeta `modelos/abby/caras/`)
Todos son PNG de 2048×2048, con transparencia. Solo tienen pintada la zona que cambia; el resto es transparente.

| Archivo | Qué hace |
|---|---|
| `abby_ojos_cerrados.png` | Ambos ojos cerrados (párpado relajado). Para parpadear y dormir. |
| `abby_ojos_felices.png` | Ambos ojos cerrados en arco "^ ^". |
| `abby_guino.png` | Guiño: solo un ojo en arco "^". |
| `abby_boca_abierta.png` | Boca abierta sonriente con lengua. Para feliz y para hablar. |
| `abby_boca_o.png` | Boca pequeña en "o". Sorpresa. |
| `abby_boca_lengua.png` | Conserva la boca ":3" y saca la lengüita. Juguetona. |

**Reglas:** como máximo un parche de ojos y uno de boca a la vez.

## Implementación (en `abby-jardin.js` o un módulo `abby-cara.js`)
1. Al cargar el GLB, tomar la imagen de `material.map` y dibujarla en un `<canvas>` del mismo tamaño que la textura.
2. Crear un `THREE.CanvasTexture` con ese canvas, copiando de la textura original: `flipY = false`, `colorSpace`, `wrapS/wrapT`, `anisotropy`. Asignarlo a `material.map`.
3. Precargar los 6 parches una sola vez (`Image` o `ImageBitmap`).
4. Función `ponerCara({ ojos, boca })`, donde `ojos` es `null | 'cerrados' | 'felices' | 'guino'` y `boca` es `null | 'abierta' | 'o' | 'lengua'`:
   - Redibujar la textura base en el canvas.
   - Dibujar encima el parche de ojos y/o el de boca con `drawImage(parche, 0, 0, canvas.width, canvas.height)`. Así encaja aunque la textura base esté a 1024 o 4096 px.
   - `texture.needsUpdate = true`.
   - Si la combinación pedida es igual a la actual, no hacer nada.
5. **Rendimiento:** si la textura base es de 4096 px, bajarla primero a 1024 o 2048 (con `gltf-transform resize`). Redibujar un canvas de 4096 cada 150 ms es pesado en el celular. Como alternativa, se pueden precalcular las combinaciones usadas (por ejemplo: normal, parpadeo, hablando y feliz) en canvases distintos y solo intercambiar `material.map`.

## Comportamiento
- **Parpadeo automático:** cada 2 a 6 s al azar, `ojos: 'cerrados'` durante 120 ms y luego volver. De vez en cuando, un doble parpadeo. No parpadear mientras está en expresión feliz o guiño.
- **Hablar:** mientras haya un globo de diálogo visible, alternar `boca: 'abierta'` y `boca: null` cada ~150 ms. Al ocultarse el globo, boca normal.
- **Al tocarla** (animación `cat_sajiao`): `ojos: 'felices'`, `boca: 'abierta'` durante la animación.
- **Sorpresa** (por ejemplo, al encontrar un árbol nuevo): `boca: 'o'` durante 1 s.
- **Guiño:** `ojos: 'guino'`, `boca: 'lengua'` al despedirse o al dar el regalo.

## Configuración en `data/abby.json`
Agregar una sección `"cara"`:
```json
"cara": {
  "activo": true,
  "parpadeoMinSeg": 2,
  "parpadeoMaxSeg": 6,
  "duracionParpadeoMs": 120,
  "hablarIntervaloMs": 150,
  "expresiones": {
    "tocar":     { "ojos": "felices", "boca": "abierta" },
    "sorpresa":  { "ojos": null,      "boca": "o" },
    "despedida": { "ojos": "guino",   "boca": "lengua" }
  }
}
```
Si falta la sección o un parche no carga: `console.warn` y Abby sigue funcionando sin expresiones.

## Limpieza
En `detenerEventoAbby()`: cancelar los timers de parpadeo y de hablar, y liberar el `CanvasTexture` (`dispose()`).

## Animaciones del GLB (referencia)
- `cat_idle` (1,6 s): reposo.
- `cat_sajiao` (6,7 s): "hacerse la tierna", usar como feliz.
- `dog_walk` (0,7 s): caminar.
- `fox_mon_xiaohuli_01_xiuwen` (3,5 s): olfatear, para cuando se detiene en un árbol.

## Al terminar
Actualizar `BITACORA.md` con la carpeta `caras/`, el módulo y la sección `cara` del JSON. No hacer commit hasta que yo lo pruebe.
