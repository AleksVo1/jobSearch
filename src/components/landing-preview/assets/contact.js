(() => {
  const form = document.querySelector(".preview-form");
  if (!form) return;
  const language = document.documentElement.lang === "uk" ? 0 : 1;
  const status = form.querySelector(".form-state");
  const fields = [...form.querySelectorAll("input, select, textarea")];
  const count = form.querySelector(".count");

  function validate(field) {
    const value = field.value.trim();
    switch (field.id) {
      case "formdraft-name":
        if (value.length > 80) return ["Введіть не більше 80 символів.", "Use 80 characters or fewer."];
        break;
      case "formdraft-mail":
        if (!value) return ["Вкажіть email для відповіді.", "Enter a reply email address."];
        if (field.validity.typeMismatch || value.length > 160) {
          return ["Введіть дійсну адресу email, наприклад test@example.com.", "Enter a valid email address, such as test@example.com."];
        }
        break;
      case "formdraft-topic":
        if (!value) return ["Виберіть тему звернення.", "Choose a topic."];
        break;
      case "formdraft-message":
        if (!value) return ["Введіть повідомлення.", "Enter a message."];
        if (value.length < 10) return ["Введіть щонайменше 10 символів.", "Enter at least 10 characters."];
        if (value.length > 1200) return ["Скоротіть повідомлення до 1200 символів.", "Keep your message to 1,200 characters."];
        break;
    }
    return null;
  }

  function error(field, issue) {
    const label = document.getElementById(field.id + "-err");
    if (issue) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
    label.textContent = issue ? issue[language] : "";
    label.hidden = !issue;
  }

  function clearStatus() {
    status.textContent = "";
    status.hidden = true;
  }
  form.addEventListener("reset", () => {
    for (const field of fields) error(field, null);
    count.textContent = "0 / 1200";
    clearStatus();
  });
  form.addEventListener("input", ({ target }) => {
    clearStatus();
    if (target.hasAttribute("aria-invalid")) error(target, validate(target));
    if (target.tagName === "TEXTAREA") count.textContent = target.value.length + " / 1200";
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    let first = null;
    for (const field of fields) {
      const issue = validate(field);
      error(field, issue);
      if (issue && !first) first = field;
    }
    if (first) {
      first.focus();
      return;
    }
    // No network, browser storage, payload construction or echoing input.
    form.reset();
    status.textContent = ["Це макет. Нічого не надіслано.", "Preview only — nothing was sent."][language];
    status.hidden = false;
    status.focus();
  });
  window.addEventListener("pagehide", () => form.reset());
  form.querySelector("fieldset").disabled = false;
})();
