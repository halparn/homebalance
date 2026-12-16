import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const size of [192, 512]) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
    });
    await page.setContent(
      "<style>body{margin:0}</style>" + readFileSync("public/icon.svg", "utf8"),
    );
    await page.screenshot({
      path: "public/icon-" + size + ".png",
      omitBackground: true,
    });
  }
} finally {
  await browser.close();
}
