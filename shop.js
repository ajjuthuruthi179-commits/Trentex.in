// Customer page. Customers can look, search, fill a cart and send an order on WhatsApp. They cannot change anything.
const BANDS = [["Under Rs 5,000", 0, 5000], ["Rs 5,000 to 10,000", 5000, 10000], ["Rs 10,000 to 20,000", 10000, 20000], ["Above Rs 20,000", 20000, 1e9]];
const KEY = "trentex-cart-v1";
const ICON = {
  filter: '<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>',
  sort: '<svg viewBox="0 0 24 24"><path d="M8 5v14M8 19l-3-3M8 19l3-3M16 19V5M16 5l-3 3M16 5l3 3"/></svg>'
};
let data = { items: [], shop: { whatsapp: "", promo: "", offerEnd: 0, banner: "" } }, ready = false, failed = "";
let cart = [], order = { name: "", phone: "", note: "" };
let sort = "new", filt = { bands: [], sizes: [], stock: false }, filtFor = "", query = "";
let pick = { id: 0, size: "", qty: 1, note: "" };
try { cart = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) {}
const item = (id) => data.items.find((i) => i.id === id);

function paintCart() {
  const n = cart.reduce((t, l) => t + l.qty, 0);
  $("cartn").textContent = n; $("cartn").hidden = n === 0;
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {}
}
function paintPromo() {
  const left = data.shop.offerEnd - Date.now(), clock = left > 0;
  $("promo").hidden = !data.shop.promo && !clock;
  const two = (n) => String(n).padStart(2, "0");
  const parts = clock ? [[Math.floor(left / 3600000), "hrs"], [Math.floor(left / 60000) % 60, "mins"], [Math.floor(left / 1000) % 60, "secs"]] : [];
  $("promoin").replaceChildren(h("span", {}, data.shop.promo || ""), ...(clock ? [h("div", { class: "clock" }, parts.flatMap(([v, t], n) => [n ? h("span", { style: "margin-top:3px" }, ":") : "", h("div", {}, h("b", {}, two(v)), t)]))] : []));
}
function tile(i) {
  const a = art(i);
  if (i.out) a.append(h("div", { class: "tag out" }, "Sold Out"));
  else if (i.old > i.price) a.append(h("div", { class: "tag" }, "Offer"));
  return h("a", { class: "card", href: "#dress-" + i.id }, a, h("h3", {}, i.name), priceLine(i));
}
function menu() {
  const close = () => d.remove();
  const d = h("div", { class: "drawer", onclick: (e) => { if (e.target === d) close(); } },
    h("nav", {}, h("h2", {}, h("img", { src: "logo-dark.png", alt: "TRENTEX", style: "height:22px;width:auto" })),
      h("a", { href: "#home", onclick: close }, "Home"),
      CATS.map((c) => h("a", { href: "#shop-" + c.id, onclick: close }, c.name)),
      h("a", { href: "#cart", onclick: close }, "Cart"),
      h("a", { class: "s", href: "owner.html" }, "Owner Login")));
  document.body.append(d);
}
function home() {
  const hero = h("section", { class: "hero", style: data.shop.banner ? "background-image:url('" + data.shop.banner + "')" : "" }, h("div", { class: "wrap" },
    h("small", {}, "Wedding collection"),
    h("h1", {}, "Wedding wear, stitched to your measure."),
    h("div", { class: "row" }, h("a", { class: "btn", href: "#shop-groom" }, "Groom Wear"), h("a", { class: "btn alt", href: "#shop-bride" }, "Bride Wear"))));
  return [hero, h("main", {}, h("div", { class: "wrap" },
    h("section", { class: "sec", style: "margin-top:0" }, h("h2", {}, "Shop by type"),
      h("div", { class: "cats" }, CATS.map((c) => h("a", { class: "cat", href: "#shop-" + c.id }, art({ cat: c.id, name: c.name, photo: (data.items.find((x) => x.cat === c.id && x.photo) || {}).photo }), c.name)))),
    h("section", { class: "sec" }, h("h2", {}, "New arrivals"),
      data.items.length ? h("div", { class: "grid" }, data.items.slice(0, 8).map(tile)) : h("div", { class: "empty" }, "New dresses are coming soon."))))];
}
function passes(i) {
  if (filt.stock && i.out) return false;
  if (filt.bands.length && !filt.bands.some((n) => i.price >= BANDS[n][1] && i.price < BANDS[n][2])) return false;
  if (filt.sizes.length && !sizeList(i).some((s) => filt.sizes.includes(s))) return false;
  return true;
}
function sorted(list) {
  const l = list.filter(passes);
  if (sort === "low") l.sort((a, b) => a.price - b.price);
  else if (sort === "high") l.sort((a, b) => b.price - a.price);
  else l.sort((a, b) => b.id - a.id);
  return l;
}
function openSort() {
  const close = sheet("Sort", ...[["new", "Newest first"], ["low", "Price low to high"], ["high", "Price high to low"]].map(([v, t]) =>
    h("label", { class: "opt" }, h("input", { type: "radio", name: "sortv", checked: sort === v, onchange: () => { sort = v; render(); close(); } }), t)));
}
function openFilter(all) {
  const sizes = [...new Set(all.flatMap(sizeList))];
  const close = sheet("Filter",
    h("b", {}, "Price"), ...BANDS.map(([t], n) => h("label", { class: "opt" }, h("input", { type: "checkbox", checked: filt.bands.includes(n), onchange: (e) => { filt.bands = e.target.checked ? [...filt.bands, n] : filt.bands.filter((x) => x !== n); render(); } }), t)),
    sizes.length ? h("b", {}, "Size") : null,
    sizes.length ? h("div", { class: "chips" }, sizes.map((s) => h("button", { class: "chip" + (filt.sizes.includes(s) ? " on" : ""), onclick: (e) => {
      filt.sizes = filt.sizes.includes(s) ? filt.sizes.filter((x) => x !== s) : [...filt.sizes, s]; e.target.classList.toggle("on"); render();
    } }, s))) : null,
    h("label", { class: "opt" }, h("input", { type: "checkbox", checked: filt.stock, onchange: (e) => { filt.stock = e.target.checked; render(); } }), "Hide sold out"),
    h("button", { class: "btn alt", onclick: () => { filt = { bands: [], sizes: [], stock: false }; render(); close(); } }, "Clear Filters"));
}
function listPage(title, all, crumb, cat) {
  const list = sorted(all), on = filt.bands.length + filt.sizes.length + (filt.stock ? 1 : 0);
  let strip = null;
  if (cat) { strip = h("div", { class: "strip", style: "background:linear-gradient(110deg," + cat.color + ",#111 140%)" }, h("span", {}, cat.name)); strip.insertAdjacentHTML("afterbegin", SVGOPEN + SHAPES[cat.art] + "</svg>"); }
  return [h("main", {}, h("div", { class: "wrap" },
    h("div", { class: "crumbs" }, h("a", { href: "#home" }, "Home"), " / ", crumb),
    h("h1", { class: "ptitle" }, title),
    cat ? h("p", { class: "pdesc" }, cat.text) : null, strip,
    h("div", { class: "count" }, list.length + (list.length === 1 ? " dress" : " dresses") + (on ? ", filtered" : "")),
    list.length ? h("div", { class: "grid" }, list.map(tile)) : h("div", { class: "empty" }, all.length ? "No dress matches these filters." : "Nothing here yet."))),
  h("div", { class: "fbar" },
    h("button", { onclick: () => openFilter(all) }, h("span", { innerHTML: ICON.filter }), "Filter" + (on ? " (" + on + ")" : "")),
    h("button", { onclick: openSort }, h("span", { innerHTML: ICON.sort }), "Sort"))];
}
function dress(id) {
  const i = item(id);
  if (!i) return h("main", {}, h("div", { class: "wrap empty" }, "This dress is not in the store any more. ", h("a", { href: "#home" }, "Go to home")));
  if (pick.id !== id) pick = { id, size: sizeList(i)[0] || "", qty: 1, note: "" };
  const sizes = sizeList(i), a = art(i, true), qtyBox = h("span", {}, pick.qty);
  if (i.out) a.append(h("div", { class: "tag out" }, "Sold Out"));
  const add = h("button", { class: "btn", disabled: i.out, onclick: () => {
    const line = cart.find((l) => l.id === i.id && l.size === pick.size && l.note === pick.note);
    if (line) line.qty += pick.qty; else cart.push({ id: i.id, size: pick.size, qty: pick.qty, note: pick.note });
    paintCart(); toast("Added to cart");
  } }, i.out ? "Sold Out" : "Add to Cart");
  return h("main", { style: "padding-bottom:0" }, h("div", { class: "wrap" },
    h("div", { class: "crumbs" }, h("a", { href: "#home" }, "Home"), " / ", h("a", { href: "#shop-" + i.cat }, catOf(i.cat).name), " / ", i.name),
    h("div", { class: "dress" }, a, h("div", { class: "info" },
      h("h1", {}, i.name), priceLine(i), h("p", {}, i.desc),
      sizes.length ? h("div", { class: "info", style: "gap:8px" }, h("b", {}, "Size"), h("div", { class: "chips" }, sizes.map((s) =>
        h("button", { class: "chip" + (s === pick.size ? " on" : ""), onclick: () => { pick.size = s; render(); } }, s)))) : null,
      h("div", { class: "info", style: "gap:8px" }, h("b", {}, i.cat === "fabric" ? "Metres" : "Quantity"), h("div", { class: "step", style: "align-self:flex-start" },
        h("button", { "aria-label": "Less", onclick: () => { pick.qty = Math.max(1, pick.qty - 1); qtyBox.textContent = pick.qty; } }, "-"), qtyBox,
        h("button", { "aria-label": "More", onclick: () => { pick.qty = Math.min(99, pick.qty + 1); qtyBox.textContent = pick.qty; } }, "+"))),
      i.cat === "stitch" ? h("label", { class: "f" }, "Tell us what you want stitched",
        h("textarea", { class: "in", id: "pnote", placeholder: "Fabric, colour, design, when you need it", value: pick.note, oninput: (e) => { pick.note = e.target.value; } })) : null,
      i.cat === "stitch" ? h("div", { class: "fact" }, "This is a starting rate. We confirm the final price after we see the design.") : null,
      h("div", { class: "buy" }, h("div", { class: "row", style: "flex-wrap:nowrap" }, add, h("a", { class: "btn alt", href: "#cart" }, "Go to Cart")))))));
}
const lineTotal = (l) => { const i = item(l.id); return i ? i.price * l.qty : 0; };
function cartPage() {
  cart = cart.filter((l) => item(l.id));
  const total = cart.reduce((t, l) => t + lineTotal(l), 0);
  if (!cart.length) return h("main", {}, h("div", { class: "wrap empty" }, h("h2", {}, "Your cart is empty"), h("p", {}, "Open a dress and press Add to Cart."), h("a", { class: "btn", href: "#home" }, "Keep Shopping")));
  const hasStitch = cart.some((l) => item(l.id).cat === "stitch");
  return h("main", {}, h("div", { class: "wrap" }, h("h1", { class: "ptitle", style: "margin-bottom:10px" }, "Your cart"),
    h("div", { class: "cols" },
      h("div", { class: "lines" }, cart.map((l, n) => {
        const i = item(l.id);
        return h("div", { class: "line" }, art(i), h("div", {}, h("h3", {}, i.name),
          h("small", {}, [l.size ? "Size " + l.size : "", i.cat === "fabric" ? l.qty + " metres" : ""].filter(Boolean).join(", ")),
          l.note ? h("div", { class: "fact", style: "border:0;padding:4px 0 0" }, l.note) : null,
          h("div", { style: "margin-top:8px" }, i.cat === "fabric" ? null : h("div", { class: "step" },
            h("button", { "aria-label": "Less", onclick: () => { l.qty = Math.max(1, l.qty - 1); paintCart(); render(); } }, "-"), h("span", {}, l.qty),
            h("button", { "aria-label": "More", onclick: () => { l.qty += 1; paintCart(); render(); } }, "+")),
            h("button", { class: "btn alt small", style: "margin-left:8px", onclick: () => { cart.splice(n, 1); paintCart(); render(); } }, "Remove"))),
          h("b", {}, rs(lineTotal(l))));
      })),
      h("div", { class: "box" }, h("div", { class: "sum", style: "padding:0" }, h("span", {}, "Total"), h("span", {}, rs(total))),
        hasStitch ? h("div", { class: "fact", style: "border:0;padding:0" }, "Stitching rates are starting rates. We confirm the final price with you.") : null,
        h("label", { class: "f" }, "Your name", h("input", { class: "in", id: "oname", value: order.name, oninput: (e) => { order.name = e.target.value; } })),
        h("label", { class: "f" }, "Phone number", h("input", { class: "in", id: "ophone", inputmode: "tel", value: order.phone, oninput: (e) => { order.phone = e.target.value; } })),
        h("label", { class: "f" }, "Message for the shop (optional)", h("textarea", { class: "in", id: "onote", value: order.note, oninput: (e) => { order.note = e.target.value; } })),
        h("button", { class: "btn", onclick: () => {
          if (!order.name.trim() || order.phone.replace(/\D/g, "").length < 10) return toast("Enter your name and a 10 digit phone number");
          location.hash = "confirm";
        } }, "Confirm Order")))));
}
function orderText() {
  const lines = cart.map((l, n) => {
    const i = item(l.id);
    return (n + 1) + ". " + i.name + (l.size ? ", Size " + l.size : "") + ", " + l.qty + (i.cat === "fabric" ? " metres" : "") + " x " + rs(i.price) + " = " + rs(lineTotal(l)) + (l.note ? "\n   Note: " + l.note : "");
  });
  const out = ["New order from TRENTEX.IN", "Name: " + order.name.trim(), "Phone: " + order.phone.trim(), "", ...lines, "", "Total: " + rs(cart.reduce((t, l) => t + lineTotal(l), 0))];
  if (order.note.trim()) out.push("Message: " + order.note.trim());
  return out.join("\n");
}
function confirmPage() {
  if (!cart.length) return cartPage();
  const text = orderText(), number = data.shop.whatsapp.replace(/\D/g, "");
  const link = "https://wa.me/" + number + "?text=" + encodeURIComponent(text);
  return h("main", {}, h("div", { class: "wrap", style: "max-width:640px" },
    h("div", { class: "crumbs" }, h("a", { href: "#cart" }, "Back to cart")),
    h("h1", { class: "ptitle", style: "margin-bottom:12px" }, "Check your order"),
    h("div", { class: "box" }, h("div", { class: "msg" }, text),
      number ? h("a", { class: "btn", href: link, target: "_blank", rel: "noopener" }, "Send Order on WhatsApp") : h("div", { class: "fact", style: "border:0;padding:0" }, "The shop number is not set yet. Copy the order and send it to the shop."),
      h("button", { class: "btn alt", onclick: async () => { try { await navigator.clipboard.writeText(text); toast("Order text copied"); } catch (e) { toast("Press and hold the text to copy"); } } }, "Copy Order Text"),
      h("div", { class: "fact", style: "border:0;padding:0" }, "WhatsApp opens with your order written. Press send there. The order is placed only after you send it."),
      h("button", { class: "btn alt small", onclick: () => { cart = []; order = { name: "", phone: "", note: "" }; paintCart(); location.hash = "home"; } }, "Clear Cart After Sending"))));
}

