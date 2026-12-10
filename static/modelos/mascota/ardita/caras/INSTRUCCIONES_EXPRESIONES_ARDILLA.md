# Tarea: Expresiones faciales de la ardilla

La ardilla usa **el mismo sistema de parches de textura** que Abby, la guara y Negrito (ver `claude/INSTRUCCIONES_EXPRESIONES_ABBY.md`). Reutilizar el módulo genérico; solo cambia la lista de parches.

Los parches sirven para **este modelo** (`ardilla_v3.glb`, el que tiene corregida la animación de alerta). Si el modelo se regenera en Meshy, hay que rehacerlos. Corregir la animación no cambia la textura, así que los parches sirven igual.

## Archivos (carpeta `modelos/animales/ardilla/caras/`), PNG 2048×2048 con transparencia

| Archivo | Qué hace |
|---|---|
| `ardilla_ojos_cerrados.png` | Ojos cerrados. Parpadeo y dormir. |
| `ardilla_ojos_felices.png` | Ojos en arco "^ ^". |
| `ardilla_guino.png` | Guiño (un solo ojo). |
| `ardilla_ojos_enojados.png` | Párpados inclinados hacia el centro: enojada o decidida. |
| `ardilla_boca_abierta.png` | Boca abierta sonriente con lengua. Feliz y hablar. |
| `ardilla_boca_o.png` | Boca en "o". Sorpresa. |
| `ardilla_boca_lengua.png` | Lengüita afuera, **se dibuja encima de la boca ":3" de la textura base**. |

La boca normal ":3" ya viene en la textura base: no necesita parche.

## Expresiones sugeridas
| Momento | ojos | boca |
|---|---|---|
| Normal | — | — |
| Al tocarla / recoger su premio | `felices` | `abierta` |
| Hablar (globo visible) | — | alternar `abierta` y normal cada ~150 ms |
| Sorpresa | — | `o` durante 1 s |
| Despedida o regalo | `guino` | `lengua` |
| Molesta (por ejemplo, si se la toca muchas veces seguidas) | `enojados` | — |
| Dormir | `cerrados` | — |

Parpadeo: cada 2 a 5 s al azar, ojos cerrados 110 ms (es un animal inquieto, parpadea un poco más rápido que Abby).

## Animaciones del GLB
- `rabbit_ANIM_Rabbit_IdleAlertLookAround` (2,7 s): erguida en las patas traseras, mirando alrededor. **Corregida**: patas delanteras recogidas, traseras apoyadas y torso recto. Usar como reposo principal.
- `rabbit_ANIM_Rabbit_IdleSniffleAround` (3,0 s): olfateando en cuatro patas.
- `Walking` (0,7 s): caminar.
- `Running` (0,4 s) y `dog_run` (0,4 s): correr.
- `cat_sajiao` (6,7 s): "hacerse la tierna", usar como feliz.

## Peso
El GLB pesa 34 MB por las texturas de 4096 px. Reducirlas a 1024 o 2048 px antes de meterlo al APK (`gltf-transform resize`).

## Al terminar
Actualizar `BITACORA.md`. No hacer commit hasta que yo lo pruebe.
