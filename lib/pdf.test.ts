import assert from "node:assert/strict";
import test from "node:test";
import { isPdf } from "./file.ts";

test("accepts only PDF file signatures", () => {
  assert.equal(isPdf(Buffer.from("%PDF-1.7")), true);
  assert.equal(isPdf(Buffer.from("not a pdf")), false);
});
