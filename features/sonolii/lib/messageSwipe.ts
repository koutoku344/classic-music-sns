type Point = { clientX: number; clientY: number };

export function canStartRefresh(page: Pick<Element, 'scrollTop'>) {
  // A swipe that only scrolls back to the top must not trigger a reload.
  return page.scrollTop <= 1;
}

export function isRefreshSwipe(start: Point, end: Point) {
  const distance = end.clientY - start.clientY;
  return distance >= 80 && distance > Math.abs(start.clientX - end.clientX) * 1.5;
}
