/**
 * cartService.js — Servicio compartido del carrito de compras
 *
 * Actúa como el único origen de verdad del carrito. Al ser un Service
 * de AngularJS (singleton), mainController y cartController comparten
 * la misma instancia y los cambios se reflejan en ambos de forma reactiva.
 *
 * Los datos se persisten en localStorage bajo la clave "fakestore_cart"
 * para sobrevivir recargas de página.
 */

angular.module('fakeStoreApp')
  .service('cartService', [function() {

    var STORAGE_KEY = 'fakestore_cart';

    // Carga el carrito guardado en localStorage, o inicia con un array vacío.
    this.items = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];

    /** Persiste el estado actual del carrito en localStorage. */
    var saveToStorage = function(items) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    };

    /**
     * Agrega un producto al carrito.
     * Si ya existe incrementa su cantidad en 1; de lo contrario lo inserta.
     * @param {Object} product - Objeto producto proveniente de la API.
     */
    this.addItem = function(product) {
      var existing = null;
      for (var i = 0; i < this.items.length; i++) {
        if (this.items[i].id === product.id) {
          existing = this.items[i];
          break;
        }
      }
      if (existing) {
        existing.quantity += 1;
      } else {
        this.items.push({
          id: product.id,
          title: product.title,
          price: product.price,
          image: product.image,
          quantity: 1
        });
      }
      saveToStorage(this.items);
    };

    /**
     * Elimina completamente un item del carrito por su id.
     * @param {number} productId - El id del producto a eliminar.
     */
    this.removeItem = function(productId) {
      for (var i = 0; i < this.items.length; i++) {
        if (this.items[i].id === productId) {
          this.items.splice(i, 1);
          break;
        }
      }
      saveToStorage(this.items);
    };

    /**
     * Calcula el monto total del carrito (suma de precio × cantidad por item).
     * @returns {number} Total en dólares.
     */
    this.getTotal = function() {
      var total = 0;
      for (var i = 0; i < this.items.length; i++) {
        total += this.items[i].price * this.items[i].quantity;
      }
      return total;
    };

    /**
     * Devuelve la cantidad total de artículos en el carrito
     * (suma de quantities). Usado para el badge del navbar.
     * @returns {number}
     */
    this.getItemCount = function() {
      var count = 0;
      for (var i = 0; i < this.items.length; i++) {
        count += this.items[i].quantity;
      }
      return count;
    };

    /**
     * Vacía el carrito por completo y limpia localStorage.
     * Se llama luego de un pago exitoso.
     */
    this.clearCart = function() {
      this.items.length = 0;
      localStorage.removeItem(STORAGE_KEY);
    };

  }]);
