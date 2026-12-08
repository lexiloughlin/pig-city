const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { instance } = require("@viz-js/viz");

app.whenReady().then(async () => {
  const source = path.resolve(__dirname, "../erd/pig_city_erd.dot");
  const output = path.resolve(__dirname, "../erd/pig_city_erd.pdf");
  const viz = await instance();
  const svg = viz.renderString(fs.readFileSync(source, "utf8"), { engine: "dot", format: "svg" });
  const encoded = Buffer.from(svg).toString("base64");
  const window = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(
    `<style>@page{margin:0}body{margin:0;background:#fff}img{width:100vw;height:100vh;object-fit:contain;display:block}</style><img src="data:image/svg+xml;base64,${encoded}">`
  )}`);
  await window.webContents.executeJavaScript("document.fonts.ready");
  const pdf = await window.webContents.printToPDF({
    printBackground: true,
    preferCSSPageSize: false,
    landscape: true,
    pageSize: "A3",
  });
  fs.writeFileSync(output, pdf);
  console.log(`Wrote ${output}`);
  window.destroy();
  app.quit();
});
