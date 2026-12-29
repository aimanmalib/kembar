// The line between original and rebuild, and the view of what differs.
for (const pair of document.querySelectorAll('.pair')) {
  const line = pair.querySelector('input');
  const button = pair.nextElementSibling.querySelector('button');
  const hint = pair.nextElementSibling.nextElementSibling;
  const place = () => pair.style.setProperty('--part', String(line.value / 100));
  line.addEventListener('input', place);
  place(); // A reload can bring back the last place of the line.
  button.addEventListener('click', () => {
    const on = pair.classList.toggle('differs');
    button.setAttribute('aria-pressed', String(on));
    hint.hidden = !on;
  });
}
