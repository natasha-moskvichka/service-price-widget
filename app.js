let currentData = null;

const state = {
    selected: new Set(),
    qty: {},
    design: "",
    slot: ""
};

const addonsEl = document.getElementById("addons");
const designsEl = document.getElementById("designs");
const designHintEl = document.getElementById("designHint");
const slotsEl = document.getElementById("slots");

function formatTime(min) {
    const rounded = Math.ceil(min / 15) * 15;
    const h = Math.floor(rounded / 60);
    const m = rounded % 60;
    return h ? `~${h} ч${m ? ` ${m} мин` : ""}` : `~${m} мин`;
}

function resetState(data) {
    state.selected = new Set();
    state.qty = {};
    data.addons.forEach((item) => {
        if (item.type === "qty") {
            state.qty[item.id] = 0;
        }
    });
    state.design = data.designs[0]?.id || "";
    state.slot = data.slots[0] || "";
}

const chatBtnEl = document.getElementById("chatBtn");

if (chatBtnEl) {
    chatBtnEl.addEventListener("click", () => {
        const text = calc();
        if (text) {
            copyText(text);
        }
    });
}


function updateChatLink(messageText) {
    if (!chatBtnEl) return;

    const rawUrl = (currentData?.contact || "").trim();
    if (!rawUrl) {
        chatBtnEl.hidden = true;
        return;
    }

    let parsedUrl;
    try {
        parsedUrl = new URL(rawUrl);
    } catch {
        chatBtnEl.hidden = true;
        return;
    }

    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
        chatBtnEl.hidden = true;
        return;
    }

    const host = parsedUrl.hostname.toLowerCase();

    if (host === "t.me" || host.endsWith(".t.me")) {
        parsedUrl.searchParams.set("text", messageText);
        chatBtnEl.href = parsedUrl.toString();
        chatBtnEl.textContent = "Написать в Telegram";
    } else if (host === "avito.ru" || host.endsWith(".avito.ru")) {
        chatBtnEl.href = parsedUrl.toString();
        chatBtnEl.textContent = "Скопировать и перейти на Авито";
    } else {
        chatBtnEl.href = parsedUrl.toString();
        chatBtnEl.textContent = "Написать мастеру";
    }

    chatBtnEl.hidden = false;
}

function calc() {
    if (!currentData) return "";

    let price = currentData.base.price;
    let minutes = currentData.base.minutes;
    const parts = [currentData.base.title];

    currentData.addons.forEach((item) => {
        if (item.type === "toggle" && state.selected.has(item.id)) {
            price += item.price;
            minutes += item.minutes;
            parts.push(item.title.toLowerCase());
        }
        if (item.type === "qty" && (state.qty[item.id] || 0) > 0) {
            const n = state.qty[item.id];
            price += item.price * n;
            minutes += item.minutes * n;
            parts.push(`${item.title.toLowerCase()} (${n} шт.)`);
        }
    });

    const design = currentData.designs.find((d) => d.id === state.design) || currentData.designs[0];
    price += design.price;
    minutes += design.minutes;
    designHintEl.hidden = !design.askPhoto;

    document.getElementById("sum").textContent = `${price.toLocaleString("ru-RU")} ₽`;
    document.getElementById("time").textContent = formatTime(minutes);

    const designNote = design.askPhoto
        ? ` Пожелание по дизайну: ${design.title.toLowerCase()} (фото прикреплю в чат).`
        : ` Пожелание: ${design.title.toLowerCase()}.`;

    const slotPart = state.slot
        ? `на окно ${state.slot}`
        : "на ближайшее свободное окно";

    const messageText = `Здравствуйте! Хочу записаться ${slotPart}: ${parts.join(" + ")}.${designNote} Ориентировочно ${price.toLocaleString("ru-RU")} ₽ (${formatTime(minutes)}).`;


    updateChatLink(messageText);
    return messageText;

}

