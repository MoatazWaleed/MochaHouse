/* MOCHA HOUSE - shared logic for all pages */
(() => {
    "use strict";

    const DATA_URL = "../data/products.json";
    const IMAGE_FOLDER = "../imags/";
    const CART_KEY = "mocha_house_cart";
    const ORDER_KEY = "mocha_house_last_order";
    const MAX_QUANTITY = 99;

    let products = [];

    /* ---------- Helpers ---------- */
    const $ = id => document.getElementById(id);
    const money = value => `${Number(value).toFixed(2)} EGP`;
    const findProduct = id => products.find(product => product.id === Number(id));
    const clampQuantity = value => Math.min(MAX_QUANTITY, Math.max(1, value));

    function escapeHTML(value) {
        const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
        return String(value ?? "").replace(/[&<>"']/g, char => map[char]);
    }

    function readStorage(key) {
        try {
            return JSON.parse(localStorage.getItem(key));
        } catch (error) {
            console.warn(`Could not read ${key}`, error);
            return null;
        }
    }

    function writeStorage(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.warn(`Could not save ${key}`, error);
            showToast("Your browser blocked saving data.");
            return false;
        }
    }

    function mediaHTML(product, tag = "div", attributes = "", className = "") {
        const source = IMAGE_FOLDER + encodeURIComponent(product.image);
        return `
            <${tag} class="media ${className}" data-label="${escapeHTML(product.name)}" ${attributes}>
                <img src="${source}" alt="${escapeHTML(product.name)}">
            </${tag}>`;
    }

    function emptyStateHTML(title, text, action = "") {
        return `<div class="empty-state"><h2>${title}</h2><p>${text}</p>${action}</div>`;
    }

    const menuLink = '<a class="btn" href="index.html#menu">Explore the menu</a>';

    function showToast(message) {
        let toast = document.querySelector(".toast");
        if (!toast) {
            toast = document.createElement("div");
            toast.className = "toast";
            toast.setAttribute("role", "status");
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.classList.add("show");
        clearTimeout(showToast.timer);
        showToast.timer = setTimeout(() => toast.classList.remove("show"), 2500);
    }

    /* ---------- Cart data ---------- */
    function getCart() {
        const cart = readStorage(CART_KEY);
        if (!Array.isArray(cart)) return [];

        return cart
            .filter(item => item && Number.isInteger(Number(item.id))
                && Number.isInteger(item.quantity) && item.quantity > 0)
            .map(item => ({ id: Number(item.id), quantity: clampQuantity(item.quantity) }));
    }

    function saveCart(cart) {
        const saved = writeStorage(CART_KEY, cart);
        updateCartCount();
        return saved;
    }

    function updateCartCount() {
        const counter = $("cart-count");
        if (counter) counter.textContent = getCart().reduce((sum, item) => sum + item.quantity, 0);
    }

    function addToCart(id, quantity = 1) {
        const product = findProduct(id);
        if (!product) return;

        const cart = getCart();
        const item = cart.find(entry => entry.id === product.id);
        if (item) item.quantity = clampQuantity(item.quantity + quantity);
        else cart.push({ id: product.id, quantity: clampQuantity(quantity) });

        if (saveCart(cart)) showToast(`${product.name} added to cart`);
    }

    function changeQuantity(id, change) {
        const cart = getCart();
        const item = cart.find(entry => entry.id === Number(id));
        if (!item) return;

        item.quantity = clampQuantity(item.quantity + change);
        saveCart(cart);
        renderCart();
    }

    function removeFromCart(id) {
        saveCart(getCart().filter(item => item.id !== Number(id)));
        renderCart();
        showToast("Item removed");
    }

    function getCartLines() {
        return getCart().flatMap(item => {
            const product = findProduct(item.id);
            return product
                ? [{ ...product, quantity: item.quantity, lineTotal: product.price * item.quantity }]
                : [];
        });
    }

    const sumLines = lines => lines.reduce((sum, line) => sum + line.lineTotal, 0);

    /* ---------- Home ---------- */
    function renderProducts() {
        const grid = $("products");
        if (!grid) return;

        const query = ($("search")?.value || "").trim().toLowerCase();
        const category = document.querySelector(".filter-btn.active")?.dataset.category || "All";

        const matches = products.filter(product =>
            (category === "All" || product.category === category) &&
            `${product.name} ${product.category} ${product.shortDescription}`.toLowerCase().includes(query)
        );

        if (!matches.length) {
            grid.innerHTML = emptyStateHTML("No drinks found", "Try another name or category.",
                '<button type="button" class="btn" data-action="reset-filters">Show all drinks</button>');
            return;
        }

        grid.innerHTML = matches.map(product => {
            const link = `href="product.html?id=${product.id}"`;
            return `
                <article class="product-card">
                    ${mediaHTML(product, "a", link)}
                    <div class="product-body">
                        <span class="product-category">${escapeHTML(product.category)}</span>
                        <h3><a ${link}>${escapeHTML(product.name)}</a></h3>
                        <p class="product-description">${escapeHTML(product.shortDescription)}</p>
                        <div class="product-footer">
                            <span class="price">${money(product.price)}</span>
                            <button type="button" class="btn btn-sm" data-action="add" data-id="${product.id}">Add to cart</button>
                        </div>
                    </div>
                </article>`;
        }).join("");
    }

    function selectCategory(button) {
        document.querySelectorAll(".filter-btn").forEach(item => {
            item.classList.toggle("active", item === button);
            item.setAttribute("aria-pressed", String(item === button));
        });
        renderProducts();
    }

    /* ---------- Product details ---------- */
    function renderProductDetails() {
        const container = $("product-details");
        if (!container) return;

        const product = findProduct(new URLSearchParams(location.search).get("id"));
        if (!product) {
            container.style.display = "block";
            container.innerHTML = emptyStateHTML("Drink not found", "Choose a drink from the menu.", menuLink);
            return;
        }

        document.title = `${product.name} | MOCHA HOUSE`;
        container.innerHTML = `
            ${mediaHTML(product)}
            <div class="detail-info">
                <span class="product-category">${escapeHTML(product.category)}</span>
                <h1>${escapeHTML(product.name)}</h1>
                <p>${escapeHTML(product.description)}</p>
                <span class="price">${money(product.price)}</span>
                <div class="detail-actions">
                    <div class="quantity-control">
                        <button type="button" data-action="detail-minus" aria-label="Decrease quantity" disabled>−</button>
                        <span id="detail-quantity">1</span>
                        <button type="button" data-action="detail-plus" aria-label="Increase quantity">+</button>
                    </div>
                    <button type="button" class="btn" data-action="add-detail" data-id="${product.id}">Add to cart</button>
                </div>
                <h2>Ingredients</h2>
                <ul class="ingredients">
                    ${(product.ingredients || []).map(name => `<li>${escapeHTML(name)}</li>`).join("")}
                </ul>
            </div>`;
    }

    function changeDetailQuantity(change) {
        const output = $("detail-quantity");
        const quantity = clampQuantity(Number(output.textContent) + change);
        output.textContent = quantity;
        document.querySelector('[data-action="detail-minus"]').disabled = quantity === 1;
        document.querySelector('[data-action="detail-plus"]').disabled = quantity === MAX_QUANTITY;
    }

    /* ---------- Cart page ---------- */
    function renderCart() {
        const container = $("cart-items");
        const summary = $("cart-summary");
        if (!container || !summary) return;

        const lines = getCartLines();
        summary.hidden = !lines.length;
        container.style.gridColumn = lines.length ? "" : "1 / -1";

        if (!lines.length) {
            container.innerHTML = emptyStateHTML("Your cart is empty", "Add your favorite drinks to see them here.", menuLink);
            return;
        }

        container.innerHTML = lines.map(line => `
            <article class="cart-item">
                ${mediaHTML(line, "a", `href="product.html?id=${line.id}"`)}
                <div class="cart-item-info">
                    <h3>${escapeHTML(line.name)}</h3>
                    <p>${money(line.price)} each</p>
                    <div class="quantity-control">
                        <button type="button" data-action="minus" data-id="${line.id}" aria-label="Decrease quantity" ${line.quantity === 1 ? "disabled" : ""}>−</button>
                        <span>${line.quantity}</span>
                        <button type="button" data-action="plus" data-id="${line.id}" aria-label="Increase quantity" ${line.quantity === MAX_QUANTITY ? "disabled" : ""}>+</button>
                    </div>
                </div>
                <div class="cart-item-actions">
                    <span class="price">${money(line.lineTotal)}</span>
                    <button type="button" class="remove-button" data-action="remove" data-id="${line.id}">Remove</button>
                </div>
            </article>`).join("");

        const total = money(sumLines(lines));
        summary.innerHTML = `
            <h2>Order summary</h2>
            <div class="summary-line"><span>Subtotal</span><strong>${total}</strong></div>
            <div class="summary-line"><span>Delivery</span><strong>Not included</strong></div>
            <div class="summary-total"><span>Total</span><span>${total}</span></div>
            <a class="btn btn-block" href="checkout.html">Proceed to checkout</a>
            <a class="btn btn-outline btn-block" href="index.html#menu">Continue shopping</a>`;
    }

    /* ---------- Forms ---------- */
    function normalizePhone(value) {
        return value
            .replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit))
            .replace(/[\s-]/g, "")
            .replace(/^(\+20|0020)/, "0");
    }

    function validateFields(rules) {
        let firstInvalid = null;

        Object.entries(rules).forEach(([id, rule]) => {
            const field = $(id);
            const message = rule(field.value.trim());
            field.classList.toggle("is-invalid", Boolean(message));
            field.setAttribute("aria-invalid", String(Boolean(message)));
            $(`${id}-error`).textContent = message;
            if (message && !firstInvalid) firstInvalid = field;
        });

        firstInvalid?.focus();
        return !firstInvalid;
    }

    const minLength = (length, message) => value => value.length >= length ? "" : message;

    /* ---------- Checkout ---------- */
    function renderCheckout() {
        const summary = $("checkout-summary");
        if (!summary) return;

        const lines = getCartLines();
        const submit = document.querySelector('#checkout-form [type="submit"]');
        if (submit) submit.disabled = !lines.length;

        if (!lines.length) {
            summary.innerHTML = `<h2>Your order</h2><p>Your cart is empty.</p>${menuLink}`;
            return;
        }

        summary.innerHTML = `
            <h2>Your order</h2>
            ${lines.map(line => `
                <div class="summary-line">
                    <span>${escapeHTML(line.name)} × ${line.quantity}</span>
                    <strong>${money(line.lineTotal)}</strong>
                </div>`).join("")}
            <div class="summary-total"><span>Total</span><span>${money(sumLines(lines))}</span></div>`;
    }

    function handleCheckout(event) {
        event.preventDefault();

        const lines = getCartLines();
        if (!lines.length) {
            showToast("Add a drink to your cart first");
            return;
        }

        const valid = validateFields({
            fullName: minLength(3, "Enter your full name (at least 3 characters)."),
            phone: value => /^01[0125]\d{8}$/.test(normalizePhone(value))
                ? "" : "Enter an 11-digit Egyptian mobile number, e.g. 01012345678.",
            governorate: value => value ? "" : "Choose your governorate.",
            city: minLength(2, "Enter your city or district."),
            address: minLength(8, "Enter your full address (street and building).")
        });
        if (!valid) return;

        const value = id => $(id).value.trim();
        const now = new Date();
        const order = {
            number: `MH-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${String(now.getTime()).slice(-5)}`,
            date: now.toISOString(),
            customer: {
                name: value("fullName"),
                phone: normalizePhone(value("phone")),
                governorate: value("governorate"),
                city: value("city"),
                address: value("address"),
                notes: value("notes")
            },
            items: lines.map(({ id, name, price, quantity }) => ({ id, name, price, quantity })),
            total: sumLines(lines)
        };

        if (!writeStorage(ORDER_KEY, order)) return;
        saveCart([]);
        location.assign("invoice.html");
    }

    /* ---------- Invoice ---------- */
    function renderInvoice() {
        const container = $("invoice-content");
        if (!container) return;

        const order = readStorage(ORDER_KEY);
        if (!order?.number || !order.customer || !Array.isArray(order.items)) {
            container.innerHTML = emptyStateHTML("No invoice yet", "Complete an order to see its invoice.", menuLink);
            if ($("print-invoice")) $("print-invoice").hidden = true;
            return;
        }

        const { customer } = order;
        const date = new Date(order.date).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
        document.title = `Invoice ${order.number} | MOCHA HOUSE`;

        container.innerHTML = `
            <div class="invoice-header">
                <div><h2>MOCHA HOUSE</h2><p>Order invoice</p></div>
                <div class="invoice-meta">
                    <p><strong>${escapeHTML(order.number)}</strong></p>
                    <p>${escapeHTML(date)}</p>
                </div>
            </div>
            <div class="invoice-customer">
                <h2>Customer information</h2>
                <p><strong>Name:</strong> ${escapeHTML(customer.name)}</p>
                <p><strong>Phone:</strong> ${escapeHTML(customer.phone)}</p>
                <p><strong>Address:</strong> ${escapeHTML(customer.address)}, ${escapeHTML(customer.city)}, ${escapeHTML(customer.governorate)}</p>
                <p><strong>Notes:</strong> ${escapeHTML(customer.notes || "None")}</p>
            </div>
            <div class="table-wrap">
                <table class="invoice-table">
                    <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Subtotal</th></tr></thead>
                    <tbody>
                        ${order.items.map(item => `
                            <tr>
                                <td>${escapeHTML(item.name)}</td>
                                <td>${Number(item.quantity)}</td>
                                <td>${money(item.price)}</td>
                                <td>${money(item.price * item.quantity)}</td>
                            </tr>`).join("")}
                    </tbody>
                </table>
            </div>
            <p class="invoice-total">Total: ${money(order.total)}</p>
            <p>Thank you for choosing MOCHA HOUSE.</p>`;
    }

    /* ---------- Contact ---------- */
    function handleContact(event) {
        event.preventDefault();
        const status = $("contact-status");
        status.textContent = "";

        const valid = validateFields({
            "contact-name": minLength(2, "Enter your name."),
            "contact-email": value => /^\S+@\S+\.\S+$/.test(value) ? "" : "Enter a valid email address.",
            "contact-subject": minLength(3, "Enter a subject."),
            "contact-message": minLength(10, "Write at least 10 characters.")
        });
        if (!valid) return;

        event.target.reset();
        status.textContent = "Form checked. This demo does not send messages; please email or call us.";
    }

    /* ---------- Events ---------- */
    function handleClick(event) {
        const filter = event.target.closest(".filter-btn");
        if (filter) return selectCategory(filter);

        if (event.target.closest("#nav-toggle")) {
            const open = $("main-nav").classList.toggle("open");
            $("nav-toggle").setAttribute("aria-expanded", String(open));
            return;
        }

        if (event.target.closest("#print-invoice")) return window.print();

        const button = event.target.closest("[data-action]");
        if (!button) {
            if (event.target.closest("#main-nav a")) $("main-nav").classList.remove("open");
            return;
        }

        const { action, id } = button.dataset;
        const actions = {
            "add": () => addToCart(id),
            "add-detail": () => addToCart(id, Number($("detail-quantity").textContent)),
            "detail-minus": () => changeDetailQuantity(-1),
            "detail-plus": () => changeDetailQuantity(1),
            "minus": () => changeQuantity(id, -1),
            "plus": () => changeQuantity(id, 1),
            "remove": () => removeFromCart(id),
            "reset-filters": () => {
                $("search").value = "";
                selectCategory(document.querySelector('.filter-btn[data-category="All"]'));
            }
        };
        actions[action]?.();
    }

    async function loadProducts() {
        const targets = ["products", "product-details", "cart-items", "checkout-summary"]
            .map($).filter(Boolean);
        if (!targets.length) return;

        try {
            const response = await fetch(DATA_URL);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            products = await response.json();
        } catch (error) {
            console.error("Could not load products", error);
            targets.forEach(target => {
                target.innerHTML = emptyStateHTML("Menu unavailable",
                    "Open the project with Live Server and check data/products.json.");
            });
            return;
        }

        renderProducts();
        renderProductDetails();
        renderCart();
        renderCheckout();
    }

    /* Image errors do not bubble, so listen in the capture phase */
    document.addEventListener("error", event => {
        if (event.target.tagName === "IMG") event.target.closest(".media")?.classList.add("no-image");
    }, true);

    document.addEventListener("DOMContentLoaded", () => {
        document.addEventListener("click", handleClick);
        $("search")?.addEventListener("input", renderProducts);
        $("checkout-form")?.addEventListener("submit", handleCheckout);
        $("contact-form")?.addEventListener("submit", handleContact);

        updateCartCount();
        renderInvoice();
        loadProducts();
    });

    /* Keep the cart correct after using Back or editing it in another tab */
    function refreshCart() {
        updateCartCount();
        if (products.length) {
            renderCart();
            renderCheckout();
        }
    }
    window.addEventListener("storage", refreshCart);
    window.addEventListener("pageshow", refreshCart);
})();