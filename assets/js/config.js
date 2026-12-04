/* Shop settings. Edit these before the site goes live. */
window.ATL_CONFIG = {
  // Order requests from the cart are emailed here (the customer's own email app
  // opens with the order filled in).
  orderEmail: "kris@alongtheselines.org",

  // Shown in the cart under the order total.
  shippingNote: "Shipping is quoted by email before you pay.",

  currency: "USD"

  // Optional: send orders somewhere other than the customer's email app (a form service,
  // your own endpoint...). Called with the order as plain text, the form fields, and the
  // cart lines [{sku, qty}]. Leave it out to use email.
  // submitOrder: function (text, fields, lines) { ... }
};
