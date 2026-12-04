// Small behaviors shared by every page. No framework, no build step.
{
  // Border under the nav once the page scrolls.
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Copy buttons: <button data-copy="#id"> copies that element's text.
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-copy]');
    if (!button) return;
    const source = document.querySelector(button.dataset.copy);
    try {
      await navigator.clipboard.writeText(source.textContent.trim());
      const label = button.textContent;
      button.textContent = 'Copied';
      setTimeout(() => { button.textContent = label; }, 1500);
    } catch {
      button.textContent = 'Select and copy';
    }
  });

  // Waitlist dialog, opened by any [data-waitlist] link.
  const dialog = document.getElementById('waitlist');
  const form = document.getElementById('waitlist-form');
  const msg = document.getElementById('waitlist-msg');
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-waitlist]')) return;
    event.preventDefault();
    msg.textContent = '';
    dialog.showModal();
  });
  document.getElementById('waitlist-close').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    msg.textContent = 'Saving…';
    try {
      const response = await fetch('/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error();
      msg.textContent = "You're on the list. We'll email you your key.";
      form.reset();
    } catch {
      msg.textContent = "That didn't work. Check the email address and try again.";
    }
  });
}
