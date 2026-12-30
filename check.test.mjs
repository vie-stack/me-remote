// node --test check.test.mjs: the reader is held to cases.json, as it is in the app, and the weekly check to a shop of our own making.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { faults, weekly } from "./check.mjs";
import { DRAWINGS, HOSTS, isPicture, marketOf, MARKETS, MOST, PICTURE_HOSTS, readMarkets, readProducts, SHOPS, shownOn, smallPicture, wrongLink } from "./read.mjs";
import { sentence } from "./said.mjs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const cases = JSON.parse(read("cases.json"));
const entry = (change, base = cases.base) => (typeof change === "object" && change && !Array.isArray(change) ? Object.fromEntries(Object.entries({ ...base, ...change }).filter(([, v]) => v !== null)) : change);
const file = (products, part, brands = []) => JSON.stringify({ format: 1, shop: "shopee", shopeeAffiliate: part, brands: brands.map((b) => entry(b, cases.brandBase)), products: products.map((p) => entry(p)) });
const abroad = (products) => JSON.stringify({ format: 1, shop: "aliexpress", brands: [], products: products.map((p) => entry({ ...cases.abroad.base, ...p })) });
const ids = (list) => [...list.brands, ...list.products].map((e) => e.id);
const said = (problems) => problems.map((p) => `${p.at} ${p.what}`);

for (const c of cases.files)
  test(`file: ${c.name}`, () => {
    const { list, problems } = readProducts(c.text);
    assert.deepEqual([list ? ids(list) : null, said(problems)], [c.ids, c.problems]);
  });
for (const [kind, all] of [["product", cases.entries], ["brand", cases.brands], ["abroad", cases.abroad.entries]])
  for (const c of all)
    test(`${kind}: ${c.name}`, () => {
      const { list, problems } = readProducts(kind === "brand" ? file([], undefined, c.entries) : kind === "abroad" ? abroad(c.entries) : file(c.entries));
      assert.deepEqual([ids(list), said(problems)], [c.keep, c.problems]);
      for (const p of problems) assert.ok(sentence(p).length > p.at.length + p.what.length + 4, `words for ${p.what}`);
    });
test("links", () => {
  for (const [shop, link, wrong] of cases.links) assert.equal(wrongLink(shop, link) ?? null, wrong, String(link));
});
for (const c of cases.opened)
  test(`opened: ${c.name}`, () => {
    const { list, problems } = readProducts(file([{ shopee: null, [c.shop]: c.link }], c.part));
    const [e] = list.products;
    assert.deepEqual([e.links[c.shop], e.affiliate, said(problems)], [c.opened, c.ad, c.problems ?? []]);
    assert.equal(wrongLink(c.shop, e.links[c.shop]), undefined);
    // For a check by hand or by the script: never the one that counts as a click, where there is another.
    if (c.part?.on === true && c.link.startsWith("https://shopee.vn/")) assert.ok(e.pages.shopee.startsWith("https://shopee.vn/"));
  });
test("days", () => {
  for (const [day, there] of cases.days.shown) {
    assert.deepEqual(ids(shownOn(readProducts(file(cases.days.entries)).list, day)), there, day);
    // Brands go by the same days.
    assert.deepEqual(ids(shownOn(readProducts(file([], undefined, cases.days.entries)).list, day)), there, day);
  }
});
test("countries and markets", () => {
  for (const [country, there] of cases.abroad.shown.in) assert.deepEqual(ids(shownOn(readProducts(abroad(cases.abroad.shown.entries)).list, "2027-02-01", country ?? undefined)), there, String(country));
  assert.deepEqual(ids(shownOn(readProducts(file([{}])).list, "2027-02-01", "TH")), []);
  for (const c of cases.countries) assert.equal(marketOf(c.markets ?? MARKETS, c.country ?? undefined) ?? null, c.market, c.name);
  for (const wrong of cases.wrongMarkets) assert.equal(readMarkets(wrong), undefined, JSON.stringify(wrong));
});
test("one search is shown once", () => {
  for (const [day, there] of cases.once.shown) assert.deepEqual(ids(shownOn(readProducts(file(cases.once.products, undefined, [cases.once.brand])).list, day)), there);
});
test("pictures", () => {
  for (const [shop, link, right, small] of cases.pictures) {
    assert.equal(isPicture(shop, link), right, String(link));
    if (right) assert.equal(smallPicture(link), small);
  }
  const picture = cases.pictures[0][1];
  for (const on of [true, false]) assert.equal(readProducts(JSON.stringify({ ...JSON.parse(file([{ picture }])), pictures: on })).list.products[0].picture, on ? picture : undefined);
});
test("no more than there may be", () => {
  const many = (n) => Array.from({ length: n }, (_, i) => ({ id: `n${i}` }));
  const { list, problems } = readProducts(file(many(MOST.products + 5), undefined, many(MOST.brands + 1).map((b) => ({ id: `b${b.id}` }))));
  assert.deepEqual([list.brands.length, list.products.length, said(problems)], [MOST.brands, MOST.products, ["brands many", "products many"]]);
  assert.equal(readProducts(`{"format":1,"shop":"shopee","brands":[],"products":[]}${" ".repeat(MOST.size)}`).list, undefined);
  assert.equal(readProducts("[".repeat(60000)).list, undefined);
});

