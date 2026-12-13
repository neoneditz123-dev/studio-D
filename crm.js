/* =====================================================================
   Studio D CRM  (loaded by index.html, shown inside the Owner dashboard)
   Customers · Bookings · Receipts · Messages
   Data: Supabase tables crm_* when configured (see supabase-crm.sql),
         otherwise this browser's storage (preview mode).
   Uses globals from index.html: sb, LS, esc, toast, adm, A, adminView
   ===================================================================== */
(function () {
"use strict";
const E = s => esc(s);
const T = { customers: [], bookings: [], receipts: [], messages: [] };
const S = { cq: "", cf: "all", rq: "", rf: "all", bf: "open", hist: "", q: null, err: "",
  draft: { aud: "followers", tag: "", cid: "", tpl: "", text: "", stop: true } };

/* ---------- helpers ---------- */
const money = n => "₹" + (Math.round((+n || 0) * 100) / 100).toLocaleString("en-IN");
const d10 = p => String(p || "").replace(/\D/g, "").slice(-10);
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const fmtD = s => { if (!s) return ""; const d = new Date(String(s).length <= 10 ? s + "T00:00" : s); return isNaN(d) ? s : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); };
const waLink = (p, t) => "https://wa.me/91" + d10(p) + "?text=" + encodeURIComponent(t);
const cust = id => T.customers.find(c => c.id == id);
const studio = () => ({ name: "Studio D", ...(window.A && A.info || {}) });
const site = () => /^https?:/.test(location.href) ? location.origin + location.pathname.replace(/[^\/]*$/, "") : "";
const STATUS = ["Enquiry", "Confirmed", "Shot done", "Editing", "Ready", "Delivered", "Cancelled"];
const SCOL = { Enquiry: "y", Confirmed: "g", "Shot done": "n", Editing: "n", Ready: "g", Delivered: "n", Cancelled: "r" };
const PRESETS = ["Passport photos (6 copies)", "Passport photos (12 copies)", "Stamp size photos", "4x6 print", "5x7 print", "8x12 print", "Photo frame", "Album design", "Album print", "Newborn shoot", "Maternity shoot", "Pre-wedding shoot", "Wedding photography", "Birthday shoot", "Outdoor shoot", "Photo restoration", "Edited soft copies"];

/* ---------- storage ---------- */
const tbl = c => "crm_" + c;
const row = r => ({ ...r.data, id: r.id, created: r.created_at });
const store = {
  async list(c) {
    if (sb) { const { data, error } = await sb.from(tbl(c)).select("*").order("id", { ascending: false }).limit(2000); if (error) throw error; return data.map(row); }
    return LS.get(tbl(c), []);
  },
  async add(c, o) {
    if (sb) { const { data, error } = await sb.from(tbl(c)).insert({ data: o }).select().single(); if (error) throw error; return row(data); }
    const a = LS.get(tbl(c), []), r = { ...o, id: Date.now() * 1000 + Math.floor(Math.random() * 1000), created: new Date().toISOString() };
    a.unshift(r); if (!LS.set(tbl(c), a)) throw new Error("Browser storage is full. Connect Supabase for unlimited data."); return r;
  },
  async upd(c, o) {
    const { id, created, ...d } = o;
    if (sb) { const { error } = await sb.from(tbl(c)).update({ data: d }).eq("id", id); if (error) throw error; }
    else LS.set(tbl(c), LS.get(tbl(c), []).map(x => x.id == id ? { ...d, id, created: x.created } : x));
  },
  async del(c, id) {
    if (sb) { const { error } = await sb.from(tbl(c)).delete().eq("id", id); if (error) throw error; }
    else LS.set(tbl(c), LS.get(tbl(c), []).filter(x => x.id != id));
  }
};

/* website follow / enquiry submissions -> customers & bookings (de-duplicated by phone) */
async function syncInbox() {
  let box = []; try { box = await store.list("inbox"); } catch (e) { return 0; }
  let n = 0;
  for (const it of box.reverse()) {
    const p = d10(it.phone); if (p.length !== 10) { await store.del("inbox", it.id); continue; }
    let c = T.customers.find(x => d10(x.phone) === p), isNew = false;
    if (!c) { c = await store.add("customers", { name: it.name || "Unknown", phone: p, email: it.email || "", source: it.kind === "follow" ? "follow" : "enquiry", following: false, tags: [], notes: "" }); T.customers.unshift(c); isNew = true; }
    if (it.kind === "follow") {
      c.following = true; c.followedAt = it.at || new Date().toISOString(); if (it.email && !c.email) c.email = it.email; await store.upd("customers", c); n++;
    } else {
      const b = await store.add("bookings", { customer_id: c.id, type: it.type || "", date: it.date || "", status: "Enquiry", quote: 0, notes: "From website booking form" }); T.bookings.unshift(b); n++;
    }
    await store.del("inbox", it.id);
  }
  return n;
}
async function load(sync) {
  let n = 0; S.err = "";
  try { for (const c of Object.keys(T)) T[c] = await store.list(c); if (sync) n = await syncInbox(); }
  catch (e) { S.err = /relation|does not exist|schema cache/i.test(e.message || "") ? "CRM tables are missing in Supabase. Run supabase-crm.sql once in the Supabase SQL Editor." : (e.message || String(e)); }
  return n;
}
const redraw = () => { const st = adm.scrollTop; adminView(); adm.scrollTop = st; };
const refresh = async () => { await load(false); redraw(); };

/* ---------- money / receipts ---------- */
const calc = r => {
  const sub = (r.items || []).reduce((s, i) => s + (+i.q || 0) * (+i.r || 0), 0), total = Math.max(0, sub - (+r.discount || 0)),
    paid = (r.payments || []).reduce((s, p) => s + (+p.amount || 0), 0), bal = Math.max(0, total - paid);
  return { sub, total, paid, bal, status: paid <= 0 ? "Unpaid" : paid >= total ? "Paid" : "Partial" };
};
const RCOL = { Paid: "g", Partial: "y", Unpaid: "r" };
const custRc = id => T.receipts.filter(r => r.customer_id == id);
const custBal = id => custRc(id).reduce((s, r) => s + calc(r).bal, 0);
function nextNo() {
  const y = new Date().getFullYear(), pre = "SD-" + y + "-";
  const mx = T.receipts.reduce((m, r) => (r.no || "").startsWith(pre) ? Math.max(m, parseInt(r.no.slice(pre.length)) || 0) : m, 0);
  return pre + String(mx + 1).padStart(4, "0");
}

/* ---------- messages ---------- */
const TPL = {
  welcome: ["Welcome (new follower)", "Hi {name}, thanks for following Studio D! 📸 You'll get new work, offers and photo-ready alerts here."],
  newwork: ["New photos added", "Hi {name}, we've added new photos to the Studio D gallery. Have a look: {site}"],
  offer: ["Offer / discount", "Hi {name}, special offer at Studio D: [write your offer here]. Call or WhatsApp {phone} to book your shoot."],
  festival: ["Festival wishes", "Warm festival wishes to you and your family from all of us at Studio D! 🎉"],
  booked: ["Booking confirmed", "Hi {name}, your {type} shoot at Studio D is confirmed for {date}. See you then! 📸"],
  ready: ["Photos / album ready", "Hi {name}, your photos are ready for pickup at Studio D. We're open {hours}."],
  thanks: ["Thank you / feedback", "Thank you {name} for choosing Studio D! We hope you love your photos. A review on Google would mean a lot to us 🙏"],
  reminder: ["Payment reminder", "Hi {name}, a gentle reminder from Studio D: balance of {balance} is pending for receipt {receipt}. UPI: {upi}. Thank you!"],
  custom: ["Write my own", ""]
};
const fill = (t, ctx) => t.replace(/\{(\w+)\}/g, (m, k) => ctx[k] !== undefined && ctx[k] !== "" ? ctx[k] : m);
function ctxFor(c, x) {
  const st = studio(), due = custRc(c.id).filter(r => calc(r).bal > 0);
  return { name: c.name, phone: st.phone || "", hours: st.hours || "", upi: st.upi || "(ask us)", studio: "Studio D", site: site() || "our website",
    balance: money(due.reduce((s, r) => s + calc(r).bal, 0)), receipt: due.length ? due[0].no : "", type: "", date: "", ...x };
}
async function logMsg(c, text, channel, kind) {
  try { const m = await store.add("messages", { customer_id: c.id || null, name: c.name, phone: d10(c.phone), text, channel, kind: kind || "", at: new Date().toISOString() }); T.messages.unshift(m); } catch (e) { console.warn(e); }
}
function sendWA(c, text, kind) {
  window.open(waLink(c.phone, text), "_blank");
  return logMsg(c, text, "whatsapp", kind);
}

/* ---------- modal helper ---------- */
function modal(html, wide) {
  const m = document.createElement("div"); m.className = "cm";
  m.innerHTML = `<div class="cmb ${wide ? "w" : ""}">${html}</div>`;
  document.body.append(m);
  const close = () => { m.remove(); document.removeEventListener("keydown", esc_); };
  const esc_ = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", esc_);
  m.querySelectorAll("[data-x]").forEach(b => b.onclick = close);
  return { m, close, q: s => m.querySelector(s) };
}
const showErr = (M, t) => { const e = M.q("#mE"); if (e) { e.textContent = t; e.style.display = ""; } };

/* ---------- customer picker used by booking + receipt forms ---------- */
const custPicker = sel => `<label>Customer<select name="cid"><option value="">— new customer (fill below) —</option>${T.customers.map(c => `<option value="${c.id}" ${c.id == sel ? "selected" : ""}>${E(c.name)} · ${E(c.phone)}</option>`).join("")}</select></label>
<div class="row2"><label>New customer name<input name="nn" autocomplete="off"></label><label>New customer phone<input name="np" type="tel" inputmode="tel" autocomplete="off"></label></div>`;
async function resolveCust(fd) {
  const id = fd.get("cid"); if (id) return cust(id);
  const name = (fd.get("nn") || "").trim(), phone = d10(fd.get("np"));
  if (!name || phone.length !== 10) throw new Error("Pick a customer, or enter the new customer's name and 10-digit phone number.");
  let c = T.customers.find(x => d10(x.phone) === phone); if (c) return c;
  c = await store.add("customers", { name, phone, email: "", source: "walk-in", following: false, tags: [], notes: "" }); T.customers.unshift(c); return c;
}

/* =====================  CUSTOMERS  ===================== */
function custModal(c) {
  const isNew = !c; c = c || { following: false, tags: [] };
  const hist = isNew ? "" : `<div><div class="lbl">History</div>${[...T.bookings.filter(b => b.customer_id == c.id).map(b => `<div class="hl">📅 ${E(b.type || "Shoot")} · ${fmtD(b.date) || "no date"} · ${E(b.status)}</div>`),
    ...custRc(c.id).map(r => `<div class="hl">🧾 ${E(r.no)} · ${money(calc(r).total)} · ${calc(r).status}</div>`)].join("") || '<div class="hl" style="color:var(--muted)">Nothing yet.</div>'}</div>`;
  const M = modal(`<h3>${isNew ? "Add customer" : "Edit customer"}</h3><form id="cF">
    <label>Name<input name="name" value="${E(c.name)}" required></label>
    <label>WhatsApp / phone<input name="phone" type="tel" inputmode="tel" value="${E(c.phone)}" required></label>
    <label>Email<input name="email" type="email" value="${E(c.email)}"></label>
    <label>Tags (comma separated)<input name="tags" value="${E((c.tags || []).join(", "))}" placeholder="wedding, vip, school"></label>
    <label>Notes<textarea name="notes" rows="3">${E(c.notes)}</textarea></label>
    <label class="chk"><input type="checkbox" name="following" ${c.following ? "checked" : ""}><span>Following: agreed to receive updates on WhatsApp (untick if they send STOP)</span></label>
    ${hist}<div class="msg e" id="mE" style="display:none"></div>
    <div class="acts">${isNew ? "" : '<button type="button" class="btn sm red" id="cDel" style="margin-right:auto">Delete</button>'}<button type="button" class="btn o" data-x>Cancel</button><button class="btn">Save</button></div></form>`);
  M.q("#cF").onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target), p = d10(f.get("phone"));
    if (p.length !== 10) return showErr(M, "Enter a valid 10-digit phone number.");
    const dup = T.customers.find(x => d10(x.phone) === p && x.id != c.id); if (dup) return showErr(M, "A customer with this number already exists: " + dup.name);
    const o = { ...c, name: f.get("name").trim(), phone: p, email: f.get("email").trim(), notes: f.get("notes").trim(), tags: f.get("tags").split(",").map(x => x.trim()).filter(Boolean), following: f.has("following") };
    if (o.following && !c.following) o.followedAt = new Date().toISOString(); if (isNew) o.source = "manual";
    try { isNew ? await store.add("customers", o) : await store.upd("customers", o); M.close(); toast("Saved"); await refresh(); } catch (x) { showErr(M, x.message); }
  };
  if (M.q("#cDel")) M.q("#cDel").onclick = async () => { if (!confirm("Delete this customer? Their receipts and bookings stay, but lose the link.")) return; try { await store.del("customers", c.id); M.close(); toast("Deleted"); await refresh(); } catch (x) { showErr(M, x.message); } };
}
function customersTab() {
  const q = S.cq.toLowerCase(), list = T.customers.filter(c =>
    (!q || (c.name + " " + c.phone + " " + (c.email || "") + " " + (c.tags || []).join(" ")).toLowerCase().includes(q)) &&
    (S.cf === "all" || (S.cf === "fol" && c.following) || (S.cf === "nofol" && !c.following) || (S.cf === "due" && custBal(c.id) > 0)));
  return `<div class="card"><h3>Customers (${T.customers.length})</h3><div class="cbar">
    <input data-c-in="cq" value="${E(S.cq)}" placeholder="Search name, phone, tag" aria-label="Search customers">
    <select data-c-in="cf"><option value="all">All</option><option value="fol" ${S.cf === "fol" ? "selected" : ""}>Followers</option><option value="nofol" ${S.cf === "nofol" ? "selected" : ""}>Not following</option><option value="due" ${S.cf === "due" ? "selected" : ""}>Balance due</option></select>
    <button class="btn sm" data-c-act="cu-new">+ Add customer</button><button class="btn sm o" data-c-act="cu-csv">Export CSV</button></div>
    <div class="tw2"><table class="ctb"><thead><tr><th>Name</th><th>Phone</th><th>Updates</th><th>Billed</th><th>Due</th><th></th></tr></thead><tbody>
    ${list.map(c => { const rs = custRc(c.id).map(calc), billed = rs.reduce((s, x) => s + x.total, 0), bal = rs.reduce((s, x) => s + x.bal, 0); return `<tr>
      <td><b>${E(c.name)}</b>${(c.tags || []).map(t => ` <span class="cp">${E(t)}</span>`).join("")}<div class="sx">${E(c.source || "")}${c.email ? " · " + E(c.email) : ""}</div></td>
      <td>${E(c.phone)}</td><td>${c.following ? '<span class="cp g">Following</span>' : '<span class="cp">No</span>'}</td><td>${billed ? money(billed) : "–"}</td><td>${bal ? `<span class="cp r">${money(bal)}</span>` : "–"}</td>
      <td class="nw"><button class="btn sm o" data-c-act="cu-wa" data-id="${c.id}">WhatsApp</button> <button class="btn sm o" data-c-act="cu-rc" data-id="${c.id}">Receipt</button> <button class="btn sm o" data-c-act="cu-edit" data-id="${c.id}">Edit</button></td></tr>`; }).join("") || `<tr><td colspan="6" style="color:var(--muted);padding:22px">No customers yet. People who tap Follow or send the booking form on your website appear here automatically.</td></tr>`}
    </tbody></table></div></div>`;
}

