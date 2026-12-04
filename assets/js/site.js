/* Along These Lines: navigation, cart (kept in this browser's localStorage),
   product page edition picker and gallery, and the cart page's order request. */
(function () {
  "use strict";

  var CFG = window.ATL_CONFIG || {};
  var PRODUCTS = (window.ATL_CATALOG || {}).products || {};
  var ROOT = document.documentElement.getAttribute("data-root") || "";
  var KEY = "atl-cart-v1";

  // ------------------------------------------------------------ helpers
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }

  function money(n) {
    var whole = Math.round(n * 100) % 100 === 0;
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency", currency: CFG.currency || "USD",
        minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2
      }).format(n);
    } catch (e) {
      return "$" + (whole ? n.toFixed(0) : n.toFixed(2));
    }
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function productName(p) { return p.design + ": " + p.edition; }

  // ------------------------------------------------------------ cart store
  var memoryCart = [];

  function readCart() {
    var raw;
    try { raw = JSON.parse(window.localStorage.getItem(KEY) || "[]"); }
    catch (e) { raw = memoryCart; }
    if (!Array.isArray(raw)) raw = [];
    return raw.filter(function (l) {
      return l && PRODUCTS[l.sku] && l.qty > 0;
    }).map(function (l) {
      return { sku: l.sku, qty: Math.min(99, Math.max(1, Math.floor(l.qty))) };
    });
  }

  function writeCart(lines) {
    memoryCart = lines;
    try { window.localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) { /* private mode */ }
    updateBadges();
    document.dispatchEvent(new CustomEvent("atl:cart"));
  }

  function addToCart(sku, qty) {
    var lines = readCart();
    var line = lines.filter(function (l) { return l.sku === sku; })[0];
    if (line) line.qty = Math.min(99, line.qty + qty);
    else lines.push({ sku: sku, qty: qty });
    writeCart(lines);
  }

  function setQty(sku, qty) {
    var lines = readCart().map(function (l) {
      if (l.sku === sku) l.qty = Math.min(99, Math.max(1, qty));
      return l;
    });
    writeCart(lines);
  }

  function removeLine(sku) {
    writeCart(readCart().filter(function (l) { return l.sku !== sku; }));
  }

  function cartCount() {
    return readCart().reduce(function (n, l) { return n + l.qty; }, 0);
  }

  function updateBadges() {
    var n = cartCount();
    $$("[data-cart-count]").forEach(function (el) {
      el.textContent = n;
      el.setAttribute("data-count", n);
    });
    $$("[data-cart-label]").forEach(function (el) {
      el.setAttribute("aria-label", "Cart, " + n + (n === 1 ? " item" : " items"));
    });
  }

  // ------------------------------------------------------------ toast
  var toastTimer;
  function toast(html) {
    var t = $(".toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "toast";
      t.setAttribute("role", "status");
      t.setAttribute("aria-live", "polite");
      document.body.appendChild(t);
    }
    t.innerHTML = html;
    // next frame so the transition runs
    requestAnimationFrame(function () { t.classList.add("is-shown"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("is-shown"); }, 4200);
  }

  // ------------------------------------------------------------ shared bits
  function initNav() {
    var btn = $(".nav-toggle");
    var nav = $("#site-nav");
    if (!btn || !nav) return;
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        btn.setAttribute("aria-expanded", "false");
        btn.focus();
      }
    });
  }

  function fillPrices() {
    $$("[data-price]").forEach(function (el) {
      var p = PRODUCTS[el.getAttribute("data-price")];
      if (p) el.textContent = money(p.price);
    });
  }

  function fillEmail() {
    var email = CFG.orderEmail || "";
    $$("[data-order-email]").forEach(function (el) {
      if (!email) { el.hidden = true; return; }
      if (el.tagName === "A") el.href = "mailto:" + email;
      if (!el.textContent.trim()) el.textContent = email;
    });
  }

  function initQuickAdd() {
    $$("[data-add]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var sku = btn.getAttribute("data-add");
        if (!PRODUCTS[sku]) return;
        addToCart(sku, 1);
        toast("Added " + esc(PRODUCTS[sku].edition) + ' <a href="' + ROOT + 'cart.html">View cart</a>');
      });
    });
  }

  function initTabs() {
    $$("[role='tablist']").forEach(function (list) {
      var tabs = $$("[role='tab']", list);
      function select(tab, focus) {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute("aria-selected", on ? "true" : "false");
          t.tabIndex = on ? 0 : -1;
          var panel = document.getElementById(t.getAttribute("aria-controls"));
          if (panel) panel.hidden = !on;
        });
        if (focus) tab.focus();
      }
      tabs.forEach(function (tab, i) {
        tab.addEventListener("click", function () { select(tab); });
        tab.addEventListener("keydown", function (e) {
          var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
          if (j === null) return;
          e.preventDefault();
          select(tabs[(j + tabs.length) % tabs.length], true);
        });
      });
    });
  }

  // ------------------------------------------------------------ product page
  function initGallery() {
    var main = $(".gallery-main");
    if (!main) return null;
    var img = $("img", main);
    var cap = $("figcaption", main);
    var buttons = $$(".thumbs button");

    function show(btn) {
      buttons.forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
      img.src = btn.getAttribute("data-src");
      img.alt = btn.getAttribute("data-alt") || "";
      if (cap) cap.textContent = btn.getAttribute("data-caption") || "";
      main.classList.toggle("is-dark", btn.classList.contains("is-dark"));
      main.classList.toggle("is-sheet", btn.classList.contains("is-sheet"));
      // the 3D model (viewer3d.js), drawn over the photo once it has loaded
      main.classList.toggle("is-3d", btn.hasAttribute("data-viewer"));
      main.dispatchEvent(new CustomEvent("atl:gallery"));
    }
    buttons.forEach(function (b) { b.addEventListener("click", function () { show(b); }); });
    return {
      showEdition: function (sku) {
        var b = buttons.filter(function (x) { return x.getAttribute("data-edition") === sku; })[0];
        if (b) show(b);
      }
    };
  }

  function initBuyBox() {
    var form = $("#buy");
    if (!form) return;
    var gallery = initGallery();
    var qtyInput = $("input[name='qty']", form);
    var addBtn = $("[data-add-selected]", form);

    function selected() {
      var r = $("input[name='edition']:checked", form);
      return r ? r.value : null;
    }
    function qty() {
      var n = parseInt(qtyInput.value, 10);
      return isNaN(n) ? 1 : Math.min(99, Math.max(1, n));
    }
    function refresh(fromUser) {
      var sku = selected();
      var p = PRODUCTS[sku];
      if (!p) return;
      $$("[data-edition-panel]").forEach(function (el) {
        el.hidden = el.getAttribute("data-edition-panel") !== sku;
      });
      $$("[data-selected-price]").forEach(function (el) { el.textContent = money(p.price * qty()); });
      if (gallery && fromUser) gallery.showEdition(sku);
      if (fromUser && window.history && history.replaceState) {
        var u = new URL(window.location.href);
        u.searchParams.set("edition", sku);
        history.replaceState(null, "", u);
      }
    }

    // ?edition=sku in the address picks the edition
    var want = new URLSearchParams(window.location.search).get("edition");
    var radio = want && $("input[name='edition'][value='" + want.replace(/[^a-z0-9-]/gi, "") + "']", form);
    if (radio) {
      radio.checked = true;
      if (gallery) gallery.showEdition(want);
    }

    $$("input[name='edition']", form).forEach(function (r) {
      r.addEventListener("change", function () { refresh(true); });
    });
    $$("[data-qty-step]", form).forEach(function (b) {
      b.addEventListener("click", function () {
        qtyInput.value = Math.min(99, Math.max(1, qty() + parseInt(b.getAttribute("data-qty-step"), 10)));
        refresh(false);
      });
    });
    qtyInput.addEventListener("input", function () { refresh(false); });
    qtyInput.addEventListener("blur", function () { qtyInput.value = qty(); refresh(false); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var sku = selected();
      if (!PRODUCTS[sku]) return;
      addToCart(sku, qty());
      toast("Added " + qty() + " × " + esc(PRODUCTS[sku].edition) +
        ' <a href="' + ROOT + 'cart.html">View cart</a>');
    });
    if (addBtn) addBtn.disabled = false;
    refresh(false);
  }

  // ------------------------------------------------------------ cart page
  function initCartPage() {
    var root = $("#cart-root");
    if (!root) return;
    var list = $("#cart-lines");
    var empty = $("#cart-empty");
    var filled = $("#cart-filled");
    var form = $("#order-form");
    var shipFields = $("#ship-fields");

    function render() {
      var lines = readCart();
      empty.hidden = lines.length > 0;
      filled.hidden = lines.length === 0;
      if (!lines.length) return;
      var subtotal = 0;
      var physical = false;
      list.innerHTML = lines.map(function (l) {
        var p = PRODUCTS[l.sku];
        var total = p.price * l.qty;
        subtotal += total;
        physical = physical || p.physical;
        return '<li class="cart-line" data-sku="' + esc(l.sku) + '">' +
          '<a class="thumb' + (p.imageDark ? " is-dark" : "") + '" href="' + ROOT + esc(p.url) + '" tabindex="-1" aria-hidden="true">' +
          '<img src="' + ROOT + esc(p.image) + '" alt="" loading="lazy"></a>' +
          "<div><h3><a href=\"" + ROOT + esc(p.url) + '">' + esc(p.edition) + "</a></h3>" +
          '<p class="meta">' + esc(p.design) + " · " + esc(p.scale) + " · " +
          (p.physical ? "ships from Port Townsend" : "sent by email") + " · " + money(p.price) + " each</p>" +
          '<div class="controls"><div class="qty" role="group" aria-label="Quantity of ' + esc(productName(p)) + '">' +
          '<button type="button" data-step="-1" aria-label="One fewer">−</button>' +
          '<input type="number" inputmode="numeric" min="1" max="99" value="' + l.qty + '" aria-label="Quantity">' +
          '<button type="button" data-step="1" aria-label="One more">+</button></div>' +
          '<button type="button" class="remove">Remove</button></div></div>' +
          '<div class="line-total">' + money(total) + "</div></li>";
      }).join("");
      $("#cart-subtotal").textContent = money(subtotal);
      $("#cart-total").textContent = money(subtotal);
      $("#ship-row").hidden = !physical;
      shipFields.hidden = !physical;
      $$("input, textarea", shipFields).forEach(function (el) {
        if (el.hasAttribute("data-required")) el.required = physical;
      });
    }

    list.addEventListener("click", function (e) {
      var li = e.target.closest(".cart-line");
      if (!li) return;
      var sku = li.getAttribute("data-sku");
      var line = readCart().filter(function (l) { return l.sku === sku; })[0];
      if (!line) return;
      if (e.target.closest(".remove")) {
        removeLine(sku);
        toast("Removed " + esc(PRODUCTS[sku].edition));
      } else if (e.target.closest("[data-step]")) {
        var step = parseInt(e.target.closest("[data-step]").getAttribute("data-step"), 10);
        if (line.qty + step < 1) removeLine(sku);
        else setQty(sku, line.qty + step);
      }
    });
    list.addEventListener("change", function (e) {
      if (e.target.matches("input[type='number']")) {
        var li = e.target.closest(".cart-line");
        var n = parseInt(e.target.value, 10);
        setQty(li.getAttribute("data-sku"), isNaN(n) ? 1 : n);
      }
    });
    document.addEventListener("atl:cart", render);
    window.addEventListener("storage", function (e) { if (e.key === KEY) { updateBadges(); render(); } });

    $$("[data-shipping-note]").forEach(function (el) { el.textContent = CFG.shippingNote || ""; });

    function orderText(data) {
      var lines = readCart();
      var subtotal = 0;
      var out = ["Order request: " + (CFG.shopName || "Along These Lines"), ""];
      lines.forEach(function (l) {
        var p = PRODUCTS[l.sku];
        subtotal += p.price * l.qty;
        out.push(l.qty + " x " + productName(p) + " (" + l.sku + ") @ " + money(p.price) +
          " = " + money(p.price * l.qty));
      });
      out.push("", "Subtotal: " + money(subtotal));
      if (lines.some(function (l) { return PRODUCTS[l.sku].physical; })) {
        out.push("Shipping: please quote");
      }
      out.push("", "Name: " + data.name, "Email: " + data.email);
      if (!shipFields.hidden) {
        out.push("Ship to:", data.address, data.city + ", " + data.region + " " + data.postcode, data.country);
      }
      if (data.notes) out.push("", "Notes: " + data.notes);
      return out.join("\n");
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var data = {};
      $$("input, textarea", form).forEach(function (el) { data[el.name] = el.value.trim(); });
      var text = orderText(data);
      var to = CFG.orderEmail || "";
      var href = "mailto:" + encodeURIComponent(to).replace(/%40/g, "@") +
        "?subject=" + encodeURIComponent("Order request from " + data.name) +
        "&body=" + encodeURIComponent(text);
      $("#order-text").value = text;
      $("#order-sent").classList.add("is-shown");
      if (typeof CFG.submitOrder === "function") CFG.submitOrder(text, data, readCart());
      else window.location.href = href;
    });

    var copyBtn = $("#copy-order");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var ta = $("#order-text");
        var done = function () { copyBtn.textContent = "Copied"; };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); });
        } else { ta.select(); try { document.execCommand("copy"); done(); } catch (err) { /* leave selected */ } }
      });
    }

    render();
  }

  // ------------------------------------------------------------ go
  function init() {
    initNav();
    updateBadges();
    fillPrices();
    fillEmail();
    initQuickAdd();
    initTabs();
    initBuyBox();
    initCartPage();
    $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
