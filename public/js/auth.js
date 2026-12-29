const register = page === 'register';
const next = params.get('next') || '/';
const target = /^\/(?:(?:product|checkout|cart|orders|index)\.html(?:\?id=\d+)?)?$/.test(next)
  ? next
  : '/';
init(() => {
  if (user) {
    location.replace(target);
    return;
  }
  const title = register ? 'Create your account' : 'Welcome back';
  main.innerHTML = `<section class="panel account-box stack">
 <span class="kicker">PAPER TRAIL / ACCOUNT</span><h1>${title}</h1>
 <form class="stack">
 ${register ? '<label>Full name<input name="name" autocomplete="name" minlength="2" maxlength="64" required></label>' : ''}
 <label>Email<input name="email" type="email" autocomplete="email" maxlength="254" required></label>
 <label>Password<input name="password" type="password" autocomplete="${register ? 'new' : 'current'}-password" minlength="8" maxlength="72" required placeholder="At least 8 characters"></label>
 <button class="primary">${register ? 'Register' : 'Log in'} ${icon('arrow-right')}</button>
 </form>
 <a class="btn" href="/${register ? 'login' : 'register'}.html?next=${encodeURIComponent(target)}">${register ? 'Already registered? Log in' : 'New here? Create an account'}</a>
 </section>`;
  $('form').onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    run(e.submitter, async () => {
      await api('auth/' + page, 'POST', data);
      location.replace(target);
    });
  };
});
