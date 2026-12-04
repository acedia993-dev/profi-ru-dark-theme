const { defaults, accents, resolve } = ProfiPalette;
const controls = document.querySelector("#settings");
const error = document.querySelector("#error");
const settings = { ...defaults };
const radios = new Map();

for (const [value, name] of Object.entries(accents)) {
  const label = document.createElement("label");
  label.className = "swatch";
  label.title = name;
  label.style.setProperty("--sample", resolve({ accent: value }).accent);
  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = "accent";
  radio.value = value;
  radio.setAttribute("aria-label", name);
  label.append(radio);
  document.querySelector(".swatches").append(label);
  radios.set(value, radio);
}

function render() {
  const accent = radios.has(settings.accent) ? settings.accent : defaults.accent;
  document.querySelector("#theme").checked = settings.enabled !== false;
  document.querySelector("#tint").checked = settings.tinted !== false;
  document.querySelector("#selection").textContent = accents[accent];
  radios.get(accent).checked = true;
  for (const [key, color] of Object.entries(resolve(settings))) {
    document.documentElement.style.setProperty("--pd-" + key, color);
  }
}

async function loadSettings() {
  try {
    Object.assign(settings, await chrome.storage.local.get(defaults));
    render();
    controls.disabled = false;
  } catch {
    error.textContent = "Не удалось прочитать настройки. Откройте расширение ещё раз.";
  }
}

controls.addEventListener("change", async ({ target }) => {
  const value = target.type === "checkbox" ? target.checked : target.value;
  error.textContent = "";
  settings[target.name] = value;
  render();
  try {
    await chrome.storage.local.set({ [target.name]: value });
  } catch {
    await loadSettings();
    error.textContent = "Не удалось сохранить настройку. Попробуйте ещё раз.";
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  for (const key of Object.keys(defaults)) {
    if (changes[key]) settings[key] = changes[key].newValue ?? defaults[key];
  }
  render();
});

render();
loadSettings();
