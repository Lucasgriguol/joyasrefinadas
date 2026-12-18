(function () {
  "use strict";

  const STORAGE_KEY = "joyas-refinadas-cart-v1";
  let items = [];

  function read() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];

      items = Array.isArray(parsed)
        ? parsed
            .filter((item) => item && item.id != null && Number(item.qty) > 0)
            .map((item) => ({
              id: String(item.id),
              qty: Math.max(1, Math.floor(Number(item.qty)))
            }))
        : [];
    } catch (error) {
      items = [];
    }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    document.dispatchEvent(new CustomEvent("cart:updated"));
  }

  function getProductById(id) {
    const products = Array.isArray(window.JR_PRODUCTS) ? window.JR_PRODUCTS : [];
    return products.find((product) => String(product.id) === String(id));
  }

  function getItems() {
    return items.map((item) => ({ ...item }));
  }

  function add(id, qty = 1) {
    const product = getProductById(id);

    if (!product || product.available === false) {
      return false;
    }

    const quantity = Math.max(1, Math.floor(Number(qty) || 1));
    const existing = items.find((item) => item.id === String(id));

    if (existing) {
      existing.qty += quantity;
    } else {
      items.push({
        id: String(id),
        qty: quantity
      });
    }

    save();
    return true;
  }

  function setQty(id, qty) {
    const quantity = Number(qty);
    const index = items.findIndex((item) => item.id === String(id));

    if (index === -1) {
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      items.splice(index, 1);
    } else {
      items[index].qty = Math.max(1, Math.floor(quantity));
    }

    save();
  }

  function remove(id) {
    items = items.filter((item) => item.id !== String(id));
    save();
  }

  function clear() {
    items = [];
    save();
  }

  function count() {
    return items.reduce((total, item) => total + item.qty, 0);
  }

  function getDetailed(products) {
    const catalog = Array.isArray(products)
      ? products
      : Array.isArray(window.JR_PRODUCTS)
        ? window.JR_PRODUCTS
        : [];

    return items
      .map((item) => {
        const product = catalog.find(
          (candidate) => String(candidate.id) === item.id
        );

        if (!product) {
          return null;
        }

        const price = Number(product.price) || 0;

        return {
          product,
          qty: item.qty,
          subtotal: price * item.qty
        };
      })
      .filter(Boolean);
  }

  function total(products) {
    return getDetailed(products).reduce(
      (sum, item) => sum + item.subtotal,
      0
    );
  }

  read();

  window.JR = window.JR || {};
  window.JR.Cart = {
    getItems,
    add,
    setQty,
    remove,
    clear,
    count,
    getDetailed,
    total
  };
})();