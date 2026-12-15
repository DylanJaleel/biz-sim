"use client";

import { useActionState } from "react";
import { requestMagicLink, type LoginState } from "./actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    requestMagicLink,
    {},
  );

  return (
    <form action={formAction} className="auth__form">
      <label htmlFor="email" className="auth__label">
        E-Mail-Adresse
      </label>
      <input
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        placeholder="du@beispiel.de"
        aria-invalid={state.error ? true : undefined}
        aria-describedby={state.error ? "email-error" : undefined}
        className="auth__input"
      />
      {state.error && (
        <p id="email-error" role="alert" className="auth__error">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="btn btn--primary auth__btn"
      >
        {pending ? "Wird gesendet…" : "Login-Link senden"}
      </button>
    </form>
  );
}
