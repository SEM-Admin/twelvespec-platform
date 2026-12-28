// No network request, analytics, persistence, or automatic email transmission.
(function () {
  const form = document.getElementById('cl-quote-form');
  const prepare = document.getElementById('cl-prepare-quote');
  const review = document.getElementById('cl-quote-review');
  if (!form || !prepare || !review) return;
  const open = document.getElementById('cl-open-draft');
  const draft = document.getElementById('cl-draft-body');
  const category = form.elements.namedItem('category');
  prepare.disabled = false;
  document.querySelectorAll('[data-quote-category]').forEach(link => link.addEventListener('click', () => {
    category.value = link.dataset.quoteCategory;
  }));
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const get = key => String(data.get(key) || '').trim();
    const body = ['Hello TwelveSpec,', '', 'I would like to request a quote for the following project:', '', 'Name: ' + get('name'), 'Company: ' + (get('company') || 'Not provided'), 'Email: ' + get('email'), 'Category: ' + get('category'), 'Estimated quantity: ' + (get('quantity') || 'Not specified'), 'Needed by: ' + (get('deadline') || 'Not specified'), '', 'Project details:', get('details')].join('\n');
    draft.value = body;
    open.href = 'mailto:' + form.dataset.email + '?subject=' + encodeURIComponent(form.dataset.subject) + '&body=' + encodeURIComponent(body);
    form.hidden = true;
    review.hidden = false;
    review.focus();
  });
  document.getElementById('cl-edit-quote').addEventListener('click', () => {
    review.hidden = true;
    form.hidden = false;
    form.elements.namedItem('name').focus();
  });
})();
