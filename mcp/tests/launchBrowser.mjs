import { chromium } from "playwright";

let cachedChannel;

/** 优先使用 Playwright 内置 Chromium，缺失时回退本机 Chrome / Edge 以便离线运行单测。 */
export async function launchTestBrowser(options = {}) {
  const launchOptions = { headless: true, ...options };
  if (cachedChannel !== undefined) {
    return chromium.launch(
      cachedChannel ? { ...launchOptions, channel: cachedChannel } : launchOptions
    );
  }

  const candidates = [undefined, "chrome", "msedge"];
  let lastError;
  for (const channel of candidates) {
    try {
      const browser = await chromium.launch(
        channel ? { ...launchOptions, channel } : launchOptions
      );
      cachedChannel = channel ?? "";
      return browser;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}
