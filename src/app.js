import {
  createIcons,
  Pause,
  Play,
  Wallet,
  Layers,
  ChartPie,
  ListFilter,
  ChevronDown,
  Smartphone,
  X,
} from "lucide";
import { nextCharge, monthly, remaining } from "./billing.js";
const $ = (s) => document.querySelector(s);
const form = $("form"),
  dialog = $("dialog"),
  fields = form.elements;
const key = "sub-track.v4";
let data = [
  {
    service: "Netflix",
    price: 338,
    cycle: "monthly",
    group: "Streaming",
    day: 15,
  },
  {
    service: "YouTube Premium",
    price: 149,
    cycle: "monthly",
    group: "Streaming",
    day: 30,
  },
  {
    service: "Disney+",
    price: 350,
    cycle: "monthly",
    group: "Streaming",
    day: 19,
  },
];
let writable = true;
try {
  const current = localStorage.getItem(key);
  const v3 = current ?? localStorage.getItem("sub-track.v3");
  const previous = v3 ?? localStorage.getItem("sub-track.v2");
  const stored = previous ?? localStorage.getItem("sub-track.v1");
  if (stored !== null) {
    const values = JSON.parse(stored);
    if (
      !Array.isArray(values) ||
      !values.every(
        (s) =>
          typeof s.service === "string" &&
          typeof s.group === "string" &&
          Number.isFinite(s.price) &&
          Number.isInteger(s.day) &&
          ["monthly", "annual"].includes(s.cycle) &&
          (s.cycle === "monthly" || Number.isInteger(s.month)),
      )
    )
      throw Error();
    // Saved edits include a month, even for monthly plans. Only reset the old default.
    for (const s of values) {
      if (s.service === "Disney+" && s.cycle === "monthly" && s.month == null)
        s.cancelled = false;
    }
    if (current === null) {
      for (const s of values) {
        if (s.cycle !== "monthly") continue;
        if (s.service === "Disney+") s.price = 350;
        if (v3 !== null) continue;
        if (s.service === "Netflix") s.price = 338;
        if (previous !== null) continue;
        if (s.service === "Netflix") s.day = 15;
        if (s.service === "Disney+") s.day = 19;
      }
    }
    data = values;
  }
} catch {
  writable = false;
  $("#warning").hidden = false;
  $("#warning").textContent =
    "No se pudo leer el almacenamiento. Se muestran los datos iniciales en modo de lectura.";
}
const brands = new Map(
  Object.entries({
    netflix: "netflix",
    "youtube premium": "youtube",
    spotify: "spotify",
    "disney+": "disney",
    "amazon prime": "prime",
    hbo: "hbo",
    "apple tv+": "apple",
  }),
);
const currency = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const money = (n) => currency.format(n);
const dateText = (d) =>
  d.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
function el(tag, text = "", cls = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
}
function row(s, featured = false) {
  const container = featured ? $("#next") : el("button");
  const brand = brands.get(s.service.toLowerCase());
  const icon = el("span", "", "brand");
  if (brand) {
    icon.classList.add("logo-" + brand);
    icon.append(el("span", "", "logo-img logo-" + brand + "-img"));
  } else icon.textContent = Array.from(s.service)[0].toUpperCase();
  icon.setAttribute("aria-hidden", "true");
  const info = el("span", "", "info");
  const days = s.cancelled ? 0 : remaining(s.next, new Date());
  const when =
    days === 0 ? "Hoy" : days === 1 ? "Mañana" : "En " + days + " días";
  info.append(
    el("b", s.service),
    el(
      "span",
      featured
        ? s.next.toLocaleDateString("es-MX", { day: "numeric", month: "long" })
        : s.cancelled
          ? s.group
          : s.group + " · " + dateText(s.next),
    ),
  );
  const value = el("span", "", "price");
  if (featured) value.append(el("b", when));
  else
    value.append(
      el("b", money(s.price)),
      el("span", s.cycle === "annual" ? "Anual" : "Mensual"),
    );
  container.replaceChildren(icon, info, value);
  if (!featured) container.onclick = () => edit(s.index);
  return container;
}
function render() {
  const today = new Date();
  const active = data
    .map((s, index) => ({ ...s, index, next: nextCharge(s, today) }))
    .filter((s) => !s.cancelled)
    .sort((a, b) => a.next - b.next);
  const total = active.reduce((sum, s) => sum + monthly(s), 0);
  $("#total").textContent = money(total);
  $("#annual").textContent = money(total * 12) + " al año";
  $("#next").hidden = !active.length;
  $("#chargeLabel").textContent = active.length
    ? "Próximo cobro"
    : "Sin cobros pendientes";
  $("#charge").textContent = money(active[0]?.price ?? 0);
  $(".hero").dataset.brand = brands.get(active[0]?.service.toLowerCase()) ?? "";
  $("#motion").hidden = !["youtube", "netflix", "disney"].includes(
    $(".hero").dataset.brand,
  );
  if (active.length) row(active[0], true);
  else $("#next").replaceChildren();
  const groups = new Map();
  for (const s of active)
    groups.set(s.group, (groups.get(s.group) || 0) + monthly(s));
  const select = $("#category");
  const filter = new URL(location.href).searchParams.get("categoria");
  select.replaceChildren(
    new Option("Todas", ""),
    ...Array.from(groups.keys(), (g) => new Option(g, g)),
  );
  select.value = groups.has(filter) ? filter : "";
  $("#options").replaceChildren(
    ...Array.from(new Set(data.map((s) => s.group)), (g) => new Option(g, g)),
  );
  const shown = active.filter((s) => !select.value || s.group === select.value);
  $("#count").textContent = shown.length;
  $("#list").replaceChildren(...shown.map((s) => row(s)));
  if (!shown.length)
    $("#list").append(el("p", "No tienes suscripciones activas."));
  const cancelled = data
    .map((s, index) => ({ ...s, index }))
    .filter((s) => s.cancelled);
  $("#inactive").textContent = cancelled.length;
  $("#cancelled").replaceChildren(...cancelled.map((s) => row(s)));
  const report = location.hash === "#gastos";
  $("details").hidden = report || !cancelled.length;
  $("#summary").hidden = $("#list").hidden = report;
  $("#report").hidden = !report;
  for (const link of document.querySelectorAll("nav a"))
    link.setAttribute(
      "aria-current",
      link.hash === (report ? "#gastos" : "#lista") ? "page" : "false",
    );
  const chart = $("#chart");
  chart.replaceChildren();
  if (!groups.size) chart.append(el("p", "Sin suscripciones activas."));
  for (const [group, n] of [...groups].sort((a, b) => b[1] - a[1])) {
    const line = el("div", "", "bar");
    line.append(el("span", group), el("b", money(n)));
    const bar = el("progress");
    bar.max = total || 1;
    bar.value = n;
    bar.setAttribute("aria-label", group);
    chart.append(line, bar);
  }
}
let editing,
  dirty = false;
