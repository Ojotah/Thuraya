/* @ds-bundle: {"format":3,"namespace":"LimitlessVibesDesignSystem_a01bdc","components":[{"name":"QRTicket","sourcePath":"components/booking/QRTicket.jsx"},{"name":"Seat","sourcePath":"components/booking/Seat.jsx"},{"name":"SeatLegend","sourcePath":"components/booking/SeatLegend.jsx"},{"name":"EventCard","sourcePath":"components/cards/EventCard.jsx"},{"name":"StatCard","sourcePath":"components/cards/StatCard.jsx"},{"name":"TicketCard","sourcePath":"components/cards/TicketCard.jsx"},{"name":"Avatar","sourcePath":"components/core/Avatar.jsx"},{"name":"Badge","sourcePath":"components/core/Badge.jsx"},{"name":"Button","sourcePath":"components/core/Button.jsx"},{"name":"Chip","sourcePath":"components/core/Chip.jsx"},{"name":"Icon","sourcePath":"components/core/Icon.jsx"},{"name":"IconButton","sourcePath":"components/core/IconButton.jsx"},{"name":"Logo","sourcePath":"components/core/Logo.jsx"},{"name":"Modal","sourcePath":"components/feedback/Modal.jsx"},{"name":"Toast","sourcePath":"components/feedback/Toast.jsx"},{"name":"Input","sourcePath":"components/forms/Input.jsx"},{"name":"QuantityStepper","sourcePath":"components/forms/QuantityStepper.jsx"},{"name":"SearchBar","sourcePath":"components/forms/SearchBar.jsx"},{"name":"Select","sourcePath":"components/forms/Select.jsx"},{"name":"Switch","sourcePath":"components/forms/Switch.jsx"},{"name":"Navbar","sourcePath":"components/navigation/Navbar.jsx"},{"name":"Sidebar","sourcePath":"components/navigation/Sidebar.jsx"},{"name":"Tabs","sourcePath":"components/navigation/Tabs.jsx"},{"name":"AdminDashboard","sourcePath":"ui_kits/web/AdminDashboard.jsx"},{"name":"Checkout","sourcePath":"ui_kits/web/Checkout.jsx"},{"name":"EventDetails","sourcePath":"ui_kits/web/EventDetails.jsx"},{"name":"Events","sourcePath":"ui_kits/web/Events.jsx"},{"name":"KitData","sourcePath":"ui_kits/web/KitData.jsx"},{"name":"Landing","sourcePath":"ui_kits/web/Landing.jsx"},{"name":"SeatBooking","sourcePath":"ui_kits/web/SeatBooking.jsx"},{"name":"Success","sourcePath":"ui_kits/web/Success.jsx"},{"name":"UserDashboard","sourcePath":"ui_kits/web/UserDashboard.jsx"}],"sourceHashes":{"components/booking/QRTicket.jsx":"38740338f197","components/booking/Seat.jsx":"d7446daa806b","components/booking/SeatLegend.jsx":"98780b4316bf","components/cards/EventCard.jsx":"4edca2e4ebf1","components/cards/StatCard.jsx":"1cf7f0331473","components/cards/TicketCard.jsx":"9ee544eb6731","components/core/Avatar.jsx":"ac00f6cc8071","components/core/Badge.jsx":"00202477354d","components/core/Button.jsx":"3b8c14ee1f4d","components/core/Chip.jsx":"5d39b4a2df44","components/core/Icon.jsx":"abc4f044d78b","components/core/IconButton.jsx":"1267f79b4eed","components/core/Logo.jsx":"52a4b0853b9d","components/feedback/Modal.jsx":"a53c738497af","components/feedback/Toast.jsx":"a2c0025d895e","components/forms/Input.jsx":"9a4b92b652a6","components/forms/QuantityStepper.jsx":"a14979ed2ab5","components/forms/SearchBar.jsx":"cb4cf724e847","components/forms/Select.jsx":"ee974a978db7","components/forms/Switch.jsx":"574d455edac6","components/navigation/Navbar.jsx":"f7e8a57354e6","components/navigation/Sidebar.jsx":"a56e670a742a","components/navigation/Tabs.jsx":"c74f82d50a6f","ui_kits/web/AdminDashboard.jsx":"028248d3940f","ui_kits/web/Checkout.jsx":"859405701d36","ui_kits/web/EventDetails.jsx":"88cc756629a6","ui_kits/web/Events.jsx":"3803ca2129ef","ui_kits/web/KitData.jsx":"8ddc0cf5b828","ui_kits/web/Landing.jsx":"0a715c90e23b","ui_kits/web/SeatBooking.jsx":"3944b8451a9a","ui_kits/web/Success.jsx":"c754494890e2","ui_kits/web/UserDashboard.jsx":"2dc579f47e92"},"inlinedExternals":[],"unexposedExports":[]} */

(() => {

const __ds_ns = (window.LimitlessVibesDesignSystem_a01bdc = window.LimitlessVibesDesignSystem_a01bdc || {});

const __ds_scope = {};

(__ds_ns.__errors = __ds_ns.__errors || []);

// components/booking/QRTicket.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/* Deterministic 21×21 pseudo-QR pattern from the booking code (visual placeholder, not scannable). */
function qrCells(code) {
  let h = 2166136261;
  const cells = [];
  const finder = (r, c) => r <= 6 && c <= 6 || r <= 6 && c >= 14 || r >= 14 && c <= 6;
  const finderFill = (r, c) => {
    const lr = r <= 6 ? r : r - 14;
    const lc = c <= 6 ? c : c - 14;
    const ring = lr === 0 || lr === 6 || lc === 0 || lc === 6;
    const core = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
    return ring || core;
  };
  for (let r = 0; r < 21; r++) {
    for (let c = 0; c < 21; c++) {
      if (finder(r, c)) {
        cells.push(finderFill(r, c));
        continue;
      }
      h ^= code.charCodeAt((r * 21 + c) % code.length) + r * 31 + c * 7;
      h = Math.imul(h, 16777619);
      cells.push((h >>> 13 & 3) > 1);
    }
  }
  return cells;
}

/** Branded QR ticket: gold header, detail rows, perforated tear, QR + booking code. */
function QRTicket({
  event,
  date,
  venue,
  seats = [],
  tier = "VIP",
  code = "LV-2026-000000",
  className = "",
  ...rest
}) {
  const cells = React.useMemo(() => qrCells(code), [code]);
  return /*#__PURE__*/React.createElement("div", _extends({
    className: ("lv-qr-ticket " + className).trim()
  }, rest), /*#__PURE__*/React.createElement("div", {
    className: "lv-qr-ticket__head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lv-qr-ticket__head-event"
  }, event), /*#__PURE__*/React.createElement("span", {
    className: "lv-qr-ticket__head-meta"
  }, date)), /*#__PURE__*/React.createElement("div", {
    className: "lv-qr-ticket__body"
  }, /*#__PURE__*/React.createElement("dl", {
    style: {
      margin: 0,
      display: "flex",
      flexDirection: "column",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "lv-qr-ticket__row"
  }, /*#__PURE__*/React.createElement("dt", null, "Venue"), /*#__PURE__*/React.createElement("dd", null, venue)), /*#__PURE__*/React.createElement("div", {
    className: "lv-qr-ticket__row"
  }, /*#__PURE__*/React.createElement("dt", null, "Seats"), /*#__PURE__*/React.createElement("dd", null, seats.join(", "))), /*#__PURE__*/React.createElement("div", {
    className: "lv-qr-ticket__row"
  }, /*#__PURE__*/React.createElement("dt", null, "Tier"), /*#__PURE__*/React.createElement("dd", null, tier))), /*#__PURE__*/React.createElement("div", {
    className: "lv-qr-ticket__tear"
  }), /*#__PURE__*/React.createElement("div", {
    className: "lv-qr-ticket__qr-wrap"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lv-qr-ticket__qr"
  }, cells.map((on, i) => on ? /*#__PURE__*/React.createElement("i", {
    key: i
  }) : /*#__PURE__*/React.createElement("span", {
    key: i
  }))), /*#__PURE__*/React.createElement("span", {
    className: "lv-qr-ticket__code"
  }, code))));
}
Object.assign(__ds_scope, { QRTicket });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/booking/QRTicket.jsx", error: String((e && e.message) || e) }); }

// components/booking/Seat.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** One seat in the seat map. State drives color: vip(gold) / normal(blue) / selected(green) / booked(red) / unavailable(gray). */
function Seat({
  state = "normal",
  id,
  onToggle,
  className = "",
  ...rest
}) {
  const interactive = state === "vip" || state === "normal" || state === "selected";
  return /*#__PURE__*/React.createElement("button", _extends({
    type: "button",
    className: ("lv-seat " + className).trim(),
    "data-state": state,
    disabled: !interactive,
    "aria-label": id ? "Seat " + id + " (" + state + ")" : state,
    title: id,
    onClick: () => interactive && onToggle && onToggle(id)
  }, rest));
}
Object.assign(__ds_scope, { Seat });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/booking/Seat.jsx", error: String((e && e.message) || e) }); }

// components/booking/SeatLegend.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const LEGEND = [["VIP", "var(--seat-vip)"], ["Normal", "var(--seat-normal)"], ["Selected", "var(--seat-selected)"], ["Booked", "var(--seat-booked)"], ["Unavailable", "var(--seat-unavailable)"]];

