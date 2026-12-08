/* Along These Lines: navigation, the cart (kept in this browser's localStorage and
   shown in a panel that slides in from the right on every page), the boat pages'
   gallery and buy box, and the order request the cart sends by email. */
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
    // anything no longer in the catalog (the old cut-file editions) drops out here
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
    writeCart(readCart().map(function (l) {
      if (l.sku === sku) l.qty = Math.min(99, Math.max(1, qty));
      return l;
    }));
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
    $$("[data-cart-open]").forEach(function (el) {
      if (el.classList.contains("cart-link")) {
        el.setAttribute("aria-label", "Cart, " + n + (n === 1 ? " kit" : " kits"));
      }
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
    requestAnimationFrame(function () { t.classList.add("is-shown"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("is-shown"); }, 4200);
  }

  function added(sku, qty) {
    addToCart(sku, qty);
    toast("Added " + (qty > 1 ? qty + " × " : "") + esc(PRODUCTS[sku].design) +
      ' <button type="button" data-cart-open>View cart</button>');
  }

  // ------------------------------------------------------------ shared bits
  function initNav() {
    var btn = $(".nav-toggle");
    var nav = $("#site-nav");
    if (!btn || !nav) return;
    function close() {
      nav.classList.remove("is-open");
      btn.setAttribute("aria-expanded", "false");
    }
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) { if (e.target.closest("a, button")) close(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { close(); btn.focus(); }
    });
  }

  // The light/dark switch. With nothing stored the site follows the browser's
  // setting; a pick is kept in localStorage ("atl-theme", read early by each
  // page's <head> so there's no flash), and picking the browser's own scheme
  // again forgets it, so the site goes back to following the browser.
  function initTheme() {
    var KEY = "atl-theme";
    var root = document.documentElement;
    var btn = $("[data-theme-toggle]");
    var dark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    var metas = $$('meta[name="theme-color"]');
    var colour = {};
    metas.forEach(function (m) {
      m.setAttribute("data-auto", m.content);
      colour[/dark/.test(m.media) ? "dark" : "light"] = m.content;
    });

    function picked() {
      var t = root.getAttribute("data-theme");
      return t === "light" || t === "dark" ? t : null;
    }
    function system() { return dark && dark.matches ? "dark" : "light"; }
    function show() {
      var t = picked();
      metas.forEach(function (m) { m.content = t && colour[t] ? colour[t] : m.getAttribute("data-auto"); });
      if (btn) btn.setAttribute("aria-pressed", (t || system()) === "dark" ? "true" : "false");
    }
    function set(t) {
      if (t === system()) t = null;
      if (t) root.setAttribute("data-theme", t);
      else root.removeAttribute("data-theme");
      try { t ? window.localStorage.setItem(KEY, t) : window.localStorage.removeItem(KEY); } catch (e) { /* private mode */ }
      show();
    }

    if (btn) btn.addEventListener("click", function () {
      set((picked() || system()) === "dark" ? "light" : "dark");
    });
    if (dark) {
      if (dark.addEventListener) dark.addEventListener("change", show);
      else if (dark.addListener) dark.addListener(show);
    }
    window.addEventListener("storage", function (e) {   // another tab flipped it
      if (e.key !== KEY) return;
      if (e.newValue === "light" || e.newValue === "dark") root.setAttribute("data-theme", e.newValue);
      else root.removeAttribute("data-theme");
      show();
    });
    show();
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
        if (PRODUCTS[sku]) added(sku, 1);
      });
    });
  }

  // ------------------------------------------------------------ boat page
  function initGallery() {
    var main = $(".gallery-main");
    if (!main) return;
    var img = $("img", main);
    var cap = $("figcaption", main);
    var buttons = $$(".thumbs button");
    var video = null;   // made the first time a film thumbnail is picked

    function showVideo(btn) {
      var src = btn.getAttribute("data-video");
      if (!src) {
        if (video) { video.pause(); video.hidden = true; }
        main.classList.remove("is-video");
        return;
      }
      if (!video) {
        video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.preload = "none";
        main.appendChild(video);
      }
      if (video.getAttribute("src") !== src) {
        video.poster = btn.getAttribute("data-src");
        video.src = src;
      }
      video.setAttribute("aria-label", btn.getAttribute("data-alt") || "");
      video.hidden = false;
      main.classList.add("is-video");
      var playing = video.play();
      if (playing && playing.catch) playing.catch(function () {});   // blocked: the controls are there
    }

    function show(btn) {
      buttons.forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
      img.src = btn.getAttribute("data-src");
      img.alt = btn.getAttribute("data-alt") || "";
      if (cap) cap.textContent = btn.getAttribute("data-caption") || "";
      main.classList.toggle("is-sheet", btn.classList.contains("is-sheet"));
      showVideo(btn);
      // the 3D model (viewer3d.js), drawn over the photo once it has loaded
      main.classList.toggle("is-3d", btn.hasAttribute("data-viewer"));
      main.dispatchEvent(new CustomEvent("atl:gallery"));
    }
    buttons.forEach(function (b) { b.addEventListener("click", function () { show(b); }); });
    // kits/.../index.html#film (linked from the home page's teaser) opens on the film
    if (location.hash === "#film") {
      var film = buttons.filter(function (b) { return b.hasAttribute("data-video"); })[0];
      if (film) show(film);
    }
  }

  // ------------------------------------------------------------ home page teaser film
  // Muted and looping. It loads nothing until it's nearly on screen, plays while it's in
  // view, and pauses when it leaves. With reduced motion it waits for a press of Play.
  function initTeaser() {
    var video = $("[data-teaser]");
    if (!video) return;
    var toggle = $("[data-teaser-toggle]");
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var userPaused = still;
    var inView = false;

    function label() {
      if (!toggle) return;
      toggle.textContent = video.paused ? "Play" : "Pause";
      toggle.setAttribute("aria-pressed", video.paused ? "true" : "false");
    }
    function play() {
      var p = video.play();
      if (p && p.catch) p.catch(function () { video.controls = true; });   // blocked: let them press play
    }
    video.addEventListener("play", label);
    video.addEventListener("pause", label);
    if (toggle) {
      toggle.hidden = false;
      label();
      toggle.addEventListener("click", function () {
        if (video.paused) { userPaused = false; play(); }
        else { userPaused = true; video.pause(); }
      });
    }
    if (!("IntersectionObserver" in window)) {
      if (!userPaused) { video.preload = "auto"; play(); }
      return;
    }
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        inView = e.isIntersecting;
        if (inView && !userPaused) play();
        else if (!inView && !video.paused) video.pause();
      });
    }, { rootMargin: "200px 0px" }).observe(video);
  }

  function initBuyBox() {
    var form = $("#buy");
    if (!form) return;
    var sku = form.getAttribute("data-sku");
    var p = PRODUCTS[sku];
    if (!p) return;
    var qtyInput = $("input[name='qty']", form);

    function qty() {
      var n = parseInt(qtyInput.value, 10);
      return isNaN(n) ? 1 : Math.min(99, Math.max(1, n));
    }
    function refresh() {
      $$("[data-selected-price]", form).forEach(function (el) { el.textContent = money(p.price * qty()); });
    }
    $$("[data-qty-step]", form).forEach(function (b) {
      b.addEventListener("click", function () {
        qtyInput.value = Math.min(99, Math.max(1, qty() + parseInt(b.getAttribute("data-qty-step"), 10)));
        refresh();
      });
    });
    qtyInput.addEventListener("input", refresh);
    qtyInput.addEventListener("blur", function () { qtyInput.value = qty(); refresh(); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      added(sku, qty());
    });
    refresh();
  }

  // ------------------------------------------------------------ cart panel
  var ICON_CLOSE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.6"/></svg>';

  function field(id, name, label, attrs, textarea) {
    return '<div class="field"><label for="' + id + '">' + label + "</label>" +
      (textarea
        ? '<textarea id="' + id + '" name="' + name + '" ' + attrs + "></textarea>"
        : '<input id="' + id + '" name="' + name + '" ' + attrs + ">") +
      "</div>";
  }

  function drawerHTML() {
    return [
      '<div class="drawer-scrim" data-cart-close></div>',
      '<section class="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="cart-h" tabindex="-1">',
      '<header class="drawer-head"><h2 id="cart-h">Your order</h2>',
      '<button type="button" class="drawer-close" data-cart-close aria-label="Close the cart">' + ICON_CLOSE + "</button></header>",
      '<div class="drawer-body">',

      '<div class="empty" id="cart-empty">',
      "<p>Nothing on the bench yet.</p>",
      '<ul class="cart-picks">',
      Object.keys(PRODUCTS).map(function (sku) {
        var p = PRODUCTS[sku];
        return '<li><a href="' + ROOT + esc(p.url) + '"><img src="' + ROOT + esc(p.image) + '" alt="">' +
          "<span><strong>" + esc(p.design) + "</strong>" + esc(p.scale) + " · " + money(p.price) + "</span></a></li>";
      }).join(""),
      "</ul></div>",

      '<div id="cart-filled" hidden>',
      '<ul class="cart-lines" id="cart-lines"></ul>',
      '<div class="summary-rows">',
      '<div class="row"><span>Kits</span><span id="cart-subtotal">$0</span></div>',
      '<div class="row"><span>Shipping</span><span class="muted">Quoted by email</span></div>',
      '<div class="row total"><span>Total before shipping</span><span id="cart-total">$0</span></div>',
      '<p class="small muted">' + esc(CFG.shippingNote || "") + "</p>",
      "</div>",

      '<form id="order-form" class="form-grid">',
      '<h3>Send your order</h3>',
      '<p class="small muted" style="margin:0">We\'ll reply to confirm it, with the shipping cost and a link to pay.</p>',
      field("f-name", "name", "Name", 'autocomplete="name" required'),
      field("f-email", "email", "Email", 'type="email" autocomplete="email" required'),
      field("f-address", "address", "Street address", 'autocomplete="street-address" rows="2" required', true),
      field("f-city", "city", "City", 'autocomplete="address-level2" required'),
      '<div class="form-grid form-grid--2">',
      field("f-region", "region", "State", 'autocomplete="address-level1" required'),
      field("f-postcode", "postcode", "ZIP code", 'autocomplete="postal-code" required'),
      "</div>",
      field("f-country", "country", "Country", 'autocomplete="country-name" value="United States" required'),
      field("f-notes", "notes", 'Notes <span class="hint">(optional)</span>', 'rows="2"', true),
      '<button class="btn btn--primary btn--block" type="submit">Email my order</button>',
      '<p class="small muted" style="margin:0">This opens your email app with the order filled in, addressed to ' +
        '<a data-order-email href="#"></a>. Nothing is charged until you pay the link we send back.</p>',
      "</form>",

      '<div class="order-sent notice" id="order-sent" role="status">',
      '<p style="margin:0 0 8px"><strong>Your email app should have opened.</strong> If it didn\'t, copy the order below and email it to <a data-order-email href="#"></a>.</p>',
      '<label class="visually-hidden" for="order-text">Order details</label>',
      '<textarea id="order-text" rows="8" readonly></textarea>',
      '<button class="btn btn--ghost mt-1" type="button" id="copy-order">Copy order</button>',
      "</div>",
      "</div>",

      "</div></section>"
    ].join("");
  }

  function initCart() {
    var drawer = document.createElement("div");
    drawer.className = "drawer";
    drawer.id = "cart";
    drawer.hidden = true;
    drawer.innerHTML = drawerHTML();
    document.body.appendChild(drawer);

    var panel = $(".drawer-panel", drawer);
    var list = $("#cart-lines", drawer);
    var form = $("#order-form", drawer);
    var lastFocus = null;

    function render() {
      var lines = readCart();
      $("#cart-empty", drawer).hidden = lines.length > 0;
      $("#cart-filled", drawer).hidden = lines.length === 0;
      if (!lines.length) return;
      var subtotal = 0;
      list.innerHTML = lines.map(function (l) {
        var p = PRODUCTS[l.sku];
        var total = p.price * l.qty;
        subtotal += total;
        return '<li class="cart-line" data-sku="' + esc(l.sku) + '">' +
          '<a class="thumb" href="' + ROOT + esc(p.url) + '" tabindex="-1" aria-hidden="true">' +
          '<img src="' + ROOT + esc(p.image) + '" alt=""></a>' +
          '<div><h3><a href="' + ROOT + esc(p.url) + '">' + esc(p.design) + "</a></h3>" +
          '<p class="meta">' + esc(p.edition) + " · " + esc(p.scale) + " · " + money(p.price) + " each</p>" +
          '<div class="controls"><div class="qty" role="group" aria-label="Quantity of ' + esc(productName(p)) + '">' +
          '<button type="button" data-step="-1" aria-label="One fewer">−</button>' +
          '<input type="number" inputmode="numeric" min="1" max="99" value="' + l.qty + '" aria-label="Quantity">' +
          '<button type="button" data-step="1" aria-label="One more">+</button></div>' +
          '<button type="button" class="remove">Remove</button></div></div>' +
          '<div class="line-total">' + money(total) + "</div></li>";
      }).join("");
      $("#cart-subtotal", drawer).textContent = money(subtotal);
      $("#cart-total", drawer).textContent = money(subtotal);
    }

    function open() {
      if (!drawer.hidden) return;
      lastFocus = document.activeElement;
      render();
      drawer.hidden = false;
      document.documentElement.classList.add("drawer-open");
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { drawer.classList.add("is-open"); });
      });
      panel.focus();
    }
    function close() {
      if (drawer.hidden) return;
      drawer.classList.remove("is-open");
      document.documentElement.classList.remove("drawer-open");
      setTimeout(function () { drawer.hidden = true; }, 260);
      if (window.location.hash === "#cart" && history.replaceState) {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    document.addEventListener("click", function (e) {
      var opener = e.target.closest("[data-cart-open]");
      if (opener) { e.preventDefault(); open(); return; }
      if (e.target.closest("[data-cart-close]")) close();
    });
    document.addEventListener("keydown", function (e) {
      if (drawer.hidden) return;
      if (e.key === "Escape") { close(); return; }
      if (e.key !== "Tab") return;
      // keep focus inside the panel while it's open
      var f = $$("a[href], button, input, textarea", panel).filter(function (el) {
        return !el.disabled && el.offsetParent !== null;
      });
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === panel)) {
        e.preventDefault(); f[f.length - 1].focus();
      } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
        e.preventDefault(); f[0].focus();
      }
    });

    list.addEventListener("click", function (e) {
      var li = e.target.closest(".cart-line");
      if (!li) return;
      var sku = li.getAttribute("data-sku");
      var line = readCart().filter(function (l) { return l.sku === sku; })[0];
      if (!line) return;
      if (e.target.closest(".remove")) {
        removeLine(sku);
        panel.focus();
      } else if (e.target.closest("[data-step]")) {
        var step = parseInt(e.target.closest("[data-step]").getAttribute("data-step"), 10);
        if (line.qty + step < 1) { removeLine(sku); panel.focus(); }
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
    document.addEventListener("atl:cart", function () { if (!drawer.hidden) render(); });
    window.addEventListener("storage", function (e) {
      if (e.key === KEY) { updateBadges(); if (!drawer.hidden) render(); }
    });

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
      out.push("", "Subtotal: " + money(subtotal), "Shipping: please quote");
      out.push("", "Name: " + data.name, "Email: " + data.email);
      out.push("Ship to:", data.address, data.city + ", " + data.region + " " + data.postcode, data.country);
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
      $("#order-text", drawer).value = text;
      $("#order-sent", drawer).classList.add("is-shown");
      if (typeof CFG.submitOrder === "function") CFG.submitOrder(text, data, readCart());
      else window.location.href = href;
    });

    var copyBtn = $("#copy-order", drawer);
    copyBtn.addEventListener("click", function () {
      var ta = $("#order-text", drawer);
      var done = function () { copyBtn.textContent = "Copied"; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); });
      } else { ta.select(); try { document.execCommand("copy"); done(); } catch (err) { /* leave selected */ } }
    });

    // an address ending in #cart (and the old cart.html) opens the panel
    if (window.location.hash === "#cart") open();
    window.addEventListener("hashchange", function () { if (window.location.hash === "#cart") open(); });
  }

  // ------------------------------------------------------------ go
  function init() {
    initTheme();
    initCart();
    initNav();
    updateBadges();
    fillPrices();
    fillEmail();
    initQuickAdd();
    initGallery();
    initTeaser();
    initBuyBox();
    $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
