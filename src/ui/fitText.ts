/** Makes a text field as tall as its text. A field that is not displayed measures 0, so a dialog calls this again once it is open. */
export function fitText(el: HTMLTextAreaElement) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}
