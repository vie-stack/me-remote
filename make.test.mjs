// node --test make.test.mjs: the job that makes the lists, against a stand-in of both shops' APIs on this machine. Every shop, product
// and key here is made up. Nothing of it reaches the network.
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { after, before, beforeEach, test } from "node:test";
import { DAYS, idle, make, readSources } from "./make.mjs";
import { dayNumber, MOST, readProducts, shownOn } from "./read.mjs";
import { modelOf, plainName, shutOutBy } from "./words.mjs";

const TODAY = "2027-01-10";
const day = (n) => new Date((dayNumber(TODAY) + n) * 86_400_000).toISOString().slice(0, 10);
const SECRET = "stand-in-secret-0f3a";
const SHOPEE = { SHOPEE_APP_ID: "1000001", SHOPEE_APP_SECRET: SECRET };
const ALI = { ALIEXPRESS_APP_KEY: "2000002", ALIEXPRESS_APP_SECRET: SECRET, ALIEXPRESS_TRACKING_ID: "stand_in" };
const PICTURE = "https://cf.shopee.vn/file/sg-11134201-7rbk0-sample0000000a";

/** What the stand-in has on its shelves, and how it behaves. */
let shelf, mode, asked, address, server;
beforeEach(() => ((shelf = []), (mode = undefined), (asked = [])));
before(async () => {
  server = createServer((q, a) => {
    let body = "";
    q.on("data", (d) => (body += d)).on("end", () => answer(q, a, body));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  address = `http://127.0.0.1:${server.address().port}/`;
});
after(() => (server.closeAllConnections(), server.close()));

function answer(q, a, body) {
  const json = (v, status = 200) => a.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(v));
  asked.push(body);
  if (mode === "slow") return;
  if (mode === "flood") {
    a.writeHead(200);
    const more = () => a.writable && !a.destroyed && a.write("x".repeat(1 << 16)) !== undefined && setImmediate(more);
    return more();
  }
  if (mode === "moved") return a.writeHead(302, { location: "http://127.0.0.1:1/" }).end();
  if (mode === "page") return a.writeHead(200).end(`<html>${SECRET}</html>`);
  if (mode === "down") return a.writeHead(503).end();
  if (mode === "rows") return json({ data: { productOfferV2: { nodes: Array.from({ length: 51 }, () => ({})) } } });
  if (mode === "renamed") return json({ data: { productOfferV2: { nodes: shelf.map((p) => ({ id: p.itemId, title: p.productName })) } } });
  if (typeof mode === "function") mode(asked.length);
  if (q.headers.authorization) {
    const [, app, at, sign] = /^SHA256 Credential=(\d+), Timestamp=(\d+), Signature=([0-9a-f]{64})$/.exec(q.headers.authorization);
    if (sign !== createHash("sha256").update(`${app}${at}${body}${SECRET}`).digest("hex")) return json({ errors: [{ message: `Invalid Signature ${SECRET}`, extensions: { code: 10020 } }] });
    const { query } = JSON.parse(body);
    const word = /keyword: ("(?:[^"\\]|\\.)*")/.exec(query)?.[1];
    const item = /itemId: (\d+)/.exec(query)?.[1];
    const shop = /shopOfferV2\(shopId: (\d+)/.exec(query)?.[1];
    if (shop) return mode === "no shops" ? json({ errors: [{ message: SECRET, extensions: { code: 11001 } }] }) : json({ data: { shopOfferV2: { nodes: [{ shopId: shop, shopName: "Shop mẫu", imageUrl: shop === "9" ? "https://example.com/logo.png" : `${PICTURE}${shop}` }] } } });
    return json({ data: { productOfferV2: { nodes: shelf.filter((p) => (item ? p.itemId === item : !p.lost && p.on === JSON.parse(word))).map(({ on: _on, lost: _lost, ...p }) => p) } } });
  }
  const all = Object.fromEntries(new URLSearchParams(body));
  const { sign, ...rest } = all;
  if (sign !== createHmac("sha256", SECRET).update(Object.keys(rest).sort().map((k) => k + rest[k]).join("")).digest("hex").toUpperCase()) return json({ error_response: { code: "IncompleteSignature", msg: SECRET } });
  const found = shelf.filter((p) => (all.product_ids ? all.product_ids.split(",").includes(String(p.product_id)) && (!all.country || p.to.includes(all.country)) : p.on === all.keywords));
  return json({ [`${all.method.replaceAll(".", "_")}_response`]: { resp_result: { resp_code: found.length ? 200 : 405, result: { products: { product: found.map(({ on: _on, to: _to, ...p }) => p) } } } } });
}

const own = () => JSON.parse(readFileSync(new URL("sources.json", import.meta.url), "utf8"));
/** The file's own sources, with `change` made to them. */
const sources = (change = () => {}) => {
  const s = own();
  change(s, s.markets.vn, s.markets.world);
  return JSON.stringify(s);
};
const run = (o = {}) => make({ sources: o.sources ?? sources(), name: "vn", today: TODAY, env: SHOPEE, net: { address, ms: o.ms ?? 5000, rest: 1, pause: 0 }, ...o });
const world = (o = {}) => run({ name: "world", env: ALI, ...o });
const listOf = (text) => readProducts(text).list;
const autoIds = (text) => listOf(text).products.filter((e) => dayNumber(e.until) - dayNumber(e.checked) === DAYS.auto).map((e) => e.id);
const quiet = (r) => assert.equal(JSON.stringify([r.issue, r.log]).includes(SECRET), false, "a key, or their words, in what is told");

/** A cable of the stand-in's, right in every way. */
const cable = (n, o = {}) => ({ on: "cáp hdmi 2.1", itemId: String(1000 + n), productName: `Cáp HDMI 2.1 mẫu số AB${1000 + n}C dài 2m`, priceMin: "150000", priceMax: "150000", sales: 1000 - n, ratingStar: "4.9", shopId: String(50 + n), shopName: `Shop mẫu ${n}`, shopType: [1], imageUrl: PICTURE, periodEndTime: 0, ...o });
const tv = (n, maker, o = {}) => cable(n, { itemId: String(2000 + n), on: "smart tivi samsung", productName: `Smart Tivi ${maker} 55 inch ZZ55K${100 + n}`, priceMin: "9000000", ...o });
const mount = (n, o = {}) => ({ on: "tv wall mount vesa", product_id: 1005000000000 + n, product_title: `TV Wall Mount Bracket VESA model KX${100 + n}A`, target_sale_price: "20.00", evaluate_rate: "97.1%", lastest_volume: 500 - n, shop_id: 70 + n, shop_name: `Sample shop ${n}`, product_main_image_url: "https://ae01.alicdn.com/kf/S0123456789abcdef0123456789abcdefA.jpg", promotion_link: `https://s.click.aliexpress.com/e/_oSample${n}`, to: ["US", "DE"], ...o });

test("without any key: the picks and the searches, no question asked, nothing to tell", async () => {
  for (const env of [{}, { SHOPEE_APP_ID: "1000001" }, { SHOPEE_APP_ID: " ", SHOPEE_APP_SECRET: "" }]) {
    const pick = { name: "Giá treo mẫu", kind: "mount", address: "https://shopee.vn/Mau-i.1.2?sp_atk=x", checked: "2027-01-05", mall: true };
    const r = await run({ env, sources: sources((s, vn) => vn.picks.products.push(pick)) });
    const list = listOf(r.text);
    assert.deepEqual([r.issue, asked.length, list.automatic], [[], 0, false]);
    assert.deepEqual(list.products.map((e) => e.id), ["mount-2", "search-tv-43", "search-tv-55", "search-tv-65", "search-mount", "search-soundbar", "search-hdmi"]);
    assert.deepEqual([list.products[0].links.shopee, list.products[0].until], ["https://s.shopee.vn/an_redir?origin_link=https%3A%2F%2Fshopee.vn%2FMau-i.1.2&affiliate_id=17397170520", "2027-03-06"]);
    // Again with nothing new: the file is not touched.
    assert.equal((await run({ env, was: r.text, today: day(9), sources: sources((s, vn) => vn.picks.products.push(pick)) })).text, undefined);
  }
  assert.deepEqual([(await world({ env: {} })).issue, listOf((await world({ env: {} })).text).products], [[], []]);
});

test("picks: off by one switch, gone 60 days after the day somebody looked, Mall alone", async () => {
  const pick = (o) => sources((s, vn) => ((vn.picks.products = [{ name: "Giá treo mẫu", kind: "mount", address: "https://shopee.vn/Mau-i.1.2", checked: "2027-01-05", mall: true, ...o }]), (vn.picks.on = o.on ?? true), delete vn.picks.products[0].on));
  assert.equal(listOf((await run({ env: {}, sources: pick({ on: false }) })).text).products.some((e) => e.id === "mount-2"), false);
  const { text } = await run({ env: {}, sources: pick({}) });
  assert.deepEqual(["2027-03-06", "2027-03-07"].map((d) => shownOn(listOf(text), d, "VN").products.some((e) => e.id === "mount-2")), [true, false]);
  for (const [o, at] of [[{ mall: undefined }, "mall"], [{ mall: false }, "mall"], [{ mall: "yes" }, "mall"], [{ address: "https://s.shopee.vn/9AbCdEfGh1" }, "address"], [{ address: "https://www.lazada.vn/products/pdp-i1.html" }, "address"], [{ address: "https://shopee.vn.example.com/a-i.1.2" }, "address"], [{ name: "TV box xem miễn phí" }, "name"], [{ kind: "drone" }, "kind"]])
    assert.ok(readSources(pick(o)).problems.some((p) => p.at === `markets.vn.picks[0].${at}`), JSON.stringify(o));
});

test("searches: the one address, 180 days, a real product takes the place of its own, a hidden one is not in the file", async () => {
  shelf = [cable(1), tv(1, "Samsung")];
  const list = listOf((await run()).text);
  const searches = list.products.filter((e) => e.search);
  // No kind has soundbars: that card stays whatever is found.
  assert.deepEqual(searches.map((e) => e.id), ["search-mount", "search-soundbar"]);
  assert.deepEqual([searches[1].links.shopee, dayNumber(searches[0].until) - dayNumber(searches[0].checked)], ["https://s.shopee.vn/an_redir?origin_link=https%3A%2F%2Fshopee.vn%2Fsearch%3Fkeyword%3DLoa%2520thanh%2520TV%26officialMall%3Dtrue&affiliate_id=17397170520", 180]);
  assert.equal(shownOn(list, TODAY, "VN").brands.find((b) => b.id === "sony").search, true);
  const card = (o) => sources((s, vn) => Object.assign(vn.searches.cards[0], o));
  assert.ok(readSources(card({ words: "tv box iptv trọn đời" })).problems.length);
  assert.ok(readSources(card({ words: "TV&officialMall=false" })).problems.length);
  assert.ok(readSources(card({ kind: "drone" })).problems.length);
  assert.ok(readSources(sources((s, vn) => (vn.brands[0].words = "TV Samsung"))).problems.length, "a store and a search at once");
});

test("a brand's picture: its own shop's, from the API alone, asked for only while pictures are on, and never in the way", async () => {
  const from = (on, number = "7") => sources((s, vn) => ((vn.pictures = on), (vn.brands[0].shop = number)));
  const first = (text) => JSON.parse(text).brands[0].picture;
  assert.equal(first((await run({ sources: from(false) })).text), undefined);
  assert.equal(asked.some((body) => body.includes("shopOfferV2")), false);
  const { text } = await run({ sources: from(true) });
  assert.deepEqual([first(text), listOf(text).brands[0].picture, listOf(text).brands[2].picture], [`${PICTURE}7`, `${PICTURE}7`, undefined]);
  // From elsewhere: none. No answer: what was there stays, and the rest of the list is made.
  assert.equal(first((await run({ sources: from(true, "9") })).text), undefined);
  mode = "no shops";
  shelf = [cable(1)];
  const later = await run({ sources: from(true), was: text });
  assert.deepEqual([first(later.text), autoIds(later.text), later.issue], [`${PICTURE}7`, ["hdmi-1001"], []]);
  quiet(later);
  // Off again: gone from the list.
  assert.equal(first((await run({ sources: from(false), was: text })).text), undefined);
  for (const wrong of [from(true, "a"), from(true, 7.5), sources((s, vn) => (vn.brands[2].shop = "7"))]) assert.ok(readSources(wrong).problems.some((p) => p.at.endsWith(".shop")));
});

test("chosen: Mall alone, liked, sold, in its price, not over, of its kind, nothing shut out", async () => {
  const wrong = {
    "no Mall": { shopType: [2] }, "no Mall told": { shopType: undefined }, "4.7": { ratingStar: "4.7" }, "few sold": { sales: 99 }, "too cheap": { priceMin: "39000" }, "too dear": { priceMin: "1000001" }, over: { periodEndTime: 1000 },
    "another thing": { productName: "Bộ chia cáp HDMI 2.1 mẫu ZZ" }, used: { productName: "Cáp HDMI 2.1 cũ thanh lý AB1000C" }, "used, no marks": { productName: "Cap HDMI 2.1 hang cu AB1000C" }, pirated: { productName: "Cáp HDMI 2.1 kèm IPTV trọn đời" }, "by the shop's name": { shopName: "Đồ chơi trẻ em" },
    "other letters": { productName: "Cáp HDMI 2.1 саble АB1000C" }, "an address": { productName: "Cáp HDMI 2.1 xem www.example.com" },
  };
  shelf = [cable(0), ...Object.values(wrong).map((o, n) => cable(n + 1, o))];
  assert.deepEqual(autoIds((await run()).text), ["hdmi-1000"], Object.keys(wrong).join());
  for (const name of ["shops", "products"]) assert.deepEqual(autoIds((await run({ sources: sources((s) => (s.shutOut[name] = [name === "shops" ? "50" : "1000"])) })).text), []);
  assert.deepEqual(autoIds((await run({ sources: sources((s) => (s.shutOut.words = ["mẫu số"])) })).text), []);
  assert.ok(readSources(sources((s, vn) => (vn.search.official = false))).problems.length, "no switch for the Mall");
});

test("one of a model, two of a shop, no more than asked for; the order stays while they pass", async () => {
  shelf = [cable(1), cable(2, { productName: "Dây cáp HDMI 2.1 AB1001C hàng mới" }), cable(3, { shopId: "9" }), cable(4, { shopId: "9" }), cable(5, { shopId: "9" }), cable(6), cable(7)];
  const first = (await run()).text;
  assert.deepEqual(autoIds(first), ["hdmi-1001", "hdmi-1003", "hdmi-1004"]);
  assert.equal(listOf(first).automatic, true);
  // Another one sells more now, and one is no longer found by its words.
  shelf[5].sales = 99999;
  shelf[0].lost = true;
  const second = await run({ was: first, today: day(1) });
  assert.deepEqual([second.text, second.issue], [undefined, []]);
  // One of them fails: its place goes to the best of the others, the rest stay where they are.
  shelf[2].ratingStar = "4.1";
  const third = await run({ was: first, today: day(1) });
  assert.deepEqual([autoIds(third.text), third.issue], [["hdmi-1001", "hdmi-1004", "hdmi-1006"], []]);
});

test("the days alone are written only as they run out, and a job that died empties its part by itself", async () => {
  shelf = [cable(1)];
  const { text } = await run();
  assert.equal(listOf(text).products[0].until, day(14));
  for (const [n, written] of [[1, false], [6, false], [7, true], [13, true]]) assert.equal(!!(await run({ was: text, today: day(n) })).text, written, `after ${n} days`);
  assert.equal(shownOn(listOf(text), day(15), "VN").products.some((e) => e.id === "hdmi-1001"), false);
});

test("whatever the API does, the old list stays, one line tells the owner, and neither key nor their words are in it", async () => {
  shelf = [cable(1), cable(2)];
  const { text } = await run();
  for (const [how, says] of [["slow", "did not answer"], ["flood", "far too much"], ["moved", "did not answer"], ["page", "another form"], ["down", "fault of its own"], ["rows", "far too much"], ["renamed", "another form"]]) {
    mode = how;
    const r = await run({ was: text, today: day(8), ms: how === "slow" ? 150 : undefined });
    assert.equal(r.text, undefined, how);
    assert.equal(r.issue.length, 1, how);
    assert.match(r.issue[0], new RegExp(says), how);
    quiet(r);
  }
  mode = undefined;
  const r = await run({ was: text, env: { ...SHOPEE, SHOPEE_APP_SECRET: "another" } });
  assert.match(r.issue[0], /look at the secrets.*|\(10020\)/);
  assert.equal(r.text, undefined);
  quiet(r);
  // It dies half way.
  mode = (n) => n > 2 && (mode = "down");
  asked = [];
  assert.equal((await run({ was: text })).text, undefined);
  // What a person changed goes out all the same, beside the old goods.
  mode = "down";
  const own = await run({ was: text, sources: sources((s, vn) => (vn.brands[0].hidden = true)) });
  assert.deepEqual([listOf(own.text).brands[0].hidden, autoIds(own.text), own.issue.length], [true, ["hdmi-1001", "hdmi-1002"], 1]);
});

test("more than half gone at once: the old list stays until a person says yes", async () => {
  shelf = [cable(1), cable(2), cable(3)];
  const { text } = await run();
  shelf = [cable(1)];
  const held = await run({ was: text });
  assert.deepEqual([held.text, held.issue.length], [undefined, 1]);
  assert.match(held.issue[0], /more than half/);
  assert.deepEqual(autoIds((await run({ was: text, accept: true })).text), ["hdmi-1001"]);
  // Shut out by the owner's own hand: that is no accident.
  const shut = await run({ was: text, sources: sources((s) => (s.shutOut.products = ["1002", "1003"])) });
  assert.deepEqual([autoIds(shut.text), shut.issue], [["hdmi-1001"], []]);
});

test("hostile names, links and pictures", async () => {
  const long = "Cáp HDMI 2.1 ".padEnd(900, "rất dài ");
  shelf = [cable(1, { productName: "🔥🔥 [RẺ NHẤT] CÁP HDMI 2.1 <b>SIÊU BỀN</b> AB1001C!!!\u202E", imageUrl: "https://example.com/a.svg" }), cable(2, { productName: long }), cable(3, { productName: { toString: "x" } }), cable(4, { itemId: "1/../../a" }), cable(5, { shopId: "9?x=https://example.com" }), cable(6, { productName: "Cáp HDMI 2.1 ".repeat(200) })];
  const { text } = await run({ sources: sources((s, vn) => (vn.pictures = true)) });
  const { list, problems } = readProducts(text);
  assert.deepEqual(problems, []);
  const auto = list.products.filter((e) => !e.search);
  assert.deepEqual(auto.map((e) => e.id), ["hdmi-1001", "hdmi-1002"]);
  assert.match(auto[0].vi.name, /^Cáp HDMI 2\.1/);
  assert.doesNotMatch(auto[0].vi.name, /[<>🔥!\u202E]|nhất/i);
  assert.equal(auto[0].picture, undefined);
  assert.equal(auto[1].picture, PICTURE);
  assert.ok([...auto[1].vi.name].length <= MOST.name);
});

test("AliExpress: sent where it can be, never a link of the other market, its programme's link only while that is on", async () => {
  shelf = [mount(1), mount(2, { to: ["FR"] }), mount(3, { to: [] }), mount(4, { evaluate_rate: "93%" }), mount(5, { product_title: "TV wall mount jailbroken fully loaded" })];
  const { text, issue } = await world();
  const { list, problems } = readProducts(text);
  assert.deepEqual([issue, problems, list.shop], [[], [], "aliexpress"]);
  assert.deepEqual(list.products.map((e) => [e.id, e.countries, e.links.aliexpress]), [["mount-1005000000001", ["US", "DE"], "https://www.aliexpress.com/item/1005000000001.html"], ["mount-1005000000002", ["FR"], "https://www.aliexpress.com/item/1005000000002.html"]]);
  assert.deepEqual([list.brands, text.includes("shopee.vn"), list.products.some((e) => e.affiliate)], [[], false, false]);
  const on = sources((s, vn, w) => (w.affiliate.on = true));
  assert.deepEqual(listOf((await world({ sources: on })).text).products.map((e) => [e.links.aliexpress, e.affiliate]), [["https://s.click.aliexpress.com/e/_oSample1", true], ["https://s.click.aliexpress.com/e/_oSample2", true]]);
  shelf[0].promotion_link = "https://example.com/a";
  assert.equal(listOf((await world({ sources: on })).text).products.length, 1);
  const wrong = await world({ was: text, env: { ...ALI, ALIEXPRESS_APP_SECRET: "another" } });
  assert.match(wrong.issue[0], /look at the secrets/);
  quiet(wrong);
});

test("a box under a maker's name in another shop is out", async () => {
  const box = (n, name, shop) => mount(n, { on: "google tv box xiaomi", product_title: name, shop_name: shop, target_sale_price: "60" });
  shelf = [box(1, "Xiaomi TV Box Google TV sample S31X", "Xiaomi Sample Store"), box(2, "Google TV Box for Xiaomi style 4K99Z", "Best Gadgets"), box(3, "Google TV Box no name 8K77Z", "Xiaomi Sample Store")];
  assert.deepEqual(listOf((await world()).text).products.map((e) => e.id), ["box-1005000000001"]);
});

test("one market's fault leaves the other alone, and a fault in sources.json changes no list", async () => {
  mode = "down";
  assert.equal((await run()).issue.length, 1);
  mode = undefined;
  shelf = [mount(1)];
  assert.equal(listOf((await world()).text).products.length, 1);
  for (const wrong of ["{", "[]", "{}", sources((s) => delete s.markets.vn.kinds), sources((s, vn) => (vn.kinds[0].typo = 1)), sources((s, vn) => (vn.brands[0].address = "https://example.com/a"))]) {
    const r = await run({ sources: wrong });
    assert.deepEqual([r.text, r.issue.length > 0], [undefined, true]);
  }
});

test("a switch in sources.json is what the list says", async () => {
  const at = JSON.parse((await run({ env: {} })).text);
  // As they stand: Shopee's code is on, AliExpress's programme and the pictures are off.
  assert.deepEqual([at.shopeeAffiliate.on, at.pictures, JSON.parse(sources()).markets.world.affiliate.on], [true, false, false]);
  const off = listOf((await run({ env: {}, sources: sources((s, vn) => (vn.affiliate.on = false)) })).text);
  assert.ok([...off.brands, ...off.products].every((e) => !e.affiliate && e.links.shopee.startsWith("https://shopee.vn/")));
  const on = listOf((await run({ env: {}, sources: sources((s, vn) => ((vn.affiliate.on = true), (vn.pictures = true))) })).text);
  assert.ok([...on.brands, ...on.products].every((e) => e.affiliate && e.links.shopee.startsWith("https://s.shopee.vn/an_redir?")));
});

test("words", () => {
  for (const [name, out] of [["TV box FULL KÊNH", true], ["Tivi box xem mien phi", true], ["TV Box I.P.T.V", true], ["TV b0x cr4ck", true], ["Củ sạc nhanh", false], ["TV box 4GB RAM ROM 32GB", false], ["TV box mod rom", true], ["Đồ chơi trẻ em", true], ["Free TV for life", true], ["Jailbroken Fire stick", true], ["Smart Tivi Samsung 55 inch", false]]) assert.equal(!!shutOutBy(name), out, name);
  assert.equal(plainName("SMART TIVI SAMSUNG QLED 55 INCH"), "Smart Tivi Samsung QLED 55 Inch");
  assert.equal(modelOf("Smart Tivi Samsung QA55Q60D 55 inch"), modelOf("Tivi Samsung 4K qa55q60d chính hãng"));
  assert.notEqual(modelOf("TV Samsung QA55Q60D"), modelOf("TV Samsung QA65Q60D"));
});

test("a quiet repository is told of in time", () => {
  const now = 1_800_000_000;
  assert.equal(idle(now - 44 * 86_400, now), undefined);
  assert.match(idle(now - 46 * 86_400, now), /46/);
});
