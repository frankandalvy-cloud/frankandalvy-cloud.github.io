// All pairs are readable and linkable without JavaScript. Keep native fragment history.
(() => {
  const gifts = document.getElementById('gift-picks');
  if (!gifts) return;
  const links = gifts.querySelectorAll('.gift-budgets a');
  const pairs = gifts.querySelectorAll('.budget-pair');

  function show(pair) {
    for (const item of pairs) item.hidden = item !== pair;
    for (const link of links) {
      if (link.hash === '#' + pair.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  function sync(initial) {
    const target = document.getElementById(location.hash.slice(1));
    const pair = target?.closest('.budget-pair');
    if (pair) {
      show(pair);
      // Fragment navigation may have skipped a target hidden by an earlier choice.
      target.focus({preventScroll:true});
      (target === pair || target.id === 'putting-mirror' ? gifts : target).scrollIntoView();
    } else if (initial) {
      show(document.getElementById('under-25'));
    }
  }

  gifts.classList.add('is-filtered');
  sync(true);
  window.addEventListener('hashchange', () => sync(false));
})();
