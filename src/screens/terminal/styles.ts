/**
 * HQ's policy is `style-src 'self'`, which refuses the `<style>` elements xterm writes its colours and cell sizes
 * into. A constructed sheet built from the same text is allowed, so the policy stays as it is.
 */
export const adoptStyles = (host: HTMLElement): (() => void) => {
  const sheet = new CSSStyleSheet();
  const copy = (): void => {
    sheet.replaceSync([...host.querySelectorAll('style')].map((style) => style.textContent ?? '').join('\n'));
  };
  // Only a change to a `<style>` counts: the rows redraw on every byte of output.
  const isStyle = (node: Node): boolean => node.nodeName === 'STYLE';
  const observer = new MutationObserver((changes) => {
    if (changes.some((change) => isStyle(change.target) || [...change.addedNodes].some(isStyle))) copy();
  });
  observer.observe(host, { subtree: true, childList: true });
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  copy();
  return () => {
    observer.disconnect();
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((other) => other !== sheet);
  };
};
