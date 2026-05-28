"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const localesDir = path.join(root, "www", "locales");
const languages = ["en", "uk", "ru", "pl", "de", "es"];

function read(file) {
  return fs.readFileSync(path.join(root, file), "utf8");
}

function parseJson(file) {
  return JSON.parse(read(file));
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function verifyScriptsParse() {
  new Function(read("www/src/game.js"));
  new Function(read("www/service-worker.js"));
}

function verifyLocales() {
  const base = parseJson("www/locales/en.json");
  const baseKeys = Object.keys(base).sort();

  languages.forEach((language) => {
    const file = path.join(localesDir, `${language}.json`);
    assert(fs.existsSync(file), `Missing locale file: ${language}.json`);

    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    const keys = Object.keys(data).sort();
    const missing = baseKeys.filter((key) => !keys.includes(key));
    const extra = keys.filter((key) => !baseKeys.includes(key));

    assert(missing.length === 0, `${language}.json missing keys: ${missing.join(", ")}`);
    assert(extra.length === 0, `${language}.json extra keys: ${extra.join(", ")}`);
  });
}

function verifyServiceWorkerAssets() {
  const serviceWorker = read("www/service-worker.js");
  languages.forEach((language) => {
    const asset = `./locales/${language}.json`;
    assert(serviceWorker.includes(asset), `Service worker does not cache ${asset}`);
  });
}

verifyScriptsParse();
verifyLocales();
verifyServiceWorkerAssets();

console.log("Verification passed.");
