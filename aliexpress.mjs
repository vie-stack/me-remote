// AliExpress' affiliate API, after its own documents (openservice.aliexpress.com: aliexpress.affiliate.product.query, …productdetail.get,
// "Signature algorithm"; read on 30 December 2026). No page is read, and no link opened. ASSUMED is what they do not say.
import { createHmac } from "node:crypto";
import { Failed, id, number, post, rows } from "./net.mjs";

const ASSUMED = {
  /** The documents name the parameters and the signature; the address is that of AliExpress' own kits. */
  address: "https://api-sg.aliexpress.com/sync",
  /** `resp_code` where nothing was found; 200 is written in the documents. */
  empty: 405,
  key: /sign|app_?key/i,
  busy: /limit|frequen/i,
};
const FIELDS = "product_id,product_title,target_sale_price,evaluate_rate,lastest_volume,shop_id,shop_name,product_main_image_url,promotion_link";

const read = (r) => ({
  item: id(r.product_id),
  shop: id(r.shop_id),
  shopName: typeof r.shop_name === "string" ? r.shop_name : "",
  name: r.product_title,
  low: number(r.target_sale_price),
  official: false,
  /** In percent. Nobody has said anything yet: none. */
  rating: number(r.evaluate_rate) ?? 0,
  /** Of the last 30 days. */
  sales: number(r.lastest_volume) ?? 0,
  picture: r.product_main_image_url,
  link: r.promotion_link,
});

export const aliexpress = {
  keys: ["ALIEXPRESS_APP_KEY", "ALIEXPRESS_APP_SECRET", "ALIEXPRESS_TRACKING_ID"],
  open([app, secret, tracking], { address = ASSUMED.address, ...net } = {}) {
    const ask = async (method, own) => {
      const all = { ...own, app_key: app, method, format: "json", v: "2.0", sign_method: "sha256", timestamp: String(Date.now()), target_currency: "USD", target_language: "EN", tracking_id: tracking, fields: FIELDS };
      const text = Object.keys(all).sort().map((k) => k + all[k]).join("");
      const sign = createHmac("sha256", secret).update(text).digest("hex").toUpperCase();
      const said = await post(address, { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" }, new URLSearchParams({ ...all, sign }).toString(), net);
      const wrong = said?.error_response ?? (said?.code && said.code !== "0" ? said : undefined);
      if (wrong) throw new Failed(ASSUMED.key.test(wrong.code) ? "key" : ASSUMED.busy.test(wrong.code) ? "busy" : "refused", wrong.code);
      const got = (said?.[`${method.replaceAll(".", "_")}_response`] ?? said)?.resp_result;
      if (Number(got?.resp_code) === ASSUMED.empty) return [];
      if (Number(got?.resp_code) !== 200) throw new Failed("refused", got?.resp_code);
      const products = got.result?.products;
      return rows(products?.product ?? products, read);
    };
    return {
      find: (word, { price: [low, high] }) => ask("aliexpress.affiliate.product.query", { keywords: word, min_sale_price: String(Math.round(low * 100)), max_sale_price: String(Math.round(high * 100)), sort: "LAST_VOLUME_DESC", page_no: "1", page_size: "50" }),
      /** `country`: those alone that are sent there. */
      look: async (items, country) => {
        const all = [];
        for (let n = 0; n < items.length; n += 20) all.push(...(await ask("aliexpress.affiliate.productdetail.get", { product_ids: items.slice(n, n + 20).join(","), ...(country ? { country } : {}) })));
        return all.filter((o) => items.includes(o.item));
      },
    };
  },
  page: (o) => `https://www.aliexpress.com/item/${o.item}.html`,
};
