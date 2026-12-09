# BenchLab · App para entrenadores de fútbol

Aplicación web instalable (PWA) que funciona en Windows, macOS, iPadOS, iOS y Android desde el navegador, también sin conexión.
Los datos se guardan en el propio dispositivo (IndexedDB); usa el botón 💾 para hacer copias de seguridad o pasarlos a otro dispositivo.

## Ventanas
- **📋 Sesiones**: hojas de sesión agrupadas por microciclo, con tareas en el formato de la ficha (título, estrategia didáctica, objetivos,
  contenido condicional, tiempo, espacio, situación de juego, coordinación, acciones técnica/táctica, contenido colectivo, gráfico,
  descripción, normas y consignas). Exporta a **PDF** y **Word (.docx)**, por sesión o el microciclo completo con tabla resumen.
- **🟩 Pizarra**: campo completo, medio campo, último tercio, F7 o espacio libre; jugadores (2 equipos, porteros, comodines), material
  (balón, conos, picas, porterías, aros, muñecos), pases, desmarques, conducciones, tiros, líneas, zonas y texto; sistemas
  (1-4-3-3, 1-4-4-2…), deshacer/rehacer, guardar y exportar a PNG.
- **📚 Biblioteca**: base de datos de ejercicios con búsqueda, filtros por tipo, fase de juego y categoría, favoritos y etiquetas.
  Cualquier ejercicio se añade a una sesión con un clic, y cualquier tarea se puede guardar en la biblioteca.

## Probar en local
```bash
python3 -m http.server 8765
```
y abrir http://localhost:8765

## Publicar e instalar en todos los dispositivos
Sube la carpeta a cualquier hosting estático con HTTPS (GitHub Pages, Netlify, Vercel…). Después, desde el navegador:
- **iPhone/iPad (Safari)**: Compartir → «Añadir a pantalla de inicio».
- **Android (Chrome)**: menú → «Instalar aplicación».
- **Windows/Mac (Chrome/Edge)**: icono de instalar en la barra de direcciones.
