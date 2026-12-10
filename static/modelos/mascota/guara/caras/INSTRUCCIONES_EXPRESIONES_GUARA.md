# Tarea: Expresiones faciales de la guara (mismo sistema que Abby)

La guara usa **el mismo sistema de parches de textura** que Abby (ver `claude/INSTRUCCIONES_EXPRESIONES_ABBY.md`). Si ese módulo ya existe, reutilizarlo de forma genérica: que reciba el modelo y su lista de parches, en vez de duplicar el código.

Los parches solo sirven para **este GLB** (`Meshy_AI_Chibi_Agouti_Rigged_20261127`). Si el modelo se regenera en Meshy, hay que rehacerlos.

## Archivos (carpeta `modelos/guara/caras/`), PNG 2048×2048 con transparencia

| Archivo | Qué hace |
|---|---|
| `guara_boca_cerrada.png` | Boca ":3" bien marcada. **Usarla como boca por defecto**: la textura original casi no tiene boca visible. |
| `guara_ojos_cerrados.png` | Ambos ojos cerrados. Para parpadear y dormir. |
| `guara_ojos_felices.png` | Ojos en arco "^ ^". |
| `guara_guino.png` | Guiño (un solo ojo). |
| `guara_boca_abierta.png` | Boca abierta con lengua. Feliz y hablar. |
| `guara_boca_o.png` | Boca en "o". Sorpresa. |
| `guara_boca_lengua.png` | Lengüita afuera. **Se dibuja encima de `guara_boca_cerrada`** (dibujar las dos, en ese orden). |

## Diferencia con Abby
- Estado "boca normal" = parche `boca_cerrada` (no la textura base sola).
- `ponerCara({ ojos, boca })`: `boca` puede ser `'cerrada' | 'abierta' | 'o' | 'lengua'`, y `'lengua'` dibuja `boca_cerrada` y después `boca_lengua`.

## Animaciones del GLB
- `fox_mon_xiaohuli_01_idle1` (3,7 s): reposo.
- `Walking` (0,7 s): caminar.
- `Running` (0,4 s): correr.
- `cat_sajiao` (6,7 s): "hacerse la tierna", usar como feliz.

## Peso
El GLB pesa 24 MB porque trae 3 texturas de 4096 px (la malla solo tiene ~10.400 triángulos). Bajar las texturas a 1024 o 2048 px antes de meterlo al APK (por ejemplo con `gltf-transform resize`).

## Al terminar
Actualizar `BITACORA.md`. No hacer commit hasta que yo lo pruebe.
