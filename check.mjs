// Checks the lists for the owner.
//   node check.mjs                    sources.json and what is made of it; fails where the app would leave something out
//   node check.mjs --weekly=<file>    beside that, opens the plain product pages on Lazada, and writes what needs a look into
//                                     <file>, the text of the issue. The file is empty where nothing does.
// A link of an affiliate programme is never opened here, nor made: a visit by a script would count as a click, which the shops forbid.
// Only plain addresses are looked at and listed.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DAYS, make, readSources } from "./make.mjs";
import { dayNumber, readProducts, SHOPS } from "./read.mjs";
import { sentence } from "./said.mjs";

/** So many days before its end the owner hears of what they look after themselves; and of the job's own, which it renews a week before. */
const [SOON, LATE] = [14, 4];
/** After as many days somebody opens each link again. */
const AGAIN = 28;

/** Everything that fails the check in the list of a market. `today`: 2027-01-31. */
export function faults(text, today) {
  const { list = { brands: [], products: [] }, problems } = readProducts(text);
  const all = [...problems];
  for (const [at, e] of entries(list)) if (dayNumber(e.checked) > dayNumber(today) + 1) all.push({ at: `${at}.checked`, what: "future" });
  return { list, problems: all };
}
/** Each entry with where it stands. */
const entries = (list) => ["brands", "products"].flatMap((name) => list[name].map((e) => [`${name}/${e.id}`, e]));

/** The plain page of a product behind a link, where it can be told without a click for the programme. */
export const plainPage = (link) => (link.startsWith("https://www.lazada.vn/") ? link.split("?")[0] : undefined);

/** Asks for one page of www.lazada.vn: "there", "gone", or "unsure" where the shop did not say. */
export async function ask(url, get = fetch) {
  let at = url;
  for (let n = 0; n < 5; n++) {
    let answer;
    try {
      answer = await get(at, { redirect: "manual", signal: AbortSignal.timeout(20_000), headers: { "User-Agent": "me-remote-link-check" } });
    } catch {
      return "unsure";
    }
    void answer.body?.cancel?.();
    if (answer.status === 404 || answer.status === 410) return "gone";
    if (answer.status === 200) return "there";
    const next = answer.status >= 300 && answer.status < 400 && answer.headers.get("location");
    if (!next) return "unsure";
    const to = new URL(next, at);
    // The shop's first page in place of the product.
    if (to.hostname === "www.lazada.vn" && to.pathname === "/") return "gone";
    if (to.protocol !== "https:" || to.hostname !== "www.lazada.vn") return "unsure";
    at = to.href;
  }
  return "unsure";
}

/** The text of the issue; empty: nothing needs a look. */
export async function weekly(text, today, get = fetch, rest = 3000) {
  const { list, problems } = faults(text, today);
  const now = dayNumber(today);
  const [gone, soon, byHand, waiting] = [[], [], [], []];
  let asked = 0;
  for (const [at, e] of entries(list)) {
    if (e.hidden) continue;
    // Not in the app yet, so nothing of it can be broken there.
    if (!e.checked) {
      waiting.push([`\`${at}\``, ...Object.values(e.pages).map((link) => `  \`${link}\``)].join("\n"));
      continue;
    }
    const left = dayNumber(e.until) - now;
    const auto = dayNumber(e.until) - dayNumber(e.checked) === DAYS.auto;
    if (left < 0) soon.push(`\`${at}\`: đã hết hạn ngày ${e.until}, app không còn hiện. Mở link rồi sửa ngày, hoặc xoá. / ended on ${e.until}: open its link and set the day, or remove it.`);
    else if (auto && left <= LATE) soon.push(`\`${at}\`: máy đã ngừng làm mới, hết hạn ngày ${e.until}: xem Actions. / the job no longer renews it; it ends on ${e.until}: see Actions.`);
    else if (!auto && left <= SOON) soon.push(`\`${at}\`: hết hạn ngày ${e.until}, còn ${left} ngày. / ends on ${e.until}, in ${left} days.`);
    const old = now - dayNumber(e.checked) >= AGAIN;
    for (const shop of SHOPS) {
      const link = e.pages[shop];
      if (!link) continue;
      const plain = shop === "lazada" ? plainPage(link) : undefined;
      let said = "unsure";
      if (plain) {
        if (asked++ && rest) await new Promise((r) => setTimeout(r, rest));
        said = await ask(plain, get);
      }
      if (said === "gone") gone.push(`\`${at}\`: Lazada báo không còn sản phẩm này. / Lazada says that this product is gone.\n  \`${plain}\``);
      // What is still in its first four weeks was opened by hand not long ago.
      // A search is always there, and its end day is its reminder.
      else if (said === "unsure" && old && !e.search) byHand.push(`\`${at}\`, ${shop}, kiểm tra lần cuối ${e.checked} / last checked\n  \`${link}\``);
    }
  }
  const part = (title, lines) => (lines.length ? [`## ${title}`, "", ...lines.map((l) => `- ${l}`), ""] : []);
  return [
    ...part("Sai / Faults", problems.map(sentence)),
    ...part("Chưa hiện: mở link rồi ghi ngày / Not shown yet: open the links, then set the days", waiting),
    ...part("Link hỏng / Broken links", gone),
    ...part(`Sắp hết hạn / Ending soon`, soon),
    ...part(`Mở tay để xem / Open by hand (${AGAIN} ngày chưa xem / days unchecked)`, byHand),
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // The day in Vietnam.
  const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const file = process.argv.find((a) => a.startsWith("--weekly="))?.slice(9);
  const from = readFileSync(new URL("sources.json", import.meta.url), "utf8");
  const { sources, problems } = readSources(from);
  const faulty = problems.map((p) => sentence({ ...p, at: `sources.json, ${p.at}` }));
  const issue = [];
  for (const name of Object.keys(sources?.markets ?? {})) {
    const at = new URL(`products-${name}.json`, import.meta.url);
    const was = existsSync(at) ? readFileSync(at, "utf8") : undefined;
    const text = (await make({ sources: from, name, was, today })).text ?? was;
    if (file) issue.push(await weekly(text, today).then((said) => said && `# ${name}\n\n${said}`));
    else {
      const read = faults(text, today);
      faulty.push(...read.problems.map((p) => sentence({ ...p, at: `${name}, ${p.at}` })));
      console.log(`${name}: ${read.list.brands.length} thương hiệu / brands, ${read.list.products.length} sản phẩm / products.`);
    }
  }
  if (file) writeFileSync(file, [...faulty, ...issue].filter(Boolean).join("\n"));
  else if (faulty.length) {
    for (const line of faulty) console.error(line);
    process.exitCode = 1;
  } else console.log("Đúng. / Right.");
}
