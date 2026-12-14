import { copy, type Locale } from "./routes";

// This is not a contact endpoint. No action, successful controls, or network
// fallback: HTML alone cannot submit these fields, even before JS runs.
export function ContactPreview({ locale }: { locale: Locale }) {
  const { form } = copy[locale];
  return (
    <section className="contact-form-section" id="contact-form">
      <h2 tabIndex={-1}>{form.heading}</h2>
      <p className="form-intro">{form.intro}</p>
      <form className="preview-form" autoComplete="off" noValidate method="dialog" aria-describedby="formdraft-note">
        <fieldset disabled>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="formdraft-name">{form.name}</label>
              <input id="formdraft-name" type="text" maxLength={80} autoComplete="off" aria-describedby="formdraft-name-err" />
              <p className="field-error" id="formdraft-name-err" hidden />
            </div>
            <div className="field">
              <label htmlFor="formdraft-mail">{form.mail}</label>
              <input id="formdraft-mail" type="email" required maxLength={160} inputMode="email"
                autoCapitalize="none" spellCheck={false} autoComplete="off" aria-describedby="formdraft-mail-help formdraft-mail-err" />
              <p className="field-help" id="formdraft-mail-help">{form.mailHelp}</p>
              <p className="field-error" id="formdraft-mail-err" hidden />
            </div>
            <div className="field field-wide">
              <label htmlFor="formdraft-topic">{form.topic}</label>
              <select id="formdraft-topic" required aria-describedby="formdraft-topic-err">
                {form.topics.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
              <p className="field-error" id="formdraft-topic-err" hidden />
            </div>
            <div className="field field-wide">
              <label htmlFor="formdraft-message">{form.message}</label>
              <textarea id="formdraft-message" required minLength={10} maxLength={1200} rows={5}
                autoComplete="off" spellCheck={false} aria-describedby="formdraft-message-help formdraft-message-err" />
              <div className="form-hints">
                <p className="field-help" id="formdraft-message-help">{form.messageHelp}</p>
                <span aria-hidden="true" className="count">0 / 1200</span>
              </div>
              <p className="field-error" id="formdraft-message-err" hidden />
            </div>
          </div>
          <p className="form-note" id="formdraft-note">{form.privacy}</p>
          <div className="form-actions">
            <button type="submit" className="btn">{form.send}</button>
            <button type="reset" className="reset-btn">{form.clear}</button>
          </div>
          <p className="form-state" role="status" aria-live="polite" tabIndex={-1} hidden />
        </fieldset>
        <noscript><p className="field-help">{form.unavailable}</p></noscript>
      </form>
    </section>
  );
}
