# Rincón de estudio

Widget de escritorio para estudiar: **pomodoro + tareas por asignatura**, con estética suave y siempre a mano.

## Qué hace

- Temporizador pomodoro con modos de concentración y descanso.
- Lista de tareas organizada por asignatura.
- Ventana pequeña sin marco que recuerda su posición y se puede fijar encima de todo.
- Opción de abrirse al iniciar Windows.
- Los datos se guardan en local (carpeta de datos de la app), sin cuentas ni servidores.

## Uso

Necesitas [Node.js](https://nodejs.org).

```bash
npm install
npm start
```

Para crear un acceso directo en el escritorio (Windows):

```powershell
powershell -ExecutionPolicy Bypass -File .\crear-acceso.ps1
```

## Tecnología

[Electron](https://www.electronjs.org) con `contextIsolation` y `sandbox` activados; la interfaz es HTML, CSS y JavaScript sin frameworks.

## Licencia

[MIT](LICENSE)
