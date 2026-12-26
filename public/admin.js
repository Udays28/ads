// Editor helpers. Saving works without any of this.
const form = document.querySelector('form[data-guard]');
if (form) {
  const body = document.querySelector('#body');
  const words = document.querySelector('#words');
  const preview = document.querySelector('#preview');
  let dirty = false;

  const count = () => {
    const n = (body.value.match(/[\p{L}\p{M}\p{N}’'-]+/gu) || []).length;
    words.textContent = `${n} / ${words.dataset.min} words`;
    words.classList.toggle('ok', n >= Number(words.dataset.min));
  };
  count();

  for (const input of form.querySelectorAll('[data-count]')) {
    const note = document.createElement('small');
    note.className = 'counter';
    input.after(note);
    const update = () => { note.textContent = `${input.value.length} / ${input.dataset.count}`; };
    input.addEventListener('input', update);
    update();
  }

  form.addEventListener('input', () => { dirty = true; count(); });

  form.addEventListener('click', (event) => {
    const tool = event.target.closest('[data-before]');
    if (tool) {
      const { before, after } = tool.dataset;
      const { selectionStart: start, selectionEnd: end } = body;
      body.setRangeText(before + body.value.slice(start, end) + after, start, end, 'end');
      body.focus();
      dirty = true;
      count();
    }
    const risky = event.target.closest('[data-confirm]');
    if (risky && !confirm(risky.dataset.confirm)) event.preventDefault();
  });

  form.upload.addEventListener('change', () => {
    const [file] = form.upload.files;
    if (!file) return;
    preview.src = URL.createObjectURL(file);
    preview.hidden = false;
  });

  form.addEventListener('submit', () => { dirty = false; });
  addEventListener('beforeunload', (event) => { if (dirty) event.preventDefault(); });
}
