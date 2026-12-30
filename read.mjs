// Reads the list of one market (products-vn.json, products-world.json). The app and check.mjs both run this very file, and both are held to cases.json. The list has no
// signature: whoever could change the file could put anything in it, so nothing counts but what is allowed here. An entry with one
// fault is left out whole, and the others stay. It runs in web views from Chromium 92 on: nothing of Node.

/** The drawings the app has: each product has one, for where there is no picture of it. */
export const DRAWINGS = ["remote", "infrared", "tv-box", "tv", "plug", "light", "cable", "stand", "battery", "keyboard", "fan", "air", "sound", "other"];

/** The shops' own hosts, whole and exact, with the short ones their affiliate programmes give out (looked up on 30 December 2026). */
export const HOSTS = {
  shopee: ["shopee.vn", "s.shopee.vn", "vn.shp.ee", "shope.ee"],
  lazada: ["www.lazada.vn", "s.lazada.vn", "c.lazada.vn"],
  aliexpress: ["www.aliexpress.com", "s.click.aliexpress.com"],
};
export const SHOPS = ["shopee", "lazada", "aliexpress"];
/** What a file may lead to, told by its `shop`: never two markets in one. */
const OF = { shopee: ["shopee", "lazada"], aliexpress: ["aliexpress"] };
/** Which market a country is in until a file says otherwise; "*": every other one, and one that is not known. Only Vietnam has the shops above that end in .vn. */
export const MARKETS = { vn: ["VN"], world: ["*"] };
const HOME = "VN";
/** Where a shop shows its goods under their own address. What is on a short host counts as sponsored: nobody can see from it that it earns nothing. */
const PLAIN = { shopee: "shopee.vn", lazada: "www.lazada.vn", aliexpress: "www.aliexpress.com" };
/** A store or a single model on shopee.vn, and nothing else there: `/<store>`, `/shop/<number>`, `/<name>-i.<shop>.<item>`, `/product/<shop>/<item>`. */
const PAGE = {
  shopee: /^\/((?!(search|cart|mall|m|user|buyer|flash_sale|daily_discover)$)[a-z0-9._-]+|shop\/\d+|product\/\d+\/\d+|[^/]+-i\.\d+\.\d+)$/i,
  aliexpress: /^\/item\/\d{6,20}\.html$/,
};

/** A search on Shopee, in Shopee Mall alone: the one form the app opens (opened by hand on 30 December 2026). `size`: of a TV, in inches. */
export const searchPage = (words, size) => `https://shopee.vn/search?keyword=${encodeURIComponent(size ? `${words} ${size} inch` : words)}&officialMall=true`;
const SEARCH = /^https:\/\/shopee\.vn\/search\?keyword=([^&]+)&officialMall=true$/;
/** The words of a search in that very form; undefined for every other address. */
export function searchWords(link) {
  const [, coded] = SEARCH.exec(link) ?? [];
  if (!coded) return undefined;
  try {
    const words = decodeURIComponent(coded);
    return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .-]*$/u.test(words) && words === words.trim() && words.length <= MOST.words && searchPage(words) === link ? words : undefined;
  } catch {
    return undefined;
  }
}
/** Whether an address on the shop's own host is a page of the kinds above, or such a search. */
const isPage = (shop, url) => url.hostname !== PLAIN[shop] || !PAGE[shop] || PAGE[shop].test(url.pathname) || (shop === "shopee" && searchWords(url.href) !== undefined);

/** The shops' picture servers, whole and exact, and the form of an address there (looked up on 30 December 2026). No other place, nothing behind it. */
export const PICTURE_HOSTS = { shopee: ["cf.shopee.vn", "down-vn.img.susercontent.com"], aliexpress: ["ae01.alicdn.com", "ae-pic-a1.aliexpress-media.com"] };
const PICTURE = {
  shopee: /^https:\/\/([a-z0-9.-]+)\/file\/[A-Za-z0-9_-]{16,100}(\.(jpe?g|png|webp))?$/,
  aliexpress: /^https:\/\/([a-z0-9.-]+)\/kf\/[A-Za-z0-9_-]{16,100}(\/[A-Za-z0-9_-]{1,100})?\.(jpe?g|png|webp)$/,
};
/** Whether it is the address of a picture of that shop's, and nothing else. */
export const isPicture = (shop, link) => typeof link === "string" && !!PICTURE_HOSTS[shop]?.includes(PICTURE[shop].exec(link)?.[1]);
/** The same picture as the shop makes it for a list, about 320 pixels wide; itself where no such one is known. */
export const smallPicture = (link) => {
  if (isPicture("aliexpress", link)) return `${link}_350x350.jpg`;
  return /(\.\w+|_tn)$/.test(new URL(link).pathname) ? link : `${link}_tn`;
};

