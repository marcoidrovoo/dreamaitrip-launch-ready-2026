(() => {
  const ready = () => {
    const form = document.getElementById('trip-request-form');
    const message = document.getElementById('form-message');
    const submit = document.getElementById('form-submit-button');

    if (!form || !message || !submit) return;

    const setMessage = (kind, text) => {
      message.className = `form-message ${kind}`;
      message.textContent = text;
    };

    const params = new URLSearchParams(window.location.search);
    if (params.get('submitted') === '1') {
      setMessage('success', 'Request sent. Our team will reach out within one business day.');
      params.delete('submitted');
      const nextQuery = params.toString();
      const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }

    form.addEventListener('submit', (event) => {
      if (!form.checkValidity()) {
        event.preventDefault();
        form.reportValidity();
        setMessage('error', 'Please complete the required fields before submitting.');
        return;
      }

      submit.disabled = true;
      submit.setAttribute('aria-disabled', 'true');
      submit.textContent = 'Sending...';
      setMessage('pending', 'Submitting your request...');
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ready);
  } else {
    ready();
  }
})();