test("the schema says what the reader says", () => {
  const schema = JSON.parse(read("products.schema.json"));
  const { brand, product: e } = schema.definitions;
  assert.deepEqual(e.properties.drawing.enum, DRAWINGS);
  for (const lang of ["vi", "en"]) {
    for (const what of ["name", "text", "label", "untried"]) assert.equal(e.properties[lang].properties[what].maxLength, MOST[what], what);
    assert.equal(brand.properties[lang].maxLength, MOST.note);
  }
  assert.deepEqual([brand.properties.name.maxLength, schema.properties.brands.maxItems, schema.properties.products.maxItems], [MOST.brand, MOST.brands, MOST.products]);
  for (const host of Object.values(PICTURE_HOSTS).flat()) assert.ok(e.properties.picture.pattern.includes(host.replaceAll(".", "\\.")), host);
  for (const shop of SHOPS) for (const host of [...Object.values(HOSTS).flat(), "example.com"]) assert.equal(new RegExp(e.properties[shop].pattern).test(`https://${host}/a`), HOSTS[shop].includes(host), `${shop} ${host}`);
});
test("the lists here are right, and each drawing is in the README", () => {
  for (const market of Object.keys(MARKETS)) assert.deepEqual(readProducts(read(`products-${market}.json`)).problems, [], market);
  for (const name of DRAWINGS) assert.ok(read("README.md").includes(`\`${name}\``), name);
});

/** The shop: each address with its answer. An address that is not here fails the test. */
const shop = (answers) => {
  const asked = [];
  return { asked, get: async (url) => {
    asked.push(url);
    const at = answers[url];
    assert.ok(at, `asked ${url}`);
    if (at === "no answer") throw new Error("timeout");
    return new Response(null, { status: at[0], headers: at[1] ? { location: at[1] } : {} });
  } };
};
const P = "https://www.lazada.vn/products/";
test("the weekly check tells a missing product, opens no affiliate link, and lists those for a check by hand", async () => {
  const text = file([
    { id: "gone", shopee: null, lazada: `${P}gone.html` },
    { id: "home", shopee: null, lazada: `${P}home.html?spm=1` },
    { id: "there", shopee: null, lazada: `${P}old.html` },
    { id: "busy", shopee: null, lazada: `${P}busy.html` },
    { id: "silent", shopee: null, lazada: `${P}silent.html` },
    { id: "short", shopee: null, lazada: "https://s.lazada.vn/s.2" },
    { id: "by-hand", shopee: "https://shopee.vn/sample_store" },
    { id: "search", shopee: "https://shopee.vn/search?keyword=TV&officialMall=true" , until: "2027-07-01" },
    { id: "new", checked: "2027-02-01", until: "2027-03-20" },
    { id: "waits", checked: "", until: "", shopee: null, lazada: `${P}waits.html` },
    { id: "off", hidden: true, until: "2027-02-11" },
    { id: "soon", checked: "2027-02-01", until: "2027-02-24" },
    { id: "over", until: "2027-02-01", checked: "2027-02-01" },
  ], { code: "12345678901", on: true });
  const at = shop({ [`${P}gone.html`]: [404], [`${P}home.html`]: [302, "/"], [`${P}old.html`]: [301, `${P}new.html`], [`${P}new.html`]: [200], [`${P}busy.html`]: [403], [`${P}silent.html`]: "no answer" });
  const issue = await weekly(text, "2027-02-10", at.get, 0);
  const part = (title) => issue.split("## ").find((p) => p.startsWith(title)) ?? "";
  const ids = (title) => [...part(title).matchAll(/^- `products\/([\w-]+)`/gm)].map((m) => m[1]);
  assert.deepEqual(ids("Link hỏng"), ["gone", "home"]);
  assert.deepEqual(ids("Mở tay"), ["busy", "silent", "short", "by-hand"]);
  assert.deepEqual(ids("Chưa hiện"), ["waits"]);
  assert.deepEqual(ids("Sắp hết hạn"), ["soon", "over"]);
  assert.equal(issue.includes("an_redir"), false);
  assert.equal(at.asked.some((url) => !url.startsWith(P)), false);
});
test("nothing to look at is an empty issue; a fault of the file is in it", async () => {
  assert.equal(await weekly(file([{ checked: "2027-02-01" }]), "2027-02-02", undefined, 0), "");
  assert.match(await weekly("{", "2027-02-02", undefined, 0), /JSON/);
  assert.deepEqual(said(faults(file([{ checked: "2027-02-05" }]), "2027-02-02").problems), ["products/sample.checked future"]);
});