for (let i = 0; i < 12; i++)
  fields.month.add(
    new Option(
      new Date(2024, i, 1).toLocaleString("es-MX", { month: "long" }),
      i,
    ),
  );
function toggleMonth() {
  fields.month.parentElement.hidden = fields.cycle.value !== "annual";
}
fields.cycle.onchange = toggleMonth;
function edit(index) {
  editing = index;
  dirty = false;
  form.reset();
  const s = data[index],
    today = new Date();
  $("#heading").textContent = "Editar suscripción";
  $("#renewal").textContent =
    s && !s.cancelled
      ? "Próximo cobro · " +
        nextCharge(s, today).toLocaleDateString("es-MX", { dateStyle: "long" })
      : "";
  $("#error").hidden = true;
  fields.day.value = s?.day ?? today.getDate();
  fields.month.value = s?.month ?? today.getMonth();
  if (s) {
    for (const k of ["service", "group", "price", "cycle"])
      fields[k].value = s[k];
    fields.cancelled.checked = !!s.cancelled;
  }
  toggleMonth();
  dialog.showModal();
}
form.oninput = () => {
  dirty = true;
  $("#renewal").textContent = "";
};
window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
});
dialog.oncancel = (e) => {
  if (dirty && !confirm("¿Descartar los cambios?")) e.preventDefault();
};
dialog.onclose = () => (dirty = false);
$("#close").onclick = () => {
  if (!dirty || confirm("¿Descartar los cambios?")) dialog.close();
};
form.onsubmit = (e) => {
  e.preventDefault();
  const updated = data.slice();
  updated[editing] = {
    service: fields.service.value.trim(),
    group: fields.group.value.trim(),
    price: +fields.price.value,
    day: +fields.day.value,
    month: +fields.month.value,
    cycle: fields.cycle.value,
    cancelled: fields.cancelled.checked,
  };
  try {
    if (!writable) throw Error();
    localStorage.setItem(key, JSON.stringify(updated));
  } catch {
    $("#error").hidden = false;
    $("#error").textContent =
      "No se pudo guardar. Revisa el espacio y los permisos del navegador.";
    return;
  }
  data = updated;
  dirty = false;
  dialog.close();
  filterBy("");
};
function filterBy(category) {
  const url = new URL(location.href);
  if (category) url.searchParams.set("categoria", category);
  else url.searchParams.delete("categoria");
  history.replaceState(null, "", url);
  render();
}
$("#category").onchange = (e) => filterBy(e.target.value);
window.addEventListener("hashchange", render);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) render();
});
function midnight() {
  const now = new Date();
  setTimeout(
    () => {
      render();
      midnight();
    },
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now + 100,
  );
}
$("#motion").onclick = () => {
  const paused = document.body.classList.toggle("paused");
  $("#motion").setAttribute(
    "aria-label",
    paused ? "Reanudar animaciones" : "Pausar animaciones",
  );
};
render();
midnight();
createIcons({
  icons: {
    Pause,
    Play,
    Wallet,
    Layers,
    ChartPie,
    ListFilter,
    ChevronDown,
    Smartphone,
    X,
  },
  attrs: { "aria-hidden": "true" },
});
