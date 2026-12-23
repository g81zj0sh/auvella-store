/*
 * v266: products that came with the page (the Bodysuits page, an article's cards)
 * are asked for again once it's drawn. When the tab is shown again, or back
 * online, that is repeated only if no answer has come yet, or Ship to changed
 * since. Otherwise the prices on screen stay: they are this tab's Ship to, and
 * another tab may have changed it by then.
 */
export function stillToAsk(query: {
  state: { dataUpdatedAt: number; isInvalidated: boolean };
}): boolean {
  return query.state.dataUpdatedAt === 0 || query.state.isInvalidated;
}
