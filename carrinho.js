(() => {
  "use strict";
  const KEY = "rei-da-tijuca-cart-v1";
  const WHATSAPP_NUMBER = "5521996841052";
  const list = document.getElementById("checkout-items");
  const summary = document.getElementById("items-summary");
  const form = document.getElementById("checkout-form");
  const send = document.getElementById("send-order");
  let cart = readCart();

  function parseWeightToGrams(raw) {
    const text = String(raw || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();
    const match = text.match(/^(\d+(?:[.,]\d+)?)\s*(g|gr|grs|grama|gramas|kg|kgs|kilo|kilos|quilo|quilos)$/i);
    if (!match) return null;
    const value = Number(match[1].replace(",", "."));
    if (!Number.isFinite(value) || value <= 0) return null;
    const unit = match[2].toLowerCase();
    const isKg = unit.startsWith("k") || unit.startsWith("q");
    const grams = Math.round(isKg ? value * 1000 : value);
    return grams > 0 ? grams : null;
  }

  function formatGrams(grams) {
    const g = Math.round(Number(grams));
    if (!Number.isFinite(g) || g <= 0) return "";
    if (g >= 1000) {
      const kg = g / 1000;
      const formatted = kg.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
      return `${formatted} kg`;
    }
    return `${g}g`;
  }

  function readCart() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(v) ? v.filter(x => x && x.key && (x.weightText || Number(x.weightGrams) > 0 || Number(x.quantity) > 0)) : [];
    } catch (_) { return []; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (_) {}
  }
  function norm(v) {
    return String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }
  function config(unit) {
    const u = norm(unit);
    if (u.includes("kg")) return { isWeight: true, label: "Peso desejado", placeholder: "Ex.: 500g, 1kg, 1,5kg" };
    if (u.includes("pacote") || u.includes("pct")) return { isWeight: false, label: "Pacotes", suffix: "pacote(s)", step: "1", min: "1" };
    if (u.includes("peca") || u.includes("peça")) return { isWeight: false, label: "Peças", suffix: "peça(s)", step: "1", min: "1" };
    return { isWeight: false, label: "Quantidade", suffix: "unidade(s)", step: "1", min: "1" };
  }
  function fmt(n) {
    return Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  }
  function esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function render() {
    summary.textContent = `${cart.length} ${cart.length === 1 ? "produto" : "produtos"} no pedido`;
    send.disabled = !cart.length;
    if (!cart.length) {
      list.innerHTML = '<p class="checkout-empty">Seu carrinho está vazio. Volte ao catálogo para adicionar produtos.</p>';
      return;
    }
    list.innerHTML = cart.map((item, i) => {
      const c = config(item.unit);
      const valDisplay = c.isWeight
        ? (item.weightGrams ? formatGrams(item.weightGrams) : (item.weightText || `${fmt(item.quantity)} kg`))
        : item.quantity;
      const inputField = c.isWeight
        ? `<input type="text" value="${esc(valDisplay)}" placeholder="${esc(c.placeholder)}" data-weight="${i}" aria-label="Peso de ${esc(item.name)}">`
        : `<input type="number" min="${c.min}" step="${c.step}" value="${item.quantity}" data-quantity="${i}" aria-label="Quantidade de ${esc(item.name)}">`;
      return `<div class="checkout-item" data-index="${i}">
        <div><strong>${esc(item.name)}</strong><small>${esc(item.unit || "")}</small></div>
        <label><small>${c.label}</small>${inputField}</label>
        <button class="checkout-remove" type="button" data-remove="${i}" aria-label="Remover ${esc(item.name)}"><i class="fa-solid fa-trash"></i></button>
      </div>`;
    }).join("");
  }

  list.addEventListener("click", e => {
    const b = e.target.closest("[data-remove]");
    if (!b) return;
    cart.splice(Number(b.dataset.remove), 1);
    save();
    render();
  });

  list.addEventListener("change", e => {
    if (e.target.matches("[data-weight]")) {
      const i = Number(e.target.dataset.weight), item = cart[i];
      if (!item) return;
      const grams = parseWeightToGrams(e.target.value);
      if (!grams) {
        e.target.setCustomValidity("Informe o peso com a unidade. Ex.: 500g, 500 gramas, 1kg ou 1,5kg.");
        e.target.reportValidity();
        e.target.setCustomValidity("");
        render();
        return;
      }
      item.weightGrams = grams;
      item.weightText = formatGrams(grams);
      item.quantity = Math.round((grams / 1000) * 1000) / 1000;
      save();
      render();
      return;
    }
    if (!e.target.matches("[data-quantity]")) return;
    const i = Number(e.target.dataset.quantity), item = cart[i];
    if (!item) return;
    const c = config(item.unit), n = Number(String(e.target.value).replace(",", "."));
    if (!Number.isFinite(n) || n < Number(c.min) || (c.step === "1" && !Number.isInteger(n))) { render(); return; }
    item.quantity = Math.round(n * 1000) / 1000;
    save();
    render();
  });

  form.addEventListener("submit", e => {
    e.preventDefault();
    if (!cart.length) return;
    if (!form.reportValidity()) return;
    const d = new FormData(form);
    const lines = cart.map(item => {
      const c = config(item.unit);
      if (c.isWeight) {
        const w = item.weightGrams ? formatGrams(item.weightGrams) : (item.weightText || `${fmt(item.quantity)} kg`);
        return `• ${item.name}: ${w}`;
      }
      return `• ${item.name}: ${fmt(item.quantity)} ${c.suffix}`;
    });
    const notes = String(d.get("notes") || "").trim();
    const msg = [
      "Olá! Gostaria de fazer o seguinte pedido:",
      "",
      ...lines,
      "",
      `Cliente: ${String(d.get("firstName") || "").trim()} ${String(d.get("lastName") || "").trim()}`,
      `Entrega: ${String(d.get("delivery") || "").trim()}`,
      `Pagamento: ${String(d.get("payment") || "").trim()}`,
      ...(notes ? ["", `Observações: ${notes}`] : [])
    ].join("\n");
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  });

  render();
})();
