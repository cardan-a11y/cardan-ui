/**
 * The text of a `role="status"` element: `say()` puts a text in it, after
 * `delay`, and takes it out again after 3 seconds, so it does not stay in
 * the page to be found later, and the same text said twice is read twice.
 * ComboBox and MarkdownEditor use it.
 */
export function useStatusMessage() {
  const status = ref('');
  let statusTimer: ReturnType<typeof setTimeout> | undefined;

  function show(text: string) {
    status.value = text;
    statusTimer = setTimeout(() => (status.value = ''), 3000);
  }

  function say(statusText: () => string, delay = 0) {
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      const text = statusText();
      if (!text || status.value !== text) return show(text);
      // The same text again: emptied first, so it changes and is read
      status.value = '';
      statusTimer = setTimeout(() => show(text));
    }, delay);
  }

  onBeforeUnmount(() => clearTimeout(statusTimer));

  return { status, say };
}
