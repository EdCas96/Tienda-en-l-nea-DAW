/**
 * cartController.js — Controlador del carrito y del modal de detalles
 *
 * Está declarado en <body ng-controller="CartController">, lo que lo convierte
 * en el scope PADRE de toda la aplicación. Esto tiene dos consecuencias:
 *
 *  1. El navbar tiene acceso directo a getTotal() y getItemCount() sin
 *     necesidad de inyectar ningún servicio en la vista.
 *
 *  2. Los modales #productModal y #cartModal están al final del <body>,
 *     dentro de este scope, y pueden usar selectedProduct, cartItems, etc.
 *
 *  3. MainController es un scope hijo: hereda openProductModal() y
 *     addToCart() vía la cadena prototípica de AngularJS, por lo que
 *     los botones del ng-repeat pueden llamarlas sin declararlas ahí.
 *
 * Separación de responsabilidades con cartService:
 *  CartController expone la API del carrito al HTML.
 *  cartService es el único origen de verdad: gestiona el array, los
 *  cálculos y la persistencia en localStorage.
 *
 * Dependencias inyectadas:
 *  $scope      — enlace con la vista (navbar + modales).
 *  $timeout    — temporizador Angular-aware para el mensaje de pago.
 *  cartService — singleton compartido con la lógica del carrito.
 */