function render() {
  paintPromo(); paintCart();
  if (!ready) return $("app").replaceChildren(h("div", { class: failed ? "empty wrap" : "loading" }, failed || "Loading"));
  const route = location.hash.slice(1) || "home", isList = route.startsWith("shop-") || route === "search";
  if (isList && filtFor !== route) { filt = { bands: [], sizes: [], stock: false }; sort = "new"; filtFor = route; }
  if (!isList) filtFor = "";
  let page;
  if (route.startsWith("shop-")) { const c = catOf(route.slice(5)); page = listPage(c.name, data.items.filter((i) => i.cat === c.id), c.name, c); }
  else if (route.startsWith("dress-")) page = dress(Number(route.slice(6)));
  else if (route === "search") { const q = query.trim().toLowerCase(); page = listPage("Search", q ? data.items.filter((i) => (i.name + " " + catOf(i.cat).name).toLowerCase().includes(q)) : [], "Search", null); }
  else if (route === "cart") page = cartPage();
  else if (route === "confirm") page = confirmPage();
  else page = home();
  $("app").replaceChildren(...[page].flat());
}
async function refresh(first) {
  if (!db) { failed = "This site is not connected yet. Open config.js and paste the Supabase address and key."; return render(); }
  const got = await loadStore();
  if (got.error) { if (first) { failed = "Could not load the dresses. Please try again."; render(); } return; }
  const before = JSON.stringify(data);
  data = got; ready = true; failed = "";
  if (first || JSON.stringify(data) !== before) {
    // Keep the open filter sheet and typed text safe: only redraw when the shop data changed.
    if (!document.querySelector(".sheet") && !document.activeElement.matches?.("input,textarea")) render(); else paintPromo();
  }
}
let lastHash = location.hash;
window.addEventListener("hashchange", () => { render(); if (location.hash !== lastHash) window.scrollTo(0, 0); lastHash = location.hash; });
$("cartbtn").onclick = () => { location.hash = "cart"; };
$("menubtn").onclick = menu;
$("srchbtn").onclick = () => { $("srow").hidden = !$("srow").hidden; if (!$("srow").hidden) $("q").focus(); };
$("q").oninput = (e) => { query = e.target.value; if (location.hash !== "#search") location.hash = "search"; else render(); };
setInterval(paintPromo, 1000);
setInterval(() => refresh(false), 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(false); });
render();
refresh(true);
