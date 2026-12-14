# PetConnect 🐾 — Demostración académica de adopción

PetConnect es una aplicación web estática con HTML, CSS, JavaScript, Bootstrap y archivos JSON. Está preparada para publicarse gratis en **GitHub Pages**. No requiere instalar paquetes ni compilar el proyecto.

## Funcionalidades

- **Acceso de demostración** como adoptante o protectora; registro local de adoptantes con almacenamiento en el navegador.
- **Exploración mediante tarjetas**: botones, deslizamiento con ratón, gestos táctiles y flechas del teclado. Permite deshacer la última decisión.
- **Filtros en una ventana modal**: el botón **Filtros** abre un cuadro independiente; **Aplicar filtros** confirma los cambios, **Cancelar** conserva la búsqueda anterior y **Restablecer** deja vacíos los campos del cuadro antes de aplicar.
- **Adoptante**: puede filtrar animales por nombre, ciudad, protectora y esterilización.
- **Protectora**: dispone **únicamente del filtro de ciudad**. Permite marcar varias ciudades mediante casillas. Se muestran perfiles de **cualquiera de las ciudades seleccionadas**. Sin ciudades marcadas, aparecen todas las personas que aún no se han revisado.
- **Gestos optimizados en móviles**: distancias reducidas en pantallas táctiles, reconocimiento de deslizamientos rápidos, animación de salida más corta y actualización visual mediante `requestAnimationFrame`. El desplazamiento vertical de la página sigue disponible.
- **Favoritos y estadísticas** por cuenta, perfiles detallados y consultas simuladas guardadas en el navegador (no enviadas a una protectora real).

## Publicar una actualización en GitHub Pages

Si ya tienes publicado PetConnect en `https://necrax.github.io/PetConnect/`, **no necesitas crear otro repositorio ni volver a configurar Pages**.

1. Descomprime `PetConnect_Filtros_Movil_Espanol.zip`.
2. Abre tu repositorio `PetConnect` en GitHub y sitúate en la rama `main`.
3. Sube o sustituye **los archivos y carpetas que están dentro del ZIP**, directamente en la raíz del repositorio. Conserva `.github/`, `.nojekyll`, `css/`, `js/`, `data/`, `img/`, `tests/` y los archivos HTML. No subas el ZIP sin descomprimir.
4. Confirma los cambios. Revisa `Actions` para comprobar que la validación termina correctamente y después visita `https://necrax.github.io/PetConnect/`.
5. Si el navegador muestra una versión anterior, fuerza la actualización de la página (por ejemplo, Ctrl+F5 en ordenador).

Para un repositorio nuevo, activa `Settings > Pages > Deploy from a branch > main > /(root)`. El campo **Custom domain** se deja vacío. La ruta respeta las mayúsculas del nombre del repositorio.

## Ejecutar en el ordenador

Abre una terminal en la carpeta del proyecto y ejecuta:

```bash
python -m http.server 8000
```

Después visita `http://localhost:8000/login.html` o `http://localhost:8000/`. No abras `index.html` con `file:///`: la carga de archivos JSON puede estar bloqueada por el navegador.

## Cuentas ficticias

Puedes pulsar **Entrar como adoptante** o **Entrar como protectora** desde la pantalla de acceso. También existen cuentas ficticias `user1 / pass1` y `center1 / pass1` para mostrar el acceso manual. Estas contraseñas son **públicas y no deben utilizarse para usuarios reales**.

## Organización de los archivos

```text
PetConnect/
├── index.html               # Tarjetas, estadísticas, botón y modal de filtros
├── login.html               # Entrada y selección del rol de demostración
├── registration.html        # Registro local de adoptantes
├── profile.html             # Favoritos, estadísticas y reinicio
├── detail.html              # Detalles de animales, personas y protectoras
├── messages.html            # Consultas simuladas
├── css/
│   ├── bootstrap.min.css    # Biblioteca de estilos incluida
│   └── style.css            # Diseño propio y adaptación a móviles
├── js/app.js                # Lógica de la aplicación
├── data/                    # JSON con datos ficticios
├── img/                     # Imágenes y avatares de demostración
├── tests/validate.py        # Comprobación automática sin dependencias
├── .github/workflows/       # Validación en cada envío de cambios
└── .nojekyll                # Publicación de archivos estáticos
```

## Código en español

Los nombres de las funciones propias de PetConnect se han adaptado al español. Algunas funciones relevantes son `inicializar()`, `cargarDatos()`, `escaparHtml()`, `configurarGesto()`, `filtrarDisponibles()`, `aplicarFiltros()`, `mostrarTarjetaActual()` y `avanzarTarjeta()`. El objeto `estado` también utiliza propiedades en español como `usuarioActual`, `favoritos`, `descartados` y `filtrosActivos`.

Se mantienen sin traducir las **API de JavaScript y del navegador** (`localStorage`, `sessionStorage`, `fetch`, `addEventListener`, `PointerEvent`, `requestAnimationFrame`, etc.), los nombres de las clases de Bootstrap y los **campos existentes de JSON** (`name`, `location`, `centerId`, `sterilized`, etc.), ya que son identificadores técnicos de interoperabilidad. No cambian las claves de almacenamiento existentes, para conservar los favoritos y preferencias de la versión anterior.

## Verificación

```bash
python tests/validate.py
node --check js/app.js
```

También se ha probado la interacción en un navegador de pruebas sin conexión de red externa: ventana modal, aplicación y cancelación de filtros, selección de Madrid y Valencia simultáneamente, favoritos, deshacer, consultas, deslizamientos táctiles rápidos y desplazamiento vertical. Se ha comprobado el diseño en anchos de 320, 360, 390 y 768 píxeles. La ejecución en un sitio real publicado en GitHub Pages depende de subir estos archivos al repositorio.

## Limitaciones

PetConnect sigue siendo **una demostración estática**. No tramita adopciones, no envía mensajes reales, no sincroniza favoritos entre dispositivos y no dispone de autenticación ni base de datos de servidor. `users.json` incluye credenciales ficticias y públicas. Las cuentas locales y los mensajes se guardan en el navegador mediante `localStorage`; no es apropiado introducir datos personales reales ni contraseñas reutilizadas. El tratamiento de contraseñas locales utiliza Web Crypto, pero no sustituye un sistema de acceso seguro del lado del servidor.