/** Color key for the seat map. */
function SeatLegend({
  items,
  className = "",
  ...rest
}) {
  const list = items || LEGEND;
  return /*#__PURE__*/React.createElement("div", _extends({
    className: ("lv-seat-legend " + className).trim()
  }, rest), list.map(([label, color]) => /*#__PURE__*/React.createElement("span", {
    key: label,
    className: "lv-seat-legend__item"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lv-seat-legend__dot",
    style: {
      background: color
    }
  }), label)));
}
Object.assign(__ds_scope, { SeatLegend });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/booking/SeatLegend.jsx", error: String((e && e.message) || e) }); }

// components/cards/EventCard.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Event catalog card: poster, VIP badge, meta rows, price + Book Now footer. */
function EventCard({
  image,
  title,
  date,
  location,
  seatsLeft,
  price,
  currency = "JOD",
  vip = false,
  onBook,
  onClick,
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const {
    Icon: I,
    Badge,
    Button
  } = NS;
  return /*#__PURE__*/React.createElement("article", _extends({
    className: ("lv-event-card " + className).trim(),
    onClick: onClick
  }, rest), /*#__PURE__*/React.createElement("div", {
    className: "lv-event-card__media"
  }, /*#__PURE__*/React.createElement("img", {
    src: image,
    alt: title
  }), vip && Badge ? /*#__PURE__*/React.createElement("span", {
    className: "lv-event-card__badge"
  }, /*#__PURE__*/React.createElement(Badge, {
    variant: "vip",
    icon: "crown"
  }, "VIP")) : null), /*#__PURE__*/React.createElement("div", {
    className: "lv-event-card__body"
  }, /*#__PURE__*/React.createElement("h3", {
    className: "lv-event-card__title"
  }, title), /*#__PURE__*/React.createElement("div", {
    className: "lv-event-card__meta"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lv-event-card__meta-row"
  }, I ? /*#__PURE__*/React.createElement(I, {
    name: "calendar",
    size: 15
  }) : null, date), /*#__PURE__*/React.createElement("span", {
    className: "lv-event-card__meta-row"
  }, I ? /*#__PURE__*/React.createElement(I, {
    name: "map-pin",
    size: 15
  }) : null, location), seatsLeft != null ? /*#__PURE__*/React.createElement("span", {
    className: "lv-event-card__meta-row"
  }, I ? /*#__PURE__*/React.createElement(I, {
    name: "armchair",
    size: 15
  }) : null, seatsLeft, " seats left") : null), /*#__PURE__*/React.createElement("div", {
    className: "lv-event-card__foot"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lv-event-card__price"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lv-event-card__price-label"
  }, "From"), /*#__PURE__*/React.createElement("span", {
    className: "lv-event-card__price-value"
  }, price, /*#__PURE__*/React.createElement("small", null, currency))), Button ? /*#__PURE__*/React.createElement(Button, {
    size: "sm",
    onClick: e => {
      e.stopPropagation();
      onBook && onBook();
    }
  }, "Book Now") : null)));
}
Object.assign(__ds_scope, { EventCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/cards/EventCard.jsx", error: String((e && e.message) || e) }); }

// components/cards/StatCard.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Admin/dashboard KPI card: label, big numeral, optional delta and icon. */
function StatCard({
  label,
  value,
  delta,
  deltaDir = "up",
  deltaNote,
  icon,
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const I = NS.Icon;
  return /*#__PURE__*/React.createElement("div", _extends({
    className: ("lv-stat-card " + className).trim()
  }, rest), /*#__PURE__*/React.createElement("div", {
    className: "lv-stat-card__top"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lv-stat-card__label"
  }, label), icon && I ? /*#__PURE__*/React.createElement("span", {
    className: "lv-stat-card__icon"
  }, /*#__PURE__*/React.createElement(I, {
    name: icon,
    size: 18
  })) : null), /*#__PURE__*/React.createElement("div", {
    className: "lv-stat-card__value"
  }, value), delta ? /*#__PURE__*/React.createElement("span", {
    className: "lv-stat-card__delta",
    "data-dir": deltaDir
  }, I ? /*#__PURE__*/React.createElement(I, {
    name: deltaDir === "up" ? "trending-up" : "trending-down",
    size: 14,
    strokeWidth: 2.25
  }) : null, delta, " ", deltaNote ? /*#__PURE__*/React.createElement("small", null, deltaNote) : null) : null);
}
Object.assign(__ds_scope, { StatCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/cards/StatCard.jsx", error: String((e && e.message) || e) }); }

// components/cards/TicketCard.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Ticket-tier selector card (VIP / Standard) with feature list and selected state. */
function TicketCard({
  name,
  price,
  currency = "JOD",
  features = [],
  vip = false,
  selected = false,
  onSelect,
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const {
    Icon: I,
    Badge
  } = NS;
  return /*#__PURE__*/React.createElement("div", _extends({
    className: ["lv-ticket-card", vip ? "lv-ticket-card--vip" : "", className].filter(Boolean).join(" "),
    "data-selected": String(selected),
    onClick: onSelect,
    role: "radio",
    "aria-checked": selected
  }, rest), /*#__PURE__*/React.createElement("span", {
    className: "lv-ticket-card__check"
  }, I ? /*#__PURE__*/React.createElement(I, {
    name: "check",
    size: 14,
    strokeWidth: 3
  }) : null), /*#__PURE__*/React.createElement("div", {
    className: "lv-ticket-card__head"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "lv-ticket-card__name"
  }, name), vip && Badge ? /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 6
    }
  }, /*#__PURE__*/React.createElement(Badge, {
    variant: "vip",
    icon: "crown"
  }, "VIP")) : null)), /*#__PURE__*/React.createElement("div", {
    className: "lv-ticket-card__price"
  }, price, /*#__PURE__*/React.createElement("small", null, currency)), /*#__PURE__*/React.createElement("ul", {
    className: "lv-ticket-card__features"
  }, features.map(f => /*#__PURE__*/React.createElement("li", {
    key: f
  }, I ? /*#__PURE__*/React.createElement(I, {
    name: "check",
    size: 15,
    strokeWidth: 2.5
  }) : null, f))));
}
Object.assign(__ds_scope, { TicketCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/cards/TicketCard.jsx", error: String((e && e.message) || e) }); }

// components/core/Avatar.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Circular avatar — image if `src` given, otherwise initials derived from `name`. */
function Avatar({
  src,
  name = "",
  size = 36,
  className = "",
  style,
  ...rest
}) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");
  return /*#__PURE__*/React.createElement("span", _extends({
    className: ("lv-avatar " + className).trim(),
    style: {
      width: size,
      height: size,
      fontSize: Math.round(size * 0.38),
      ...style
    }
  }, rest), src ? /*#__PURE__*/React.createElement("img", {
    src: src,
    alt: name
  }) : initials || "•");
}
Object.assign(__ds_scope, { Avatar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Avatar.jsx", error: String((e && e.message) || e) }); }

// components/core/Badge.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Status pill. "vip" is the signature solid-gold badge; others are soft tints. */
function Badge({
  variant = "neutral",
  icon,
  children,
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const I = NS.Icon;
  return /*#__PURE__*/React.createElement("span", _extends({
    className: ["lv-badge", "lv-badge--" + variant, className].filter(Boolean).join(" ")
  }, rest), icon && I ? /*#__PURE__*/React.createElement(I, {
    name: icon,
    size: 12,
    strokeWidth: 2.25
  }) : null, children);
}
Object.assign(__ds_scope, { Badge });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Badge.jsx", error: String((e && e.message) || e) }); }

// components/core/Button.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Primary action button. Variants: primary (gold), secondary (glass), ghost, danger. */
function Button({
  variant = "primary",
  size = "md",
  icon,
  iconRight,
  fullWidth = false,
  disabled = false,
  children,
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const I = NS.Icon;
  const iconSize = size === "sm" ? 14 : size === "lg" ? 18 : 16;
  const cls = ["lv-btn", "lv-btn--" + variant, "lv-btn--" + size, fullWidth ? "lv-btn--full" : "", className].filter(Boolean).join(" ");
  return /*#__PURE__*/React.createElement("button", _extends({
    type: "button",
    className: cls,
    disabled: disabled
  }, rest), icon && I ? /*#__PURE__*/React.createElement(I, {
    name: icon,
    size: iconSize,
    strokeWidth: 2
  }) : null, children, iconRight && I ? /*#__PURE__*/React.createElement(I, {
    name: iconRight,
    size: iconSize,
    strokeWidth: 2
  }) : null);
}
Object.assign(__ds_scope, { Button });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Button.jsx", error: String((e && e.message) || e) }); }

// components/core/Chip.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Selectable filter pill for category/date/price filters. */
function Chip({
  selected = false,
  icon,
  children,
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const I = NS.Icon;
  return /*#__PURE__*/React.createElement("button", _extends({
    type: "button",
    className: ("lv-chip " + className).trim(),
    "data-selected": String(selected)
  }, rest), icon && I ? /*#__PURE__*/React.createElement(I, {
    name: icon,
    size: 15,
    strokeWidth: 2
  }) : null, children);
}
Object.assign(__ds_scope, { Chip });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Chip.jsx", error: String((e && e.message) || e) }); }

// components/core/Icon.jsx
try { (() => {
/** Lucide icon wrapper. Requires the Lucide UMD script:
 *  <script src="https://unpkg.com/lucide@0.469.0/dist/umd/lucide.min.js"></script>
 *  Renders via lucide.createIcons() into a span React never reconciles. */
function Icon({
  name,
  size = 18,
  strokeWidth = 1.75,
  className = "",
  style
}) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || !window.lucide) return;
    el.innerHTML = '<i data-lucide="' + name + '"></i>';
    try {
      window.lucide.createIcons();
    } catch (e) {/* unknown icon name */}
  }, [name]);
  return /*#__PURE__*/React.createElement("span", {
    ref: ref,
    className: ("lv-icon " + className).trim(),
    style: {
      width: size,
      height: size,
      "--lv-icon-sw": strokeWidth,
      ...style
    },
    "aria-hidden": "true"
  });
}
Object.assign(__ds_scope, { Icon });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Icon.jsx", error: String((e && e.message) || e) }); }

// components/core/IconButton.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Square icon-only button. Same variants/sizes as Button. Requires aria label. */
function IconButton({
  icon,
  label,
  variant = "secondary",
  size = "md",
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const I = NS.Icon;
  const iconSize = size === "sm" ? 16 : size === "lg" ? 20 : 18;
  const cls = ["lv-btn", "lv-iconbtn", "lv-btn--" + variant, "lv-btn--" + size, className].filter(Boolean).join(" ");
  return /*#__PURE__*/React.createElement("button", _extends({
    type: "button",
    className: cls,
    "aria-label": label,
    title: label
  }, rest), I ? /*#__PURE__*/React.createElement(I, {
    name: icon,
    size: iconSize,
    strokeWidth: 2
  }) : null);
}
Object.assign(__ds_scope, { IconButton });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/IconButton.jsx", error: String((e && e.message) || e) }); }

// components/core/Logo.jsx
try { (() => {
/** Limitless Vibes wordmark: gold "LV" monogram tile + display-type wordmark. */
function Logo({
  size = "md",
  markOnly = false,
  as = "div",
  href
}) {
  const Tag = href ? "a" : as;
  return /*#__PURE__*/React.createElement(Tag, {
    className: "lv-logo lv-logo--" + size,
    href: href
  }, /*#__PURE__*/React.createElement("span", {
    className: "lv-logo__mark"
  }, "LV"), !markOnly && /*#__PURE__*/React.createElement("span", {
    className: "lv-logo__word"
  }, "Limitless ", /*#__PURE__*/React.createElement("em", null, "Vibes")));
}
Object.assign(__ds_scope, { Logo });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Logo.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Modal.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Centered glass modal with spring entrance. Render only when open. */
function Modal({
  open = true,
  title,
  children,
  actions,
  onClose,
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const {
    IconButton
  } = NS;
  if (!open) return null;
  return /*#__PURE__*/React.createElement("div", {
    className: "lv-modal-overlay",
    onClick: e => e.target === e.currentTarget && onClose && onClose()
  }, /*#__PURE__*/React.createElement("div", _extends({
    className: ("lv-modal " + className).trim(),
    role: "dialog",
    "aria-modal": "true"
  }, rest), /*#__PURE__*/React.createElement("div", {
    className: "lv-modal__head"
  }, /*#__PURE__*/React.createElement("h3", {
    className: "lv-modal__title"
  }, title), IconButton && onClose ? /*#__PURE__*/React.createElement(IconButton, {
    icon: "x",
    label: "Close",
    variant: "ghost",
    size: "sm",
    onClick: onClose
  }) : null), /*#__PURE__*/React.createElement("div", {
    className: "lv-modal__body"
  }, children), actions ? /*#__PURE__*/React.createElement("div", {
    className: "lv-modal__actions"
  }, actions) : null));
}
Object.assign(__ds_scope, { Modal });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Modal.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Toast.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const TOAST_ICONS = {
  success: "check-circle-2",
  danger: "alert-circle",
  info: "sparkles"
};

/** Glass toast notification. Position via a fixed container in the app. */
function Toast({
  variant = "success",
  title,
  description,
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const I = NS.Icon;
  return /*#__PURE__*/React.createElement("div", _extends({
    className: ["lv-toast", "lv-toast--" + variant, className].filter(Boolean).join(" "),
    role: "status"
  }, rest), I ? /*#__PURE__*/React.createElement("span", {
    className: "lv-toast__icon"
  }, /*#__PURE__*/React.createElement(I, {
    name: TOAST_ICONS[variant] || "sparkles",
    size: 19
  })) : null, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "lv-toast__title"
  }, title), description ? /*#__PURE__*/React.createElement("div", {
    className: "lv-toast__desc"
  }, description) : null));
}
Object.assign(__ds_scope, { Toast });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Toast.jsx", error: String((e && e.message) || e) }); }

// components/forms/Input.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Labelled text input with optional leading icon, hint and error state. */
function Input({
  label,
  hint,
  error,
  icon,
  type = "text",
  className = "",
  style,
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const I = NS.Icon;
  return /*#__PURE__*/React.createElement("label", {
    className: ("lv-field " + className).trim(),
    style: style
  }, label ? /*#__PURE__*/React.createElement("span", {
    className: "lv-field__label"
  }, label) : null, /*#__PURE__*/React.createElement("span", {
    className: "lv-input-wrap"
  }, icon && I ? /*#__PURE__*/React.createElement(I, {
    name: icon,
    size: 17
  }) : null, /*#__PURE__*/React.createElement("input", _extends({
    className: "lv-input",
    type: type,
    "data-error": String(Boolean(error))
  }, rest))), error ? /*#__PURE__*/React.createElement("span", {
    className: "lv-field__hint lv-field__hint--error"
  }, error) : hint ? /*#__PURE__*/React.createElement("span", {
    className: "lv-field__hint"
  }, hint) : null);
}
Object.assign(__ds_scope, { Input });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Input.jsx", error: String((e && e.message) || e) }); }

// components/forms/QuantityStepper.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** − / + quantity control with mono numeral. */
function QuantityStepper({
  value = 1,
  min = 1,
  max = 10,
  onChange,
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const I = NS.Icon;
  const set = v => onChange && onChange(Math.min(max, Math.max(min, v)));
  return /*#__PURE__*/React.createElement("span", _extends({
    className: ("lv-stepper " + className).trim()
  }, rest), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "lv-stepper__btn",
    disabled: value <= min,
    onClick: () => set(value - 1),
    "aria-label": "Decrease"
  }, I ? /*#__PURE__*/React.createElement(I, {
    name: "minus",
    size: 15,
    strokeWidth: 2.25
  }) : "−"), /*#__PURE__*/React.createElement("span", {
    className: "lv-stepper__value"
  }, value), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "lv-stepper__btn",
    disabled: value >= max,
    onClick: () => set(value + 1),
    "aria-label": "Increase"
  }, I ? /*#__PURE__*/React.createElement(I, {
    name: "plus",
    size: 15,
    strokeWidth: 2.25
  }) : "+"));
}
Object.assign(__ds_scope, { QuantityStepper });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/QuantityStepper.jsx", error: String((e && e.message) || e) }); }

// components/forms/SearchBar.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Large pill search field with leading search icon — hero & catalog header. */
function SearchBar({
  placeholder = "Search events, artists, venues…",
  className = "",
  style,
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const I = NS.Icon;
  return /*#__PURE__*/React.createElement("span", {
    className: ("lv-search " + className).trim(),
    style: style
  }, I ? /*#__PURE__*/React.createElement(I, {
    name: "search",
    size: 18
  }) : null, /*#__PURE__*/React.createElement("input", _extends({
    className: "lv-search__input",
    type: "search",
    placeholder: placeholder
  }, rest)));
}
Object.assign(__ds_scope, { SearchBar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/SearchBar.jsx", error: String((e && e.message) || e) }); }

// components/forms/Select.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Labelled native select styled to match Input, with chevron affordance. */
function Select({
  label,
  hint,
  options = [],
  className = "",
  style,
  ...rest
}) {
  return /*#__PURE__*/React.createElement("label", {
    className: ("lv-field " + className).trim(),
    style: style
  }, label ? /*#__PURE__*/React.createElement("span", {
    className: "lv-field__label"
  }, label) : null, /*#__PURE__*/React.createElement("span", {
    className: "lv-input-wrap lv-select-wrap"
  }, /*#__PURE__*/React.createElement("select", _extends({
    className: "lv-input"
  }, rest), options.map(o => typeof o === "string" ? /*#__PURE__*/React.createElement("option", {
    key: o,
    value: o
  }, o) : /*#__PURE__*/React.createElement("option", {
    key: o.value,
    value: o.value
  }, o.label)))), hint ? /*#__PURE__*/React.createElement("span", {
    className: "lv-field__hint"
  }, hint) : null);
}
Object.assign(__ds_scope, { Select });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Select.jsx", error: String((e && e.message) || e) }); }

// components/forms/Switch.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Toggle switch — gold when on. */
function Switch({
  label,
  checked,
  onChange,
  className = "",
  ...rest
}) {
  return /*#__PURE__*/React.createElement("label", {
    className: ("lv-switch " + className).trim()
  }, /*#__PURE__*/React.createElement("input", _extends({
    type: "checkbox",
    checked: checked,
    onChange: onChange
  }, rest)), /*#__PURE__*/React.createElement("span", {
    className: "lv-switch__track"
  }), label ? /*#__PURE__*/React.createElement("span", {
    className: "lv-switch__label"
  }, label) : null);
}
Object.assign(__ds_scope, { Switch });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Switch.jsx", error: String((e && e.message) || e) }); }

// components/navigation/Navbar.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Sticky glass top navigation: logo, links, actions. */
function Navbar({
  links = [],
  active,
  onNavigate,
  actions,
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const {
    Logo,
    Button
  } = NS;
  return /*#__PURE__*/React.createElement("header", _extends({
    className: ("lv-navbar " + className).trim()
  }, rest), Logo ? /*#__PURE__*/React.createElement(Logo, {
    size: "sm"
  }) : null, /*#__PURE__*/React.createElement("nav", {
    className: "lv-navbar__links"
  }, links.map(l => /*#__PURE__*/React.createElement("button", {
    key: l,
    type: "button",
    className: "lv-navbar__link",
    "data-active": String(l === active),
    onClick: () => onNavigate && onNavigate(l)
  }, l))), /*#__PURE__*/React.createElement("div", {
    className: "lv-navbar__actions"
  }, actions !== undefined ? actions : Button ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    size: "sm"
  }, "Sign In"), /*#__PURE__*/React.createElement(Button, {
    size: "sm"
  }, "Get Tickets")) : null));
}
Object.assign(__ds_scope, { Navbar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/Navbar.jsx", error: String((e && e.message) || e) }); }

// components/navigation/Sidebar.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Admin sidebar: logo + sectioned nav items with icons. */
function Sidebar({
  sections = [],
  active,
  onNavigate,
  footer,
  className = "",
  ...rest
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc || {};
  const {
    Logo,
    Icon: I
  } = NS;
  return /*#__PURE__*/React.createElement("aside", _extends({
    className: ("lv-sidebar " + className).trim()
  }, rest), Logo ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "0 14px 18px"
    }
  }, /*#__PURE__*/React.createElement(Logo, {
    size: "sm"
  })) : null, sections.map((sec, i) => /*#__PURE__*/React.createElement(React.Fragment, {
    key: i
  }, sec.title ? /*#__PURE__*/React.createElement("div", {
    className: "lv-sidebar__section"
  }, sec.title) : null, sec.items.map(item => /*#__PURE__*/React.createElement("button", {
    key: item.label,
    type: "button",
    className: "lv-sidebar__item",
    "data-active": String(item.label === active),
    onClick: () => onNavigate && onNavigate(item.label)
  }, I && item.icon ? /*#__PURE__*/React.createElement(I, {
    name: item.icon,
    size: 17
  }) : null, item.label)))), footer ? /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: "auto"
    }
  }, footer) : null);
}
Object.assign(__ds_scope, { Sidebar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/Sidebar.jsx", error: String((e && e.message) || e) }); }

// components/navigation/Tabs.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/** Segmented tabs on a sunken track. */
function Tabs({
  tabs = [],
  active,
  onChange,
  className = "",
  ...rest
}) {
  return /*#__PURE__*/React.createElement("div", _extends({
    className: ("lv-tabs " + className).trim(),
    role: "tablist"
  }, rest), tabs.map(t => /*#__PURE__*/React.createElement("button", {
    key: t,
    type: "button",
    role: "tab",
    className: "lv-tabs__tab",
    "aria-selected": t === active,
    "data-active": String(t === active),
    onClick: () => onChange && onChange(t)
  }, t)));
}
Object.assign(__ds_scope, { Tabs });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/Tabs.jsx", error: String((e && e.message) || e) }); }

// ui_kits/web/AdminDashboard.jsx
try { (() => {
const REVENUE = [34, 41, 38, 52, 47, 61, 58, 72, 66, 81, 77, 92];
const SALES = [62, 48, 71, 55, 80, 67, 90];
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/** Admin dashboard: sidebar, KPI stats, revenue + sales charts, recent bookings table. */
function AdminDashboard({
  go
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc;
  const {
    Icon,
    Button,
    Sidebar,
    StatCard,
    Badge,
    Avatar,
    KitData
  } = NS;
  const [item, setItem] = React.useState("Dashboard");
  const E = KitData.EVENTS;
  const recent = [["Sarah Haddad", E[0].title, "A4, A5", "VIP", "117.74", "Confirmed"], ["Omar Khalil", E[1].title, "C12", "Normal", "42.34", "Confirmed"], ["Lina Nasser", E[4].title, "R2", "VIP", "175.74", "Pending"], ["Yousef Amari", E[2].title, "N18, N19", "Normal", "29.58", "Confirmed"], ["Dana Faris", E[3].title, "B7", "VIP", "77.14", "Refunded"]];
  const statusVariant = {
    Confirmed: "success",
    Pending: "gold",
    Refunded: "danger"
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "ad-shell",
    "data-screen-label": "Admin Dashboard"
  }, /*#__PURE__*/React.createElement(Sidebar, {
    active: item,
    onNavigate: setItem,
    sections: [{
      items: [{
        label: "Dashboard",
        icon: "layout-dashboard"
      }, {
        label: "Events",
        icon: "calendar"
      }, {
        label: "Bookings",
        icon: "ticket"
      }, {
        label: "Users",
        icon: "users"
      }, {
        label: "Payments",
        icon: "credit-card"
      }, {
        label: "Reports",
        icon: "bar-chart-3"
      }, {
        label: "Settings",
        icon: "settings"
      }]
    }],
    footer: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "lv-sidebar__item",
      onClick: () => go("home")
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "log-out",
      size: 17
    }), "Exit admin")
  }), /*#__PURE__*/React.createElement("main", {
    className: "ad-main"
  }, /*#__PURE__*/React.createElement("header", {
    className: "ad-head"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "lv-overline"
  }, "Organizer"), /*#__PURE__*/React.createElement("h1", null, "Dashboard")), /*#__PURE__*/React.createElement("div", {
    className: "ad-head__right"
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "secondary",
    size: "sm",
    icon: "plus"
  }, "New Event"), /*#__PURE__*/React.createElement(Avatar, {
    name: "Vibe Collective",
    size: 38
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ad-stats"
  }, /*#__PURE__*/React.createElement(StatCard, {
    label: "Total Revenue",
    value: "48,920 JOD",
    delta: "+12.4%",
    deltaNote: "vs last month",
    icon: "banknote"
  }), /*#__PURE__*/React.createElement(StatCard, {
    label: "Tickets Sold",
    value: "3,481",
    delta: "+8.1%",
    icon: "ticket"
  }), /*#__PURE__*/React.createElement(StatCard, {
    label: "Active Events",
    value: "14",
    delta: "+2",
    icon: "calendar"
  }), /*#__PURE__*/React.createElement(StatCard, {
    label: "VIP Sales",
    value: "612",
    delta: "-2.3%",
    deltaDir: "down",
    icon: "crown"
  })), /*#__PURE__*/React.createElement("div", {
    className: "ad-charts"
  }, /*#__PURE__*/React.createElement("section", {
    className: "ad-panel",
    "data-screen-label": "Admin / Revenue chart"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ad-panel__head"
  }, /*#__PURE__*/React.createElement("h3", null, "Revenue"), /*#__PURE__*/React.createElement("span", {
    className: "ad-panel__sub"
  }, "Last 12 months")), /*#__PURE__*/React.createElement("div", {
    className: "ad-bars"
  }, REVENUE.map((v, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "ad-bars__col"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ad-bars__bar",
    "data-hot": String(i === REVENUE.length - 1),
    style: {
      height: v + "%"
    }
  }), /*#__PURE__*/React.createElement("span", null, MONTHS[i]))))), /*#__PURE__*/React.createElement("section", {
    className: "ad-panel"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ad-panel__head"
  }, /*#__PURE__*/React.createElement("h3", null, "Ticket Sales"), /*#__PURE__*/React.createElement("span", {
    className: "ad-panel__sub"
  }, "This week")), /*#__PURE__*/React.createElement("div", {
    className: "ad-bars ad-bars--blue"
  }, SALES.map((v, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "ad-bars__col"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ad-bars__bar",
    style: {
      height: v + "%"
    }
  }), /*#__PURE__*/React.createElement("span", null, ["M", "T", "W", "T", "F", "S", "S"][i])))), /*#__PURE__*/React.createElement("div", {
    className: "ad-popular"
  }, /*#__PURE__*/React.createElement("h4", null, "Popular events"), [E[0], E[1], E[4]].map((e, i) => /*#__PURE__*/React.createElement("div", {
    key: e.id,
    className: "ad-popular__row"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ad-popular__rank"
  }, i + 1), /*#__PURE__*/React.createElement("span", {
    className: "ad-popular__name"
  }, e.title), /*#__PURE__*/React.createElement("b", null, [92, 81, 64][i], "%")))))), /*#__PURE__*/React.createElement("section", {
    className: "ad-panel",
    "data-screen-label": "Admin / Recent bookings"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ad-panel__head"
  }, /*#__PURE__*/React.createElement("h3", null, "Recent Bookings"), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    size: "sm",
    iconRight: "arrow-right"
  }, "All bookings")), /*#__PURE__*/React.createElement("table", {
    className: "ad-table"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Customer"), /*#__PURE__*/React.createElement("th", null, "Event"), /*#__PURE__*/React.createElement("th", null, "Seats"), /*#__PURE__*/React.createElement("th", null, "Tier"), /*#__PURE__*/React.createElement("th", null, "Total"), /*#__PURE__*/React.createElement("th", null, "Status"))), /*#__PURE__*/React.createElement("tbody", null, recent.map(([name, ev, seats, tier, total, status]) => /*#__PURE__*/React.createElement("tr", {
    key: name
  }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("span", {
    className: "ad-table__customer"
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: name,
    size: 28
  }), name)), /*#__PURE__*/React.createElement("td", null, ev), /*#__PURE__*/React.createElement("td", {
    className: "ad-table__mono"
  }, seats), /*#__PURE__*/React.createElement("td", null, tier === "VIP" ? /*#__PURE__*/React.createElement(Badge, {
    variant: "vip",
    icon: "crown"
  }, "VIP") : /*#__PURE__*/React.createElement(Badge, {
    variant: "info"
  }, "Normal")), /*#__PURE__*/React.createElement("td", {
    className: "ad-table__mono"
  }, total, " JOD"), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement(Badge, {
    variant: statusVariant[status]
  }, status)))))))));
}
Object.assign(__ds_scope, { AdminDashboard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/web/AdminDashboard.jsx", error: String((e && e.message) || e) }); }

// ui_kits/web/Checkout.jsx
try { (() => {
const METHODS = [["visa", "Visa", "credit-card"], ["mc", "Mastercard", "credit-card"], ["apple", "Apple Pay", "smartphone"], ["google", "Google Pay", "smartphone"], ["samsung", "Samsung Pay", "smartphone"]];

/** Stripe-style checkout: contact form, payment methods, order summary. */
function Checkout({
  event,
  selected,
  totals,
  go,
  onPay
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc;
  const {
    Icon,
    Button,
    Input,
    KitData
  } = NS;
  const e = event || KitData.EVENTS[0];
  const [method, setMethod] = React.useState("visa");
  const seats = Array.from(selected || ["A4", "A5"]).sort();
  const t = totals || {
    subtotal: 100,
    fee: 1.5,
    vat: 16.24,
    total: 117.74
  };
  const isCard = method === "visa" || method === "mc";
  return /*#__PURE__*/React.createElement("div", {
    className: "page page--narrow",
    "data-screen-label": "Checkout"
  }, /*#__PURE__*/React.createElement("header", {
    className: "page__head"
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    size: "sm",
    icon: "arrow-left",
    onClick: () => go("seats")
  }, "Back to seats"), /*#__PURE__*/React.createElement("span", {
    className: "lv-overline"
  }, "Secure Checkout"), /*#__PURE__*/React.createElement("h1", null, "Almost there")), /*#__PURE__*/React.createElement("div", {
    className: "co-layout"
  }, /*#__PURE__*/React.createElement("div", {
    className: "co-form"
  }, /*#__PURE__*/React.createElement("section", {
    className: "co-card"
  }, /*#__PURE__*/React.createElement("h3", null, "Your details"), /*#__PURE__*/React.createElement("div", {
    className: "co-fields"
  }, /*#__PURE__*/React.createElement(Input, {
    label: "Full Name",
    placeholder: "Sarah Haddad",
    icon: "user"
  }), /*#__PURE__*/React.createElement(Input, {
    label: "Email",
    type: "email",
    placeholder: "sarah@example.com",
    icon: "mail",
    hint: "Your QR ticket is sent here"
  }), /*#__PURE__*/React.createElement(Input, {
    label: "Phone Number",
    placeholder: "+962 7 9000 0000",
    icon: "phone"
  }))), /*#__PURE__*/React.createElement("section", {
    className: "co-card"
  }, /*#__PURE__*/React.createElement("h3", null, "Payment method"), /*#__PURE__*/React.createElement("div", {
    className: "co-methods"
  }, METHODS.map(([id, label, icon]) => /*#__PURE__*/React.createElement("button", {
    key: id,
    type: "button",
    className: "co-method",
    "data-selected": String(method === id),
    onClick: () => setMethod(id)
  }, /*#__PURE__*/React.createElement(Icon, {
    name: icon,
    size: 18
  }), label))), isCard ? /*#__PURE__*/React.createElement("div", {
    className: "co-fields co-fields--card"
  }, /*#__PURE__*/React.createElement(Input, {
    label: "Card Number",
    placeholder: "4242 4242 4242 4242",
    icon: "credit-card"
  }), /*#__PURE__*/React.createElement("div", {
    className: "co-fields__row"
  }, /*#__PURE__*/React.createElement(Input, {
    label: "Expiry",
    placeholder: "MM / YY"
  }), /*#__PURE__*/React.createElement(Input, {
    label: "CVC",
    placeholder: "123"
  }))) : /*#__PURE__*/React.createElement("p", {
    className: "co-wallet-note"
  }, "You'll confirm with ", METHODS.find(m => m[0] === method)[1], " in the next step.")), /*#__PURE__*/React.createElement("div", {
    className: "co-security"
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement(Icon, {
    name: "shield-check",
    size: 15
  }), "SSL Secure"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement(Icon, {
    name: "lock",
    size: 15
  }), "Encrypted Payment"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement(Icon, {
    name: "badge-check",
    size: 15
  }), "Secure Checkout"))), /*#__PURE__*/React.createElement("aside", {
    className: "co-summary",
    "data-screen-label": "Checkout / Order summary"
  }, /*#__PURE__*/React.createElement("h3", null, "Order Summary"), /*#__PURE__*/React.createElement("div", {
    className: "co-summary__event"
  }, /*#__PURE__*/React.createElement("img", {
    src: e.image,
    alt: e.title
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, e.title), /*#__PURE__*/React.createElement("span", null, e.date))), /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__list"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__row"
  }, /*#__PURE__*/React.createElement("span", null, "Seats ", /*#__PURE__*/React.createElement("small", null, seats.join(", "))), /*#__PURE__*/React.createElement("b", null, seats.length, "\xD7")), /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__row sb-summary__row--sub"
  }, /*#__PURE__*/React.createElement("span", null, "Subtotal"), /*#__PURE__*/React.createElement("b", null, KitData.money(t.subtotal))), /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__row sb-summary__row--sub"
  }, /*#__PURE__*/React.createElement("span", null, "Service Fee"), /*#__PURE__*/React.createElement("b", null, KitData.money(t.fee))), /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__row sb-summary__row--sub"
  }, /*#__PURE__*/React.createElement("span", null, "VAT (16%)"), /*#__PURE__*/React.createElement("b", null, KitData.money(t.vat))), /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__total"
  }, /*#__PURE__*/React.createElement("span", null, "Total"), /*#__PURE__*/React.createElement("b", null, KitData.money(t.total)))), /*#__PURE__*/React.createElement(Button, {
    size: "lg",
    fullWidth: true,
    icon: "lock",
    onClick: onPay
  }, "Pay Now \xB7 ", KitData.money(t.total)), /*#__PURE__*/React.createElement("span", {
    className: "ed-aside__note"
  }, "Powered by Stripe \u2014 your card details never touch our servers"))));
}
Object.assign(__ds_scope, { Checkout });
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/web/Checkout.jsx", error: String((e && e.message) || e) }); }

