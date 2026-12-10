<p align="center">
  <img src="icon.png" width="96" alt="Rincón de estudio">
</p>

<h1 align="center">Rincón de estudio</h1>

<p align="center">
  Un pequeño widget de escritorio para estudiar con calma:<br>
  <b>temporizador pomodoro</b> y <b>tareas organizadas por asignatura</b>, siempre a mano.
</p>

<p align="center">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white">
  <img alt="Windows" src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows&logoColor=white">
  <img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-93c2a4">
  <img alt="HTML, CSS y JS" src="https://img.shields.io/badge/UI-HTML%20·%20CSS%20·%20JS-e9a47a">
</p>

<p align="center">
  <img src="docs/img/principal.png" width="340" alt="Rincón de estudio con el tema Café y el temporizador en marcha">
</p>

---

## ✨ Qué es

**Rincón de estudio** es una ventanita sin bordes que vive en una esquina de tu pantalla mientras estudias.
Te ayuda a hacer dos cosas, y nada más:

1. **Concentrarte por bloques** con la técnica pomodoro (25 min de foco, 5 de descanso y uno largo cada 4).
2. **Saber qué te queda** de cada asignatura, con una barra de progreso que se llena a medida que tachas tareas.

Sin cuentas, sin anuncios y sin conexión: todo se guarda en tu ordenador.

## 📸 Capturas

<table>
  <tr>
    <td align="center"><img src="docs/img/principal.png" width="260"><br><sub><b>Foco</b> · tareas pendientes por asignatura</sub></td>
    <td align="center"><img src="docs/img/hechas.png" width="260"><br><sub><b>Hechas</b> · lo que ya has tachado</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/img/temas.png" width="260"><br><sub><b>9 temas</b> para elegir</sub></td>
    <td align="center"><img src="docs/img/sakura.png" width="260"><br><sub>Tema <b>Sakura</b> en modo descanso</sub></td>
  </tr>
</table>

## 🍅 Funciones

### Temporizador pomodoro
- Tres modos: **Foco**, **Descanso** y **Descanso largo**. Cada 4 pomodoros toca el largo automáticamente.
- Anillo de progreso que cambia de color según el modo.
- Contador del día: pomodoros completados y tareas hechas (se reinicia solo cada día).
- Aviso al terminar con un **sonido suave** y una **notificación** de Windows si estás en otra ventana.
- Duraciones configurables en ⚙️ Ajustes.

### Tareas por asignatura
- Crea asignaturas con su propio **color** (pulsa el punto de color para cambiarlo).
- Añade tareas desde la barra inferior o con el **＋** de cada asignatura.
- **Doble clic** para editar una tarea o renombrar una asignatura.
- Pliega las asignaturas que no estés usando.
- Pestaña **Hechas** con lo completado y un botón para vaciarla.

### Ventana
- **Siempre visible** (📌) para tenerla encima de lo que estés haciendo.
- Recuerda **dónde la dejaste** en la pantalla.
- Opción de **abrirse al iniciar Windows**.
- **9 temas**: Café, Latte, Bosque, Océano, Lavanda, Atardecer, Medianoche, Sakura y Matcha.

### Atajos de teclado

| Tecla | Acción |
|---|---|
| <kbd>Espacio</kbd> | Empezar / pausar el temporizador |
| <kbd>Ctrl</kbd> + <kbd>N</kbd> | Escribir una tarea nueva |
| <kbd>Enter</kbd> | Guardar la tarea o asignatura |
| <kbd>Esc</kbd> | Cancelar la edición |

## 🚀 Instalación

Necesitas [Node.js](https://nodejs.org) (versión LTS).

```bash
git clone https://github.com/rochh3/rincon-estudio.git
cd rincon-estudio
npm install
npm start
```

### Acceso directo en el escritorio (Windows)

Para abrirla con doble clic, como cualquier programa:

```powershell
powershell -ExecutionPolicy Bypass -File .\crear-acceso.ps1
```

Aparecerá **«Rincón de estudio»** en tu escritorio.

## 💾 Tus datos

Las tareas, asignaturas, ajustes y la posición de la ventana se guardan en archivos JSON en la carpeta de datos de la app:

```
%APPDATA%\rincon-estudio\
├── data.json     # asignaturas, tareas, ajustes y estadísticas del día
└── window.json   # posición y "siempre visible"
```

Para hacer una copia de seguridad basta con copiar esa carpeta.

## 🛠️ Cómo está hecho

```
rincon-estudio/
├── main.js        # proceso principal de Electron: ventana, guardado e inicio con Windows
├── preload.js     # puente seguro entre la ventana y Electron
├── index.html     # estructura de la interfaz
├── renderer.js    # lógica: temporizador, tareas, temas y atajos
└── styles.css     # estilos y los 9 temas
```

- **Electron** con `contextIsolation` y `sandbox` activados, y una política de seguridad de contenido (CSP) estricta.
- La ventana no puede abrir otras ventanas ni navegar fuera de la app.
- Interfaz en HTML, CSS y JavaScript **sin frameworks**.
- Si abres `index.html` directamente en el navegador también funciona (guarda en `localStorage`); útil para retocar estilos.

## 📄 Licencia

[MIT](LICENSE) © 2026 Alberto Rocha Sánchez
