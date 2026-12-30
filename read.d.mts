export type Shop = "shopee" | "lazada" | "aliexpress";
/** Which countries are in which market; "*": every other one. */
export type Markets = Record<string, string[]>;
export type Drawing = "remote" | "infrared" | "tv-box" | "tv" | "plug" | "light" | "cable" | "stand" | "battery" | "keyboard" | "fan" | "air" | "sound" | "other";
/** What a brand and a product have alike. */
export interface Entry {
  id: string;
  /** One of its links may earn the app's owner something: it is an ad. */
  affiliate: boolean;
  /** What a press opens. */
  links: Partial<Record<Shop, string>>;
  /** The same as they stand in the file, without what follows a plain address. */
  pages: Partial<Record<Shop, string>>;
  /** The day somebody opened its links, and the last day it is shown: 2027-01-31. Both may be empty: nobody has yet, and it is not shown. */
  checked: string;
  until: string;
  hidden: boolean;
  /** It opens a search in Shopee Mall, not one store or product. */
  search: boolean;
  /** Where it can be sent to: "VN". */
  countries: string[];
}
/** A brand's store or the search for its devices, with one link. */
export interface Brand extends Entry {
  name: string;
  /** What kind of devices, in two or three words. */
  vi: string;
  en: string;
  /** The shop's own picture, while the file lets pictures show; none: the app shows the first letter. */
  picture?: string;
}
export interface Words {
  name: string;
  /** What it is good for. A search may have none. */
  text?: string;
  /** What it is used for, in a word or two. */
  label?: string;
  /** How far it was tried. */
  untried?: string;
}
export interface Product extends Entry {
  vi: Words;
  en: Words;
  drawing: Drawing;
  /** Its picture at the shop's, while the file lets pictures show. */
  picture?: string;
}
export interface Products {
  /** Whose market it is. */
  shop: "shopee" | "aliexpress";
  /** Where the file says so: which market a country is in from now on. */
  markets?: Markets;
  /** The products were chosen by the job on GitHub, not by hand. */
  automatic: boolean;
  /** The app may add its row of upgrades for the user's TV. */
  upgrades: boolean;
  /** The affiliate code with Shopee, while it is on. */
  code?: string;
  brands: Brand[];
  products: Product[];
}
export interface Problem {
  at: string;
  what: string;
}
export const DRAWINGS: Drawing[];
export const MARKETS: Markets;
export function readMarkets(v: unknown): Markets | undefined;
export function isMarket(name: unknown): boolean;
export function marketOf(markets: Markets, country?: string): string | undefined;
export const PICTURE_HOSTS: Record<"shopee" | "aliexpress", string[]>;
export function isPicture(shop: Shop, link: unknown): boolean;
export function smallPicture(link: string): string;
export const HOSTS: Record<Shop, string[]>;
export const SHOPS: Shop[];
export const MOST: Record<"size" | "brands" | "products" | "id" | "brand" | "note" | "name" | "text" | "label" | "untried" | "words" | "link" | "days" | "searchDays" | "markets" | "countries", number>;
export function dayNumber(day: unknown): number | undefined;
export function plainLink(shop: Shop, link: string): string;
export function searchPage(words: string, size?: number): string;
export function searchWords(link: unknown): string | undefined;
export function sponsored(page: string, code: string): string;
export function wrongLink(shop: Shop, link: unknown): string | undefined;
export function readProducts(text: string): { list: Products | undefined; problems: Problem[] };
export function shownOn(list: Products, day: string, country?: string): Products;
