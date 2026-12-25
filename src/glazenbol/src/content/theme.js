import { observe } from "@shared/dom.js";
import { addStyle } from "@shared/styles.js";
import { DARK_MODE_KEY } from "../shared/constants.js";
import darkModeCss from "./styles/dark-mode.css";
import { loadStorageValue, onStorageChanged } from "./utils/storage.js";

const DARK_MODE_CLASS = "bf-dark-mode";
let style = null;

const injectStyle = () => {
    if (style) {
        style.attach();
    } else {
        style = addStyle(darkModeCss);
    }
};

const applyDarkMode = (enabled) => {
    const root = document.documentElement;
    if (root.classList.contains(DARK_MODE_CLASS) !== enabled) root.classList.toggle(DARK_MODE_CLASS, enabled);
    if (enabled) injectStyle();
};

export async function startTheme() {
    let enabled = Boolean(await loadStorageValue(DARK_MODE_KEY));
    applyDarkMode(enabled);

    // Protect against page hydration/SPA frameworks removing the class
    observe(document.documentElement, () => applyDarkMode(enabled), { attributes: true, attributeFilter: ["class"] });

    onStorageChanged((changes) => {
        if (!changes[DARK_MODE_KEY]) return;
        enabled = Boolean(changes[DARK_MODE_KEY].newValue);
        applyDarkMode(enabled);
    });
}
