/**
 * Changes what an element says, in the text that is already there. For words
 * that change often: new text put in place of the old (textContent) has Chrome
 * look through the whole page again for its :has() rules.
 */
export function reword(el: HTMLElement, words: string) {
  const text = el.firstChild;
  if (!(text instanceof Text) || text.nextSibling) el.textContent = words;
  else if (text.data !== words) text.data = words;
}