/* =====================  BOOKINGS  ===================== */
function bookModal(b) {
  const isNew = !b; b = b || { status: "Enquiry", date: "", quote: "" };
  const types = [...(A.cats || []), "Passport / ID", "Other"];
  const M = modal(`<h3>${isNew ? "New booking" : "Edit booking"}</h3><form id="bF">${custPicker(b.customer_id)}
    <div class="row2"><label>Type of shoot<select name="type">${types.map(t => `<option ${t === b.type ? "selected" : ""}>${E(t)}</option>`).join("")}</select></label><label>Status<select name="status">${STATUS.map(s => `<option ${s === b.status ? "selected" : ""}>${s}</option>`).join("")}</select></label></div>
    <div class="row2"><label>Date<input type="date" name="date" value="${E(b.date)}"></label><label>Time<input type="time" name="time" value="${E(b.time)}"></label></div>
    <div class="row2"><label>Venue / location<input name="venue" value="${E(b.venue)}" placeholder="Studio, hall name…"></label><label>Quoted amount (₹)<input type="number" min="0" step="any" name="quote" value="${E(b.quote)}"></label></div>
    <label>Notes<textarea name="notes" rows="2">${E(b.notes)}</textarea></label><div class="msg e" id="mE" style="display:none"></div>
    <div class="acts">${isNew ? "" : '<button type="button" class="btn sm red" id="bDel" style="margin-right:auto">Delete</button>'}<button type="button" class="btn o" data-x>Cancel</button><button class="btn">Save</button></div></form>`);
  M.q("#bF").onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target);
    try {
      const c = await resolveCust(f), o = { ...b, customer_id: c.id, type: f.get("type"), status: f.get("status"), date: f.get("date"), time: f.get("time"), venue: f.get("venue").trim(), quote: +f.get("quote") || 0, notes: f.get("notes").trim() };
      const changed = !isNew && o.status !== b.status;
      isNew ? await store.add("bookings", o) : await store.upd("bookings", o);
      M.close(); toast("Saved"); await refresh(); if (changed || (isNew && o.status !== "Enquiry")) offerStatusMsg(c, o);
    } catch (x) { showErr(M, x.message); }
  };
  if (M.q("#bDel")) M.q("#bDel").onclick = async () => { if (!confirm("Delete this booking?")) return; try { await store.del("bookings", b.id); M.close(); toast("Deleted"); await refresh(); } catch (x) { showErr(M, x.message); } };
}
const STPL = { Confirmed: "booked", Ready: "ready", Delivered: "thanks" };
function offerStatusMsg(c, b) {
  const k = STPL[b.status]; if (!c || !k) return;
  const M = modal(`<h3>Send an update to ${E(c.name)}?</h3><p class="sx" style="margin:0 0 10px">Status is now <b>${E(b.status)}</b>. Edit the message if you like, then send it on WhatsApp.</p>
    <textarea id="oT" rows="5">${E(fill(TPL[k][1], ctxFor(c, { type: b.type || "", date: fmtD(b.date) })))}</textarea>
    <div class="acts"><button class="btn o" data-x>Skip</button><button class="btn" id="oS">Send on WhatsApp</button></div>`);
  M.q("#oS").onclick = () => { sendWA(c, M.q("#oT").value, k).then(redraw); M.close(); };
}
function bookingsTab() {
  const open = b => !["Delivered", "Cancelled"].includes(b.status);
  const list = T.bookings.filter(b => S.bf === "all" || (S.bf === "open" ? open(b) : b.status === S.bf)).sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  return `<div class="card"><h3>Bookings (${T.bookings.length})</h3><div class="cbar"><select data-c-in="bf"><option value="open">Open (not delivered)</option><option value="all" ${S.bf === "all" ? "selected" : ""}>All</option>${STATUS.map(s => `<option ${S.bf === s ? "selected" : ""}>${s}</option>`).join("")}</select><button class="btn sm" data-c-act="bk-new">+ New booking</button></div>
    <div class="tw2"><table class="ctb"><thead><tr><th>Date</th><th>Customer</th><th>Shoot</th><th>Status</th><th>Quote</th><th></th></tr></thead><tbody>
    ${list.map(b => { const c = cust(b.customer_id); return `<tr><td class="nw">${fmtD(b.date) || "<span class='sx'>not set</span>"}${b.time ? `<div class="sx">${E(b.time)}</div>` : ""}</td>
      <td><b>${c ? E(c.name) : "(deleted)"}</b><div class="sx">${c ? E(c.phone) : ""}</div></td><td>${E(b.type)}${b.venue ? `<div class="sx">${E(b.venue)}</div>` : ""}</td>
      <td><select class="stsel ${SCOL[b.status]}" data-c-in="bst" data-id="${b.id}">${STATUS.map(s => `<option ${s === b.status ? "selected" : ""}>${s}</option>`).join("")}</select></td><td>${b.quote ? money(b.quote) : "–"}</td>
      <td class="nw">${c ? `<button class="btn sm o" data-c-act="bk-wa" data-id="${b.id}">WhatsApp</button> <button class="btn sm o" data-c-act="bk-rc" data-id="${b.id}">Receipt</button> ` : ""}<button class="btn sm o" data-c-act="bk-edit" data-id="${b.id}">Edit</button></td></tr>`; }).join("") || `<tr><td colspan="6" style="color:var(--muted);padding:22px">No bookings here. Website booking-form submissions appear as “Enquiry”.</td></tr>`}
    </tbody></table></div></div>`;
}

