# Óleo

Un lienzo, una paleta y con qué pintar. Tocas un montón para coger color, lo mezclas y pintas. La pintura se acaba, arrastra la que pisa y deja relieve.

- **Pasta:** un toque en el montón coge lo normal. Otro toque, o quedarse quieto encima, coge más. El aro del útil enseña lo que queda (blanco) y la pasta de más (amarillo).
- **Útiles** (toca el círculo de color): pincel, espátula y tres cuñas de silicona: lisa, de peine y mellada. Un golpe seco con la hoja levanta crestas.
- **Lápiz:** presión, inclinación y giro. Tumbarlo apoya la panza del pincel; al girar la mano, gira el pincel o la hoja. Si el lápiz informa de su propio giro, manda ese.
- **Zoom** con dos dedos o con la rueda del ratón. El botón `×2` vuelve al cuadro entero.
- **Paleta:** colores (impresionista, que es la principal, básica o Zorn) y dónde mezclas (madera, o cristal sobre gris). Cada una guarda sus mezclas.
- **Secar** deja lo pintado como fondo. **Raspar** quita la pintura y deja la mancha. **Guardar imagen** descarga un PNG al doble de tamaño. El cuadro se guarda solo en el aparato.
- **Teclado:** flechas y Espacio, `1` a `9` colores, `+` y `-` grosor, `P` pincel, `E` espátula, `C` cuñas, `T` trapo, `Ctrl+Z` deshacer.

## Archivos

- `pintura.js`: el motor. Viene de «¿De qué color es lo blanco?», con pasta, giro e inclinación añadidos.
- `hoja.js`: la espátula y las cuñas. Un filo que barre la pintura, la lleva consigo y la suelta donde falta.
- `cuadro.js`: divide la superficie en losas de 64 × 64 para deshacer y guardar sólo lo que cambia.
- `app.js`: paletas, lienzo, zoom, la mano y los mandos. Para añadir una paleta, otra entrada en `PALETAS`.

No se compila. Todavía no está en la portada.