/** Characters, entries, days. `size` is in bytes. */
export const MOST = { size: 64 * 1024, brands: 30, products: 40, id: 40, brand: 24, note: 100, name: 60, text: 140, label: 24, untried: 120, words: 50, link: 1500, days: 92, searchDays: 180, markets: 12, countries: 250 };

const DAY = 24 * 60 * 60 * 1000;
const TOP = ["$schema", "format", "shop", "markets", "automatic", "pictures", "upgrades", "shopeeAffiliate", "brands", "products"];
const AFFILIATE = ["code", "on"];
const BOTH = ["id", "vi", "en", "shopee", "lazada", "aliexpress", "countries", "checked", "until", "hidden"];
const BRAND = [...BOTH, "name", "picture"];
const PRODUCT = [...BOTH, "drawing", "picture"];
const WORDS = ["name", "text", "label", "untried"];
/** These are there in both languages or in none. */
const EXTRA = ["label", "untried"];

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isList = (v, right) => Array.isArray(v) && v.length > 0 && v.length <= MOST.countries && v.every((c) => typeof c === "string" && right.test(c));
/** Which countries are in which market, or undefined where that is not what it says. A name becomes part of a file's name. */
export const readMarkets = (v) => (isObject(v) && Object.keys(v).length <= MOST.markets && Object.entries(v).every(([name, who]) => isMarket(name) && isList(who, /^([A-Z]{2}|\*)$/)) ? v : undefined);
export const isMarket = (name) => typeof name === "string" && /^[a-z]{2,12}$/.test(name);
/** The market of `country` ("VN"; undefined: not known), or undefined where there is none. */
export function marketOf(markets, country) {
  const of = (sign) => Object.keys(markets).find((name) => markets[name].includes(sign));
  return (country && of(country)) ?? of("*");
}
const isId = (v) => typeof v === "string" && v.length <= MOST.id && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v);

/** A day such as 2027-01-31, in days since 1970; undefined where there is no such day. */
export function dayNumber(v) {
  if (typeof v !== "string" || !/^20\d\d-\d\d-\d\d$/.test(v)) return undefined;
  const at = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === v ? at.getTime() / DAY : undefined;
}

/** What is wrong with a text; undefined: nothing. */
export function wrongText(v, most) {
  if (typeof v !== "string" || !v.trim()) return "text";
  if ([...v].length > most) return "long";
  // Marks, ends of lines, what turns or hides letters, an address.
  if (/[\p{C}\u2028\u2029<>]/u.test(v) || /:\/\/|www\./i.test(v)) return "plain";
  // A price is the shop's to say, and is old by tomorrow.
  if (/\d\s*(đ|₫|vnđ|vnd|đồng|usd)(?!\p{L})|[$€₫]\s*\d/iu.test(v)) return "price";
  return undefined;
}

/** Whether a part of a link holds an address of its own, however often it was encoded. */
function addressIn(value) {
  let v = value;
  for (let n = 0; n < 4; n++) {
    if (/^\s*[a-z][a-z0-9+.-]*:|[/\\]{2}/i.test(v)) return v;
    let next;
    try {
      next = decodeURIComponent(v);
    } catch {
      return undefined;
    }
    if (next === v) return undefined;
    v = next;
  }
  // Encoded over and over: nobody means that well.
  return "://";
}