// ui_kits/web/EventDetails.jsx
try { (() => {
/** Event details: banner, meta, description, organizer, ticket tiers. */
function EventDetails({
  event,
  go,
  onContinue
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc;
  const {
    Icon,
    Button,
    Badge,
    Avatar,
    TicketCard,
    KitData
  } = NS;
  const e = event || KitData.EVENTS[0];
  const [tier, setTier] = React.useState("vip");
  return /*#__PURE__*/React.createElement("div", {
    "data-screen-label": "Event Details"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-banner"
  }, /*#__PURE__*/React.createElement("img", {
    src: "../../assets/posters/banner-violet-wide.png",
    alt: e.title
  }), /*#__PURE__*/React.createElement("div", {
    className: "ed-banner__fade"
  }), /*#__PURE__*/React.createElement("div", {
    className: "ed-banner__content"
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "secondary",
    size: "sm",
    icon: "arrow-left",
    onClick: () => go("events")
  }, "All events"), /*#__PURE__*/React.createElement("div", {
    className: "ed-banner__title"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-banner__badges"
  }, e.vip ? /*#__PURE__*/React.createElement(Badge, {
    variant: "vip",
    icon: "crown"
  }, "VIP Available") : null, /*#__PURE__*/React.createElement(Badge, {
    variant: "neutral"
  }, e.category)), /*#__PURE__*/React.createElement("h1", null, e.title)))), /*#__PURE__*/React.createElement("div", {
    className: "page ed-body"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-main"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-meta lv-glass"
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement(Icon, {
    name: "calendar",
    size: 17
  }), e.date), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement(Icon, {
    name: "map-pin",
    size: 17
  }), e.location), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement(Icon, {
    name: "armchair",
    size: 17
  }), e.seatsLeft, " seats left")), /*#__PURE__*/React.createElement("section", null, /*#__PURE__*/React.createElement("h3", null, "About this event"), /*#__PURE__*/React.createElement("p", {
    className: "ed-desc"
  }, e.blurb)), /*#__PURE__*/React.createElement("section", null, /*#__PURE__*/React.createElement("h3", null, "Organizer"), /*#__PURE__*/React.createElement("div", {
    className: "ed-organizer"
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: e.organizer,
    size: 44
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, e.organizer), /*#__PURE__*/React.createElement("span", null, "Verified organizer \xB7 38 events hosted")), /*#__PURE__*/React.createElement(Button, {
    variant: "secondary",
    size: "sm"
  }, "Follow"))), /*#__PURE__*/React.createElement("section", null, /*#__PURE__*/React.createElement("h3", null, "Venue"), /*#__PURE__*/React.createElement("div", {
    className: "ed-venue lv-glass"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "landmark",
    size: 20
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, e.venue), /*#__PURE__*/React.createElement("span", null, e.location)), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    size: "sm",
    iconRight: "external-link"
  }, "Map")))), /*#__PURE__*/React.createElement("aside", {
    className: "ed-aside",
    "data-screen-label": "Event Details / Ticket tiers"
  }, /*#__PURE__*/React.createElement("h3", null, "Choose ticket type"), /*#__PURE__*/React.createElement(TicketCard, {
    name: "VIP Ticket",
    price: e.vipPrice,
    vip: true,
    selected: tier === "vip",
    onSelect: () => setTier("vip"),
    features: ["Front Row Seating", "VIP Lounge Access", "Complimentary Refreshments", "Priority Entry"]
  }), /*#__PURE__*/React.createElement(TicketCard, {
    name: "Normal Ticket",
    price: e.price,
    selected: tier === "normal",
    onSelect: () => setTier("normal"),
    features: ["Standard Seating", "Event Access"]
  }), /*#__PURE__*/React.createElement(Button, {
    size: "lg",
    fullWidth: true,
    icon: "armchair",
    onClick: () => onContinue(tier)
  }, "Select Seats"), /*#__PURE__*/React.createElement("span", {
    className: "ed-aside__note"
  }, "Free cancellation up to 48h before the event"))));
}
Object.assign(__ds_scope, { EventDetails });
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/web/EventDetails.jsx", error: String((e && e.message) || e) }); }