function render() {
    if (!currentData) return;

    const baseTitleEl = document.getElementById("baseTitle");
    const baseMetaEl = document.getElementById("baseMeta");
    if (baseTitleEl) baseTitleEl.textContent = currentData.base.title;
    if (baseMetaEl) {
        baseMetaEl.textContent = `${currentData.base.price.toLocaleString("ru-RU")} ₽ · до ${currentData.base.minutes} мин`;
    }

    const addonsSection = addonsEl.closest("section");
    if (addonsSection) {
        addonsSection.hidden = currentData.addons.length === 0;
    }

    addonsEl.innerHTML = "";
    currentData.addons.forEach((item) => {
        const row = document.createElement("div");
        row.className = "row";
        row.innerHTML = `<div><div>${item.title}</div><div class="meta">+${item.price} ₽ · +${item.minutes} мин</div></div>`;

        if (item.type === "toggle") {
            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.checked = state.selected.has(item.id);
            cb.onchange = () => {
                cb.checked ? state.selected.add(item.id) : state.selected.delete(item.id);
                calc();
            };
            row.appendChild(cb);
        } else {
            const box = document.createElement("div");
            box.className = "qty";
            const minus = document.createElement("button");
            minus.type = "button";
            minus.textContent = "−";
            const val = document.createElement("span");
            val.textContent = state.qty[item.id] || 0;
            const plus = document.createElement("button");
            plus.type = "button";
            plus.textContent = "+";
            minus.onclick = () => {
                state.qty[item.id] = Math.max(0, (state.qty[item.id] || 0) - 1);
                render();
            };
            plus.onclick = () => {
                state.qty[item.id] = Math.min(item.max, (state.qty[item.id] || 0) + 1);
                render();
            };
            box.append(minus, val, plus);
            row.appendChild(box);
        }
        addonsEl.appendChild(row);
    });

    designsEl.innerHTML = "";
    currentData.designs.forEach((item) => {
        const row = document.createElement("label");
        row.className = "row design-row";
        const left = document.createElement("div");
        left.className = "design-left";
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "design";
        radio.checked = state.design === item.id;
        radio.onchange = () => {
            state.design = item.id;
            calc();
        };
        const title = document.createElement("span");
        title.textContent = item.title;
        left.append(radio, title);

        const meta = document.createElement("span");
        meta.className = "design-price";
        meta.textContent = item.price ? `+${item.price} ₽ · +${item.minutes} мин` : "включено";
        row.append(left, meta);
        designsEl.appendChild(row);
    });

    slotsEl.innerHTML = "";
    currentData.slots.forEach((slot) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `slot${state.slot === slot ? " active" : ""}`;
        btn.textContent = slot;
        btn.onclick = () => {
            state.slot = slot;
            render();
        };
        slotsEl.appendChild(btn);
    });

    calc();
}

async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
        }
    }

    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
}

document.getElementById("copyBtn").onclick = async (e) => {
    const text = calc();
    if (!text) return;

    const copied = await copyText(text);
    if (copied) {
        e.target.textContent = "Скопировано";
    } else {
        prompt("Скопируйте текст заявки:", text);
    }
    setTimeout(() => {
        e.target.textContent = "Скопировать заявку";
    }, 1800);
};

const themeBtn = document.getElementById("themeBtn");
const root = document.documentElement;

function applyTheme(theme) {
    root.dataset.theme = theme;
    themeBtn.textContent = theme === "dark" ? "Светлая тема" : "Тёмная тема";
    localStorage.setItem("calc-theme", theme);
}

const savedTheme = localStorage.getItem("calc-theme") || "light";
applyTheme(savedTheme);

themeBtn.addEventListener("click", () => {
    applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
});

async function loadMasterConfig() {
    const response = await fetch(`./masters.json?v=${Date.now()}`, {
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(`Не удалось загрузить masters.json (${response.status})`);
    }

    const masters = await response.json();
    const params = new URLSearchParams(window.location.search);
    const rawKey = (params.get("m") || "").trim().toLowerCase();
    const masterKey = Object.hasOwn(masters, rawKey) ? rawKey : "demo";

    return masters[masterKey];
}

async function init() {
    try {
        currentData = await loadMasterConfig();
        document.title = `${currentData.name} — расчёт цены и времени`;

        const masterNameEl = document.getElementById("masterName");
        if (masterNameEl) {
            masterNameEl.textContent = currentData.name;
        }

        resetState(currentData);
        render();
    } catch (error) {
        console.error(error);
    }
}

init();
