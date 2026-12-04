(() => {
  const root = document.documentElement;
  if (!(root instanceof HTMLElement)) return;

  const highContrast = matchMedia("(forced-colors: active)");
  const print = matchMedia("print");
  // The specialist app shares UIKit with the public site, but its order cards,
  // conversations and account panels also use literal CSS colors.
  const needsAdaptiveTheme = () => /^\/(?:backoffice|profile)(?:\/|$)/i.test(location.pathname);
  let settings = { ...ProfiPalette.defaults, enabled: false };
  let palette = ProfiPalette.resolve(settings);
  let appliedPalette = null;
  let mode = "off";
  let savedTheme = null;
  // Dialogs move focus to their close button. Keep the modality of the action
  // that opened the dialog, including when focus moves via script or into a frame.
  let inputMode = "pointer";
  function setInputMode(next) {
    inputMode = next;
    if (mode !== "off") root.setAttribute("data-profi-input", next);
  }
  window.addEventListener("pointerdown", () => setInputMode("pointer"), true);
  window.addEventListener("keydown", event => {
    if (["Tab", "Enter", " ", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
      setInputMode("keyboard");
    }
  }, true);

  // Both embeds create their outer document as about:blank. The widget itself
  // loads in a second frame on profi.ru and receives the regular content script.
  const embeddedFrames = "#IAS_CONTAINER_ID > iframe, .MQXwUT > iframe";
  const embeddedSheets = new WeakMap();
  function updateEmbeddedFrame(frame) {
    const doc = frame.contentDocument;
    if (!doc) return;
    let sheet = embeddedSheets.get(doc);
    if (mode === "off") {
      if (sheet) doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter(item => item !== sheet);
      return;
    }
    if (!sheet) {
      sheet = new frame.contentWindow.CSSStyleSheet();
      sheet.replaceSync(`
        @media screen and (forced-colors: none) {
          :root:has(body > .profi-widget[data-type]),
          body:has(> .profi-widget[data-type]),
          :root:has(#app > .stories-list-wrapper),
          body:has(#app > .stories-list-wrapper),
          #app:has(> .stories-list-wrapper),
          #app > .stories-list-wrapper,
          #app .stories-list,
          #app .stories-list__viewport,
          #app .stories-list__viewport-inner {
            color-scheme: dark;
            background-color: var(--pd-embed-card) !important;
          }
        }
      `);
      embeddedSheets.set(doc, sheet);
    }
    // The custom property lives on our stylesheet, outside the site's inline style.
    sheet.cssRules[0].cssRules[0].style.setProperty("--pd-embed-card", palette.card);
    if (!doc.adoptedStyleSheets.includes(sheet)) {
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
    }
  }

  // Keep the site's latest choice, including changes made while our theme is active.
  const themeObserver = new MutationObserver(() => {
    if (mode === "native" && root.getAttribute("data-theme") !== "dark") {
      savedTheme = root.getAttribute("data-theme");
      root.setAttribute("data-theme", "dark");
    }
  });

  function leaveCurrentMode() {
    if (mode === "native") {
      themeObserver.disconnect();
      root.removeAttribute("data-profi-dark");
      if (root.getAttribute("data-theme") === "dark") {
        if (savedTheme === null) root.removeAttribute("data-theme");
        else root.setAttribute("data-theme", savedTheme);
      }
    } else if (mode === "adaptive") {
      DarkReader.disable();
    }
  }

  function updateTheme() {
    let next = "off";
    if (settings.enabled && !highContrast.matches && !print.matches) {
      // Start with the site's palette while its stylesheets are loading.
      const hasUIKit = !needsAdaptiveTheme() && (document.readyState === "loading" ||
        Boolean(getComputedStyle(root).getPropertyValue("--uikit-color-backgroundPrimary").trim()));
      next = hasUIKit ? "native" : "adaptive";
    }
    if (mode === next && (next === "off" || appliedPalette === palette)) return;
    const changedMode = mode !== next;
    if (changedMode) leaveCurrentMode();
    mode = next;
    if (mode === "off") {
      root.removeAttribute("data-profi-palette");
      root.removeAttribute("data-profi-input");
      for (const name of Object.keys(appliedPalette || {})) root.style.removeProperty("--pd-" + name);
      appliedPalette = null;
    } else {
      for (const [name, value] of Object.entries(palette)) root.style.setProperty("--pd-" + name, value);
      root.setAttribute("data-profi-palette", "");
      root.setAttribute("data-profi-input", inputMode);
      appliedPalette = palette;
    }
    if (mode === "native" && changedMode) {
      savedTheme = root.getAttribute("data-theme");
      root.setAttribute("data-theme", "dark");
      root.setAttribute("data-profi-dark", "");
      themeObserver.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    } else if (mode === "adaptive") {
      DarkReader.setFetchMethod(window.fetch.bind(window));
      DarkReader.enable({
        darkSchemeBackgroundColor: palette.card,
        darkSchemeTextColor: palette.text,
        selectionColor: palette.accent
      }, {
        ignoreImageAnalysis: ["*"],
        css: `
          img[src*="/appQRCode."] {
            background-color: white !important;
          }
          .header-logo img[src$="/logo_black.svg"] {
            filter: invert(1) hue-rotate(180deg);
          }
        `,
        disableStyleSheetsProxy: true,
        disableCustomElementRegistryProxy: true
      });
    }
    document.querySelectorAll(embeddedFrames).forEach(updateEmbeddedFrame);
  }

  highContrast.addEventListener("change", updateTheme);
  print.addEventListener("change", updateTheme);
  window.navigation?.addEventListener("currententrychange", updateTheme);
  document.addEventListener("DOMContentLoaded", updateTheme, { once: true });
  document.addEventListener("load", (event) => {
    if (event.target instanceof HTMLIFrameElement && event.target.matches(embeddedFrames)) {
      updateEmbeddedFrame(event.target);
    }
    if (mode === "adaptive" && event.target instanceof HTMLLinkElement &&
        event.target.relList.contains("stylesheet")) updateTheme();
  }, true);

  // An older storage read can resolve after a popup change. Merge per key.
  const changedBeforeLoad = new Set();
  function applySettings(next) {
    if (next.accent !== settings.accent || next.tinted !== settings.tinted) palette = ProfiPalette.resolve(next);
    settings = next;
    updateTheme();
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    const next = { ...settings };
    for (const name of Object.keys(ProfiPalette.defaults)) {
      if (changes[name]) {
        next[name] = changes[name].newValue ?? ProfiPalette.defaults[name];
        changedBeforeLoad.add(name);
      }
    }
    applySettings(next);
  });
  chrome.storage.local.get(ProfiPalette.defaults).then((stored) => {
    for (const name of changedBeforeLoad) stored[name] = settings[name];
    applySettings(stored);
  });
})();