// ui_kits/web/Events.jsx
try { (() => {
/** Events listing: search, filters, category chips, results grid. */
function Events({
  openEvent
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc;
  const {
    SearchBar,
    Select,
    Switch,
    Chip,
    EventCard,
    KitData
  } = NS;
  const [q, setQ] = React.useState("");
  const [cat, setCat] = React.useState("All");
  const [vipOnly, setVipOnly] = React.useState(false);
  const events = KitData.EVENTS.filter(e => {
    if (vipOnly && !e.vip) return false;
    if (cat !== "All" && e.category !== cat) return false;
    if (q && !(e.title + e.location).toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  return /*#__PURE__*/React.createElement("div", {
    className: "page",
    "data-screen-label": "Events Listing"
  }, /*#__PURE__*/React.createElement("header", {
    className: "page__head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lv-overline"
  }, "Browse Events"), /*#__PURE__*/React.createElement("h1", null, "What's on")), /*#__PURE__*/React.createElement("div", {
    className: "ev-search"
  }, /*#__PURE__*/React.createElement(SearchBar, {
    value: q,
    onChange: e => setQ(e.target.value)
  })), /*#__PURE__*/React.createElement("div", {
    className: "ev-filters"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ev-filters__chips"
  }, ["All", ...KitData.CATEGORIES.map(c => c.label)].map(c => /*#__PURE__*/React.createElement(Chip, {
    key: c,
    selected: cat === c,
    onClick: () => setCat(c),
    icon: (KitData.CATEGORIES.find(k => k.label === c) || {}).icon
  }, c))), /*#__PURE__*/React.createElement("div", {
    className: "ev-filters__controls"
  }, /*#__PURE__*/React.createElement(Select, {
    options: ["Any date", "This weekend", "Next 7 days", "Next 30 days"]
  }), /*#__PURE__*/React.createElement(Select, {
    options: ["Amman", "Dubai", "Riyadh", "Cairo"]
  }), /*#__PURE__*/React.createElement(Select, {
    options: ["Any price", "Under 20 JOD", "20–50 JOD", "50+ JOD"]
  }), /*#__PURE__*/React.createElement(Switch, {
    label: "VIP only",
    checked: vipOnly,
    onChange: e => setVipOnly(e.target.checked)
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ev-count"
  }, events.length, " events"), /*#__PURE__*/React.createElement("div", {
    className: "lp-grid3"
  }, events.map(e => /*#__PURE__*/React.createElement(EventCard, {
    key: e.id,
    image: e.image,
    title: e.title,
    date: e.date,
    location: e.location,
    seatsLeft: e.seatsLeft,
    price: e.price,
    vip: e.vip,
    onClick: () => openEvent(e),
    onBook: () => openEvent(e)
  }))));
}
Object.assign(__ds_scope, { Events });
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/web/Events.jsx", error: String((e && e.message) || e) }); }

// ui_kits/web/KitData.jsx
try { (() => {
/** Shared mock data for the Limitless Vibes web UI kit. Access via window.<NS>.KitData. */
const KitData = {
  EVENTS: [{
    id: "jazz",
    title: "Amman Jazz Nights",
    category: "Concerts",
    date: "Fri, Jul 18 · 8:00 PM",
    location: "Roman Amphitheatre, Amman",
    venue: "Roman Amphitheatre",
    organizer: "Vibe Collective",
    image: "../../assets/posters/poster-gold-night.png",
    price: 20,
    vipPrice: 50,
    seatsLeft: 42,
    vip: true,
    blurb: "An open-air night of contemporary jazz under the stars — three acts, one historic stage. Doors open at 7:00 PM; the amphitheatre fills fast, so arrive early for the full pre-show experience."
  }, {
    id: "neon",
    title: "Neon Pulse Festival",
    category: "Festivals",
    date: "Sat, Aug 2 · 6:00 PM",
    location: "King Hussein Park, Amman",
    venue: "King Hussein Park",
    organizer: "Pulse Events",
    image: "../../assets/posters/poster-violet-stage.png",
    price: 35,
    vipPrice: 90,
    seatsLeft: 318,
    vip: true,
    blurb: "Four stages, twenty artists, one night of electronic music."
  }, {
    id: "derby",
    title: "Capital Derby Finals",
    category: "Sports",
    date: "Sun, Jul 27 · 5:30 PM",
    location: "Amman International Stadium",
    venue: "International Stadium",
    organizer: "JFL",
    image: "../../assets/posters/poster-teal-arena.png",
    price: 12,
    vipPrice: 40,
    seatsLeft: 1240,
    vip: false,
    blurb: "The season decider. North stand sells out every year."
  }, {
    id: "opera",
    title: "Phantom — One Night Only",
    category: "Theatre",
    date: "Thu, Jul 24 · 7:30 PM",
    location: "Royal Cultural Centre",
    venue: "Royal Cultural Centre",
    organizer: "Curtain Call Co.",
    image: "../../assets/posters/poster-crimson-live.png",
    price: 28,
    vipPrice: 65,
    seatsLeft: 16,
    vip: true,
    blurb: "The touring production's only stop in Jordan this year."
  }, {
    id: "gala",
    title: "Golden Hour Gala",
    category: "VIP",
    date: "Fri, Aug 8 · 9:00 PM",
    location: "Four Seasons Rooftop, Amman",
    venue: "Four Seasons Rooftop",
    organizer: "Limitless Vibes",
    image: "../../assets/posters/poster-royal-gala.png",
    price: 80,
    vipPrice: 150,
    seatsLeft: 9,
    vip: true,
    blurb: "An invitation-grade rooftop evening — live quartet, open kitchen."
  }, {
    id: "indie",
    title: "Wadi Sessions: Indie Live",
    category: "Concerts",
    date: "Sat, Jul 19 · 7:00 PM",
    location: "Wadi Rum Desert Camp",
    venue: "Wadi Rum Camp",
    organizer: "Vibe Collective",
    image: "../../assets/posters/poster-emerald-fest.png",
    price: 24,
    vipPrice: 55,
    seatsLeft: 67,
    vip: false,
    blurb: "Acoustic sets in the desert, an hour before sunset."
  }],
  CATEGORIES: [{
    label: "Concerts",
    icon: "music"
  }, {
    label: "Festivals",
    icon: "sparkles"
  }, {
    label: "Sports",
    icon: "trophy"
  }, {
    label: "Theatre",
    icon: "drama"
  }, {
    label: "Comedy",
    icon: "mic-2"
  }, {
    label: "VIP",
    icon: "crown"
  }],
  VAT_RATE: 0.16,
  SERVICE_FEE: 1.5,
  money(n) {
    return n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }) + " JOD";
  }
};
Object.assign(__ds_scope, { KitData });
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/web/KitData.jsx", error: String((e && e.message) || e) }); }

// ui_kits/web/Landing.jsx
try { (() => {
/** Landing page: hero, featured events, categories, VIP band, testimonials, stats, sponsors, footer. */
function Landing({
  go,
  openEvent
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc;
  const {
    Icon,
    Button,
    Badge,
    Chip,
    Avatar,
    EventCard,
    Logo,
    KitData
  } = NS;
  const events = KitData.EVENTS;
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("section", {
    className: "lp-hero",
    "data-screen-label": "Landing / Hero"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lp-hero__inner"
  }, /*#__PURE__*/React.createElement(Badge, {
    variant: "gold",
    icon: "sparkles"
  }, "Now booking summer 2026"), /*#__PURE__*/React.createElement("h1", {
    className: "lp-hero__title"
  }, "Experience Events", /*#__PURE__*/React.createElement("br", null), /*#__PURE__*/React.createElement("span", {
    className: "lv-gold-text"
  }, "Without Limits")), /*#__PURE__*/React.createElement("p", {
    className: "lp-hero__sub"
  }, "From front-row jazz to sold-out arenas \u2014 discover events near you, pick your exact seat, and check out in seconds."), /*#__PURE__*/React.createElement("div", {
    className: "lp-hero__cta"
  }, /*#__PURE__*/React.createElement(Button, {
    size: "lg",
    icon: "ticket",
    onClick: () => go("events")
  }, "Explore Events"), /*#__PURE__*/React.createElement(Button, {
    size: "lg",
    variant: "secondary",
    icon: "crown",
    onClick: () => go("events")
  }, "Book VIP Experience")), /*#__PURE__*/React.createElement("div", {
    className: "lp-hero__proof"
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, "1.2M+"), " tickets issued"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, "4,300"), " events hosted"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", null, "98%"), " would book again")))), /*#__PURE__*/React.createElement("section", {
    className: "lp-section",
    "data-screen-label": "Landing / Featured"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lp-section__head"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "lv-overline"
  }, "Featured Events"), /*#__PURE__*/React.createElement("h2", null, "This week's headliners")), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    iconRight: "arrow-right",
    onClick: () => go("events")
  }, "View all events")), /*#__PURE__*/React.createElement("div", {
    className: "lp-grid3"
  }, events.slice(0, 3).map(e => /*#__PURE__*/React.createElement(EventCard, {
    key: e.id,
    image: e.image,
    title: e.title,
    date: e.date,
    location: e.location,
    seatsLeft: e.seatsLeft,
    price: e.price,
    vip: e.vip,
    onClick: () => openEvent(e),
    onBook: () => openEvent(e)
  })))), /*#__PURE__*/React.createElement("section", {
    className: "lp-section"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lp-section__head"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "lv-overline"
  }, "Categories"), /*#__PURE__*/React.createElement("h2", null, "Find your scene"))), /*#__PURE__*/React.createElement("div", {
    className: "lp-chips"
  }, KitData.CATEGORIES.map(c => /*#__PURE__*/React.createElement(Chip, {
    key: c.label,
    icon: c.icon,
    onClick: () => go("events")
  }, c.label)))), /*#__PURE__*/React.createElement("section", {
    className: "lp-section"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lp-vip",
    "data-screen-label": "Landing / VIP band"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lp-vip__content"
  }, /*#__PURE__*/React.createElement(Badge, {
    variant: "vip",
    icon: "crown"
  }, "VIP"), /*#__PURE__*/React.createElement("h2", null, "The night, upgraded."), /*#__PURE__*/React.createElement("p", null, "Front-row seating, lounge access, complimentary refreshments and priority entry \u2014 on every VIP-tier event."), /*#__PURE__*/React.createElement(Button, {
    icon: "crown",
    onClick: () => go("events")
  }, "Browse VIP Experiences")), /*#__PURE__*/React.createElement("img", {
    className: "lp-vip__img",
    src: "../../assets/posters/poster-royal-gala.png",
    alt: "VIP gala"
  }))), /*#__PURE__*/React.createElement("section", {
    className: "lp-section"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lp-section__head"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "lv-overline"
  }, "Upcoming"), /*#__PURE__*/React.createElement("h2", null, "On sale now"))), /*#__PURE__*/React.createElement("div", {
    className: "lp-grid3"
  }, events.slice(3, 6).map(e => /*#__PURE__*/React.createElement(EventCard, {
    key: e.id,
    image: e.image,
    title: e.title,
    date: e.date,
    location: e.location,
    seatsLeft: e.seatsLeft,
    price: e.price,
    vip: e.vip,
    onClick: () => openEvent(e),
    onBook: () => openEvent(e)
  })))), /*#__PURE__*/React.createElement("section", {
    className: "lp-section"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lp-section__head"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "lv-overline"
  }, "Testimonials"), /*#__PURE__*/React.createElement("h2", null, "Booked. Seated. Blown away."))), /*#__PURE__*/React.createElement("div", {
    className: "lp-grid3"
  }, [["Sarah Haddad", "Picked my exact seats from my phone in under a minute. The QR ticket worked first scan."], ["Omar Khalil", "The VIP lounge at the gala was worth every dinar. Booking again next month."], ["Lina Nasser", "Refund on a cancelled show landed in two days. That's how you keep a customer."]].map(([name, quote]) => /*#__PURE__*/React.createElement("figure", {
    key: name,
    className: "lp-quote lv-glass"
  }, /*#__PURE__*/React.createElement("blockquote", null, "\u201C", quote, "\u201D"), /*#__PURE__*/React.createElement("figcaption", null, /*#__PURE__*/React.createElement(Avatar, {
    name: name,
    size: 32
  }), name))))), /*#__PURE__*/React.createElement("section", {
    className: "lp-section lp-sponsors"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lv-overline",
    style: {
      color: "var(--text-faint)"
    }
  }, "Trusted by"), /*#__PURE__*/React.createElement("div", {
    className: "lp-sponsors__row"
  }, /*#__PURE__*/React.createElement("span", null, "ROYAL JORDANIAN"), /*#__PURE__*/React.createElement("span", null, "ZAIN"), /*#__PURE__*/React.createElement("span", null, "ORANGE"), /*#__PURE__*/React.createElement("span", null, "ARAB BANK"), /*#__PURE__*/React.createElement("span", null, "CAREEM"))), /*#__PURE__*/React.createElement("footer", {
    className: "lp-footer"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lp-footer__cols"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lp-footer__brand"
  }, /*#__PURE__*/React.createElement(Logo, null), /*#__PURE__*/React.createElement("p", null, "Premium event discovery, seat selection and ticketing.")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h4", null, "Discover"), /*#__PURE__*/React.createElement("a", {
    onClick: () => go("events")
  }, "All events"), /*#__PURE__*/React.createElement("a", {
    onClick: () => go("events")
  }, "VIP experiences"), /*#__PURE__*/React.createElement("a", {
    onClick: () => go("events")
  }, "Venues")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h4", null, "Account"), /*#__PURE__*/React.createElement("a", {
    onClick: () => go("dashboard")
  }, "My bookings"), /*#__PURE__*/React.createElement("a", {
    onClick: () => go("dashboard")
  }, "Saved events"), /*#__PURE__*/React.createElement("a", {
    onClick: () => go("admin")
  }, "Organizer dashboard")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h4", null, "Support"), /*#__PURE__*/React.createElement("a", null, "Help centre"), /*#__PURE__*/React.createElement("a", null, "Refund policy"), /*#__PURE__*/React.createElement("a", null, "Contact us"))), /*#__PURE__*/React.createElement("div", {
    className: "lp-footer__legal"
  }, "\xA9 2026 Limitless Vibes \xB7 Terms \xB7 Privacy")));
}
Object.assign(__ds_scope, { Landing });
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/web/Landing.jsx", error: String((e && e.message) || e) }); }

