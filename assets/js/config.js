/* Shop settings. Edit these before the site goes live. */
window.ATL_CONFIG = {
  // Order requests from the cart page are emailed here (the customer's own email app
  // opens with the order filled in). TODO: replace with the shop's real address.
  orderEmail: "orders@example.com",

  // Shown on the cart page next to the order total.
  shippingNote: "Shipping for the plywood kit is quoted by email before you pay. " +
    "Digital editions are sent by email.",

  currency: "USD"

  // Optional: send orders somewhere other than the customer's email app (a form service,
  // your own endpoint...). Called with the order as plain text, the form fields, and the
  // cart lines [{sku, qty}]. Leave it out to use email.
  // submitOrder: function (text, fields, lines) { ... }
};
