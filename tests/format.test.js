import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { contactTypes, sources } from "../src/core.js";
import { draftFor } from "../src/recipes.js";

test("Business contacts have appropriate first messages", () => {
  for (const audience of ["Supplier", "Vendor", "Distributor"]) {
    assert.ok(contactTypes.includes(audience));
    const message = draftFor({name:"Sam", audience, stage:"New"}, {name:"Studio"});
    assert.match(message, /pricing and availability/);
  }
  assert.ok(sources.includes("Walk-in") && sources.includes("Instagram"));
});

test("Notes render headings, tables, currency charts and LaTeX safely", async () => {
  const server = await createServer({
    configFile: false, appType: "custom",
    server: {middlewareMode:true, hmr:false, watch:null},
    optimizeDeps:{noDiscovery:true}
  });
  try {
    const {default: Document} = await server.ssrLoadModule("/src/NoteDocument.jsx");
    const text = [
      "# Contacts", "## Estimates", "", "[chart]", "",
      "| Company | Value |", "| --- | ---: |", "| A | ₹25,000 |", "| B | ₹15,000 |",
      "", "Target $x^2$", "", "$$", "\\frac{1}{4}", "$$", "",
      "<script>alert(1)</script>"
    ].join("\n");
    const html = renderToStaticMarkup(React.createElement(Document,{text}));
    for (const expected of ["<h1>Contacts", "<h2>Estimates", "<table", "note-bar", "katex-display", "₹25,000"])
      assert.ok(html.includes(expected), expected);
    assert.ok(!html.includes("<script>"));
  } finally {
    await server.close();
  }
});