/* =====================  RECEIPTS  ===================== */
const RCSS = `.rc{font:13px/1.5 system-ui,Arial,sans-serif;color:#24251f;background:#fff;max-width:640px;margin:0 auto;padding:30px;position:relative}
.rc *{box-sizing:border-box}.rc-h{display:flex;justify-content:space-between;gap:16px;border-bottom:2px solid #24251f;padding-bottom:14px}
.rc-b{font:30px Georgia,serif;letter-spacing:-1px}.rc-s{font-size:10px;letter-spacing:2.4px;text-transform:uppercase;color:#68685e}.rc-r{text-align:right;font-size:12px}.rc-r b{font:11px system-ui;letter-spacing:2px;color:#586245}
.rc-a{font-size:11px;color:#68685e;margin:10px 0 16px}.rc-to{margin-bottom:16px}.rc-to small{display:block;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:#68685e}
.rc table{width:100%;border-collapse:collapse}.rc th{text-align:left;font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:#68685e;border-bottom:1px solid #d9d5ca;padding:6px 4px}.rc td{padding:8px 4px;border-bottom:1px solid #eee}.rc .r{text-align:right}
.rc-t{margin:12px 0 0 auto;width:260px}.rc-t div{display:flex;justify-content:space-between;padding:3px 0}.rc-t .g{border-top:1px solid #24251f;margin-top:4px;padding-top:7px;font-weight:700;font-size:15px}
.rc-p{margin-top:14px;font-size:12px;color:#555}.rc-p div{display:flex;justify-content:space-between;border-bottom:1px dotted #ccc;padding:3px 0}
.rc-st{position:absolute;right:34px;top:112px;transform:rotate(-12deg);border:3px solid;border-radius:8px;padding:2px 14px;font:700 22px Georgia,serif;letter-spacing:3px;opacity:.78}.rc-st.Paid{color:#3d7a1e}.rc-st.Partial{color:#b7791f}.rc-st.Unpaid{color:#a8432b}
.rc-f{margin-top:22px;padding-top:12px;border-top:1px solid #d9d5ca;font-size:11px;color:#68685e;text-align:center}`;
function rcHTML(r) {
  const c = calc(r), st = studio();
  return `<div class="rc"><div class="rc-h"><div><div class="rc-b">Studio D</div><div class="rc-s">Photography · Tiruppur</div></div><div class="rc-r"><b>RECEIPT</b><br>${E(r.no)}<br>${fmtD(r.date)}</div></div>
  <div class="rc-a">${E(st.address || "")}${st.phone ? " · " + E(st.phone) : ""}</div><div class="rc-st ${c.status}">${c.status.toUpperCase()}</div>
  <div class="rc-to"><small>Received from</small><b>${E(r.name)}</b> · +91 ${E(r.phone)}</div>
  <table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>${(r.items || []).map(i => `<tr><td>${E(i.d)}</td><td class="r">${+i.q || 0}</td><td class="r">${money(i.r)}</td><td class="r">${money((+i.q || 0) * (+i.r || 0))}</td></tr>`).join("")}</tbody></table>
  <div class="rc-t"><div><span>Subtotal</span><span>${money(c.sub)}</span></div>${+r.discount ? `<div><span>Discount</span><span>− ${money(r.discount)}</span></div>` : ""}<div><span>Total</span><span>${money(c.total)}</span></div><div><span>Paid</span><span>${money(c.paid)}</span></div><div class="g"><span>Balance due</span><span>${money(c.bal)}</span></div></div>
  ${(r.payments || []).length ? `<div class="rc-p"><b>Payments</b>${r.payments.map(p => `<div><span>${fmtD(p.date)} · ${E(p.mode)}${p.note ? " · " + E(p.note) : ""}</span><span>${money(p.amount)}</span></div>`).join("")}</div>` : ""}
  ${c.bal > 0 && st.upi ? `<div class="rc-p">Pay balance by UPI: <b>${E(st.upi)}</b></div>` : ""}${r.note ? `<div class="rc-p">${E(r.note)}</div>` : ""}
  <div class="rc-f">${E(st.receiptNote || "Thank you for choosing Studio D.")}<br>This is a computer-generated receipt.</div></div>`;
}
function printRc(r) {
  const f = document.createElement("iframe"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; document.body.append(f);
  const d = f.contentWindow.document; d.open(); d.write(`<!doctype html><html><head><meta charset="utf-8"><title>${E(r.no)}</title><style>@page{margin:12mm}body{margin:0}${RCSS}</style></head><body>${rcHTML(r)}</body></html>`); d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 2000); }, 250);
}
function rcText(r) {
  const c = calc(r), st = studio();
  return `*Studio D – Receipt ${r.no}*\nHello ${r.name}, thank you for choosing Studio D.\nDate: ${fmtD(r.date)}\n` +
    (r.items || []).map(i => `• ${i.d} × ${+i.q || 0} – ${money((+i.q || 0) * (+i.r || 0))}`).join("\n") +
    `\n${+r.discount ? "Discount: −" + money(r.discount) + "\n" : ""}Total: ${money(c.total)}\nPaid: ${money(c.paid)}\n*Balance: ${money(c.bal)}*` +
    (c.bal > 0 && st.upi ? `\nPay by UPI: ${st.upi}` : "") + `\n\nStudio D, ${st.address || "Tiruppur"}\n${st.phone || ""}`;
}
function rcModal(r, pre) {
  const isNew = !r; r = r || { date: today(), items: [{ d: "", q: 1, r: "" }], discount: 0, payments: [], note: "", ...(pre || {}) };
  let items = r.items.map(x => ({ ...x }));
  const M = modal(`<h3>${isNew ? "New receipt" : "Edit receipt " + E(r.no)}</h3><form id="rF">${custPicker(r.customer_id)}
    <label>Date<input type="date" name="date" value="${E(r.date)}" required></label>
    <div><div class="lbl">Items</div><div id="rI"></div><button type="button" class="btn sm o" id="rAdd" style="margin-top:8px">+ Add item</button></div>
    <datalist id="presets">${PRESETS.map(p => `<option value="${E(p)}">`).join("")}</datalist>
    <label>Discount (₹)<input name="discount" type="number" min="0" step="any" value="${+r.discount || 0}"></label>
    ${isNew ? `<div class="row2"><label>Payment received now (₹)<input name="pay" type="number" min="0" step="any" value="0"></label><label>Mode<select name="mode"><option>Cash</option><option>UPI</option><option>Card</option><option>Bank transfer</option></select></label></div>` : ""}
    <label>Note on receipt (optional)<input name="note" value="${E(r.note)}"></label><div class="rtot" id="rT"></div><div class="msg e" id="mE" style="display:none"></div>
    <div class="acts"><button type="button" class="btn o" data-x>Cancel</button><button class="btn">Save receipt</button></div></form>`, true);
  const F = M.q("#rF"), tot = () => {
    const sub = items.reduce((s, i) => s + (+i.q || 0) * (+i.r || 0), 0), disc = +F.discount.value || 0, total = Math.max(0, sub - disc), pay = isNew ? (+F.pay.value || 0) : calc(r).paid;
    M.q("#rT").innerHTML = `<span>Subtotal ${money(sub)}</span><span>Total <b>${money(total)}</b></span><span>Paid ${money(pay)}</span><span>Balance <b>${money(Math.max(0, total - pay))}</b></span>`;
  }, draw = () => {
    M.q("#rI").innerHTML = items.map((x, i) => `<div class="ri"><input list="presets" data-i="${i}" data-f="d" value="${E(x.d)}" placeholder="Description" aria-label="Description"><input type="number" min="0" step="any" data-i="${i}" data-f="q" value="${E(x.q)}" aria-label="Quantity"><input type="number" min="0" step="any" data-i="${i}" data-f="r" value="${E(x.r)}" placeholder="Rate ₹" aria-label="Rate"><button type="button" class="btn sm o" data-rm="${i}" aria-label="Remove item">×</button></div>`).join(""); tot();
  };
  draw();
  M.q("#rI").oninput = e => { const t = e.target; if (t.dataset.f) { items[+t.dataset.i][t.dataset.f] = t.dataset.f === "d" ? t.value : t.value; tot(); } };
  M.q("#rI").onclick = e => { const b = e.target.closest("[data-rm]"); if (b && items.length > 1) { items.splice(+b.dataset.rm, 1); draw(); } };
  M.q("#rAdd").onclick = () => { items.push({ d: "", q: 1, r: "" }); draw(); M.m.querySelectorAll("#rI input[data-f=d]")[items.length - 1].focus(); };
  F.discount.oninput = tot; if (isNew) F.pay.oninput = tot;
  F.onsubmit = async e => {
    e.preventDefault(); const f = new FormData(F);
    const clean = items.filter(i => (i.d || "").trim() && (+i.q || 0) > 0 && (+i.r || 0) >= 0 && i.r !== "").map(i => ({ d: i.d.trim(), q: +i.q, r: +i.r }));
    if (!clean.length) return showErr(M, "Add at least one item with a description, quantity and rate.");
    try {
      const c = await resolveCust(f), o = { ...r, customer_id: c.id, name: c.name, phone: c.phone, date: f.get("date"), items: clean, discount: +f.get("discount") || 0, note: f.get("note").trim() };
      const t = calc(o).total, pay = isNew ? (+f.get("pay") || 0) : 0;
      if (pre && pre.booking_id) o.booking_id = pre.booking_id;
      if (isNew) { if (pay > t) return showErr(M, "Payment is more than the total."); o.no = nextNo(); o.payments = pay > 0 ? [{ date: o.date, amount: pay, mode: f.get("mode"), note: "Payment at billing" }] : []; }
      else if (calc(o).paid > t) return showErr(M, "Total can't be less than what is already paid (" + money(calc(o).paid) + ").");
      const saved = isNew ? await store.add("receipts", o) : (await store.upd("receipts", o), o);
      M.close(); toast("Receipt saved"); await load(false); redraw(); rcView(T.receipts.find(x => x.id == saved.id) || saved);
    } catch (x) { showErr(M, x.message); }
  };
}
function payModal(r) {
  const c = calc(r);
  const M = modal(`<h3>Add payment · ${E(r.no)}</h3><p class="sx" style="margin:0 0 10px">Balance due: <b>${money(c.bal)}</b></p><form id="pF">
    <div class="row2"><label>Amount (₹)<input name="amount" type="number" min="1" step="any" value="${c.bal}" required></label><label>Mode<select name="mode"><option>Cash</option><option>UPI</option><option>Card</option><option>Bank transfer</option></select></label></div>
    <div class="row2"><label>Date<input name="date" type="date" value="${today()}" required></label><label>Note<input name="note" placeholder="optional"></label></div><div class="msg e" id="mE" style="display:none"></div>
    <div class="acts"><button type="button" class="btn o" data-x>Cancel</button><button class="btn">Save payment</button></div></form>`);
  M.q("#pF").onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target), a = +f.get("amount");
    if (!(a > 0)) return showErr(M, "Enter an amount."); if (a > c.bal + 0.001) return showErr(M, "That is more than the balance due.");
    const o = { ...r, payments: [...(r.payments || []), { date: f.get("date"), amount: a, mode: f.get("mode"), note: f.get("note").trim() }] };
    try { await store.upd("receipts", o); M.close(); toast("Payment recorded"); await load(false); redraw(); rcView(T.receipts.find(x => x.id == r.id)); } catch (x) { showErr(M, x.message); }
  };
}
function rcView(r) {
  const c = calc(r), cu = cust(r.customer_id) || { id: r.customer_id, name: r.name, phone: r.phone };
  const M = modal(`<div class="rcw">${rcHTML(r)}</div>
    ${(r.payments || []).length ? `<div class="sx" style="margin-top:10px">Payments: ${r.payments.map((p, i) => `${fmtD(p.date)} ${money(p.amount)} <a href="#" data-rp="${i}" style="color:#a8432b">remove</a>`).join(" · ")}</div>` : ""}
    <div class="acts" style="margin-top:14px"><button class="btn o" data-x>Close</button><button class="btn o" id="vE">Edit</button>${c.bal > 0 ? '<button class="btn o" id="vP">Add payment</button>' : ""}<button class="btn o" id="vPr">Print / Save PDF</button><button class="btn" id="vW">Send on WhatsApp</button></div>`, true);
  M.q("#vPr").onclick = () => printRc(r);
  M.q("#vW").onclick = () => sendWA(cu, rcText(r), "receipt").then(redraw);
  M.q("#vE").onclick = () => { M.close(); rcModal(r); };
  if (M.q("#vP")) M.q("#vP").onclick = () => { M.close(); payModal(r); };
  M.m.querySelectorAll("[data-rp]").forEach(a => a.onclick = async e => { e.preventDefault(); if (!confirm("Remove this payment?")) return; const o = { ...r, payments: r.payments.filter((_, i) => i !== +a.dataset.rp) }; try { await store.upd("receipts", o); M.close(); await load(false); redraw(); rcView(T.receipts.find(x => x.id == r.id)); } catch (x) { toast(x.message); } });
}
function receiptsTab() {
  const q = S.rq.toLowerCase(), list = T.receipts.filter(r => (!q || (r.no + " " + r.name + " " + r.phone).toLowerCase().includes(q)) && (S.rf === "all" || calc(r).status === S.rf || (S.rf === "due" && calc(r).bal > 0)));
  const tot = list.reduce((s, r) => ({ t: s.t + calc(r).total, p: s.p + calc(r).paid, b: s.b + calc(r).bal }), { t: 0, p: 0, b: 0 });
  return `<div class="card"><h3>Receipts (${T.receipts.length})</h3><div class="cbar"><input data-c-in="rq" value="${E(S.rq)}" placeholder="Search number, name, phone" aria-label="Search receipts">
    <select data-c-in="rf"><option value="all">All</option><option value="due" ${S.rf === "due" ? "selected" : ""}>Balance due</option><option ${S.rf === "Paid" ? "selected" : ""}>Paid</option><option ${S.rf === "Partial" ? "selected" : ""}>Partial</option><option ${S.rf === "Unpaid" ? "selected" : ""}>Unpaid</option></select>
    <button class="btn sm" data-c-act="rc-new">+ New receipt</button><button class="btn sm o" data-c-act="rc-csv">Export CSV</button></div>
    <p class="sx" style="margin:0 0 10px">Showing ${list.length}: billed <b>${money(tot.t)}</b> · received <b>${money(tot.p)}</b> · due <b>${money(tot.b)}</b></p>
    <div class="tw2"><table class="ctb"><thead><tr><th>No.</th><th>Date</th><th>Customer</th><th>Total</th><th>Paid</th><th>Balance</th><th></th></tr></thead><tbody>
    ${list.map(r => { const c = calc(r); return `<tr><td class="nw"><b>${E(r.no)}</b></td><td class="nw">${fmtD(r.date)}</td><td>${E(r.name)}<div class="sx">${E(r.phone)}</div></td><td>${money(c.total)}</td><td>${money(c.paid)}</td><td><span class="cp ${RCOL[c.status]}">${c.bal ? money(c.bal) : "Paid"}</span></td>
      <td class="nw"><button class="btn sm o" data-c-act="rc-view" data-id="${r.id}">View</button> <button class="btn sm o" data-c-act="rc-wa" data-id="${r.id}">WhatsApp</button> ${c.bal ? `<button class="btn sm o" data-c-act="rc-pay" data-id="${r.id}">+ Payment</button> ` : ""}<button class="btn sm o" data-c-act="rc-del" data-id="${r.id}" aria-label="Delete">🗑</button></td></tr>`; }).join("") || `<tr><td colspan="7" style="color:var(--muted);padding:22px">No receipts yet. Tap “New receipt” to bill a customer. You can print it, save it as PDF or send it on WhatsApp.</td></tr>`}
    </tbody></table></div></div>`;
}

