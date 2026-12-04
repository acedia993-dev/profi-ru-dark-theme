// Shared by the popup and the isolated content-script world.
globalThis.ProfiPalette = (() => {
  const defaults = Object.freeze({ enabled: true, accent: "blue", tinted: true });
  const accents = Object.freeze({
    blue: "Синий", purple: "Фиолетовый", teal: "Бирюзовый", green: "Зелёный", pink: "Розовый",
    white: "Белый", red: "Красный", yellow: "Жёлтый", orange: "Оранжевый"
  });
  const presets = {
    blue:   { accent: "#8bb5ff", hover: "#a9c7ff", hue: "#3464aa" },
    purple: { accent: "#c3a3ff", hover: "#d3bcff", hue: "#7951aa" },
    teal:   { accent: "#63d5cf", hover: "#92e8e4", hue: "#1d817b" },
    green:  { accent: "#8ad48d", hover: "#aae5ad", hue: "#478250" },
    pink:   { accent: "#f49ac4", hover: "#ffc0db", hue: "#ab507e" },
    white:  { accent: "#eeeeee", hover: "#ffffff", hue: "#727272" },
    red:    { accent: "#ff9394", hover: "#ffb5b6", hue: "#a34448" },
    yellow: { accent: "#f1d074", hover: "#f8e09b", hue: "#a08b40" },
    orange: { accent: "#f4ac74", hover: "#ffd0ac", hue: "#a46a37" }
  };

  function mix(base, tint, amount) {
    const channel = (hex, index) => parseInt(hex.slice(index, index + 2), 16);
    const channels = [1, 3, 5].map(index =>
      Math.round(channel(base, index) * (1 - amount) + channel(tint, index) * amount)
        .toString(16).padStart(2, "0")
    );
    return "#" + channels.join("");
  }

  function resolve(settings = defaults) {
    const preset = Object.hasOwn(presets, settings.accent) ? presets[settings.accent] : presets.blue;
    const surface = (base, amount) => settings.tinted === false ? base : mix(base, preset.hue, amount);
    return {
      accent: preset.accent,
      "accent-hover": preset.hover,
      "on-accent": "#111111",
      link: preset.accent,
      "switch-track": mix("#141414", preset.accent, 0.48),
      page: surface("#171717", 0.045),
      card: surface("#212121", 0.06),
      raised: surface("#2c2c2c", 0.075),
      line: surface("#393939", 0.075),
      "control-line": surface("#a1a1a1", 0.035),
      text: "#f4f4f4",
      muted: "#c6c6c6",
      outgoing: surface("#343434", 0.12),
      incoming: surface("#292929", 0.06)
    };
  }

  return Object.freeze({ defaults, accents, resolve });
})();
