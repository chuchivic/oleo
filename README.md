# Óleo

Un lienzo, un pincel y una paleta de madera. Tocas un montón para coger color, lo mezclas en la madera y pintas. La pintura se acaba, arrastra la que pisa y deja relieve.

- **Trapo** limpia el pincel. **Secar** deja lo pintado como fondo, para pintar encima sin arrastrarlo. **Raspar** quita la pintura y deja la mancha.
- **Guardar imagen** descarga un PNG al doble de tamaño. El cuadro y la paleta también se guardan solos en el aparato.
- Dedo, ratón, lápiz con presión (la palma no pinta) o teclado: flechas y Espacio, `1` a `9` colores, `+` y `-` grosor, `T` trapo, `Ctrl+Z` deshacer.

## Archivos

- `pintura.js`: el motor. Viene de «¿De qué color es lo blanco?» y sólo añade el aviso `antes()`.
- `cuadro.js`: divide la superficie en losas de 64 × 64 para deshacer y guardar sólo lo que cambia.
- `app.js`: la paleta, el lienzo, la mano y los mandos.

No se compila. Todavía no está en la portada.