/* =====================  MESSAGES  ===================== */
function audience(d) {
  const cs = T.customers;
  if (d.aud === "followers") return cs.filter(c => c.following);
  if (d.aud === "tag") return cs.filter(c => c.following && (c.tags || []).includes(d.tag));
  if (d.aud === "due") return cs.filter(c => custBal(c.id) > 0);
  if (d.aud === "one") return cs.filter(c => c.id == d.cid);
  return [];
}
function messagesTab() {
  const d = S.draft, tags = [...new Set(T.customers.flatMap(c => c.tags || []))], aud = audience(d);
  const hist = T.messages.filter(m => !S.hist || (m.name + " " + m.text + " " + m.phone).toLowerCase().includes(S.hist.toLowerCase())).slice(0, 100);
  return `<div class="card"><h3>Send an update</h3>
    <p class="sx" style="margin:0 0 12px">Messages open in WhatsApp one customer at a time with the text already filled in. Press Send there. Followers only receive broadcasts; receipts, booking updates and payment reminders can go to any customer.</p>
    <div class="row2"><label>Who gets it<select data-c-in="aud"><option value="followers">All followers (${T.customers.filter(c => c.following).length})</option><option value="tag" ${d.aud === "tag" ? "selected" : ""}>Followers with a tag</option><option value="due" ${d.aud === "due" ? "selected" : ""}>Customers with balance due</option><option value="one" ${d.aud === "one" ? "selected" : ""}>One customer</option></select></label>
    ${d.aud === "tag" ? `<label>Tag<select data-c-in="tag"><option value="">Choose…</option>${tags.map(t => `<option ${t === d.tag ? "selected" : ""}>${E(t)}</option>`).join("")}</select></label>` : d.aud === "one" ? `<label>Customer<select data-c-in="cid"><option value="">Choose…</option>${T.customers.map(c => `<option value="${c.id}" ${c.id == d.cid ? "selected" : ""}>${E(c.name)} · ${E(c.phone)}</option>`).join("")}</select></label>` : "<div></div>"}</div>
    <label style="margin-top:12px">Template<select data-c-in="tpl"><option value="">Choose a template…</option>${Object.entries(TPL).map(([k, v]) => `<option value="${k}" ${d.tpl === k ? "selected" : ""}>${E(v[0])}</option>`).join("")}</select></label>
    <label style="margin-top:12px">Message (use {name} to personalise)<textarea data-c-in="text" rows="5" placeholder="Hi {name}, …">${E(d.text)}</textarea></label>
    ${["followers", "tag"].includes(d.aud) ? `<label class="chk" style="margin-top:10px"><input type="checkbox" data-c-in="stop" ${d.stop ? "checked" : ""}><span>Add “Reply STOP to unfollow.” at the end</span></label>` : ""}
    <div class="row" style="margin-top:14px"><button class="btn" data-c-act="q-build">Build send list (${aud.length})</button></div></div>
    ${S.q ? queueCard() : ""}
    <div class="card"><h3>Message history</h3><div class="cbar"><input data-c-in="hist" value="${E(S.hist)}" placeholder="Search history" aria-label="Search history"></div>
    <div class="tw2"><table class="ctb"><thead><tr><th>When</th><th>To</th><th>Type</th><th>Message</th></tr></thead><tbody>${hist.map(m => `<tr><td class="nw">${fmtD(m.at)}<div class="sx">${new Date(m.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</div></td><td>${E(m.name)}<div class="sx">${E(m.phone)}</div></td><td><span class="cp">${E(m.kind || m.channel)}</span></td><td class="msgc">${E(m.text)}</td></tr>`).join("") || `<tr><td colspan="4" style="color:var(--muted);padding:22px">Nothing sent yet.</td></tr>`}</tbody></table></div></div>`;
}
function queueCard() {
  const n = S.q.filter(x => x.done).length;
  return `<div class="card"><h3>Send list · ${n} of ${S.q.length} opened</h3><div class="row" style="margin-bottom:12px"><button class="btn" data-c-act="q-next" ${n === S.q.length ? "disabled" : ""}>Open next in WhatsApp</button><button class="btn o" data-c-act="q-clear">Clear list</button></div>
  ${S.q.map((x, i) => `<div class="qr ${x.done ? "dn" : ""}"><div><b>${E(x.c.name)}</b> <span class="sx">+91 ${E(x.c.phone)}</span><div class="sx">${E(x.text.slice(0, 140))}${x.text.length > 140 ? "…" : ""}</div></div><div class="nw">${x.done ? '<span class="cp g">Opened ✓</span> ' : ""}<button class="btn sm o" data-c-act="q-open" data-id="${i}">WhatsApp</button> <a class="btn sm o" href="sms:+91${d10(x.c.phone)}?body=${encodeURIComponent(x.text)}">SMS</a></div></div>`).join("")}</div>`;
}
function buildQueue() {
  const d = S.draft; let t = (d.text || "").trim();
  if (!t) return toast("Write or choose a message first");
  if (d.aud === "tag" && !d.tag) return toast("Choose a tag");
  if (d.aud === "one" && !d.cid) return toast("Choose a customer");
  const stop = ["followers", "tag"].includes(d.aud) && d.stop ? "\nReply STOP to unfollow." : "";
  const list = audience(d).filter(c => d10(c.phone).length === 10);
  if (!list.length) return toast("No one matches this audience yet");
  S.q = list.map(c => ({ c, text: fill(t, ctxFor(c)) + stop, done: false, kind: d.tpl || "update" })); redraw();
}
const openQ = i => { const x = S.q[i]; if (!x) return; x.done = true; sendWA(x.c, x.text, x.kind).then(redraw); redraw(); };

/* =====================  DASHBOARD  ===================== */
function dashboard() {
  const m = today().slice(0, 7), rev = T.receipts.flatMap(r => r.payments || []).filter(p => (p.date || "").startsWith(m)).reduce((s, p) => s + (+p.amount || 0), 0);
  const due = T.receipts.map(r => ({ r, c: calc(r) })).filter(x => x.c.bal > 0).sort((a, b) => b.c.bal - a.c.bal), out = due.reduce((s, x) => s + x.c.bal, 0);
  const open = T.bookings.filter(b => !["Delivered", "Cancelled"].includes(b.status)), enq = T.bookings.filter(b => b.status === "Enquiry");
  const upc = open.filter(b => b.date && b.date >= today() && b.status !== "Enquiry").sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  const newF = T.customers.filter(c => c.following && !c.welcomed).slice(0, 6);
  const nm = b => (cust(b.customer_id) || { name: "(deleted)" }).name;
  return `<div class="ct-g"><div class="ct"><b>${T.customers.filter(c => c.following).length}</b><span>Followers</span></div><div class="ct"><b>${T.customers.length}</b><span>Customers</span></div><div class="ct"><b>${open.length}</b><span>Open bookings</span></div><div class="ct"><b>${money(rev)}</b><span>Received this month</span></div><div class="ct"><b>${money(out)}</b><span>Balance due</span></div></div>
  <div class="card"><div class="row"><button class="btn sm" data-c-act="rc-new">+ New receipt</button><button class="btn sm o" data-c-act="bk-new">+ New booking</button><button class="btn sm o" data-c-act="cu-new">+ Add customer</button><button class="btn sm o" data-c-act="go-msg">Send an update</button></div></div>
  <div class="card"><h3>New enquiries (${enq.length})</h3>${enq.slice(0, 6).map(b => `<div class="qr"><div><b>${E(nm(b))}</b> <span class="sx">${E(b.type)}${b.date ? " · " + fmtD(b.date) : ""}</span></div><div class="nw"><button class="btn sm o" data-c-act="bk-wa" data-id="${b.id}">WhatsApp</button> <button class="btn sm" data-c-act="bk-edit" data-id="${b.id}">Open</button></div></div>`).join("") || '<p class="sx">No new enquiries.</p>'}</div>
  <div class="card"><h3>New followers to welcome (${T.customers.filter(c => c.following && !c.welcomed).length})</h3>${newF.map(c => `<div class="qr"><div><b>${E(c.name)}</b> <span class="sx">+91 ${E(c.phone)}</span></div><div class="nw"><button class="btn sm" data-c-act="welcome" data-id="${c.id}">Send welcome</button></div></div>`).join("") || '<p class="sx">Everyone has been welcomed.</p>'}</div>
  <div class="card"><h3>Upcoming shoots</h3>${upc.map(b => `<div class="qr"><div><b>${fmtD(b.date)}</b> · ${E(nm(b))} <span class="sx">${E(b.type)}${b.venue ? " · " + E(b.venue) : ""}</span></div><div class="nw"><span class="cp ${SCOL[b.status]}">${E(b.status)}</span> <button class="btn sm o" data-c-act="bk-edit" data-id="${b.id}">Open</button></div></div>`).join("") || '<p class="sx">No dated shoots coming up.</p>'}</div>
  <div class="card"><h3>Payments due (${due.length})</h3>${due.slice(0, 6).map(x => `<div class="qr"><div><b>${E(x.r.name)}</b> <span class="sx">${E(x.r.no)} · due ${money(x.c.bal)}</span></div><div class="nw"><button class="btn sm o" data-c-act="rc-remind" data-id="${x.r.id}">Send reminder</button> <button class="btn sm o" data-c-act="rc-pay" data-id="${x.r.id}">+ Payment</button></div></div>`).join("") || '<p class="sx">Nothing pending. 🎉</p>'}</div>`;
}

/* ---------- csv ---------- */
function csv(name, rows) {
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`, a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + rows.map(r => r.map(q).join(",")).join("\r\n")], { type: "text/csv" })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- styles ---------- */
const st = document.createElement("style");
st.textContent = RCSS.replace(/\.rc/g, ".rcw .rc") + `
.ct-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:18px}.ct{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px}.ct b{display:block;font:26px var(--serif)}.ct span{font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:1.2px}
.tw2{overflow-x:auto}.ctb{width:100%;border-collapse:collapse;font-size:13px}.ctb th{text-align:left;font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:var(--muted);padding:8px 10px;border-bottom:1px solid var(--line);white-space:nowrap}.ctb td{padding:10px;border-bottom:1px solid #eee;vertical-align:middle}.nw{white-space:nowrap}.sx{font-size:12px;color:var(--muted)}.msgc{max-width:420px;white-space:pre-wrap;font-size:12px;color:#444}
.cp{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;background:#eceadf;color:#555}.cp.g{background:#e1ecd2;color:#3d5a1e}.cp.y{background:#f6ead0;color:#7a5b10}.cp.r{background:#f7dcd5;color:#8d2f1b}
.cbar{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;align-items:center}.cbar input,.cbar select,.stsel{width:auto;min-width:150px;color:var(--ink);border-color:#cfc9b8;background:#fff;min-height:38px;font-size:14px;padding:4px 10px}.stsel{min-width:120px;min-height:32px;font-size:12px}.stsel.g{background:#e1ecd2}.stsel.y{background:#f6ead0}.stsel.r{background:#f7dcd5}
.qr{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid #eee;flex-wrap:wrap}.qr.dn{opacity:.6}
.cm{position:fixed;inset:0;z-index:260;background:rgba(14,14,13,.55);display:flex;align-items:flex-start;justify-content:center;padding:18px 12px;overflow:auto}.cmb{background:#fff;color:var(--ink);border-radius:16px;width:100%;max-width:520px;padding:22px;margin:auto}.cmb.w{max-width:720px}.cmb h3{font-size:24px;margin-bottom:10px}
.cm input,.cm select,.cm textarea,.a textarea{color:var(--ink);border-color:#cfc9b8;background:#fff;width:100%;min-height:42px;padding:8px 12px;border-radius:8px;border:1px solid #cfc9b8;font:16px/1.4 inherit;font-family:inherit}
.a textarea{min-height:90px}.cm .chk,.a .chk{display:flex;gap:10px;align-items:flex-start;text-transform:none;letter-spacing:0;font-size:13px}.cm .chk input,.a .chk input{width:20px;min-height:20px;margin-top:2px}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.lbl{font-size:10px;letter-spacing:1.3px;text-transform:uppercase;margin-bottom:6px}.hl{font-size:13px;padding:3px 0;border-bottom:1px dotted #ddd}
.ri{display:grid;grid-template-columns:1fr 70px 100px 40px;gap:6px;margin-bottom:6px}.rtot{display:flex;gap:16px;flex-wrap:wrap;background:#f4f1e9;border-radius:10px;padding:10px 14px;font-size:13px}.acts{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}.rcw{border:1px solid var(--line);border-radius:10px;overflow:auto}
@media(max-width:560px){.row2{grid-template-columns:1fr}.ri{grid-template-columns:1fr 60px 84px 36px}.cmb{padding:16px}}`;
document.head.append(st);

/* ---------- tabs + events ---------- */
window.CRM = { load };
window.CRMV = {
  tabs: [["dashboard", "Dashboard"], ["customers", "Customers"], ["bookings", "Bookings"], ["receipts", "Receipts"], ["messages", "Messages"]],
  render(tab) {
    const warn = S.err ? `<div class="msg e">${E(S.err)}</div>` : (!sb ? '<div class="msg">Preview mode: CRM data is saved only in this browser. Add your Supabase keys (see README) to keep it safely online and to let visitors\' Follow requests reach you from any device.</div>' : "");
    return warn + ({ dashboard, customers: customersTab, bookings: bookingsTab, receipts: receiptsTab, messages: messagesTab }[tab] || (() => ""))();
  },
  bind(root) {
    const byId = (arr, id) => arr.find(x => x.id == id);
    const A_ = {
      "cu-new": () => custModal(), "cu-edit": id => custModal(cust(id)), "cu-wa": id => window.open("https://wa.me/91" + d10(cust(id).phone), "_blank"),
      "cu-rc": id => rcModal(null, { customer_id: cust(id).id }),
      "cu-csv": () => csv("studio-d-customers.csv", [["Name", "Phone", "Email", "Following", "Tags", "Source", "Notes", "Added"], ...T.customers.map(c => [c.name, c.phone, c.email, c.following ? "yes" : "no", (c.tags || []).join(";"), c.source, c.notes, c.created])]),
      "bk-new": () => bookModal(), "bk-edit": id => bookModal(byId(T.bookings, id)),
      "bk-wa": id => { const b = byId(T.bookings, id), c = cust(b.customer_id); if (c) window.open("https://wa.me/91" + d10(c.phone), "_blank"); },
      "bk-rc": id => { const b = byId(T.bookings, id); rcModal(null, { customer_id: b.customer_id, booking_id: b.id, items: [{ d: (b.type || "Photography") + " shoot", q: 1, r: b.quote || "" }] }); },
      "rc-new": () => rcModal(), "rc-view": id => rcView(byId(T.receipts, id)), "rc-pay": id => payModal(byId(T.receipts, id)),
      "rc-wa": id => { const r = byId(T.receipts, id); sendWA(cust(r.customer_id) || { id: r.customer_id, name: r.name, phone: r.phone }, rcText(r), "receipt").then(redraw); },
      "rc-remind": id => { const r = byId(T.receipts, id), c = cust(r.customer_id) || { id: r.customer_id, name: r.name, phone: r.phone }; sendWA(c, fill(TPL.reminder[1], { ...ctxFor(c), receipt: r.no, balance: money(calc(r).bal) }), "reminder").then(redraw); },
      "rc-del": async id => { const r = byId(T.receipts, id); if (!confirm("Delete receipt " + r.no + "? This cannot be undone.")) return; try { await store.del("receipts", id); toast("Deleted"); await refresh(); } catch (x) { toast(x.message); } },
      "rc-csv": () => csv("studio-d-receipts.csv", [["Receipt", "Date", "Customer", "Phone", "Items", "Discount", "Total", "Paid", "Balance", "Status"], ...T.receipts.map(r => { const c = calc(r); return [r.no, r.date, r.name, r.phone, (r.items || []).map(i => i.d + " x" + i.q + " @" + i.r).join("; "), r.discount || 0, c.total, c.paid, c.bal, c.status]; })]),
      "welcome": async id => { const c = cust(id); sendWA(c, fill(TPL.welcome[1], ctxFor(c)), "welcome"); c.welcomed = true; try { await store.upd("customers", c); } catch (x) { console.warn(x); } redraw(); },
      "go-msg": () => { A.tab = "messages"; redraw(); },
      "q-build": buildQueue, "q-open": openQ, "q-next": () => { const i = S.q.findIndex(x => !x.done); if (i >= 0) openQ(i); }, "q-clear": () => { S.q = null; redraw(); }
    };
    root.onclick = e => { const b = e.target.closest("[data-c-act]"); if (!b || !A_[b.dataset.cAct]) return; e.preventDefault(); A_[b.dataset.cAct](b.dataset.id, b); };
    const focusBack = n => { const el = root.querySelector(`[data-c-in="${n}"]`); if (el) { el.focus(); const l = el.value.length; try { el.setSelectionRange(l, l); } catch (_) { } } };
    const IN = {
      cq: v => { S.cq = v; redraw(); focusBack("cq"); }, cf: v => { S.cf = v; redraw(); }, rq: v => { S.rq = v; redraw(); focusBack("rq"); }, rf: v => { S.rf = v; redraw(); },
      bf: v => { S.bf = v; redraw(); }, hist: v => { S.hist = v; redraw(); focusBack("hist"); },
      aud: v => { S.draft.aud = v; redraw(); }, tag: v => { S.draft.tag = v; }, cid: v => { S.draft.cid = v; },
      tpl: v => { S.draft.tpl = v; if (v && v !== "custom") S.draft.text = TPL[v][1]; redraw(); },
      text: v => { S.draft.text = v; }, stop: (v, el) => { S.draft.stop = el.checked; }
    };
    const LIVE = ["cq", "rq", "hist"];   // search boxes: filter while typing
    root.oninput = e => { const el = e.target, n = el.dataset && el.dataset.cIn; if (!n) return; if (LIVE.includes(n)) IN[n](el.value); else if (n === "text") S.draft.text = el.value; };
    root.onchange = async e => {
      const el = e.target, n = el.dataset && el.dataset.cIn; if (!n || LIVE.includes(n) || n === "text") return;
      if (n === "bst") {
        const b = byId(T.bookings, el.dataset.id), o = { ...b, status: el.value };
        try { await store.upd("bookings", o); toast("Status updated"); await refresh(); offerStatusMsg(cust(o.customer_id), o); } catch (x) { toast(x.message); }
        return;
      }
      if (IN[n]) IN[n](el.value, el);
    };
  }
};
})();
