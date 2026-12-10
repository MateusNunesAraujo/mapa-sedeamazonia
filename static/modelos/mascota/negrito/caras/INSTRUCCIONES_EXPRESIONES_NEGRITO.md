# Tarea: Expresiones faciales de Negrito (perrito viejito)

Negrito usa **el mismo sistema de parches de textura** que Abby y la guara (ver `claude/INSTRUCCIONES_EXPRESIONES_ABBY.md`). Reutilizar el módulo genérico; solo cambia la lista de parches y el carácter.

Los parches solo sirven para **este GLB** (`Negrito.glb`). Si se regenera en Meshy, hay que rehacerlos.

## Carácter
Es un perrito **mayor, tranquilo y algo cansado**. Sus expresiones son **suaves**: nada de gestos exagerados. La cara por defecto es la del modelo (boca cerrada relajada).

## Archivos (carpeta `modelos/animales/negrito/caras/`), PNG 2048×2048 con transparencia

| Archivo | Qué hace |
|---|---|
| `negrito_ojos_cerrados.png` | Ojos cerrados relajados. Parpadeo y dormir. |
| `negrito_ojos_cansados.png` | Párpados a media altura: mirada cansada y dulce. |
| `negrito_ojos_felices.png` | Ojos cerrados en arco muy bajito (feliz tranquilo). |
| `negrito_boca_sonrisa.png` | Sonrisa cerrada, apenas insinuada. |
| `negrito_boca_jadeo.png` | Boca un poco abierta con la lengüita: sonrisa cansada / hablar. |
| `negrito_boca_o.png` | "o" pequeña. Sorpresa leve. |

## Expresiones sugeridas
| Momento | ojos | boca |
|---|---|---|
| Normal | — | — |
| Reposo largo (cada tanto, unos segundos) | `cansados` | `sonrisa` |
| Al tocarlo / recoger su premio | `felices` | `jadeo` |
| Hablar (globo visible) | — | alternar `jadeo` y normal cada **~220 ms** (más lento que Abby) |
| Sorpresa | — | `o` durante 0,8 s |
| Dormir (si se usa) | `cerrados` | — |

## Parpadeo
Más lento que Abby: cada **3 a 7 s**, ojos cerrados **180 ms**. Sin doble parpadeo.

## Animaciones del GLB
- `dog_idle1` (7,0 s): reposo principal.
- `cat_idle` (1,6 s): reposo corto.
- `cat_walk` (1,13 s): caminar. Reproducir a ~0,8× para que camine como viejito.
- `dog_beifumo` (6,7 s): pedir caricias, usar al tocarlo.

## Peso
El GLB pesa 34 MB por 3 texturas de 4096 px (la malla solo tiene ~10.400 triángulos). Reducir las texturas a 1024 o 2048 px antes de meterlo al APK (`gltf-transform resize`).

## Al terminar
Actualizar `BITACORA.md`. No hacer commit hasta que yo lo pruebe.