/** What is wrong with a link to `shop`; undefined: nothing. */
export function wrongLink(shop, link) {
  if (typeof link !== "string" || link.length > MOST.link) return "link";
  // Told by the text itself, before anything mends it as a browser would: no other scheme, no user, no port, no letters that only look alike.
  const [, host] = /^https:\/\/([a-z0-9.-]+)\/[A-Za-z0-9\-._~!$&'()*+,;=:@%/?]+$/.exec(link) ?? [];
  if (!host) return "link";
  if (!HOSTS[shop].includes(host)) return "host";
  let url;
  try {
    url = new URL(link);
  } catch {
    return "link";
  }
  if (url.protocol !== "https:" || url.hostname !== host || url.username || url.password || url.port) return "link";
  if (addressIn(url.pathname)) return "inner";
  for (const [name, value] of url.searchParams) {
    // It would tell the shop which reader came, or from where in the app.
    if (/^(aff_?)?sub_?(aff_?)?(id)?_?\d*$/i.test(name)) return "sub";
    // A link that leads on by itself leads to the same shop.
    const inner = addressIn(value);
    if (inner && (wrongLink(shop, inner) || !isPage(shop, new URL(inner)))) return "inner";
  }
  return undefined;
}

/** The address of a link without all that stands behind it: where it was copied, by whom, or somebody else's programme. A short link and a right search stay as they are. */
export const plainLink = (shop, link) => (typeof link === "string" && link.startsWith(`https://${PLAIN[shop]}/`) && searchWords(link) === undefined ? link.split("?")[0] : link);

/** A page of shopee.vn through the affiliate programme, in the form Shopee gives. No sub id: it would tell which reader came. */
export const sponsored = (page, code) => `https://s.shopee.vn/an_redir?origin_link=${encodeURIComponent(page)}&affiliate_id=${code}`;

/**
 * Reads the text of such a file. `list`: what is right, or undefined where the whole file is no list (what was read before then stays).
 * `problems`: what was left out, each with where it is and a word of said.mjs; "unknown" leaves nothing out, "picture" the picture alone.
 */
export function readProducts(text) {
  const problems = [];
  const say = (at, what) => void problems.push({ at, what });
  const broken = (what) => ({ list: undefined, problems: [{ at: "file", what }] });
  // At most four bytes for a character: a short text needs no count.
  if (typeof text !== "string" || (text.length * 4 > MOST.size && new TextEncoder().encode(text).length > MOST.size)) return broken("size");
  let all;
  try {
    all = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return broken("json");
  }
  if (!isObject(all) || all.format !== 1 || !OF[all.shop] || !Array.isArray(all.brands) || !Array.isArray(all.products)) return broken("format");
  const unknown = (at, of, names) => Object.keys(of).forEach((k) => names.includes(k) || say(`${at}.${k.replace(/[^\w$-]/g, "?").slice(0, 40)}`, "unknown"));
  unknown("file", all, TOP);

  /** The code with Shopee, while it is on. With a fault in it the links stay ordinary ones, and say so. */
  let code;
  const part = all.shopeeAffiliate;
  if (part !== undefined) {
    const rightCode = isObject(part) && typeof part.code === "string" && /^\d{5,20}$/.test(part.code);
    if (isObject(part)) unknown("shopeeAffiliate", part, AFFILIATE);
    if (!rightCode) say("shopeeAffiliate.code", "code");
    else if (typeof part.on !== "boolean") say("shopeeAffiliate.on", "on");
    else if (part.on) code = part.code;
  }

  const mine = OF[all.shop];
  const markets = readMarkets(all.markets);
  if (all.markets !== undefined && !markets) say("markets", "markets");

  /** Whether make.mjs chose the products, whether they may have their pictures, and whether the app may add its row of upgrades. */
  const [automatic, pictures, upgrades] = ["automatic", "pictures", "upgrades"].map((name) => {
    if (all[name] !== undefined && typeof all[name] !== "boolean") say(name, "on");
    return all[name] === true;
  });

  const ids = new Set();

  /** What a brand and a product have alike. `own` reads the rest, and gives it back or nothing. */
  const entry = (at, of, names, own) => {
    if (!isObject(of)) return void say(at, "entry");
    if (!isId(of.id)) return void say(at, "id");
    const here = `${at.replace(/\[\d+\]$/, "")}/${of.id}`;
    if (ids.has(of.id)) return void say(here, "twice");
    ids.add(of.id);
    let right = true;
    const wrong = (name, what) => (say(`${here}.${name}`, what), (right = false));
    const rest = own(of, here, wrong);
    const links = {};
    const pages = {};
    const search = searchWords(of.shopee) !== undefined;
    let affiliate = false;
    for (const shop of SHOPS) {
      if (of[shop] === undefined) continue;
      if (!mine.includes(shop)) {
        wrong(shop, "market");
        continue;
      }
      const link = plainLink(shop, of[shop]);
      const what = wrongLink(shop, link);
      if (what) {
        wrong(shop, what);
        continue;
      }
      const url = new URL(link);
      const plain = url.hostname === PLAIN[shop];
      if (!isPage(shop, url)) {
        wrong(shop, "page");
        continue;
      }
      pages[shop] = link;
      links[shop] = shop === "shopee" && plain && code ? sponsored(link, code) : link;
      // Told by the link that is opened, never by hand: the words beside it cannot say something else.
      if (links[shop] !== link || !plain) affiliate = true;
    }
    if (SHOPS.every((shop) => of[shop] === undefined)) wrong(all.shop, "none");
    // Where it can be sent to: the shops in Vietnam have none to say.
    const abroad = all.shop === "aliexpress";
    if (abroad ? !isList(of.countries, /^[A-Z]{2}$/) : of.countries !== undefined) wrong("countries", "countries");
    if (of.hidden !== undefined && typeof of.hidden !== "boolean") wrong("hidden", "hidden");
    const [checked, until] = [dayNumber(of.checked), dayNumber(of.until)];
    // Nobody has opened its links yet: it is right, and not shown (`shownOn`).
    const waits = of.checked === "";
    if (checked === undefined && !waits) wrong("checked", "day");
    if (until === undefined && !(waits && of.until === "")) wrong("until", "day");
    if (checked !== undefined && until !== undefined && (until < checked || until - checked > (search ? MOST.searchDays : MOST.days))) wrong("until", "span");
    if (!right) return undefined;
    unknown(here, of, names);
    return { id: of.id, ...rest, search, affiliate, links, pages, countries: abroad ? of.countries : [HOME], checked: of.checked, until: of.until, hidden: of.hidden === true };
  };

  /** A wrong one is left out alone: the drawing or the letter is there. `may`: a search is nobody's shop, and has none. */
  const picture = (of, here, may = true) => {
    const right = isPicture(all.shop, of.picture);
    if (of.picture !== undefined && !right) say(`${here}.picture`, "picture");
    return pictures && right && may ? { picture: of.picture } : {};
  };

  const brand = (at, of) =>
    entry(at, of, BRAND, (_, here, wrong) => {
      for (const [what, most] of [["name", MOST.brand], ["vi", MOST.note], ["en", MOST.note]]) {
        const fault = wrongText(of[what], most);
        if (fault) wrong(what, fault);
      }
      // One press opens one store.
      if (of.shopee !== undefined && of.lazada !== undefined) wrong("lazada", "one");
      return { name: String(of.name).trim(), vi: String(of.vi).trim(), en: String(of.en).trim(), ...picture(of, here, searchWords(of.shopee) === undefined) };
    });

  const product = (at, of) =>
    entry(at, of, PRODUCT, (_, here, wrong) => {
      const words = (lang) => {
        if (!isObject(of[lang])) return void wrong(lang, "text");
        unknown(`${here}.${lang}`, of[lang], WORDS);
        const said = {};
        for (const what of WORDS) {
          const v = of[lang][what];
          // A search is no one thing to say something of: its name is enough.
          if (v === undefined && (EXTRA.includes(what) || (what === "text" && searchWords(of.shopee) !== undefined))) continue;
          const fault = wrongText(v, MOST[what]);
          if (fault) wrong(`${lang}.${what}`, fault);
          else said[what] = v.trim();
        }
        return said;
      };
      const [vi, en] = [words("vi"), words("en")];
      for (const what of EXTRA) if (vi && en && (of.vi[what] === undefined) !== (of.en[what] === undefined)) wrong(what, "both");
      if (!DRAWINGS.includes(of.drawing)) wrong("drawing", "drawing");
      return { vi, en, drawing: of.drawing, ...picture(of, here) };
    });

  const each = (name, read) =>
    all[name].slice(0, MOST[name] + 1).flatMap((of, n) => {
      if (n >= MOST[name]) return (say(name, "many"), []);
      return read(`${name}[${n}]`, of) ?? [];
    });
  return { list: { shop: all.shop, markets, automatic, upgrades: upgrades && all.shop === "shopee", code, brands: each("brands", brand), products: each("products", product) }, problems };
}

/**
 * What may be shown on `day` (2027-01-31) in `country` ("VN"): opened by somebody or by the job, not hidden, not past its last day,
 * and sent there. A search that a brand's card opens already is not shown again below. Where the country is not known, what goes to every country of the list.
 */
export function shownOn(list, day, country) {
  const all = [...list.brands, ...list.products];
  const everywhere = [...new Set(all.flatMap((e) => e.countries))];
  const now = (e) => e.checked && !e.hidden && e.until >= day && (country ? [country] : everywhere).every((c) => e.countries.includes(c));
  const brands = list.brands.filter(now);
  const searches = brands.filter((b) => b.search).map((b) => b.pages.shopee);
  return { ...list, brands, products: list.products.filter((e) => now(e) && !searches.includes(e.pages.shopee)) };
}
