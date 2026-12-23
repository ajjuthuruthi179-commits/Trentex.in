// Shared helpers for the customer page and the owner page.
const CATS = [
  { id: "groom", name: "Groom Wear", art: "coat", color: "#1f1f22", text: "Sherwanis, bandhgala suits and indo western sets for the groom." },
  { id: "bride", name: "Bride Wear", art: "flare", color: "#7a1c26", text: "Lehengas, sarees and gowns for the bride and the family." },
  { id: "stitch", name: "Stitching", art: "tape", color: "#3a3a3f", text: "Tell us what you want stitched. We take the measure and stitch it to fit." },
  { id: "fabric", name: "Fabrics", art: "roll", color: "#3f5a6b", text: "Silk, velvet, brocade and net, sold by the metre." }
];
const SIZES = { groom: "S, M, L, XL, XXL", bride: "XS, S, M, L, XL", stitch: "", fabric: "" };
const UNIT = { stitch: "from", fabric: "per metre" };
const SHAPES = {
  coat: '<path d="M38 20 L50 30 L62 20 L80 28 L86 72 L74 74 L72 118 L28 118 L26 74 L14 72 L20 28 Z"/><path d="M50 30 V118"/><circle cx="55" cy="52" r="1.6"/><circle cx="55" cy="68" r="1.6"/><circle cx="55" cy="84" r="1.6"/>',
  flare: '<path d="M40 16 L60 16 L64 42 L36 42 Z"/><path d="M36 46 L64 46 L92 120 L8 120 Z"/><path d="M50 46 V120 M43 46 L30 120 M57 46 L70 120"/>',
  roll: '<ellipse cx="50" cy="44" rx="28" ry="9"/><path d="M22 44 V100 A28 9 0 0 0 78 100 V44"/><ellipse cx="50" cy="44" rx="10" ry="3"/><path d="M26 62 Q50 72 74 62 M26 80 Q50 90 74 80"/>',
  tape: '<rect x="8" y="58" width="84" height="20" rx="3"/><path d="M18 58 v7 M28 58 v10 M38 58 v7 M48 58 v10 M58 58 v7 M68 58 v10 M78 58 v7 M88 58 v10"/><path d="M30 30 L70 100"/><ellipse cx="68" cy="97" rx="2.4" ry="5" transform="rotate(-30 68 97)"/>'
};
const SVGOPEN = '<svg viewBox="0 0 100 130" preserveAspectRatio="xMidYMid meet" fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.6)" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">';
const ATTRS = ["style", "href", "target", "rel", "type", "placeholder", "for", "aria-label", "accept", "inputmode", "id", "autocomplete", "role", "name", "src", "alt"];

const $ = (id) => document.getElementById(id);
const db = (window.supabase && !SUPABASE_URL.includes("PASTE")) ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const rs = (v) => "Rs " + Number(v).toLocaleString("en-IN");
const catOf = (id) => CATS.find((c) => c.id === id) || CATS[0];
const sizeList = (i) => (i.sizes || "").split(",").map((s) => s.trim()).filter(Boolean);

function h(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v === false || v == null) continue;
    if (k === "class") n.className = v;
    else if (ATTRS.includes(k)) n.setAttribute(k, v);
    else n[k] = v;
  }
  for (const kid of kids.flat(3)) if (kid != null && kid !== false) n.append(kid.nodeType ? kid : document.createTextNode(kid));
  return n;
}
function toast(text) {
  const t = h("div", { role: "status", style: "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(76px + env(safe-area-inset-bottom,0px));background:#171717;color:#fff;padding:12px 18px;z-index:70;font-size:15px;border-radius:2px;max-width:90vw;box-shadow:0 4px 18px rgba(0,0,0,.35)" }, text);
  document.body.append(t); setTimeout(() => t.remove(), 2200);
}
function sheet(title, ...body) {
  const close = () => back.remove();
  const back = h("div", { class: "sheet", onclick: (e) => { if (e.target === back) close(); } },
    h("div", {}, h("h2", {}, title), ...body, h("button", { class: "btn", onclick: close }, "Done")));
  document.body.append(back);
  return close;
}
function mapRow(r) {
  return { id: r.id, cat: r.cat, name: r.name, price: Number(r.price), old: Number(r.old_price || 0), sizes: r.sizes || "", desc: r.description || "", photo: r.photo_url || "", out: !!r.sold_out };
}
async function loadStore() {
  const [d, s] = await Promise.all([
    db.from("dresses").select("*").order("id", { ascending: false }),
    db.from("shop_settings").select("*").eq("id", 1).maybeSingle()
  ]);
  if (d.error || s.error) return { error: (d.error || s.error).message };
  const x = s.data || {};
  return { items: d.data.map(mapRow), shop: { whatsapp: x.whatsapp || "", promo: x.promo || "", offerEnd: x.offer_end ? new Date(x.offer_end).getTime() : 0, banner: x.banner_url || "" } };
}
function art(i, big) {
  const wrap = h("div", { class: "art", style: "background:linear-gradient(165deg," + catOf(i.cat).color + ",#111 135%)" });
  if (i.photo) wrap.append(h("img", { src: i.photo, alt: i.name, loading: "lazy" }));
  else {
    wrap.innerHTML = SVGOPEN + (SHAPES[catOf(i.cat).art] || SHAPES.coat) + "</svg>";
    if (big) wrap.append(h("div", { style: "position:absolute;left:0;right:0;bottom:12px;text-align:center;color:rgba(255,255,255,.7);font-size:12px;letter-spacing:.12em;text-transform:uppercase" }, "Photo coming soon"));
  }
  return wrap;
}
function priceLine(i) {
  const off = i.old && i.old > i.price ? Math.round((1 - i.price / i.old) * 100) : 0;
  return h("div", { class: "price" },
    UNIT[i.cat] === "from" ? h("span", {}, "from") : null, rs(i.price),
    i.old > i.price ? h("s", {}, rs(i.old)) : null, off ? h("em", {}, off + " percent off") : null,
    UNIT[i.cat] === "per metre" ? h("span", {}, "per metre") : null);
}
// Shrinks a photo on the phone before it is uploaded.
function shrink(file, max) {
  return new Promise((ok, bad) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onerror = () => { URL.revokeObjectURL(url); bad(new Error("not a picture")); };
    im.onload = () => {
      const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? ok(b) : bad(new Error("could not shrink"))), "image/jpeg", 0.85);
    };
    im.src = url;
  });
}
