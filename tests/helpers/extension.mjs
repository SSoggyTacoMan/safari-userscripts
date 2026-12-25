import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import playwright from 'playwright-core';

export async function launchWithExtension(directory) {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'userscripts-extension-'));
  const context = await playwright.chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    locale: 'nl-NL',
    viewport: { width: 1280, height: 860 },
    args: [`--disable-extensions-except=${directory}`, `--load-extension=${directory}`]
  });
  return {
    context,
    close: async () => {
      await context.close();
      await rm(profile, { recursive: true, force: true });
    }
  };
}
