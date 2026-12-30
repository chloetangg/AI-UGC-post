/**
 * Dianping shop page, the same link and app scheme as lib/publish/dianping-shop.ts, which only opens the shop of the
 * current Baan Ying deployment. A brand whose shop link is not known yet ("") opens the Dianping home page.
 */
export function dianpingShopUrl(shopId: string) {
  if (!shopId) return "https://m.dianping.com/";
  return `https://m.dianping.com/shopinfo/${shopId}?msource=Appshare2021&utm_source=shop_share&issilencelogin=0`;
}

/**
 * Phones only. Unlike the Baan Ying version this never falls back to the web page in the same tab: the guest would
 * lose the page with their post. The page shows a link to the web shop instead.
 */
export function openDianpingApp(shopId: string) {
  window.location.href = shopId ? `dianping://shopinfo?shopUuid=${shopId}` : "dianping://home";
}
