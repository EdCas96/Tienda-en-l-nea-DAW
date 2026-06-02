/**
 * mainController.js — Controlador principal de productos y filtros
 *
 * Responsabilidades:
 *  - Cargar todos los productos y categorías al iniciar.
 *  - Gestionar la categoría activa y el label dinámico.
 *  - Exponer $scope.products para el ng-repeat del template.
 *  - Controlar el spinner de carga y los mensajes de error.
 *
 * Lo que NO está aquí (vive en CartController, el scope padre):
 *  - openProductModal / selectedProduct / getStars → usados por #productModal
 *    que está fuera de este div, en el scope de CartController.
 *  - addToCart → también en CartController; el template la hereda vía
 *    la cadena prototípica de AngularJS.
 *
 * Filtrado de texto:
 *  Se hace directamente en el template con el filtro nativo de AngularJS:
 *    ng-repeat="product in products | filter:searchText"
 *  Esto elimina la necesidad de un $watch y de un array "filteredProducts"
 *  separado: Angular recalcula el filtro en cada digest automáticamente.
 *
 * Dependencias inyectadas:
 *  $scope        — enlace bidireccional con la vista.
 *  ProductService — llamadas HTTP a la API con caché integrada.
 */

angular.module('fakeStoreApp')
  .controller('MainController', ['$scope', 'ProductService',
    function($scope, ProductService) {

      /* ═══════════════════════════════════════════════════════════════
         ESTADO INICIAL DEL SCOPE
      ════════════════════════════════════════════════════════════════ */

      /**
       * Array de productos de la categoría activa.
       * El ng-repeat del template lo itera y aplica | filter:searchText
       * por encima para el filtrado de texto.
       */
      $scope.products = [];

      /**
       * Lista de categorías para el <select ng-options>.
       * Se inicializa con 'Todas' como primera opción; luego se concatenan
       * las categorías reales provenientes de la API.
       */
      $scope.categories = ['Todas'];

      /**
       * Categoría actualmente seleccionada.
       * 'Todas' es el valor especial que indica "sin filtro de categoría".
       * Coincide con el primer elemento del array categories, así que
       * ng-options lo seleccionará por defecto sin mostrar la opción "?".
       */
      $scope.selectedCategory = 'Todas';

      /**
       * Texto del input de búsqueda.
       * Enlazado con ng-model="searchText" en el template.
       * Angular aplica | filter:searchText sobre products en cada keystroke.
       */
      $scope.searchText = '';

      /** true mientras hay una petición HTTP en vuelo → muestra el spinner. */
      $scope.loading = false;

      /** Mensaje de error de red ('' = sin error, oculta el alert). */
      $scope.errorMsg = '';


      /* ═══════════════════════════════════════════════════════════════
         FUNCIONES PRIVADAS
      ════════════════════════════════════════════════════════════════ */

      /**
       * _loadProducts — Centraliza la carga de productos desde la API.
       *
       * Decide qué endpoint llamar según la categoría recibida:
       *  - 'Todas' → GET /products  (todos los productos)
       *  - otro    → GET /products/category/{nombre}
       *
       * Gestiona el ciclo completo: spinner ON → petición → spinner OFF,
       * evitando duplicar este bloque en cada función pública.
       *
       * ProductService mantiene una caché por clave, así que cambiar entre
       * categorías ya visitadas no genera nuevas peticiones HTTP.
       *
       * @param {string} category — 'Todas' o nombre de categoría válido.
       */
      function _loadProducts(category) {
        $scope.loading  = true;
        $scope.errorMsg = '';

        var promise = (category === 'Todas')
          ? ProductService.getAllProducts()
          : ProductService.getProductsByCategory(category);

        promise
          .then(function(response) {
            /* Asigna los productos al scope; el ng-repeat se actualiza solo. */
            $scope.products = response.data;
          })
          .catch(function(errorMsg) {
            /* ProductService rechaza con un string legible en español. */
            $scope.errorMsg = errorMsg;
            $scope.products = [];
          })
          .finally(function() {
            $scope.loading = false;
          });
      }


      /* ═══════════════════════════════════════════════════════════════
         INICIALIZACIÓN (se ejecuta una vez al instanciar el controller)
      ════════════════════════════════════════════════════════════════ */

      /**
       * Carga las categorías disponibles para poblar el <select ng-options>.
       * Prepend 'Todas' al array recibido de la API para que sea la primera
       * opción y coincida con el valor inicial de selectedCategory.
       * Fallo no crítico: la app sigue funcionando, solo sin dropdown.
       */
      ProductService.getCategories()
        .then(function(response) {
          $scope.categories = ['Todas'].concat(response.data);
        })
        .catch(function(errorMsg) {
          console.warn('FakeStore — no se cargaron las categorías:', errorMsg);
        });

      /* Carga inicial: todos los productos. */
      _loadProducts('Todas');


      /* ═══════════════════════════════════════════════════════════════
         FUNCIONES PÚBLICAS
      ════════════════════════════════════════════════════════════════ */

      /**
       * _lastLoadedCategory — registra la categoría que se cargó efectivamente.
       *
       * CORREGIDO: ng-model actualiza $scope.selectedCategory ANTES de que
       * ng-change dispare filterByCategory(), por lo que comparar el argumento
       * con $scope.selectedCategory siempre resultaría igual (ambos ya son el
       * nuevo valor) y el guard cortaría la ejecución sin cargar nada.
       * Esta variable privada conserva el valor de la última carga real.
       */
      var _lastLoadedCategory = 'Todas'; /* CORREGIDO */

      /**
       * filterByCategory — Cambia la categoría activa y recarga productos.
       *
       * Llamada por ng-change="filterByCategory(selectedCategory)" en el
       * <select> del template cada vez que el usuario elige una opción.
       *
       * Flujo:
       *  1. Guard: compara contra _lastLoadedCategory (no selectedCategory)
       *     para detectar realmente si la categoría cambió.
       *  2. Reinicia searchText para evitar que un filtro de texto previo
       *     enmascare los resultados de la nueva categoría.
       *  3. Delega a _loadProducts, que activa el spinner y hace la
       *     petición HTTP (o resuelve desde caché si ya se visitó).
       *
       * @param {string} category — Valor seleccionado en el dropdown.
       */
      $scope.filterByCategory = function(category) {
        /* CORREGIDO: guard usa _lastLoadedCategory, no $scope.selectedCategory.
           ng-model ya actualizó selectedCategory antes de que este callback
           se ejecute, así que selectedCategory === category siempre. */
        if (!category || category === _lastLoadedCategory) return;

        _lastLoadedCategory = category;
        $scope.searchText   = '';   // limpia la búsqueda al cambiar categoría

        _loadProducts(category);
      };

    }
  ]);
