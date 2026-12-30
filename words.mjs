// Names come from sellers. What may not stand in the list is told by its words, and what is left is made plain.
import { MOST, wrongText } from "./read.mjs";

const TONES = "\u0300\u0301\u0303\u0309\u0323";
/** A word's letters with their marks, the tone at its end: "khoá" and "khóa" are one. */
const exact = (word) => {
  const all = [...word.normalize("NFD")];
  return all.filter((c) => !TONES.includes(c)).join("") + all.filter((c) => TONES.includes(c)).join("");
};
/** The same without any mark: "khoa". */
export const bare = (word) => word.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
const DIGITS = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t" };

/** The words of a text, in small letters. Single letters in a row are one word: "I.P.T.V" is "iptv". */
export function wordsOf(text) {
  const all = String(text).normalize("NFKC").toLowerCase().normalize("NFC").replace(/[\p{Cf}]/gu, "").match(/18\+|[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const out = [];
  let single = [];
  const end = () => (single.length > 2 ? out.push(single.join("")) : out.push(...single), (single = []));
  for (const w of all) {
    if (/^\p{L}$/u.test(w)) single.push(w);
    else {
      end();
      out.push(w);
    }
  }
  end();
  return out;
}

/** Whether `phrase` stands in `text`, each word with its own marks or with none at all: "cũ" is found in "TV cu" and never in "củ sạc". */
export function holds(text, phrase) {
  const words = typeof text === "string" ? wordsOf(text) : text;
  const want = wordsOf(phrase);
  const same = (w, p) => exact(w) === exact(p) || w === bare(p) || (/\d/.test(w) && /\p{L}/u.test(w) && w.replace(/[013457]/g, (d) => DIGITS[d]) === bare(p));
  return words.some((_, at) => want.every((p, n) => words[at + n] !== undefined && same(words[at + n], p)));
}

/** Never in the list, whatever else is right with it. Marks and capitals do not matter; a word with marks is not taken for another one (see `holds`). */
export const SHUT_OUT = [
  // Boxes and services that sell what is not theirs.
  "xem miễn phí", "phim miễn phí", "kênh miễn phí", "truyền hình miễn phí", "trọn đời", "vĩnh viễn", "bẻ khoá", "mở khoá", "mod", "modded", "rom", "crack", "cracked", "hack", "hacked", "root", "rooted", "iptv", "m3u", "xtream", "full kênh", "phim lậu", "không quảng cáo", "tài khoản",
  "jailbreak", "jailbroken", "unlocked", "fully loaded", "free tv", "free channels", "free movies", "free iptv", "lifetime", "life time", "live channels", "all channels", "no subscription", "no monthly fee", "subscription", "gratis tv", "canales gratis",
  // Used.
  "cũ", "hàng cũ", "đã qua sử dụng", "like new", "likenew", "2nd", "second hand", "secondhand", "thanh lý", "tân trang", "trưng bày", "hàng dựng", "used", "refurbished", "renewed", "open box", "pre owned",
  // Not for this place.
  "trẻ em", "cho bé", "em bé", "sơ sinh", "đồ chơi", "thiếu nhi", "hoạt hình", "kid", "kids", "children", "baby", "toddler", "toy", "toys",
  "súng", "dao găm", "kiếm", "vũ khí", "đạn", "kích điện", "gun", "airsoft", "knife", "weapon", "ammo",
  "người lớn", "18+", "sex", "sexy", "sextoy", "tình dục", "kích dục", "bao cao su", "adult", "erotic",
  "thuốc", "dược phẩm", "thực phẩm chức năng", "viên uống", "trị bệnh", "medicine", "pill", "pills", "supplement", "drug",
];
/** "ROM 32GB" is a box's memory, and no other system on it. */
const memory = (text) => text.replace(/\b\d+\s*[gt]b\s*rom\b|\brom\s*:?\s*\d+\s*[gt]b\b/gi, " ");
/** The first word that shuts it out, or undefined. */
export const shutOutBy = (text, more = []) => {
  const words = wordsOf(memory(String(text)));
  return [...SHUT_OUT, ...more].find((p) => holds(words, p));
};

/** What sellers put around a name. */
const BOASTS = ["rẻ nhất", "tốt nhất", "bán chạy nhất", "số 1", "giá rẻ", "giá sốc", "giá tốt", "siêu rẻ", "siêu sale", "xả kho", "hot", "sale", "new", "freeship", "miễn phí vận chuyển", "free shipping", "trả góp 0%", "trả góp", "bảo hành chính hãng", "chính hãng", "official", "hoả tốc", "cao cấp", "best", "best seller", "cheapest", "top 1", "no 1", "hàng mới", "original", "genuine", "100%"];
const KEEP = /^(HDMI|OLED|QLED|QNED|MINILED|LED|LCD|UHD|FHD|HDR|WEBOS|TCL|EARC|ARC|USB|VESA|CEC|DTS|ONN|RAM|ROM|HDTV)$/;

/** A seller's name as the app may say it, or undefined where nothing right is left of it. */
export function plainName(name) {
  if (typeof name !== "string" || name.length > 1000) return undefined;
  let s = name.normalize("NFKC").replace(/\p{Cf}/gu, "").normalize("NFC");
  // Letters of another script are there to look like ours.
  if (/(?!\p{Script=Latin})\p{L}/u.test(s)) return undefined;
  if (/:\/\/|www\.|\.(com|vn|net|shop)\b|zalo|https?/i.test(s)) return undefined;
  s = s.replace(/<[^>]*>/g, " ").replace(/[[【(][^\])】]*[\])】]/gu, " ").replace(/[^\p{L}\p{M}\p{N} .,/+"'&:-]/gu, " ");
  for (const b of [...BOASTS].sort((a, z) => z.length - a.length)) s = s.replace(new RegExp(`(?<![\\p{L}\\p{N}])${b.replace(/ /g, "\\s+")}(?![\\p{L}\\p{N}])`, "giu"), " ");
  s = s.replace(/([.,/+"'&:-])\1+/g, "$1").replace(/\s+/g, " ").replace(/^[^\p{L}\p{N}]+|[\s.,/+'&:-]+$/gu, "");
  // Shouted. Short ones without a mark are names: "LG", "TV".
  s = s.split(" ").map((w) => (/^\p{Lu}{4,}$|^(?=.*[^A-Z])\p{Lu}{2,}$/u.test(w) && !KEEP.test(w) ? w[0] + w.slice(1).toLowerCase() : w)).join(" ");
  if ([...s].length > MOST.name) {
    const cut = [...s].slice(0, MOST.name + 1).join("");
    s = cut.slice(0, cut.lastIndexOf(" ") < 20 ? MOST.name : cut.lastIndexOf(" ")).replace(/[\s.,/+'&:-]+$/u, "");
  }
  return [...s].length < 8 || !/\p{L}/u.test(s) || wrongText(s, MOST.name) ? undefined : s;
}

/** Two names of one model have one key: its number ("QA55Q60D"), else its words. */
export function modelOf(name) {
  const words = bare(name.toLowerCase()).split(/[^a-z0-9-]+/).map((w) => w.replace(/-/g, ""));
  const number = words.find((w) => w.length >= 6 && /^[a-z]*\d+[a-z]+\d*|^[a-z]+\d+/.test(w) && !/^(hdmi|usb|bluetooth|wifi|android|vesa|ddr|hdr|cat)\d|^\d+(inch|gbps|mbps|hz|cm|mm|kg)$/.test(w));
  return number ? number.toUpperCase() : [...new Set(words.filter((w) => w.length > 1))].sort().join(" ");
}