angular.module('fakeStoreApp')
  .controller('CartController', ['$scope', '$timeout', 'cartService',
    function($scope, $timeout, cartService) {

      /* ═══════════════════════════════════════════════════════════════
         ESTADO INICIAL
      ════════════════════════════════════════════════════════════════ */

      /**
       * Alias directo al array de cartService.
       * Al ser la misma referencia de objeto, ng-repeat en #cartModal
       * reacciona a los push/splice sin necesidad de $broadcast.
       * cartService ya leyó localStorage al instanciarse, así que al
       * cargar la página el carrito se restaura automáticamente.
       */
      $scope.cartItems = cartService.items;

      /**
       * Producto cuyo modal de detalles está abierto.
       * Es null cuando no hay modal abierto; ng-if="selectedProduct" en
       * #productModal evita errores de renderizado al acceder a sus props.
       * Se establece desde openProductModal() y se lee en el template del
       * modal, que también está en el scope de CartController.
       */
      $scope.selectedProduct = null;

      /**
       * Bandera del flujo de pago.
       * true  → muestra el bloque .payment-success animado.
       * false → muestra la tabla de items o el mensaje de carrito vacío.
       */
      $scope.paymentSuccess = false;


      /* ═══════════════════════════════════════════════════════════════
         FUNCIONES DEL MODAL DE DETALLES
         Viven en CartController porque #productModal está al final del
         body (fuera del div de MainController) y necesita este scope.
         Los botones "Ver Detalles" del ng-repeat las heredan vía la
         cadena prototípica: MainController → CartController.
      ════════════════════════════════════════════════════════════════ */

      /**
       * openProductModal — Abre el modal de detalles con el producto dado.
       *
       * Guarda el producto en selectedProduct para que el template del modal
       * pueda acceder a sus propiedades (título, precio, imagen, rating).
       * Luego invoca la API de Bootstrap para mostrar el modal con su
       * animación de fade, backdrop y gestión de foco.
       *
       * Llamada desde: ng-click="openProductModal(product)" en las cards
       * del ng-repeat (MainController scope, que hereda este método).
       *
       * @param {Object} product — Objeto de la API:
       *   { id, title, price, description, category, image,
       *     rating: { rate, count } }
       */
      $scope.openProductModal = function(product) {
        if (!product) return;

        $scope.selectedProduct = product;

        /* Bootstrap gestiona el foco, el backdrop y la animación;
           ng-show/ng-hide no replicaría ese comportamiento fácilmente. */
        $('#productModal').modal('show');
      };

      /**
       * getStars — Genera un array de 5 strings para renderizar el rating.
       *
       * El ng-repeat del modal itera este array y asigna la clase CSS
       * 'bi-star-fill' (full), 'bi-star-half' (half) o 'bi-star' (empty).
       *
       * Lógica de medias estrellas:
       *  - parte decimal ≥ 0.25 y < 0.75 → media estrella
       *  - parte decimal ≥ 0.75          → estrella completa (se redondea)
       *  - parte decimal < 0.25          → vacía
       *
       * Ejemplo: rate 3.7
       *  floor(3.7) = 3 → 3 full
       *  frac = 0.7 ≥ 0.75 → redondea → 4 full, 1 empty → ['full','full','full','full','empty']
       *
       * @param  {number} rate — Valor numérico entre 0 y 5.
       * @returns {string[]}  Array de 5 elementos: 'full', 'half' o 'empty'.
       */
      $scope.getStars = function(rate) {
        var stars = [];
        var r     = rate || 0;

        for (var i = 1; i <= 5; i++) {
          var diff = r - (i - 1);
          if (diff >= 0.75) {
            stars.push('full');
          } else if (diff >= 0.25) {
            stars.push('half');
          } else {
            stars.push('empty');
          }
        }
        return stars;
      };


      /* ═══════════════════════════════════════════════════════════════
         FUNCIONES DEL CARRITO
      ════════════════════════════════════════════════════════════════ */

      /**
       * addToCart — Agrega un producto al carrito y cierra #productModal.
       *
       * Es llamada desde el botón "Agregar al carrito" de #productModal
       * con ng-click="addToCart(selectedProduct)". selectedProduct y
       * addToCart están en el mismo scope (CartController), así que no
       * se necesita herencia de scope para este caso.
       *
       * También puede ser llamada desde el ng-repeat (herencia prototípica):
       * si en el futuro se agrega un botón directo en las cards, funcionará.
       *
       * Delega a cartService.addItem() toda la lógica de duplicados
       * (incrementar cantidad si ya existe) y persistencia en localStorage.
       *
       * @param {Object} product — Producto a agregar.
       */
      $scope.addToCart = function(product) {
        if (!product) return;

        /* cartService verifica si el producto ya existe en el carrito:
           · Si existe → incrementa product.quantity en 1.
           · Si no     → inserta { id, title, price, image, quantity: 1 }.
           En ambos casos persiste con JSON.stringify en localStorage. */
        cartService.addItem(product);

        $('#productModal').modal('hide');
      };

      /**
       * removeFromCart — Elimina un producto del carrito por su id.
       *
       * Recibe el id en lugar del objeto completo para mantener bajo
       * acoplamiento: el template solo necesita pasar item.id.
       * cartService.removeItem() hace splice() y actualiza localStorage.
       * Como cartItems es la misma referencia que cartService.items, el
       * ng-repeat detecta el splice y actualiza la tabla automáticamente.
       *
       * @param {number} productId — El campo id del producto a eliminar.
       */
      $scope.removeFromCart = function(productId) {
        if (productId === undefined || productId === null) return;
        cartService.removeItem(productId);
      };

      /**
       * getTotal — Retorna el monto total del carrito.
       *
       * Suma (price × quantity) de cada item, delegado a cartService.
       * AngularJS evalúa ${{ getTotal() | number:2 }} en cada digest
       * cycle, manteniendo el badge del navbar siempre actualizado.
       *
       * @returns {number} Total en dólares (ej: 219.89).
       */
      $scope.getTotal = function() {
        return cartService.getTotal();
      };

      /**
       * getItemCount — Retorna la cantidad total de artículos (suma de quantities).
       *
       * Distingue entre "3 artículos" (ej: 2 × producto A + 1 × producto B)
       * y "2 productos distintos". Se usa para el badge del navbar y el
       * encabezado del modal del carrito.
       *
       * @returns {number} Suma de todas las quantities.
       */
      $scope.getItemCount = function() {
        return cartService.getItemCount();
      };

      /**
       * checkout — Simula el proceso de pago completo.
       *
       * Flujo:
       *  1. Guard: no hace nada si el carrito está vacío o ya está pagando.
       *  2. Activa paymentSuccess → el template muestra .payment-success
       *     con animación CSS @keyframes fadeInScale (definida en styles.css).
       *  3. $timeout de 2 s (Angular-aware → dispara digest automáticamente):
       *     a. cartService.clearCart() → vacía el array y borra localStorage.
       *     b. Desactiva paymentSuccess → resetea el estado del modal.
       *     c. Cierra #cartModal.
       *
       * Por qué $timeout y no window.setTimeout:
       *  window.setTimeout ejecuta fuera del ciclo de digest de Angular.
       *  Si se usara, sería necesario llamar $scope.$apply() manualmente
       *  para que la vista refleje los cambios. $timeout lo hace solo.
       */
      $scope.checkout = function() {
        if (cartService.items.length === 0 || $scope.paymentSuccess) return;

        $scope.paymentSuccess = true;

        $timeout(function() {
          cartService.clearCart();
          $scope.paymentSuccess = false;
          $('#cartModal').modal('hide');
        }, 2000);
      };

      /**
       * closeCartModal — Cierra #cartModal sin ninguna otra acción.
       *
       * Existe para dar semántica explícita al botón "Cerrar" del modal,
       * diferenciándolo del flujo de pago del botón "Pagar".
       */
      $scope.closeCartModal = function() {
        $('#cartModal').modal('hide');
      };


      /* ═══════════════════════════════════════════════════════════════
         WATCHER — sincroniza cartItems si cartService reemplaza el array
         cartService.clearCart() usa items.length = 0 (muta el array,
         no lo reemplaza), así que normalmente este watch no se activa.
         Es una salvaguarda para futuras refactorizaciones del servicio.
      ════════════════════════════════════════════════════════════════ */
      $scope.$watch(function() {
        return cartService.items;
      }, function(newItems) {
        if (newItems !== $scope.cartItems) {
          $scope.cartItems = newItems;
        }
      });

    }
  ]);
