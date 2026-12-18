(function () {
  "use strict";

  const config = window.JR_CONFIG || {};
  const Cart = window.JR.Cart;

  const products = Array.isArray(window.JR_PRODUCTS)
    ? window.JR_PRODUCTS.map((product) => ({
        ...product,
        id: product.id,
        code: product.code ? String(product.code).trim() : "",
        name: String(product.name || "Producto sin nombre"),
        price: Number(product.price) || 0,
        category: String(product.category || "otros").toLowerCase(),
        image: product.image || "",
        description: product.description || "",
        featured: Boolean(product.featured),
        available: product.available !== false
      }))
    : [];

  const state = {
    category: "all",
    search: ""
  };

  const moneyFormatter = new Intl.NumberFormat(
    config.currencyLocale || "es-AR",
    {
      style: "currency",
      currency: config.currency || "ARS",
      maximumFractionDigits: 0
    }
  );

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) =>
    Array.from(root.querySelectorAll(selector));

  const featuredGrid = $("#featuredGrid");
  const categoryFilters = $("#categoryFilters");
  const catalogGrid = $("#catalogGrid");
  const catalogCount = $("#catalogCount");
  const searchInput = $("#searchInput");

  const cartOpenBtn = $("#cartOpenBtn");
  const cartCloseBtn = $("#cartCloseBtn");
  const cartDrawer = $("#cartDrawer");
  const cartOverlay = $("#cartOverlay");
  const cartItems = $("#cartItems");
  const cartTotal = $("#cartTotal");
  const cartBadge = $("#cartBadge");
  const checkoutBtn = $("#checkoutBtn");
  const clearCartBtn = $("#clearCartBtn");

  const productModal = $("#productModal");
  const productModalContent = $("#productModalContent");
  const productModalClose = $("#productModalClose");

  const toast = $("#toast");

  let toastTimer = null;

  function formatMoney(value) {
    return moneyFormatter.format(Number(value) || 0);
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
      const map = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      };
      return map[character];
    });
  }

  function categoryKey(category) {
    return String(category || "otros").trim().toLowerCase();
  }

  function categoryLabel(category) {
    const key = categoryKey(category);
    const labels = config.categoryLabels || {};
    return labels[key] || key.charAt(0).toUpperCase() + key.slice(1);
  }

  function getCategories() {
    const map = new Map();

    products
      .filter((product) => product.available)
      .forEach((product) => {
        const key = categoryKey(product.category);

        if (!map.has(key)) {
          map.set(key, {
            key,
            label: categoryLabel(key),
            count: 0
          });
        }

        map.get(key).count += 1;
      });

    const order = Array.isArray(config.categoryOrder)
      ? config.categoryOrder
      : [];

    const orderIndex = (key) => {
      const index = order.indexOf(key);
      return index === -1 ? 999 : index;
    };

    return Array.from(map.values()).sort(
      (a, b) =>
        orderIndex(a.key) - orderIndex(b.key) ||
        a.label.localeCompare(b.label)
    );
  }

  function mediaContent(product, alt, lazy = true) {
    const src = product && product.image ? escapeHtml(product.image) : "";
    const loading = lazy ? 'loading="lazy"' : "";

    return `
      ${
        src
          ? `<img
              src="${src}"
              alt="${escapeHtml(alt)}"
              ${loading}
              onerror="this.style.display='none'; this.parentElement.classList.add('media--empty');"
            >`
          : ""
      }
      <span class="media-fallback">Imagen no disponible</span>
    `;
  }

  function emptyState(message) {
    return `
      <div class="empty-state">
        <p>${escapeHtml(message)}</p>
      </div>
    `;
  }

  function productCard(product) {
    const id = escapeHtml(product.id);
    const name = escapeHtml(product.name);
    const image = mediaContent(product, product.name);
    const code = product.code
      ? `<span class="product-code">Cód. ${escapeHtml(product.code)}</span>`
      : "";

    return `
      <article class="product-card" data-id="${id}">
        <button
          class="product-media media"
          type="button"
          data-action="detail"
          data-id="${id}"
          aria-label="Ver detalle de ${name}"
        >
          ${image}
        </button>

        <div class="product-info">
          <span class="product-category">${escapeHtml(
            categoryLabel(product.category)
          )}</span>

          ${code}

          <h3>${name}</h3>
          <p class="price">${formatMoney(product.price)}</p>

          <div class="product-actions">
            <button
              class="btn btn-small btn-primary"
              type="button"
              data-action="add"
              data-id="${id}"
            >
              Agregar
            </button>

            <button
              class="btn btn-small btn-ghost"
              type="button"
              data-action="detail"
              data-id="${id}"
            >
              Ver
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function renderFeatured() {
    const featured = products.filter(
      (product) => product.featured && product.available
    );

    featuredGrid.innerHTML = featured.length
      ? featured.map(productCard).join("")
      : emptyState(
          "Todavía no hay productos destacados. Cargá productos en js/products.js."
        );
  }

  function renderCategoryFilters() {
    const categories = getCategories();

    const allButton = `
      <button
        class="chip ${state.category === "all" ? "is-active" : ""}"
        type="button"
        data-category="all"
      >
        Todos
      </button>
    `;

    const categoryButtons = categories
      .map(
        (category) => `
          <button
            class="chip ${
              state.category === category.key ? "is-active" : ""
            }"
            type="button"
            data-category="${escapeHtml(category.key)}"
          >
            ${escapeHtml(category.label)}
          </button>
        `
      )
      .join("");

    categoryFilters.innerHTML = allButton + categoryButtons;
  }

  function renderCatalog() {
    const query = state.search.trim().toLowerCase();

    let list = products.filter((product) => product.available);

    if (state.category !== "all") {
      list = list.filter(
        (product) => categoryKey(product.category) === state.category
      );
    }

    if (query) {
      list = list.filter((product) =>
        product.name.toLowerCase().includes(query)
      );
    }

    catalogCount.textContent = `${list.length} ${
      list.length === 1 ? "producto" : "productos"
    }`;

    if (list.length) {
      catalogGrid.innerHTML = list.map(productCard).join("");
      return;
    }

    if (query) {
      catalogGrid.innerHTML = emptyState(
        "No encontramos productos que coincidan con la búsqueda."
      );
      return;
    }

    catalogGrid.innerHTML = emptyState(
      "No hay productos disponibles para mostrar. Cargá el catálogo en js/products.js."
    );
  }

  function setCategory(category) {
    state.category = category || "all";
    renderCategoryFilters();
    renderCatalog();
  }

  function openProductModal(id) {
    const product = products.find(
      (candidate) => String(candidate.id) === String(id)
    );

    if (!product) {
      return;
    }

    const code = product.code
      ? `<p class="detail-code">Código: <strong>${escapeHtml(
          product.code
        )}</strong></p>`
      : "";

    productModalContent.innerHTML = `
      <div class="detail-grid">
        <div class="detail-media media">
          ${mediaContent(product, product.name, false)}
        </div>

        <div class="detail-info">
          <p class="eyebrow">${escapeHtml(categoryLabel(product.category))}</p>
          ${code}
          <h2 id="productModalTitle">${escapeHtml(product.name)}</h2>
          <p class="detail-price">${formatMoney(product.price)}</p>
          <p class="detail-desc">
            ${escapeHtml(product.description || "Sin descripción disponible.")}
          </p>

          <div class="qty-row">
            <label for="detailQty">Cantidad</label>
            <div class="qty-control">
              <button type="button" data-qty="-1" aria-label="Restar cantidad">−</button>
              <input
                id="detailQty"
                type="number"
                min="1"
                value="1"
                inputmode="numeric"
              >
              <button type="button" data-qty="1" aria-label="Sumar cantidad">+</button>
            </div>
          </div>

          <button
            id="detailAddBtn"
            class="btn btn-primary btn-block"
            type="button"
            data-id="${escapeHtml(product.id)}"
          >
            Agregar al carrito
          </button>
        </div>
      </div>
    `;

    productModal.hidden = false;
    document.body.classList.add("no-scroll");
  }

  function closeProductModal() {
    productModal.hidden = true;
    productModalContent.innerHTML = "";
    document.body.classList.remove("no-scroll");
  }

  function renderCart() {
    const items = Cart.getDetailed(products);

    if (!items.length) {
      cartItems.innerHTML = `
        <div class="empty-state">
          <p>Tu carrito está vacío.</p>
          <a href="#catalogo" id="cartGoCatalog" class="btn btn-ghost">
            Explorar catálogo
          </a>
        </div>
      `;
    } else {
      cartItems.innerHTML = items
        .map(({ product, qty, subtotal }) => {
          const id = escapeHtml(product.id);
          const name = escapeHtml(product.name);
          const code = product.code
            ? `<p class="cart-code">Cód. ${escapeHtml(product.code)}</p>`
            : "";

          return `
            <div class="cart-item" data-id="${id}">
              <div class="cart-item-media media">
                ${mediaContent(product, product.name)}
              </div>

              <div class="cart-item-info">
                <h3>${name}</h3>
                ${code}
                <p>${formatMoney(product.price)} c/u</p>

                <div class="qty-control qty-control--small">
                  <button
                    type="button"
                    data-cart-action="dec"
                    aria-label="Restar cantidad"
                  >−</button>
                  <span>${qty}</span>
                  <button
                    type="button"
                    data-cart-action="inc"
                    aria-label="Sumar cantidad"
                  >+</button>
                </div>

                <p class="cart-subtotal">
                  Subtotal: ${formatMoney(subtotal)}
                </p>
              </div>

              <button
                class="icon-btn"
                type="button"
                data-cart-action="remove"
                aria-label="Eliminar ${name}"
              >×</button>
            </div>
          `;
        })
        .join("");
    }

    cartTotal.textContent = formatMoney(Cart.total(products));

    const isEmpty = items.length === 0;
    checkoutBtn.disabled = isEmpty;
    clearCartBtn.disabled = isEmpty;
  }

  function updateCartBadge() {
    const count = Cart.count();
    cartBadge.textContent = String(count);
    cartBadge.classList.toggle("is-empty", count === 0);
  }

  function openCart() {
    cartDrawer.classList.add("is-open");
    cartDrawer.setAttribute("aria-hidden", "false");
    cartOverlay.hidden = false;

    requestAnimationFrame(() => {
      cartOverlay.classList.add("is-visible");
    });

    document.body.classList.add("no-scroll");
  }

  function closeCart() {
    cartDrawer.classList.remove("is-open");
    cartDrawer.setAttribute("aria-hidden", "true");
    cartOverlay.classList.remove("is-visible");

    setTimeout(() => {
      if (!cartDrawer.classList.contains("is-open")) {
        cartOverlay.hidden = true;
      }
    }, 220);

    document.body.classList.remove("no-scroll");
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("is-visible");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("is-visible");
    }, 2400);
  }

  function addToCart(id, qty = 1) {
    const added = Cart.add(id, qty);

    if (added) {
      showToast("Producto agregado al carrito");
    } else {
      showToast("El producto no está disponible");
    }
  }

  function checkoutWhatsApp() {
    const items = Cart.getDetailed(products);

    if (!items.length) {
      showToast("Tu carrito está vacío");
      return;
    }

    const number = String(config.whatsappNumber || "").replace(/\D/g, "");

    if (!number) {
      showToast("Configurá el número de WhatsApp en js/config.js");
      return;
    }

    const lines = [
      config.whatsappIntro ||
        "Hola Joyas Refinadas, quiero reservar los siguientes productos:"
    ];

    items.forEach(({ product, qty, subtotal }) => {
      const codePart = product.code ? `[${product.code}] ` : "";
      lines.push(
        `• ${codePart}${product.name} x${qty} — ${formatMoney(
          product.price
        )} c/u — Subtotal: ${formatMoney(subtotal)}`
      );
    });

    lines.push(`Total: ${formatMoney(Cart.total(products))}`);

    const text = encodeURIComponent(lines.join("\n"));
    const url = `https://wa.me/${number}?text=${text}`;

    window.open(url, "_blank", "noopener");
  }

  function bindEvents() {
    // Búsqueda
    searchInput.addEventListener("input", (event) => {
      state.search = event.target.value;
      renderCatalog();
    });

    // Filtros de categoría del catálogo
    categoryFilters.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-category]");

      if (!button) {
        return;
      }

      setCategory(button.dataset.category);
    });

    // Acciones sobre productos: agregar / ver detalle
    document.addEventListener("click", (event) => {
      const actionElement = event.target.closest("[data-action]");

      if (actionElement) {
        const action = actionElement.dataset.action;
        const id = actionElement.dataset.id;

        if (action === "add") {
          addToCart(id, 1);
          return;
        }

        if (action === "detail") {
          openProductModal(id);
          return;
        }
      }

      // Cantidad en modal detalle
      const qtyButton = event.target.closest("[data-qty]");

      if (qtyButton) {
        const input = $("#detailQty");

        if (!input) {
          return;
        }

        const current = parseInt(input.value, 10) || 1;
        const next = Math.max(1, current + Number(qtyButton.dataset.qty));
        input.value = String(next);
        return;
      }

      // Agregar desde modal detalle
      const detailAddBtn = event.target.closest("#detailAddBtn");

      if (detailAddBtn) {
        const input = $("#detailQty");
        const qty = input ? parseInt(input.value, 10) || 1 : 1;

        addToCart(detailAddBtn.dataset.id, qty);
        closeProductModal();
      }
    });

    // Carrito: abrir / cerrar
    cartOpenBtn.addEventListener("click", openCart);
    cartCloseBtn.addEventListener("click", closeCart);
    cartOverlay.addEventListener("click", closeCart);

    // Carrito: acciones internas
    cartItems.addEventListener("click", (event) => {
      const goCatalog = event.target.closest("#cartGoCatalog");

      if (goCatalog) {
        closeCart();
        return;
      }

      const button = event.target.closest("[data-cart-action]");

      if (!button) {
        return;
      }

      const itemElement = button.closest(".cart-item");
      const id = itemElement ? itemElement.dataset.id : null;

      if (!id) {
        return;
      }

      const currentItem = Cart.getItems().find(
        (item) => item.id === String(id)
      );
      const currentQty = currentItem ? currentItem.qty : 0;

      if (button.dataset.cartAction === "inc") {
        Cart.setQty(id, currentQty + 1);
      }

      if (button.dataset.cartAction === "dec") {
        Cart.setQty(id, currentQty - 1);
      }

      if (button.dataset.cartAction === "remove") {
        Cart.remove(id);
      }
    });

    clearCartBtn.addEventListener("click", () => {
      if (Cart.count() > 0) {
        Cart.clear();
        showToast("Carrito vaciado");
      }
    });

    checkoutBtn.addEventListener("click", checkoutWhatsApp);

    // Modal detalle: cerrar
    productModalClose.addEventListener("click", closeProductModal);

    productModal.addEventListener("click", (event) => {
      if (event.target.matches("[data-close-modal]")) {
        closeProductModal();
      }
    });

    // Escape
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") {
        return;
      }

      if (!productModal.hidden) {
        closeProductModal();
      }

      if (cartDrawer.classList.contains("is-open")) {
        closeCart();
      }
    });

    // Actualización global del carrito
    document.addEventListener("cart:updated", () => {
      updateCartBadge();
      renderCart();
    });
  }

  function init() {
    const yearElement = $("#year");

    if (yearElement) {
      yearElement.textContent = String(new Date().getFullYear());
    }

    renderFeatured();
    renderCategoryFilters();
    renderCatalog();
    renderCart();
    updateCartBadge();
    bindEvents();
  }

  init();
})();
function openProductModal(id) {
  const product = products.find(
    (candidate) => String(candidate.id) === String(id)
  );

  if (!product) {
    return;
  }

  const code = product.code
    ? `<p class="detail-code">Código: <strong>${escapeHtml(
        product.code
      )}</strong></p>`
    : "";

  productModalContent.innerHTML = `
    <div class="detail-grid">
      <div class="detail-media media" id="detailMedia">
        ${mediaContent(product, product.name, false)}
        <button
          type="button"
          class="zoom-btn"
          id="zoomBtn"
          aria-label="Ampliar imagen"
        >
          <span class="zoom-icon" aria-hidden="true">⤢</span>
        </button>
      </div>

      <div class="detail-info">
        <p class="eyebrow">${escapeHtml(categoryLabel(product.category))}</p>
        ${code}
        <h2 id="productModalTitle">${escapeHtml(product.name)}</h2>
        <p class="detail-price">${formatMoney(product.price)}</p>
        <p class="detail-desc">
          ${escapeHtml(product.description || "Sin descripción disponible.")}
        </p>

        <div class="qty-row">
          <label for="detailQty">Cantidad</label>
          <div class="qty-control">
            <button type="button" data-qty="-1" aria-label="Restar cantidad">−</button>
            <input
              id="detailQty"
              type="number"
              min="1"
              value="1"
              inputmode="numeric"
            >
            <button type="button" data-qty="1" aria-label="Sumar cantidad">+</button>
          </div>
        </div>

        <button
          id="detailAddBtn"
          class="btn btn-primary btn-block"
          type="button"
          data-id="${escapeHtml(product.id)}"
        >
          Agregar al carrito
        </button>
      </div>
    </div>
  `;

  productModal.hidden = false;
  document.body.classList.add("no-scroll");

  // Zoom toggle
  const zoomBtn = $("#zoomBtn");
  const detailMedia = $("#detailMedia");

  if (zoomBtn && detailMedia) {
    zoomBtn.addEventListener("click", () => {
      const isZoomed = detailMedia.classList.toggle("is-zoomed");
      zoomBtn.setAttribute(
        "aria-label",
        isZoomed ? "Reducir imagen" : "Ampliar imagen"
      );
      zoomBtn.querySelector(".zoom-icon").textContent = isZoomed ? "⤡" : "⤢";
    });
  }
}