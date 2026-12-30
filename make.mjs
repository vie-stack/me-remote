// Makes the list of one market, products-<market>.json, out of sources.json:
//   node make.mjs vn --issue=<file> [--last=<time of the last commit>] [--accept]
// What a person picked and the search cards go in without any key. Beside it stands what a shop's API gives, where its keys are here (SOURCES). The
// file is written only where something of it changed or its days run out. <file>: what the owner has to know, empty where nothing.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { aliexpress } from "./aliexpress.mjs";
import { Failed } from "./net.mjs";
import { dayNumber, isMarket, isPicture, MOST, plainLink, readMarkets, readProducts, searchPage, SHOPS, wrongLink } from "./read.mjs";
import { sentence } from "./said.mjs";
import { shopee } from "./shopee.mjs";
import { holds, modelOf, plainName, shutOutBy } from "./words.mjs";

/**
 * Where products come from by themselves. Another feed is one more file with the same three parts, its name here and in `search.from`:
 *   keys             the names of its secrets
 *   open(keys, net)  { find(word, kind), look(items, country) }, each giving offers: { item, shop, shopName, name, low, official,
 *                    rating, sales, ends?, picture?, link? }
 *   page(offer)      the plain address of the product
 */
export const SOURCES = { shopee, aliexpress };

/** Days: how long something shows after its last look, by the job, by a person, and a search, whose form a person opened; and how near its end the job looks to it again. */
export const DAYS = { auto: 14, hand: 60, search: 180, renew: 7, idle: 45 };
const PER_SHOP = 2;
/** Of each kind, so many are asked about for each country. */
const ASKED = 20;

export const SAID = {
  silent: "không trả lời kịp / did not answer in time",
  server: "đang lỗi ở phía sàn / has a fault of its own",
  key: "không nhận khoá: xem lại các secret / refuses the key: look at the secrets",
  busy: "báo hỏi quá nhiều / says that it was asked too often",
  flood: "trả về quá nhiều / answered with far too much",
  odd: "trả lời khác hẳn mọi khi: có thể API đã đổi / answered in another form: perhaps the API has changed",
  refused: "từ chối câu hỏi / refused the question",
  half: "làm mất hơn nửa danh sách cùng lúc / would take away more than half of the list at once",
};
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const dayAfter = (day, n) => new Date((dayNumber(day) + n) * 86_400_000).toISOString().slice(0, 10);
const isAuto = (e) => dayNumber(e.until) - dayNumber(e.checked) === DAYS.auto;
const itemOf = (e) => e.id.split("-").at(-1);
/** The number of a product in its plain address. */
const itemIn = (address) => /-i\.\d+\.(\d+)$|\/product\/\d+\/(\d+)$|\/item\/(\d+)\.html$|-i(\d+)(?:-s\d+)?\.html$/.exec(address)?.slice(1).find(Boolean);
const shopIn = (address) => /-i\.(\d+)\.\d+$|\/product\/(\d+)\/\d+$/.exec(address)?.slice(1).find(Boolean);
const shopOf = (address) => SHOPS.find((shop) => wrongLink(shop, address) === undefined);

