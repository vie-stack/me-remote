// Shopee's Affiliate Open API for Vietnam, and nothing else of Shopee's: no page is read, no link opened. What stands in ASSUMED has to
// be seen once with a key.
import { createHash } from "node:crypto";
import { Failed, id, number, post, rows } from "./net.mjs";

const ASSUMED = {
  address: "https://open-api.affiliate.shopee.vn/graphql",
  // SHA-256 over app id, time in seconds, the very body, secret.
  sign: ({ app, secret, at, body }) => `SHA256 Credential=${app}, Timestamp=${at}, Signature=${createHash("sha256").update(`${app}${at}${body}${secret}`).digest("hex")}`,
  query: "productOfferV2",
  /** 2: the most sold first. */
  sort: 2,
  fields: "itemId productName priceMin priceMax sales ratingStar shopId shopName shopType imageUrl periodEndTime",
  /** A shop by its number, with the picture it has at Shopee. */
  shops: "shopOfferV2",
  shopFields: "shopId shopName imageUrl",
  /** `shopType` of a Mall shop. */
  mall: 1,
  codes: { 10020: "key", 10030: "busy", 10035: "key" },
};

const read = (r) => ({
  item: id(r.itemId),
  shop: id(r.shopId),
  shopName: typeof r.shopName === "string" ? r.shopName : "",
  name: r.productName,
  low: number(r.priceMin),
  official: [r.shopType].flat().map(Number).includes(ASSUMED.mall),
  rating: number(r.ratingStar),
  sales: number(r.sales),
  /** In seconds; none told: it goes on. */
  ends: number(r.periodEndTime) || undefined,
  picture: r.imageUrl,
});

export const shopee = {
  /** The names of the secrets it needs. */
  keys: ["SHOPEE_APP_ID", "SHOPEE_APP_SECRET"],
  open([app, secret], { address = ASSUMED.address, ...net } = {}) {
    const ask = async (args, query = ASSUMED.query, fields = ASSUMED.fields, as = read, right = undefined) => {
      const body = JSON.stringify({ query: `{ ${query}(${args}) { nodes { ${fields} } } }` });
      const at = Math.floor(Date.now() / 1000);
      const all = await post(address, { "Content-Type": "application/json", Authorization: ASSUMED.sign({ app, secret, at, body }) }, body, net);
      const wrong = all?.errors?.[0];
      if (wrong) {
        const code = wrong.extensions?.code ?? wrong.code;
        throw new Failed(ASSUMED.codes[code] ?? "refused", code);
      }
      return rows(all?.data?.[query]?.nodes, as, right);
    };
    return {
      find: (word) => ask(`keyword: ${JSON.stringify(word)}, sortType: ${ASSUMED.sort}, page: 1, limit: 50`),
      look: async (items) => {
        const all = [];
        for (const item of items) all.push(...(await ask(`itemId: ${item}, page: 1, limit: 1`)).filter((o) => o.item === item));
        return all;
      },
      /** The picture of the shop with that number; undefined: none told. */
      shop: async (number) => (await ask(`shopId: ${number}, page: 1, limit: 1`, ASSUMED.shops, ASSUMED.shopFields, (r) => ({ item: id(r.shopId), picture: r.imageUrl }), () => true)).find((s) => s.item === number)?.picture,
    };
  },
  page: (o) => o.shop && `https://shopee.vn/product/${o.shop}/${o.item}`,
};
