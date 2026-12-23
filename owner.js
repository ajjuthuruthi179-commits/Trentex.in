// Owner page. Only a logged in owner can add, edit, hide or delete dresses. The database enforces this too.
let data = { items: [], shop: { whatsapp: "", promo: "", offerEnd: 0, banner: "" } }, signedIn = false, askSure = null, busy = false;
const pad = (n) => String(n).padStart(2, "0");
const localInput = (ms) => { const d = new Date(ms); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const item = (id) => data.items.find((i) => i.id === id);

function show(...nodes) { $("app").replaceChildren(...nodes.flat()); }
function fail(text) { show(h("main", {}, h("div", { class: "wrap empty" }, text))); }

async function uploadPhoto(file, max) {
  const blob = await shrink(file, max);
  const path = Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".jpg";
  const up = await db.storage.from("dress-photos").upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw up.error;
  return db.storage.from("dress-photos").getPublicUrl(path).data.publicUrl;
}
function dropPhoto(url) {
  const m = url && url.split("/dress-photos/")[1];
  if (m) db.storage.from("dress-photos").remove([decodeURIComponent(m)]);
}
async function reload() {
  const got = await loadStore();
  if (got.error) return toast("Could not load. " + got.error);
  data = got;
}

function loginPage() {
  const email = h("input", { class: "in", id: "email", type: "email", autocomplete: "username" });
  const pw = h("input", { class: "in", id: "pw", type: "password", autocomplete: "current-password" });
  const go = async () => {
    if (!email.value.trim() || !pw.value) return toast("Enter your email and password");
    const { error } = await db.auth.signInWithPassword({ email: email.value.trim(), password: pw.value });
    if (error) return toast("Login failed. " + error.message);
    start();
  };
  pw.onkeydown = (e) => { if (e.key === "Enter") go(); };
  show(h("main", {}, h("div", { class: "wrap login" }, h("h1", { class: "ptitle", style: "margin-bottom:12px" }, "Owner Login"),
    h("div", { class: "box" }, h("label", { class: "f" }, "Email", email), h("label", { class: "f" }, "Password", pw),
      h("button", { class: "btn", onclick: go }, "Log In"),
      h("a", { href: "index.html", class: "fact", style: "border:0;padding:0" }, "Back to the customer page")))));
}
function panel() {
  const sure = (key, label, run) => h("button", { class: "btn small " + (askSure === key ? "warn" : "alt"), onclick: () => {
    if (askSure === key) { askSure = null; run(); } else { askSure = key; route(); setTimeout(() => { if (askSure === key) { askSure = null; route(); } }, 3500); }
  } }, askSure === key ? "Press Again to " + label : label);
  const wa = h("input", { class: "in", id: "wa", inputmode: "tel", value: data.shop.whatsapp, placeholder: "916282069374" });
  const promo = h("input", { class: "in", id: "pr", value: data.shop.promo, placeholder: "Offer line shown at the top" });
  const end = h("input", { class: "in", id: "pe", type: "datetime-local", value: data.shop.offerEnd ? localInput(data.shop.offerEnd) : "" });
  const ban = h("input", { id: "bf", type: "file", accept: "image/*", onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      toast("Uploading banner");
      const url = await uploadPhoto(f, 1600);
      const { error } = await db.from("shop_settings").update({ banner_url: url }).eq("id", 1);
      if (error) throw error;
      dropPhoto(data.shop.banner); await reload(); toast("Banner saved"); route();
    } catch (err) { toast("Banner not saved. " + (err.message || "")); }
  } });
  const list = data.items;
  show(h("main", {}, h("div", { class: "wrap", style: "max-width:760px" },
    h("div", { class: "head" }, h("h1", {}, "Owner Panel"), h("div", { class: "row" },
      h("a", { class: "btn alt small", href: "index.html" }, "See Customer View"),
      h("button", { class: "btn alt small", onclick: async () => { await db.auth.signOut(); signedIn = false; loginPage(); } }, "Log Out"))),
    h("div", { class: "stats" },
      h("div", { class: "stat" }, h("b", {}, list.length), h("span", {}, "Dresses")),
      h("div", { class: "stat" }, h("b", {}, list.filter((i) => i.out).length), h("span", {}, "Sold out")),
      h("div", { class: "stat" }, h("b", {}, list.filter((i) => !i.photo).length), h("span", {}, "No photo"))),
    h("div", { class: "sec" }, h("div", { class: "row", style: "justify-content:space-between;align-items:center" }, h("h2", {}, "Dresses"), h("a", { class: "btn small", href: "#new" }, "Add New Dress")),
      list.length ? h("div", {}, list.map((i) => h("div", { class: "orow" }, art(i), h("div", {}, h("h3", {}, i.name),
        h("small", {}, catOf(i.cat).name + ", " + rs(i.price) + (UNIT[i.cat] === "per metre" ? " per metre" : UNIT[i.cat] === "from" ? " from" : "")),
        i.out ? h("div", { style: "color:var(--sale);font-weight:500;font-size:14px" }, "Sold out") : null),
        h("div", { class: "row" },
          h("a", { class: "btn alt small", href: "#edit-" + i.id }, "Edit"),
          h("button", { class: "btn alt small", onclick: async () => {
            const { error } = await db.from("dresses").update({ sold_out: !i.out }).eq("id", i.id);
            if (error) return toast("Not saved. " + error.message);
            await reload(); route();
          } }, i.out ? "Mark Available" : "Mark Sold Out"),
          sure("del" + i.id, "Delete", async () => {
            const { error } = await db.from("dresses").delete().eq("id", i.id);
            if (error) return toast("Not deleted. " + error.message);
            dropPhoto(i.photo); await reload(); route();
          }))))) : h("div", { class: "empty" }, "No dresses yet. Press Add New Dress.")),
    h("div", { class: "sec" }, h("h2", {}, "Shop settings"), h("div", { class: "box" },
      h("label", { class: "f" }, "WhatsApp number for orders, with country code", wa),
      h("label", { class: "f" }, "Offer line at the top (empty to hide)", promo),
      h("label", { class: "f" }, "Offer ends at (shows a countdown, empty for none)", end),
      h("label", { class: "f" }, "Home page banner photo", ban),
      h("button", { class: "btn small", style: "align-self:flex-start", onclick: async () => {
        const { error } = await db.from("shop_settings").update({ whatsapp: wa.value.replace(/\D/g, ""), promo: promo.value.trim(), offer_end: end.value ? new Date(end.value).toISOString() : null }).eq("id", 1);
        if (error) return toast("Not saved. " + error.message);
        await reload(); toast("Saved");
      } }, "Save Settings"),
      data.shop.banner ? sure("banner", "Remove Banner", async () => {
        const { error } = await db.from("shop_settings").update({ banner_url: "" }).eq("id", 1);
        if (error) return toast("Not removed. " + error.message);
        dropPhoto(data.shop.banner); await reload(); route();
      }) : null)))));
}
function editPage(id) {
  const isNew = id === 0, base = isNew ? { cat: "groom", name: "", price: 0, old: 0, sizes: SIZES.groom, desc: "", photo: "", out: false } : item(id);
  if (!base) return panel();
  const f = { ...base };
  const name = h("input", { class: "in", id: "en", value: f.name });
  const cat = h("select", { class: "in", id: "ec" }, CATS.map((c) => h("option", { value: c.id, selected: c.id === f.cat }, c.name)));
  const price = h("input", { class: "in", id: "ep", inputmode: "numeric", value: f.price || "" });
  const old = h("input", { class: "in", id: "eo", inputmode: "numeric", value: f.old || "" });
  const sizes = h("input", { class: "in", id: "es", value: f.sizes, placeholder: "S, M, L, XL" });
  const desc = h("textarea", { class: "in", id: "ed", value: f.desc });
  const preview = h("div", { style: "width:140px" }, art(f));
  let newFile = null;
  const file = h("input", { id: "ef", type: "file", accept: "image/*", onchange: (e) => {
    newFile = e.target.files[0] || null;
    if (newFile) { f.photo = URL.createObjectURL(newFile); preview.replaceChildren(art(f)); }
  } });
  cat.onchange = () => { if (isNew || !sizes.value.trim() || Object.values(SIZES).includes(sizes.value)) sizes.value = SIZES[cat.value]; f.cat = cat.value; if (!f.photo) preview.replaceChildren(art(f)); };
  const saveBtn = h("button", { class: "btn", onclick: async () => {
    if (busy) return;
    if (!name.value.trim()) return toast("Enter a name");
    if (!(Number(price.value) > 0)) return toast("Enter a price above zero");
    busy = true; saveBtn.disabled = true; saveBtn.textContent = "Saving";
    try {
      let photo = base.photo || "";
      if (newFile) { photo = await uploadPhoto(newFile, 1000); if (base.photo) dropPhoto(base.photo); }
      else if (!f.photo) { if (base.photo) dropPhoto(base.photo); photo = ""; }
      const row = { cat: cat.value, name: name.value.trim(), price: Number(price.value), old_price: Number(old.value) || 0, sizes: sizes.value.trim(), description: desc.value.trim(), photo_url: photo };
      const { error } = isNew ? await db.from("dresses").insert(row) : await db.from("dresses").update(row).eq("id", id);
      if (error) throw error;
      await reload(); toast("Saved"); location.hash = "";
    } catch (err) { toast("Not saved. " + (err.message || "")); }
    busy = false; saveBtn.disabled = false; saveBtn.textContent = "Save";
  } }, "Save");
  show(h("main", {}, h("div", { class: "wrap", style: "max-width:640px" },
    h("div", { class: "crumbs" }, h("a", { href: "#" }, "Owner Panel"), " / ", isNew ? "Add New Dress" : "Edit"),
    h("h1", { class: "ptitle", style: "margin-bottom:12px" }, isNew ? "Add New Dress" : "Edit Dress"),
    h("div", { class: "box" },
      h("label", { class: "f" }, "Name", name), h("label", { class: "f" }, "Type", cat),
      h("label", { class: "f" }, "Price in rupees (for fabric, price of one metre)", price),
      h("label", { class: "f" }, "Old price if there is an offer (optional)", old),
      h("label", { class: "f" }, "Sizes, separated by commas (leave empty for none)", sizes),
      h("label", { class: "f" }, "Description", desc),
      h("div", { class: "f" }, "Photo", preview, file, base.photo ? h("button", { class: "btn alt small", style: "align-self:flex-start", onclick: () => { f.photo = ""; newFile = null; file.value = ""; preview.replaceChildren(art(f)); } }, "Remove Photo") : null),
      h("div", { class: "row" }, saveBtn, h("a", { class: "btn alt", href: "#" }, "Cancel"))))));
}
function route() {
  if (!signedIn) return;
  const r = location.hash.slice(1);
  if (r === "new") editPage(0);
  else if (r.startsWith("edit-")) editPage(Number(r.slice(5)));
  else panel();
}
async function start() {
  if (!db) return fail("This site is not connected yet. Open config.js and paste the Supabase address and key.");
  const { data: { session } } = await db.auth.getSession();
  if (!session) return loginPage();
  const who = await db.from("owners").select("user_id").maybeSingle();
  if (who.error || !who.data) { await db.auth.signOut(); loginPage(); return toast("This login is not the owner."); }
  await reload();
  signedIn = true;
  route();
}
window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });
start();
