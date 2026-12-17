type Point = { clientX: number; clientY: number };

export function canStartRefresh(page: Pick<Element, 'scrollHeight' | 'scrollTop' | 'clientHeight'>) {
  // Starting a regular scroll higher in the list must not refresh at the end.
  return page.scrollHeight - page.scrollTop - page.clientHeight <= 3;
}

export function isRefreshSwipe(start: Point, end: Point) {
  const distance = start.clientY - end.clientY;
  return distance >= 72 && distance > Math.abs(start.clientX - end.clientX) * 1.5;
}