/** Reads sources.json. `problems`: each with where it is and what (said.mjs has the sentence). */
export function readSources(text) {
  const problems = [];
  const say = (at, what = "source") => void problems.push({ at, what });
  let all;
  try {
    all = JSON.parse(text);
  } catch {
    return { problems: [{ at: "sources.json", what: "json" }] };
  }
  if (!isObject(all) || all.format !== 1 || !isObject(all.markets) || !isObject(all.shutOut)) return { problems: [{ at: "sources.json", what: "source" }] };
  const only = (at, of, names) => Object.keys(isObject(of) ? of : {}).forEach((k) => names.includes(k) || say(`${at}.${k.slice(0, 40)}`, "unknown"));
  const texts = (v, most = 60) => Array.isArray(v) && v.length <= 200 && v.every((w) => typeof w === "string" && w.trim() && w.length <= most);
  only("sources.json", all, ["format", "shutOut", "markets"]);
  only("shutOut", all.shutOut, ["shops", "products", "words"]);
  for (const name of ["shops", "products"]) if (!texts(all.shutOut[name]) || !all.shutOut[name].every((v) => /^\d+$/.test(v))) say(`shutOut.${name}`);
  if (!texts(all.shutOut.words)) say("shutOut.words");
  if (!readMarkets(Object.fromEntries(Object.entries(all.markets).map(([k, m]) => [k, m?.countries])))) say("markets", "markets");
  for (const [name, m] of Object.entries(all.markets)) {
    const at = `markets.${name.slice(0, 20)}`;
    if (!isObject(m) || !isMarket(name)) {
      say(at);
      continue;
    }
    only(at, m, ["countries", "shop", "affiliate", "pictures", "upgrades", "brands", "picks", "searches", "search", "kinds"]);
    if (!["shopee", "aliexpress"].includes(m.shop)) say(`${at}.shop`);
    if (typeof m.affiliate?.on !== "boolean" || (m.shop === "shopee" && !/^\d{5,20}$/.test(m.affiliate.code))) say(`${at}.affiliate`);
    if (typeof m.pictures !== "boolean") say(`${at}.pictures`, "on");
    if (m.shop === "shopee" ? typeof m.upgrades !== "boolean" : m.upgrades !== undefined) say(`${at}.upgrades`, "on");
    const s = m.search;
    const range = (v) => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && n >= 0) && v[0] < v[1];
    only(`${at}.search`, s, ["from", "rating", ...(m.shop === "aliexpress" ? ["sendTo"] : [])]);
    if (!SOURCES[s?.from] || typeof s.rating !== "number") say(`${at}.search`);
    if (m.shop === "aliexpress" ? !Array.isArray(s?.sendTo) || !s.sendTo.length || s.sendTo.length > 20 || !s.sendTo.every((c) => /^[A-Z]{2}$/.test(c)) : s?.sendTo !== undefined) say(`${at}.search.sendTo`, "countries");
    for (const k of Array.isArray(m.kinds) ? m.kinds : (say(`${at}.kinds`), [])) {
      const here = `${at}.kinds/${String(k?.id).slice(0, 20)}`;
      if (!isObject(k) || !/^[a-z0-9]{1,16}$/.test(k.id)) {
        say(here, "id");
        continue;
      }
      only(here, k, ["id", "drawing", "vi", "en", "words", "must", "mustNot", "makers", "price", "sales", "most"]);
      if (!texts(k.words) || !k.words.length || k.words.length > 8) say(`${here}.words`);
      if (!Array.isArray(k.must) || !k.must.length || !k.must.every((any) => texts(any) && any.length)) say(`${here}.must`);
      if (!texts(k.mustNot)) say(`${here}.mustNot`);
      if (k.makers !== undefined && (!texts(k.makers) || !k.makers.length)) say(`${here}.makers`);
      if (!range(k.price)) say(`${here}.price`);
      if (!Number.isInteger(k.sales) || k.sales < 0) say(`${here}.sales`);
      if (!Number.isInteger(k.most) || k.most < 0 || k.most > 10) say(`${here}.most`);
    }
    if (!isObject(m.picks) || typeof m.picks.on !== "boolean" || !Array.isArray(m.picks.products)) say(`${at}.picks`);
    else
      m.picks.products.forEach((p, n) => {
        const here = `${at}.picks[${n}]`;
        if (!isObject(p)) return say(here, "entry");
        only(here, p, ["name", "kind", "address", "checked", ...(m.shop === "shopee" ? ["mall"] : ["countries"])]);
        if (!m.kinds?.some?.((k) => k?.id === p.kind)) say(`${here}.kind`);
        const address = plainLink(shopOf(p.address), p.address);
        if (shopOf(p.address) !== m.shop || !itemIn(String(address))) say(`${here}.address`, "address");
        // Nobody but a person can see it: no API is asked about these.
        if (m.shop === "shopee" && p.mall !== true) say(`${here}.mall`, "mall");
        const word = shutOutBy(String(p.name), texts(all.shutOut.words) ? all.shutOut.words : []);
        if (word) say(`${here}.name`, "shut");
      });
    if (!Array.isArray(m.brands) || m.brands.length > MOST.brands || !m.brands.every(isObject)) say(`${at}.brands`);
    else
      m.brands.forEach((b, n) => {
        // Its store, or the words of a search.
        if ((b.address === undefined) === (b.words === undefined) || (b.words !== undefined && (m.shop !== "shopee" || !texts([b.words], MOST.words)))) say(`${at}.brands[${n}].address`);
        // The number of its shop, for its picture: a store alone has one.
        else if (b.shop !== undefined && (b.words || m.shop !== "shopee" || !/^\d{1,20}$/.test(b.shop))) say(`${at}.brands[${n}].shop`);
        else if (b.words && shutOutBy(b.words, texts(all.shutOut.words) ? all.shutOut.words : [])) say(`${at}.brands[${n}].words`, "shut");
      });
    const f = m.searches;
    if (m.shop !== "shopee" ? f !== undefined : !isObject(f) || typeof f.on !== "boolean" || !Array.isArray(f.cards)) say(`${at}.searches`);
    else if (f) {
      only(`${at}.searches`, f, ["on", "checked", "cards"]);
      f.cards.forEach((c, n) => {
        const here = `${at}.searches[${n}]`;
        if (!isObject(c)) return say(here, "entry");
        only(here, c, ["id", "kind", "drawing", "vi", "en", "words", "hidden"]);
        // Without one no real product takes its place.
        if (c.kind !== undefined && !m.kinds?.some?.((k) => k?.id === c.kind)) say(`${here}.kind`);
        if (!texts([c.words], MOST.words)) say(`${here}.words`);
        else if (shutOutBy(c.words, texts(all.shutOut.words) ? all.shutOut.words : [])) say(`${here}.words`, "shut");
      });
    }
    // The rest is told by the very reader of the app.
    if (!problems.length) {
      const kinds = m.kinds.map((k) => ({ id: k.id, drawing: k.drawing, vi: { name: "x", ...k.vi }, en: { name: "x", ...k.en }, [m.shop]: m.shop === "shopee" ? "https://shopee.vn/product/1/1" : "https://www.aliexpress.com/item/1000001.html", ...(m.shop === "aliexpress" ? { countries: ["US"] } : {}), checked: "", until: "" }));
      for (const [where, products] of [["kinds", kinds], ["", m.picks.products.map((p) => pick(m, p))], ["searches", (f?.cards ?? []).map((c) => card(f, c))]]) for (const p of readProducts(write(all, name, products)).problems) if (!where || p.at.startsWith("products")) say(`${at}.${p.at.replace("products", where || "picks")}`, p.what);
    }
  }
  return { sources: problems.length ? undefined : all, problems };
}

