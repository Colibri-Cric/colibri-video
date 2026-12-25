import { test } from "node:test"; import assert from "node:assert/strict";
import { chunks, numberWords, spoken } from "../lib/speech";
const f = (t: string, p: string[] = []) => spoken(t, "fr", p), e = (t: string, p: string[] = []) => spoken(t, "en", p);
test("French figures", () => {
  assert.equal(f("39 % des femmes de 15 à 49 ans"), "trente-neuf pour cent des femmes de quinze à quarante-neuf ans");
  assert.equal(f("en 2018"), "en deux mille dix-huit");
  assert.equal(numberWords("71", "fr"), "soixante et onze"); assert.equal(numberWords("80", "fr"), "quatre-vingts"); assert.equal(numberWords("99", "fr"), "quatre-vingt-dix-neuf"); assert.equal(numberWords("81", "fr"), "quatre-vingt-un");
  assert.equal(numberWords("200", "fr"), "deux cents"); assert.equal(numberWords("1 250 000", "fr"), "un million deux cent cinquante mille"); assert.equal(numberWords("3,5", "fr"), "trois virgule cinq");
  assert.equal(f("les 15-49 ans, la 1re et la 2e"), "les quinze à quarante-neuf ans, la première et la deuxième");
  assert.equal(f("5 000 FCFA"), "cinq mille francs CFA");
});
test("English figures", () => {
  assert.equal(e("In 2018, 39% of women"), "In twenty eighteen, thirty-nine percent of women"); assert.equal(e("1,250 homes in 2005"), "one thousand two hundred and fifty homes in two thousand and five");
  assert.equal(e("$5 million"), "five million dollars"); assert.equal(e("the 21st"), "the twenty-first"); assert.equal(e("2.5 GW"), "two point five GW");
});
test("helplines are read digit by digit", () => { assert.equal(f("appelez le 117, puis 677 12 34 56.", ["117", "677 12 34 56"]), "appelez le un, un, sept, puis six, sept, sept, un, deux, trois, quatre, cinq, six.") });
test("pronunciation list", () => assert.equal(spoken("L'EDS dit", "fr", [], [{ word: "EDS", say: "enquête de santé" }]), "L'enquête de santé dit"));
test("subtitles stay short and keep figures whole", () => {
  const c = chunks("Selon l'enquête nationale de santé de 2018, 39 % des femmes de 15 à 49 ans ont déjà subi des violences physiques. C'est 5 000 personnes. Pourquoi ?");
  assert.ok(c.every(x => x.length <= 38), JSON.stringify(c)); assert.ok(c.some(x => x.includes("39\u00a0%"))); assert.ok(c.some(x => x.includes("5\u00a0000")));
});
