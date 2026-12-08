const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

app.whenReady().then(async () => {
  const source = path.resolve(__dirname, "../report/PRESENTATION.html");
  const output = path.resolve(__dirname, "../report/PRESENTATION.pdf");
  const window = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  await window.loadURL(pathToFileURL(source).href);
  const pdf = await window.webContents.printToPDF({
    printBackground: true,
    preferCSSPageSize: true,
    pageSize: { width: 338658, height: 190500 },
  });
  fs.writeFileSync(output, pdf);
  console.log(`Wrote ${output}`);
  window.destroy();
  app.quit();
});
