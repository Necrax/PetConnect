# PetConnect 🐾 — Demo de adopción

Proyecto académico frontend, preparado para publicarse gratis en **GitHub Pages**. No requiere instalar Node, un servidor backend, una base de datos ni un proceso de compilación.

## Qué permite hacer

- **Entrar como adoptante o protectora** con un botón de demostración, o con las cuentas ficticias `user1 / pass1` y `center1 / pass1`.
- **Explorar fichas** mediante botones, deslizamiento táctil/ratón y flechas izquierda/derecha.
- **Filtrar** animales por nombre, ciudad, protectora y esterilización; personas por nombre y ciudad.
- **Guardar favoritos, descartar perfiles, deshacer la última decisión** y reiniciar decisiones desde el perfil.
- **Ver fichas detalladas** de animales, protectoras y adoptantes; guardar animales como favoritos desde su ficha y comenzar una consulta pre-rellenada.
- **Redactar y consultar mensajes simulados**: se guardan en el navegador, NO se envían a otra persona ni dispositivo.
- **Crear cuentas locales de adoptante**, con contraseña derivada mediante Web Crypto PBKDF2; nunca se envían ni se sincronizan con un servidor.

## Publicar en GitHub Pages (recomendado)

1. En GitHub, crea un **repositorio público** llamado, por ejemplo, `PetConnect`.
2. Sube **el contenido de esta carpeta**, con `index.html` en la **raíz** del repositorio. Importante: no subas la carpeta contenedora adicional ni el ZIP sin descomprimir.
3. Abre `Settings` → `Pages` → `Build and deployment`.
4. En `Source`, elige `Deploy from a branch`. Selecciona la rama `main`, directorio `/(root)`, y pulsa `Save`.
5. Tu sitio quedará disponible en `https://TU-USUARIO.github.io/PetConnect/`. La portada muestra el acceso como adoptante o como protectora.
6. Cuando cambies archivos y hagas un nuevo commit a `main`, GitHub volverá a publicar el proyecto.

La marca `.nojekyll` en la raíz permite publicar directamente como archivos estáticos. Las rutas de CSS, JS, JSON e imágenes son **relativas**: funcionan tanto en el subdirectorio de GitHub Pages como en localhost.

> GitHub Pages no ejecuta backend, PHP o bases de datos del lado del servidor. Esta aplicación no los necesita.

## Ejecutar en local

Con Python 3 instalado, desde la raíz de la carpeta:

```bash
python -m http.server 8000
```

Abre `http://localhost:8000/`. Evita abrir los archivos como `file:///`, pues el navegador puede bloquear `fetch()` de los JSON.

## Comprobar estructura y sintaxis

```bash
python tests/validate.py
node --check js/app.js
```

Un workflow de GitHub Actions ejecuta estas verificaciones en cada subida y solicitud de cambios.

## Estructura

```text
PetConnect/
├── index.html              # Vista principal y filtros
├── login.html              # Acceso y selección de rol demo
├── registration.html       # Registro de adoptantes (solo navegador)
├── profile.html            # Favoritos, estadísticas y reinicio
├── detail.html             # Fichas detalladas de tres tipos
├── messages.html           # Contactos y consultas locales simuladas
├── css/bootstrap.min.css   # Bootstrap 5.1.1 (MIT) para funcionamiento autónomo
├── css/style.css           # Estética turquesa y diseño responsive
├── js/app.js               # Lógica centralizada
├── data/*.json             # Datos públicos de ejemplo
├── img/                    # Fotografías y favicon
├── tests/validate.py       # Validación estática
└── .github/workflows/      # Comprobación automática en GitHub
```

## Limitaciones importantes (al publicarlo)

- **Es una DEMO.** No se tramitan adopciones ni se envían mensajes reales; no hay chat entre usuarios, administración ni acceso a datos privados de una protectora.
- `users.json` incluye **credenciales ficticias y públicas** para que cualquiera pruebe la interfaz. **Nunca** añadas usuarios, contraseñas o datos privados reales a este JSON o al repositorio.
- Las cuentas locales usan un hash PBKDF2 con sal, pero **eso no equivale a autenticación segura**: en una web estática toda la lógica y los recursos son visibles; no existe un control real del servidor.
- `localStorage` conserva favoritos, descartes, consultas y cuentas registradas **solo en el navegador y origen actual**, no en una cuenta online sincronizada. Distintos visitantes no comparten información.
- Para evitar confusiones, todas las consultas se identifican explícitamente como **simuladas**. No debes introducir datos reales o sensibles.
- Bootstrap 5.1.1 (licencia MIT) está incluido en `css/bootstrap.min.css`; así la demo también conserva su diseño sin depender de un CDN. Los adoptantes ficticios utilizan avatares SVG diferentes porque las siete imágenes originales de personas eran idénticas.

## Despliegue alternativo: Cloudflare Pages

Puedes conectar el mismo repositorio GitHub a **Cloudflare Pages** (integración Git), indicar la raíz del repositorio como carpeta de salida y dejar vacío el comando de compilación. No necesitas modificar el código. GitHub Pages es el método más simple para este caso.

## Cambios realizados para la versión pública

Se corrigen las rutas de imágenes `.webp`/`.jpg`, la carga e inicialización duplicadas, la comparación de preferencias mediante IDs y los enlaces de detalles. Se añaden filtros, botón de deshacer, estadísticas, eliminación de favoritos, consultas locales, acceso de invitado y navegación con teclado. La lógica no utiliza URLs absolutas, por lo que soporta el subdirectorio habitual de GitHub Pages.
