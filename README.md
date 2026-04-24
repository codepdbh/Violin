# Violin Barroco 3D

Pagina web interactiva que muestra un violin 3D de estilo barroco, construido con HTML, CSS, JavaScript, Three.js y Web Audio.

## Caracteristicas

- Modelo 3D del violin creado con geometria procedural en Three.js.
- Cuerdas interactivas que se pueden tocar con clic o arrastre.
- Sonido generado en el navegador con Web Audio.
- Controles de volumen y resonancia.
- Botones para tocar las cuerdas Sol, Re, La y Mi.
- Camara orbital para mover, acercar y rotar el instrumento.
- Vistas rapidas: frente, lado y tapa.
- Interfaz visual inspirada en un estilo barroco.
- Diseno adaptable para escritorio y movil.

## Archivos

- `index.html`: estructura principal de la pagina.
- `styles.css`: estilos visuales, composicion y apariencia barroca.
- `app.js`: escena 3D, interaccion, animacion y sonido.

## Como ejecutarlo

Por usar modulos ES y dependencias externas de Three.js, es mejor abrirlo desde un servidor local.

Desde esta carpeta, ejecuta:

```powershell
python -m http.server 5173 --bind 127.0.0.1
```

Luego abre:

```text
http://127.0.0.1:5173/
```

Tambien puedes usar cualquier servidor estatico equivalente, por ejemplo Live Server de VS Code.

## Controles

- Arrastra sobre el modelo para rotarlo.
- Usa la rueda del mouse para acercar o alejar.
- Haz clic o arrastra sobre una cuerda para tocarla.
- Usa los botones `Sol`, `Re`, `La` y `Mi` para tocar notas directamente.
- Usa las teclas `1`, `2`, `3` y `4` para tocar las cuerdas.
- El boton `Girar` activa o desactiva la rotacion automatica.
- El boton `Inicio` devuelve la camara a la vista frontal.

## Dependencias

La pagina carga Three.js desde CDN:

```text
https://unpkg.com/three@0.161.0/
```

Necesitas conexion a internet para que el modelo 3D funcione si no instalas Three.js localmente.

## Notas

El sonido empieza despues de la primera interaccion del usuario, como exige la mayoria de navegadores modernos para permitir audio en paginas web.
