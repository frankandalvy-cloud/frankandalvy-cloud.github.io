// Without JavaScript, every practice pick and its purchase link stays in the document.
(() => {
  const guide = document.getElementById('practice');
  if (!guide) return;
  const filters = guide.querySelector('.practice-filter');
  const products = guide.querySelectorAll('[data-practice]');
  const status = guide.querySelector('[role="status"]');

  for (const button of filters.children) {
    button.addEventListener('click', () => {
      const focus = button.dataset.focus;
      for (const option of filters.children) option.setAttribute('aria-pressed', option === button);
      let count = 0;
      for (const product of products) {
        product.hidden = focus !== 'all' && focus !== product.dataset.practice;
        if (!product.hidden) count++;
      }
      status.textContent = count + (count === 1 ? ' pick' : ' picks');
    });
  }
  filters.hidden = false;
})();
