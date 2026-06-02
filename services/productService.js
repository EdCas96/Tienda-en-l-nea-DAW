/**
 * productService.js — Servicio de acceso a la FakeStore API
 *
 * Responsabilidades:
 *  - Centralizar todas las llamadas $http para que los controllers
 *    no accedan directamente a la red.
 *  - Guardar en caché las respuestas para evitar peticiones repetidas
 *    durante la misma sesión de usuario.
 *  - Normalizar los errores de red en mensajes legibles en español.
 *
 * Patrón de caché:
 *  Cada método revisa si ya existe una respuesta previa en el objeto
 *  `_cache`. Si la hay, resuelve la promesa de inmediato con esos datos
 *  (sin hacer un nuevo request HTTP). Si no, hace la llamada, guarda el
 *  resultado y lo retorna.
 *
 * Base URL: https://fakestoreapi.com
 */

angular.module('fakeStoreApp')
  .service('ProductService', ['$http', '$q', function($http, $q) {

    var BASE_URL = 'https://fakestoreapi.com';

    /**
     * Almacén interno de caché.
     * Claves usadas:
     *   'allProducts'          → array con todos los productos
     *   'categories'           → array de strings con las categorías
     *   'category_<nombre>'    → array de productos de esa categoría
     *
     * Se limpia automáticamente al recargar la página (está en memoria,
     * no en localStorage) para evitar datos obsoletos entre sesiones.
     */
    var _cache = {};

    /**
     * Convierte el código de estado HTTP o el tipo de error de red en un
     * mensaje de texto amigable para mostrar al usuario.
     *
     * @param  {Object} response - Objeto de error de $http
     *                             (response.status, response.statusText)
     * @returns {string} Mensaje de error en español.
     */
    function _buildErrorMessage(response) {
      if (response.status === -1) {
        return 'Sin conexión a internet. Verifica tu red e intenta de nuevo.';
      }
      if (response.status === 404) {
        return 'El recurso solicitado no fue encontrado en el servidor (404).';
      }
      if (response.status >= 500) {
        return 'El servidor de FakeStore está teniendo problemas. Intenta más tarde (' + response.status + ').';
      }
      if (response.status === 0) {
        return 'La petición fue bloqueada. Puede ser un problema de CORS o de red.';
      }
      return 'Error inesperado al contactar la API (' + (response.status || 'desconocido') + ').';
    }

    /**
     * getAllProducts — Obtiene todos los productos de la tienda.
     *
     * Primera llamada: hace GET /products y almacena el resultado en caché.
     * Llamadas siguientes: resuelve directamente desde caché sin hit de red.
     *
     * @returns {Promise} Resuelve con un array de objetos producto.
     *                    Rechaza con un string de mensaje de error.
     */
    this.getAllProducts = function() {
      /* Si ya tenemos los datos en caché, los retornamos envueltos en una
         promesa resuelta para mantener la interfaz asíncrona uniforme. */
      if (_cache['allProducts']) {
        return $q.resolve({ data: _cache['allProducts'], fromCache: true });
      }

      return $http.get(BASE_URL + '/products')
        .then(function(response) {
          /* Guardamos el array de productos en caché antes de retornar. */
          _cache['allProducts'] = response.data;
          return response;
        })
        .catch(function(error) {
          /* Rechazamos la promesa con un mensaje legible; el controller
             solo necesita mostrar el string al usuario. */
          return $q.reject(_buildErrorMessage(error));
        });
    };

    /**
     * getCategories — Obtiene el listado de categorías únicas.
     *
     * Primera llamada: hace GET /products/categories y guarda en caché.
     * Llamadas siguientes: usa caché.
     *
     * @returns {Promise} Resuelve con un array de strings (nombres de categoría).
     *                    Rechaza con un string de mensaje de error.
     */
    this.getCategories = function() {
      if (_cache['categories']) {
        return $q.resolve({ data: _cache['categories'], fromCache: true });
      }

      return $http.get(BASE_URL + '/products/categories')
        .then(function(response) {
          _cache['categories'] = response.data;
          return response;
        })
        .catch(function(error) {
          return $q.reject(_buildErrorMessage(error));
        });
    };

    /**
     * getProductsByCategory — Filtra los productos por categoría.
     *
     * Usa la clave 'category_<nombre>' para cachear cada categoría por
     * separado, de modo que cambiar entre categorías ya visitadas no
     * genera nuevas peticiones HTTP.
     *
     * @param  {string} category - Nombre exacto de la categoría
     *                             (tal como lo devuelve getCategories).
     * @returns {Promise} Resuelve con un array de objetos producto.
     *                    Rechaza con un string de mensaje de error.
     */
    this.getProductsByCategory = function(category) {
      /* Validación de entrada: evita peticiones vacías o malformadas. */
      if (!category || typeof category !== 'string' || category.trim() === '') {
        return $q.reject('El nombre de categoría no puede estar vacío.');
      }

      var cacheKey = 'category_' + category;

      if (_cache[cacheKey]) {
        return $q.resolve({ data: _cache[cacheKey], fromCache: true });
      }

      return $http.get(BASE_URL + '/products/category/' + encodeURIComponent(category))
        .then(function(response) {
          _cache[cacheKey] = response.data;
          return response;
        })
        .catch(function(error) {
          return $q.reject(_buildErrorMessage(error));
        });
    };

    /**
     * clearCache — Limpia toda la caché del servicio.
     *
     * Útil si en el futuro se agrega un botón "recargar" o si se detecta
     * que los datos del servidor han cambiado.
     */
    this.clearCache = function() {
      _cache = {};
    };

  }]);
