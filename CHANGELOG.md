# Cambios — PetConnect preparado para web pública

## Versión demo pública

- Estructura estática organizada para GitHub Pages y Cloudflare Pages, con rutas relativas y `.nojekyll`.
- Acceso directo de demostración para adoptantes y protectoras.
- Registro local validado con derivación PBKDF2 de la contraseña (sin sincronización).
- Filtros de perfiles por nombre, localidad, centro y estado de esterilización (según rol).
- Swipe mediante Pointer Events, botones y teclado; opción de deshacer la última decisión.
- Favoritos por cuenta, resumen de actividad, eliminación individual y reinicio de decisiones.
- Detalles completos de personas, animales y centros, con favorito directo y enlaces a consultas pre-rellenadas.
- Avatares diferenciados para personas, sustituyendo las siete fotografías de ejemplo repetidas.
- Sistema de consultas simuladas guardado por cuenta en `localStorage`, con opción de borrar.
- Sanitización de texto dinámico, eventos sin duplicación, etiquetas y estados accesibles.
- Verificación de archivos/JSON e integración continua básica.

## No implementado deliberadamente

Autenticación real, adopciones reales, chat multicliente, almacenamiento remoto y panel administrador. Para ello se necesita backend y una política de privacidad real.