// ui_kits/web/SeatBooking.jsx
try { (() => {
const BOOKED = new Set(["A2", "A9", "B5", "C3", "C8", "D6", "D10", "E1", "E9", "F4", "F11", "G7"]);
const UNAVAILABLE = new Set(["G0", "G13", "F0", "F13"]);

/** Interactive seat selection: stage, VIP + normal zones, booking summary. */
function SeatBooking({
  event,
  selected,
  setSelected,
  go,
  onContinue
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc;
  const {
    Icon,
    Button,
    Seat,
    SeatLegend,
    Badge,
    KitData
  } = NS;
  const e = event || KitData.EVENTS[0];
  const rows = ["A", "B", "C", "D", "E", "F", "G"];
  const VIP_ROWS = 2;
  const toggle = id => setSelected(s => {
    const n = new Set(s);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });
  const seatList = Array.from(selected).sort();
  const vipSeats = seatList.filter(id => id[0] === "A" || id[0] === "B");
  const normalSeats = seatList.filter(id => !(id[0] === "A" || id[0] === "B"));
  const subtotal = vipSeats.length * e.vipPrice + normalSeats.length * e.price;
  const fee = seatList.length ? KitData.SERVICE_FEE : 0;
  const vat = (subtotal + fee) * KitData.VAT_RATE;
  const total = subtotal + fee + vat;
  return /*#__PURE__*/React.createElement("div", {
    className: "page",
    "data-screen-label": "Seat Booking"
  }, /*#__PURE__*/React.createElement("header", {
    className: "page__head"
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    size: "sm",
    icon: "arrow-left",
    onClick: () => go("event")
  }, "Back to event"), /*#__PURE__*/React.createElement("span", {
    className: "lv-overline"
  }, e.title), /*#__PURE__*/React.createElement("h1", null, "Pick your seats")), /*#__PURE__*/React.createElement("div", {
    className: "sb-layout"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb-map-panel"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb-stage"
  }, "STAGE"), /*#__PURE__*/React.createElement("div", {
    className: "sb-zone-label"
  }, /*#__PURE__*/React.createElement(Badge, {
    variant: "vip",
    icon: "crown"
  }, "VIP Zone")), /*#__PURE__*/React.createElement("div", {
    className: "sb-map"
  }, rows.map((row, ri) => /*#__PURE__*/React.createElement("div", {
    key: row,
    className: "sb-map__row"
  }, /*#__PURE__*/React.createElement("span", {
    className: "sb-map__rowlabel"
  }, row), Array.from({
    length: 14
  }, (_, ci) => {
    const id = row + ci;
    const zone = ri < VIP_ROWS ? "vip" : "normal";
    const state = UNAVAILABLE.has(id) ? "unavailable" : BOOKED.has(id) ? "booked" : selected.has(id) ? "selected" : zone;
    return /*#__PURE__*/React.createElement(Seat, {
      key: id,
      id: id,
      state: state,
      onToggle: toggle
    });
  }), /*#__PURE__*/React.createElement("span", {
    className: "sb-map__rowlabel"
  }, row)))), /*#__PURE__*/React.createElement("div", {
    className: "sb-zone-label sb-zone-label--normal"
  }, /*#__PURE__*/React.createElement(Badge, {
    variant: "info"
  }, "Normal Zone")), /*#__PURE__*/React.createElement("div", {
    className: "sb-legend"
  }, /*#__PURE__*/React.createElement(SeatLegend, null))), /*#__PURE__*/React.createElement("aside", {
    className: "sb-summary",
    "data-screen-label": "Seat Booking / Summary"
  }, /*#__PURE__*/React.createElement("h3", null, "Booking Summary"), seatList.length === 0 ? /*#__PURE__*/React.createElement("p", {
    className: "sb-summary__empty"
  }, "Tap seats on the map to add them here.") : /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__list"
  }, vipSeats.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__row"
  }, /*#__PURE__*/React.createElement("span", null, "VIP \xD7 ", vipSeats.length, " ", /*#__PURE__*/React.createElement("small", null, vipSeats.join(", "))), /*#__PURE__*/React.createElement("b", null, KitData.money(vipSeats.length * e.vipPrice))), normalSeats.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__row"
  }, /*#__PURE__*/React.createElement("span", null, "Normal \xD7 ", normalSeats.length, " ", /*#__PURE__*/React.createElement("small", null, normalSeats.join(", "))), /*#__PURE__*/React.createElement("b", null, KitData.money(normalSeats.length * e.price))), /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__row sb-summary__row--sub"
  }, /*#__PURE__*/React.createElement("span", null, "Service Fee"), /*#__PURE__*/React.createElement("b", null, KitData.money(fee))), /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__row sb-summary__row--sub"
  }, /*#__PURE__*/React.createElement("span", null, "VAT (16%)"), /*#__PURE__*/React.createElement("b", null, KitData.money(vat))), /*#__PURE__*/React.createElement("div", {
    className: "sb-summary__total"
  }, /*#__PURE__*/React.createElement("span", null, "Total"), /*#__PURE__*/React.createElement("b", null, KitData.money(total)))), /*#__PURE__*/React.createElement(Button, {
    size: "lg",
    fullWidth: true,
    icon: "lock",
    disabled: seatList.length === 0,
    onClick: () => onContinue({
      total,
      subtotal,
      fee,
      vat
    })
  }, "Continue to Checkout"), /*#__PURE__*/React.createElement("span", {
    className: "ed-aside__note"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "timer",
    size: 13
  }), " Seats held for 10 minutes"))));
}
Object.assign(__ds_scope, { SeatBooking });
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/web/SeatBooking.jsx", error: String((e && e.message) || e) }); }