/** The file of a market with these products. */
function write(sources, name, products, faces = {}) {
  const m = sources.markets[name];
  const file = {
    $schema: "./products.schema.json",
    format: 1,
    shop: m.shop,
    markets: Object.fromEntries(Object.entries(sources.markets).map(([k, v]) => [k, v.countries])),
    automatic: products.some(isAuto) && !products.some((e) => dayNumber(e.until) - dayNumber(e.checked) === DAYS.hand),
    pictures: m.pictures,
    ...(m.shop === "shopee" ? { upgrades: m.upgrades, shopeeAffiliate: m.affiliate } : {}),
    brands: m.brands.map(({ address, words, checked, shop: _shop, ...b }) => ({ ...b, ...(faces[b.id] ? { picture: faces[b.id] } : {}), ...(words ? { shopee: searchPage(words) } : linked(address)), ...(m.shop === "aliexpress" ? { countries: m.search.sendTo } : {}), ...(words ? bySearch(checked) : byHand(checked)) })),
    products,
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}
const linked = (address) => ({ [shopOf(address) ?? "shopee"]: plainLink(shopOf(address), address) });
const byHand = (checked) => ({ checked, until: dayNumber(checked) === undefined ? "" : dayAfter(checked, DAYS.hand) });
const bySearch = (checked) => ({ checked, until: dayNumber(checked) === undefined ? "" : dayAfter(checked, DAYS.search) });
/** What a person picked, as the list has it. */
function pick(m, p) {
  const kind = m.kinds.find((k) => k.id === p.kind);
  const link = linked(p.address);
  return { id: `${p.kind}-${itemIn(Object.values(link)[0])}`, vi: { name: p.name, ...kind.vi }, en: { name: p.name, ...kind.en }, drawing: kind.drawing, ...link, ...(p.countries ? { countries: p.countries } : {}), ...byHand(p.checked) };
}

/** A search, as the list has it. */
const card = ({ checked }, { id, vi, en, drawing, words }) => ({ id: `search-${id}`, vi, en, drawing, shopee: searchPage(words), ...bySearch(checked) });
/** The searches that stay: not where the job found the very thing. */
const searches = (m, auto) => (m.searches?.on ? m.searches.cards.filter((c) => !c.hidden && !auto.some((e) => e.id.startsWith(`${c.kind}-`))).map((c) => card(m.searches, c)) : []);

/** Why an offer is not for the list; undefined: nothing against it. */
export function against(o, kind, m, shut, now = Date.now() / 1000) {
  const s = m.search;
  if (shut.shops.includes(o.shop) || shut.products.includes(o.item)) return "shut";
  // Shopee Mall alone, and no switch for it.
  if (m.shop === "shopee" && !o.official) return "official";
  if (o.rating < s.rating) return "rating";
  if (o.sales < kind.sales) return "sales";
  if (o.low < kind.price[0] || o.low > kind.price[1]) return "price";
  if (o.ends && (o.ends > 1e11 ? o.ends / 1000 : o.ends) < now) return "ended";
  const name = String(o.name);
  if (shutOutBy(`${name} ; ${o.shopName}`, shut.words)) return "word";
  if (!kind.must.every((any) => any.some((w) => holds(name, w))) || kind.mustNot.some((w) => holds(name, w))) return "kind";
  if (kind.makers) {
    // A maker's name in another shop's goods is a copy, or a thing for it.
    const named = kind.makers.filter((w) => holds(name, w));
    if (!named.length || !named.every((w) => holds(o.shopName, w))) return "maker";
  }
  if (!plainName(name)) return "name";
  if (s.sendTo && !o.countries?.length) return "country";
  const page = SOURCES[s.from].page(o);
  if (!page || wrongLink(m.shop, page)) return "link";
  if (m.shop === "aliexpress" && m.affiliate.on && (wrongLink(m.shop, o.link) || !o.link.startsWith("https://s.click.aliexpress.com/"))) return "link";
  return undefined;
}

/** The products out of `offers` ([kind's id, offer]), those of `old` first wherever they still pass. `count`: how many went for what reason. */
export function choose(offers, { m, shut, old = [], picks = [], today }) {
  const count = {};
  const kinds = new Map(m.kinds.map((k) => [k.id, k]));
  const right = offers.filter(([kind, o]) => {
    const why = against(o, kinds.get(kind), m, shut, dayNumber(today) * 86_400);
    if (why) count[why] = (count[why] ?? 0) + 1;
    return !why;
  });
  const rank = new Map(old.map((e, n) => [itemOf(e), n]));
  const of = (x) => rank.get(x[1].item) ?? Infinity;
  right.sort((a, z) => (of(a) === of(z) ? (z[1].countries?.length ?? 0) - (a[1].countries?.length ?? 0) || z[1].sales - a[1].sales || (a[1].item < z[1].item ? -1 : 1) : of(a) - of(z)));
  const items = new Set(picks.map(itemOf));
  const models = new Set(picks.map((p) => modelOf(p.vi.name)));
  const shops = new Map();
  for (const p of picks) if (p.shopee) shops.set(shopIn(p.shopee), (shops.get(shopIn(p.shopee)) ?? 0) + 1);
  const chosen = new Map(m.kinds.map((k) => [k.id, []]));
  let left = MOST.products - picks.length;
  for (const [id, o] of right) {
    const [kind, name] = [kinds.get(id), plainName(o.name)];
    if (left < 1 || chosen.get(id).length >= kind.most || items.has(o.item) || models.has(modelOf(name)) || (shops.get(o.shop) ?? 0) >= PER_SHOP) continue;
    left--;
    items.add(o.item);
    models.add(modelOf(name));
    shops.set(o.shop, (shops.get(o.shop) ?? 0) + 1);
    chosen.get(id).push({
      id: `${id}-${o.item}`,
      vi: { name, ...kind.vi },
      en: { name, ...kind.en },
      drawing: kind.drawing,
      ...(isPicture(m.shop, o.picture) ? { picture: o.picture } : {}),
      [m.shop]: m.shop === "aliexpress" && m.affiliate.on ? o.link : SOURCES[m.search.from].page(o),
      ...(o.countries ? { countries: o.countries } : {}),
      checked: today,
      until: dayAfter(today, DAYS.auto),
    });
  }
  return { products: [...chosen.values()].flat(), count };
}

/** Asks the shop: every word of every kind, what is in the list now, and where each can be sent to. */
async function gather(m, keys, old, net) {
  const api = SOURCES[m.search.from].open(keys, net);
  const pause = () => new Promise((r) => setTimeout(r, net?.pause ?? 1500));
  const found = new Map();
  for (const kind of m.kinds)
    for (const word of kind.words) {
      for (const o of await api.find(word, kind)) if (!found.has(o.item)) found.set(o.item, [kind.id, o]);
      await pause();
    }
  // Not found by its words today: that is no reason to go.
  const missing = old.filter((e) => !found.has(itemOf(e)) && m.kinds.some((k) => e.id.startsWith(`${k.id}-`)));
  if (missing.length) for (const o of await api.look(missing.map(itemOf))) found.set(o.item, [missing.find((e) => itemOf(e) === o.item).id.split("-")[0], o]);
  if (!m.search.sendTo) return [...found.values()];
  const kept = new Set(old.map(itemOf));
  const asked = m.kinds.flatMap((k) => {
    const all = [...found.values()].filter(([id, o]) => id === k.id && against({ ...o, countries: ["US"] }, k, m, { shops: [], products: [], words: [] }) === undefined);
    return [...all.filter(([, o]) => kept.has(o.item)), ...all.filter(([, o]) => !kept.has(o.item)).slice(0, ASKED)];
  });
  const to = new Map(asked.map(([, o]) => [o.item, []]));
  if (to.size)
    for (const country of m.search.sendTo) {
      await pause();
      for (const o of await api.look([...to.keys()], country)) to.get(o.item)?.push(country);
    }
  return [...found.values()].map(([kind, o]) => [kind, { ...o, countries: [...new Set(to.get(o.item) ?? [])] }]);
}

/** The pictures of the brands' shops, as the shop gives them: asked for only while pictures may show. One that does not come stays as it was. */
async function facesOf(m, keys, was, net, log) {
  const mine = m.pictures ? m.brands.filter((b) => b.shop) : [];
  const old = Object.fromEntries((was === undefined ? [] : (JSON.parse(was).brands ?? [])).map((b) => [b.id, b.picture]));
  const faces = Object.fromEntries(mine.filter((b) => isPicture(m.shop, old[b.id])).map((b) => [b.id, old[b.id]]));
  const source = SOURCES[m.search.from];
  if (keys.length < source.keys.length) return faces;
  const api = source.open(keys, net);
  for (const b of api.shop ? mine : [])
    try {
      const picture = await api.shop(b.shop);
      if (isPicture(m.shop, picture)) faces[b.id] = picture;
      await new Promise((r) => setTimeout(r, net?.pause ?? 1500));
    } catch (e) {
      log.push(`Ảnh gian hàng / picture of the shop (${b.id}): ${SAID[e instanceof Failed ? e.why : "odd"]}`);
      break;
    }
  return faces;
}

/**
 * `was`: the text of the file as it is. Gives `text`, the new one, undefined where it stays; `issue`: lines for the owner; `log`:
 * lines for the run. Nothing here holds a key, or a word of what the shop answered.
 */
export async function make({ sources: from, name, was, today, env = {}, net, accept = false }) {
  const { sources, problems } = readSources(from);
  if (!sources) return { issue: problems.map((p) => sentence({ ...p, at: `sources.json, ${p.at}` })), log: [] };
  const m = sources.markets[name];
  if (!m) return { issue: [`sources.json: không có thị trường \`${name}\` / no such market`], log: [] };
  const [issue, log] = [[], []];
  const old = was === undefined ? [] : (JSON.parse(was).products ?? []).filter((e) => isAuto(e) && e.until >= today);
  const picks = m.picks.on ? m.picks.products.map((p) => pick(m, p)) : [];
  const shut = sources.shutOut;
  /** Not taken out by the owner's own hand. */
  const still = old.filter((e) => m.kinds.some((k) => k.most > 0 && e.id.startsWith(`${k.id}-`)) && !shut.products.includes(itemOf(e)) && !shut.shops.includes(shopIn(e.shopee ?? "")) && !shutOutBy(e.vi.name, shut.words) && !picks.some((p) => itemOf(p) === itemOf(e)));
  let auto = still;
  const source = SOURCES[m.search.from];
  const keys = source.keys.map((k) => env[k]?.trim()).filter(Boolean);
  if (keys.length < source.keys.length) log.push(`Chưa có đủ khoá: chỉ có món chọn tay và thẻ tìm kiếm. / Without the keys (${source.keys.join(", ")}): the picks and the searches alone.`);
  else
    try {
      const { products, count } = choose(await gather(m, keys, still, net), { m, shut, old: still, picks, today });
      log.push(`Chọn / chosen: ${products.length}. Bỏ / left out: ${JSON.stringify(count)}`);
      const gone = still.filter((e) => !products.some((p) => p.id === e.id));
      if (!accept && gone.length * 2 > still.length) throw new Failed("half");
      auto = products;
    } catch (e) {
      const why = e instanceof Failed ? e : new Failed("odd");
      issue.push(`Danh sách tự động (\`${name}\`) giữ như cũ: API ${SAID[why.why]}${why.code ? ` (${why.code})` : ""}.${why.why === "half" ? " Nếu đúng ý bạn, chạy tay với \"accept\". / Run it by hand with \"accept\" if that is right." : ""}`);
    }
  const products = [...picks, ...auto, ...searches(m, auto)].slice(0, MOST.products);
  const next = write(sources, name, products, await facesOf(m, keys, was, net, log));
  const wrong = readProducts(next).problems;
  if (wrong.length) return { issue: [...issue, ...wrong.map((p) => sentence({ ...p, at: `${name}, ${p.at}` }))], log };
  // The days alone are no news, until they run out.
  const plain = (text) => JSON.stringify(JSON.parse(text), (k, v) => (v?.until && isAuto(v) ? { ...v, checked: "", until: "" } : v));
  const due = auto.some((e) => e.checked === today && dayNumber(old.find((o) => o.id === e.id)?.until ?? today) - dayNumber(today) <= DAYS.renew);
  return { text: was !== undefined && plain(was) === plain(next) && !due ? undefined : next, issue, log };
}

/** GitHub stops what runs by the clock in a public repository where nothing happened for 60 days. */
export const idle = (last, now = Date.now() / 1000) => {
  const days = Math.floor((now - last) / 86_400);
  return days >= DAYS.idle ? `Repo ${days} ngày chưa có ai sửa. Tới 60 ngày không hoạt động GitHub có thể tắt lịch chạy: mở lại các link rồi sửa "checked" trong sources.json, hoặc bật lại ở Actions. / Nobody changed anything here for ${days} days; after 60 days without activity GitHub may stop the daily run. Open the links again and set "checked" in sources.json, or turn it on again under Actions.` : undefined;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [name] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const option = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  if (!isMarket(name)) throw new Error("which market?");
  const file = new URL(`products-${name}.json`, import.meta.url);
  // The day in Vietnam.
  const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const { text, issue, log } = await make({ sources: readFileSync(new URL("sources.json", import.meta.url), "utf8"), name, was: existsSync(file) ? readFileSync(file, "utf8") : undefined, today, env: process.env, accept: process.argv.includes("--accept") });
  if (text) writeFileSync(file, text);
  const last = option("last") && idle(Number(option("last")));
  for (const line of [...log, text ? "Có thay đổi. / Changed." : "Không đổi. / Nothing changed.", ...issue]) console.log(line);
  if (option("issue")) writeFileSync(option("issue"), [...issue, ...(last ? [last] : [])].map((l) => `- ${l}\n`).join(""));
}
