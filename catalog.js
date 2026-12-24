/*
 * Catálogo dinâmico do Açougue Rei da Tijuca
 * Lê a planilha publicada em CSV e monta um carrinho local.
 */
(() => {
  "use strict";

  const PUBLISHED_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vS31oQy_5gtjNSNtYc4ll0ir9y1ZvwZ8rEN3FWIFu1sS00aasRxSDorxSKFkfLmlGiO1K-mOgD0QfNf/pub?output=csv";
  const REFRESH_INTERVAL_MS = 30_000;
  // Verifica uma versão pequena e sem cache para detectar atualizações do site.
  const SITE_VERSION_URL = "version.json";
  let currentSiteVersion = null;
  async function checkSiteVersion() {
    try {
      const response = await fetch(`${SITE_VERSION_URL}?_=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      if (!data.version) return;
      if (currentSiteVersion === null) {
        currentSiteVersion = data.version;
      } else if (data.version !== currentSiteVersion) {
        window.location.reload();
      }
    } catch (error) {
      // Falhas temporárias de rede não interrompem o catálogo.
    }
  }
  checkSiteVersion();
  window.setInterval(checkSiteVersion, 30_000);
  const WHATSAPP_NUMBER = "5521996841052";

  const categoryAliases = {
    "bovino": "Bovino", "miudos bovinos": "Miúdos Bovinos", "miúdo bovino": "Miúdos Bovinos",
    "miudos": "Miúdos Bovinos", "aves": "Aves", "suinos": "Suínos", "pescados": "Pescados", "especiais": "Especiais"
  };

  const grid = document.getElementById("catalog-grid");
  const status = document.getElementById("catalog-status");
  const search = document.getElementById("catalog-search");
  const filterBox = document.getElementById("catalog-filters");
  const cartCount = document.getElementById("cart-count");
  const CART_STORAGE_KEY = "rei-da-tijuca-cart-v1";
  if (!grid || !status || !search || !filterBox) return;

  let products = [];
  let activeCategory = "Todos";
  let lastUpdated = null;

  // Converte texto como "500g", "500 gramas", "1,5kg", "2 quilos" para gramas.
  // Exige unidade explícita (g/gr/grama/gramas ou kg/kilo/kilos/quilo/quilos).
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

  function getItemGrams(item) {
    if (!item) return 0;
    if (Number.isFinite(Number(item.weightGrams)) && Number(item.weightGrams) > 0) {
      return Math.round(Number(item.weightGrams));
    }
    if (item.weightText) {
      const parsed = parseWeightToGrams(item.weightText);
      if (parsed) return parsed;
    }
    if (Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0) {
      return Math.round(Number(item.quantity) * 1000);
    }
    return 0;
  }

  function readSavedCart() {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
      return new Map(Array.isArray(saved) ? saved.filter(item => item && item.key && (item.weightText || Number(item.weightGrams) > 0 || Number(item.quantity) > 0)).map(item => [item.key, item]) : []);
    } catch (_) { return new Map(); }
  }
  const cart = readSavedCart();
  function saveCart() {
    try { localStorage.setItem(CART_STORAGE_KEY, JSON.stringify([...cart.values()])); } catch (_) {}
  }

  function normalize(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  }
  function parseCSV(text) {
    const rows = []; let row = [], cell = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '"') { if (quoted && text[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
      else if (ch === "," && !quoted) { row.push(cell); cell = ""; }
      else if ((ch === "\n" || ch === "\r") && !quoted) {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); if (row.some(v => String(v).trim() !== "")) rows.push(row); row = []; cell = "";
      } else cell += ch;
    }
    row.push(cell); if (row.some(v => String(v).trim() !== "")) rows.push(row);
    return rows.map(r => r.map(v => String(v).trim()));
  }
  function cleanPrice(value) {
    return String(value || "").replace(/^R\$\s*/i, "").trim().replace(/\s+/g, " ");
  }
  function isUnit(value) {
    const v = normalize(value);
    return /^(kg|un|und|pc|pct|pct\.|pacote|pç)(\b|[\s(])/i.test(v) || /^(kg|un|und|pc|pct|pç)$/i.test(v);
  }
  function displayUnit(value) {
    const v = String(value || "").trim(), n = normalize(v);
    if (n.startsWith("kg")) return "por kg";
    if (n.startsWith("un") || n.startsWith("und")) return "por unidade";
    if (n.startsWith("pc") || n.startsWith("pç")) return v.length > 2 ? v : "por peça";
    if (n.startsWith("pct") || n.startsWith("pacote")) return v;
    return v || "Consulte a equipe";
  }
  function quantityConfig(unit) {
    const u = normalize(unit);
    if (u.includes("kg")) {
      return {
        isWeight: true,
        label: "Peso desejado",
        placeholder: "Ex.: 500g, 1kg, 1,5kg"
      };
    }
    if (u.includes("pacote") || u.includes("pct")) {
      return {
        isWeight: false,
        label: "Pacotes",
        suffix: "pacote(s)",
        step: "1",
        min: "1"
      };
    }
    if (u.includes("peca") || u.includes("peça")) {
      return {
        isWeight: false,
        label: "Peças",
        suffix: "peça(s)",
        step: "1",
        min: "1"
      };
    }
    return {
      isWeight: false,
      label: "Quantidade",
      suffix: "unidade(s)",
      step: "1",
      min: "1"
    };
  }
  function parseProducts(csvText) {
    const rows = parseCSV(csvText), result = []; let currentCategory = "";
    for (const row of rows) {
      const categoryCell = row.map(v => v.trim()).find(v => categoryAliases[normalize(v)]);
      if (categoryCell) { currentCategory = categoryAliases[normalize(categoryCell)]; continue; }
      if (!currentCategory) continue;
      for (let i = 1; i < row.length - 1; i++) {
        if (!isUnit(row[i])) continue;
        let nameIndex = i - 1; while (nameIndex >= 0 && !row[nameIndex].trim()) nameIndex--;
        let priceIndex = i + 1; while (priceIndex < row.length && !row[priceIndex].trim()) priceIndex++;
        const name = nameIndex >= 0 ? row[nameIndex].trim() : "";
        const price = priceIndex < row.length ? cleanPrice(row[priceIndex]) : "";
        if (!name || !price || ["cortes", "preco"].includes(normalize(name))) continue;
        if (!/(?:\d+[.,]\d{1,2}|\d+)(?:\s*\/\s*\d+\s*g)?/.test(price) || /^(kg|un|pc|pct)\b/i.test(price)) continue;
        const key = `${normalize(currentCategory)}|${normalize(name)}`;
        if (result.some(p => p.key === key)) continue;
        result.push({ key, name, category: currentCategory, price, unit: displayUnit(row[i]) });
      }
    }
    return result;
  }
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  }
  function setStatus(message, state = "") {
    status.className = `catalog-status ${state}`.trim();
    status.innerHTML = `<span class="status-dot"></span>${message}`;
  }
  function renderCart() {
    if (!cartCount) return;
    const totalProducts = [...cart.values()].length;
    cartCount.textContent = String(totalProducts);
  }
  function render() {
    const query = normalize(search.value);
    const visible = products.filter(p => (activeCategory === "Todos" || p.category === activeCategory) && (!query || normalize(`${p.name} ${p.category}`).includes(query)));
    if (!products.length) {
      grid.innerHTML = '<div class="catalog-message">Não foi possível carregar os produtos agora. Tente novamente em instantes ou fale com nossa equipe pelo WhatsApp.</div>';
      return;
    }
    if (!visible.length) {
      grid.innerHTML = '<div class="catalog-message">Nenhum produto encontrado. Tente outra busca ou categoria.</div>';
      return;
    }
    grid.innerHTML = visible.map(p => {
      const cfg = quantityConfig(p.unit);
      const inputHTML = cfg.isWeight
        ? `<label class="product-quantity">
             <span>${escapeHTML(cfg.label)}</span>
             <span class="quantity-input-wrap is-text">
               <input class="product-quantity-input" type="text" placeholder="${escapeHTML(cfg.placeholder)}" autocomplete="off" aria-label="${escapeHTML(cfg.label)} de ${escapeHTML(p.name)}">
             </span>
           </label>`
        : `<label class="product-quantity">
             <span>${escapeHTML(cfg.label)}</span>
             <span class="quantity-input-wrap">
               <input class="product-quantity-input" type="number" min="${cfg.min}" step="${cfg.step}" value="${cfg.min}" inputmode="numeric" aria-label="${escapeHTML(cfg.label)} de ${escapeHTML(p.name)}">
               <small>${escapeHTML(cfg.suffix)}</small>
             </span>
           </label>`;

      return `<article class="product-card product-card--clean" data-product-key="${escapeHTML(p.key)}">
        <div class="product-info">
          <div class="product-meta">
            <span class="product-category">${escapeHTML(p.category)}</span>
            <span class="product-unit">${escapeHTML(p.unit)}</span>
          </div>
          <h3 class="product-name">${escapeHTML(p.name)}</h3>
          <div class="product-price-row">
            <span class="product-price">R$ ${escapeHTML(p.price)}</span>
          </div>
          ${inputHTML}
          <button class="product-add" type="button" data-add="${escapeHTML(p.key)}"><i class="fa-solid fa-cart-plus" aria-hidden="true"></i> Adicionar ao carrinho</button>
        </div>
      </article>`;
    }).join("");
  }
  async function loadCatalog() {
    try {
      const response = await fetch(`${PUBLISHED_CSV_URL}&_=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const nextProducts = parseProducts(await response.text());
      if (!nextProducts.length) throw new Error("Nenhum produto foi identificado no CSV publicado.");
      products = nextProducts; lastUpdated = new Date(); render();
      setStatus(`Tabela sincronizada • ${products.length} produtos • ${lastUpdated.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`, "is-live");
    } catch (error) {
      console.error("[Catálogo Rei da Tijuca]", error);
      if (products.length) setStatus("Não foi possível atualizar agora; exibindo a última leitura.", "is-error");
      else { setStatus("Não foi possível conectar à planilha publicada.", "is-error"); render(); }
    }
  }

  grid.addEventListener("click", event => {
    const button = event.target.closest("[data-add]");
    if (!button) return;
    const card = button.closest(".product-card");
    const product = products.find(p => p.key === button.dataset.add);
    const input = card && card.querySelector(".product-quantity-input");
    if (!product || !input) return;

    const cfg = quantityConfig(product.unit);

    if (cfg.isWeight) {
      const rawWeight = input.value.trim();
      const addedGrams = parseWeightToGrams(rawWeight);
      if (!addedGrams) {
        input.setCustomValidity("Informe o peso com a unidade. Ex.: 500g, 500 gramas, 1kg ou 1,5kg.");
        input.reportValidity();
        input.setCustomValidity("");
        return;
      }
      const current = cart.get(product.key);
      const totalGrams = (current ? getItemGrams(current) : 0) + addedGrams;
      cart.set(product.key, {
        ...product,
        quantity: Math.round((totalGrams / 1000) * 1000) / 1000,
        weightGrams: totalGrams,
        weightText: formatGrams(totalGrams)
      });
      input.value = "";
    } else {
      const quantity = Number(String(input.value).replace(",", "."));
      if (!Number.isFinite(quantity) || quantity < Number(cfg.min) || !Number.isInteger(quantity)) {
        input.setCustomValidity("Informe uma quantidade inteira maior que zero.");
        input.reportValidity();
        input.setCustomValidity("");
        return;
      }
      const current = cart.get(product.key);
      cart.set(product.key, { ...product, quantity: (current ? Number(current.quantity || 0) : 0) + quantity });
    }

    saveCart();
    renderCart();
    button.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Adicionado!';
    window.setTimeout(() => {
      if (button.isConnected) button.innerHTML = '<i class="fa-solid fa-cart-plus" aria-hidden="true"></i> Adicionar ao carrinho';
    }, 1100);
  });

  filterBox.addEventListener("click", event => {
    const button = event.target.closest("[data-category]"); if (!button) return;
    activeCategory = button.dataset.category;
    filterBox.querySelectorAll(".filter-chip").forEach(chip => {
      const selected = chip === button; chip.classList.toggle("active", selected); chip.setAttribute("aria-pressed", String(selected));
    });
    render();
  });
  search.addEventListener("input", render);
  renderCart();
  loadCatalog();
  window.setInterval(loadCatalog, REFRESH_INTERVAL_MS);
})();