// ui_kits/web/Success.jsx
try { (() => {
/** Payment success: animated check, booking summary, QR ticket, follow-up actions. */
function Success({
  event,
  selected,
  go
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc;
  const {
    Icon,
    Button,
    QRTicket,
    KitData
  } = NS;
  const e = event || KitData.EVENTS[0];
  const seats = Array.from(selected || ["A4", "A5"]).sort();
  return /*#__PURE__*/React.createElement("div", {
    className: "page page--center",
    "data-screen-label": "Payment Success"
  }, /*#__PURE__*/React.createElement("div", {
    className: "su-check"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 34,
    strokeWidth: 3
  })), /*#__PURE__*/React.createElement("h1", {
    className: "su-title"
  }, "You're going."), /*#__PURE__*/React.createElement("p", {
    className: "su-sub"
  }, "Booking ", /*#__PURE__*/React.createElement("b", {
    className: "su-code"
  }, "LV-2026-004821"), " confirmed \u2014 your QR ticket is below and in your inbox."), /*#__PURE__*/React.createElement("div", {
    className: "su-ticket"
  }, /*#__PURE__*/React.createElement(QRTicket, {
    event: e.title,
    date: e.date,
    venue: e.venue,
    seats: seats,
    tier: seats.some(s => s[0] === "A" || s[0] === "B") ? "VIP" : "Normal",
    code: "LV-2026-004821"
  })), /*#__PURE__*/React.createElement("div", {
    className: "su-actions"
  }, /*#__PURE__*/React.createElement(Button, {
    icon: "download"
  }, "Download Ticket"), /*#__PURE__*/React.createElement(Button, {
    variant: "secondary",
    icon: "calendar-plus"
  }, "Add to Calendar"), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    iconRight: "arrow-right",
    onClick: () => go("dashboard")
  }, "View My Bookings")));
}
Object.assign(__ds_scope, { Success });
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/web/Success.jsx", error: String((e && e.message) || e) }); }

// ui_kits/web/UserDashboard.jsx
try { (() => {
/** User dashboard: tabs over bookings, ticket actions, profile summary. */
function UserDashboard({
  go
}) {
  const NS = window.LimitlessVibesDesignSystem_a01bdc;
  const {
    Icon,
    Button,
    Tabs,
    Badge,
    Avatar,
    KitData
  } = NS;
  const [tab, setTab] = React.useState("Upcoming");
  const E = KitData.EVENTS;
  const bookings = {
    Upcoming: [{
      e: E[0],
      seats: "A4, A5",
      tier: "VIP",
      code: "LV-2026-004821",
      status: "Confirmed"
    }, {
      e: E[1],
      seats: "C12",
      tier: "Normal",
      code: "LV-2026-004966",
      status: "Confirmed"
    }],
    Past: [{
      e: E[3],
      seats: "B2, B3",
      tier: "VIP",
      code: "LV-2026-003107",
      status: "Attended"
    }, {
      e: E[5],
      seats: "D7",
      tier: "Normal",
      code: "LV-2026-002851",
      status: "Attended"
    }],
    Saved: [{
      e: E[4]
    }, {
      e: E[2]
    }],
    Tickets: [{
      e: E[0],
      seats: "A4, A5",
      tier: "VIP",
      code: "LV-2026-004821",
      status: "Confirmed"
    }]
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "page",
    "data-screen-label": "User Dashboard"
  }, /*#__PURE__*/React.createElement("header", {
    className: "page__head ud-head"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "lv-overline"
  }, "My Account"), /*#__PURE__*/React.createElement("h1", null, "Hi, Sarah")), /*#__PURE__*/React.createElement("div", {
    className: "ud-profile lv-glass"
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: "Sarah Haddad",
    size: 44
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, "Sarah Haddad"), /*#__PURE__*/React.createElement("span", null, "sarah@example.com")), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    size: "sm",
    icon: "settings"
  }, "Settings"))), /*#__PURE__*/React.createElement(Tabs, {
    tabs: ["Upcoming", "Past", "Saved", "Tickets"],
    active: tab,
    onChange: setTab
  }), /*#__PURE__*/React.createElement("div", {
    className: "ud-list"
  }, bookings[tab].map((b, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "ud-booking"
  }, /*#__PURE__*/React.createElement("img", {
    src: b.e.image,
    alt: b.e.title
  }), /*#__PURE__*/React.createElement("div", {
    className: "ud-booking__info"
  }, /*#__PURE__*/React.createElement("b", null, b.e.title), /*#__PURE__*/React.createElement("span", null, b.e.date, " \xB7 ", b.e.venue), b.seats ? /*#__PURE__*/React.createElement("span", {
    className: "ud-booking__seats"
  }, "Seats ", b.seats, " ", b.tier === "VIP" ? /*#__PURE__*/React.createElement(Badge, {
    variant: "vip",
    icon: "crown"
  }, "VIP") : /*#__PURE__*/React.createElement(Badge, {
    variant: "info"
  }, "Normal")) : /*#__PURE__*/React.createElement("span", {
    className: "ud-booking__seats"
  }, /*#__PURE__*/React.createElement(Badge, {
    variant: "gold"
  }, "Saved"), " From ", b.e.price, " JOD")), /*#__PURE__*/React.createElement("div", {
    className: "ud-booking__actions"
  }, b.code ? /*#__PURE__*/React.createElement(React.Fragment, null, tab === "Upcoming" || tab === "Tickets" ? /*#__PURE__*/React.createElement(Button, {
    size: "sm",
    icon: "qr-code",
    onClick: () => go("success")
  }, "View Ticket") : null, /*#__PURE__*/React.createElement(Button, {
    variant: "secondary",
    size: "sm",
    icon: "download"
  }, "Ticket"), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    size: "sm",
    icon: "receipt"
  }, "Invoice")) : /*#__PURE__*/React.createElement(Button, {
    size: "sm",
    onClick: () => go("event")
  }, "Book Now"))))));
}
Object.assign(__ds_scope, { UserDashboard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/web/UserDashboard.jsx", error: String((e && e.message) || e) }); }

__ds_ns.QRTicket = __ds_scope.QRTicket;

__ds_ns.Seat = __ds_scope.Seat;

__ds_ns.SeatLegend = __ds_scope.SeatLegend;

__ds_ns.EventCard = __ds_scope.EventCard;

__ds_ns.StatCard = __ds_scope.StatCard;

__ds_ns.TicketCard = __ds_scope.TicketCard;

__ds_ns.Avatar = __ds_scope.Avatar;

__ds_ns.Badge = __ds_scope.Badge;

__ds_ns.Button = __ds_scope.Button;

__ds_ns.Chip = __ds_scope.Chip;

__ds_ns.Icon = __ds_scope.Icon;

__ds_ns.IconButton = __ds_scope.IconButton;

__ds_ns.Logo = __ds_scope.Logo;

__ds_ns.Modal = __ds_scope.Modal;

__ds_ns.Toast = __ds_scope.Toast;

__ds_ns.Input = __ds_scope.Input;

__ds_ns.QuantityStepper = __ds_scope.QuantityStepper;

__ds_ns.SearchBar = __ds_scope.SearchBar;

__ds_ns.Select = __ds_scope.Select;

__ds_ns.Switch = __ds_scope.Switch;

__ds_ns.Navbar = __ds_scope.Navbar;

__ds_ns.Sidebar = __ds_scope.Sidebar;

__ds_ns.Tabs = __ds_scope.Tabs;

__ds_ns.AdminDashboard = __ds_scope.AdminDashboard;

__ds_ns.Checkout = __ds_scope.Checkout;

__ds_ns.EventDetails = __ds_scope.EventDetails;

__ds_ns.Events = __ds_scope.Events;

__ds_ns.KitData = __ds_scope.KitData;

__ds_ns.Landing = __ds_scope.Landing;

__ds_ns.SeatBooking = __ds_scope.SeatBooking;

__ds_ns.Success = __ds_scope.Success;

__ds_ns.UserDashboard = __ds_scope.UserDashboard;

})();
