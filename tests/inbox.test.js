import test from "node:test";
import assert from "node:assert/strict";
import { followupRule } from "../inbox.js";
test("Phone notes suggest replies, support caller choices and respect note-only requests",()=>{
  assert.match(followupRule("Please send the price", "auto", "Connected").prompt,/quotation/);
  assert.match(followupRule("Demo next week", "auto", "Connected").title,/demo/);
  assert.equal(followupRule("Pricing","callback","Connected").title,"Call customer back");
  assert.equal(followupRule("Visit", "note","Connected"),null);
  assert.equal(followupRule("Do not contact","auto","Missed"),null);
});
