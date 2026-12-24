/**
 * Dianping shop page, the same link the Dianping app shares.
 * lib/publish/dianping-shop.ts is not used: it only opens the shop of the current Baan Ying deployment.
 */
export function dianpingShopUrl(shopId: string) {
  return `https://m.dianping.com/shopinfo/${shopId}?msource=Appshare2021&utm_source=shop_share&issilencelogin=0`;
}
