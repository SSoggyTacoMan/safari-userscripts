import { createStorageArea } from "@shared/storage-area.js";

const area = createStorageArea("glazenbol.", "sync");

/**
 * Reads from GM storage with the chrome.storage calling convention.
 *
 * @param {string|string[]|Object} keys - Keys to retrieve
 * @returns {Promise<Object>} Storage data
 */
export function storageGet(keys) {
  return area.get(keys);
}

/**
 * Saves data to GM storage.
 *
 * @param {Object} data - Key-value pairs to save
 * @returns {Promise<void>}
 */
export function storageSet(data) {
  return area.set(data).catch((err) => console.error("GlazenBol: saving settings failed", err));
}

/**
 * typed storage getter that ensures the result is an object.
 * Useful for loading configuration states safely.
 * 
 * @param {string} key - The specific key to retrieve
 * @returns {Promise<any>} The value of the key, or undefined
 */
export async function loadStorageValue(key) {
  try {
    return (await storageGet([key]))[key];
  } catch (err) {
    console.error(`Error loading storage key "${key}":`, err);
    return undefined;
  }
}

/**
 * Calls `listener(changes, area, { remote })` after a save in this tab or, with `remote`, another bol.com tab.
 * @param {Function} listener
 */
export function onStorageChanged(listener) {
  area.onChanged.addListener(listener);
}
