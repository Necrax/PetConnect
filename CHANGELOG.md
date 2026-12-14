# Historial de cambios de PetConnect

## Nueva versión: filtros y mejoras para móviles

- Se traslada la interfaz de filtros de la página principal a un **cuadro modal** accesible desde el botón **Filtros**.
- Se incorporan acciones independientes para aplicar, cancelar y restablecer los campos del filtro.
- Para **adoptantes** se mantienen los criterios de nombre, ciudad, protectora y esterilización.
- Para **protectoras** se elimina la búsqueda por nombre: el único filtro es **ciudad**, con selección múltiple y coincidencia con cualquiera de las ubicaciones elegidas.
- Se muestra un resumen de los filtros activos en la pantalla principal.
- Se mejora la respuesta táctil con umbrales adaptativos, reconocimiento de movimientos rápidos, animaciones breves y actualizaciones sincronizadas con la pantalla, manteniendo el desplazamiento vertical.
- Se refuerza el diseño adaptable de la ventana modal y los controles en móviles pequeños.
- Se traducen textos visibles y los nombres principales de funciones, constantes y propiedades propias de la aplicación al español. Se conservan las API de JavaScript y las claves de datos que deben seguir siendo compatibles.
- Se mantienen rutas relativas para seguir desplegando la aplicación en GitHub Pages desde la rama principal.

## Versión anterior: demostración estática pública

- Acceso diferenciado de adoptantes y protectoras, junto a registro local.
- Tarjetas interactivas, favoritos, descartes, estadísticas y opción de deshacer.
- Fichas detalladas de animales, personas y protectoras.
- Consultas simuladas almacenadas en el navegador.
- Archivos JSON ficticios, recursos incluidos en el proyecto y validación automática.

## No incluido

No existe un servidor de autenticación, mensajería real entre personas, tramitación de adopciones ni sincronización entre dispositivos. Estas funciones quedan fuera del alcance de la demostración académica.
