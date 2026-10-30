"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";

type AdminTwoFactorFormProps = {
  mode: "setup" | "challenge";
};

type TotpSetup = {
  totpURI: string;
  backupCodes: string[];
};

export default function AdminTwoFactorForm({ mode }: AdminTwoFactorFormProps) {
  const router = useRouter();
  const [setup, setSetup] = useState<TotpSetup | null>(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [factor, setFactor] = useState<"totp" | "backup">("totp");
  const [backupCodesSaved, setBackupCodesSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      if (mode === "setup" && !setup) {
        const result = await authClient.twoFactor.enable({
          password,
          method: "totp",
        });
        if (
          result.error ||
          result.data?.method !== "totp" ||
          !result.data.totpURI ||
          result.data.backupCodes.length === 0
        ) {
          setMessage("Authenticator setup could not be started. Check your password and try again.");
          return;
        }

        setSetup({
          totpURI: result.data.totpURI,
          backupCodes: result.data.backupCodes,
        });
        setPassword("");
        return;
      }

      if (mode === "setup" && !backupCodesSaved) {
        setMessage("Save your recovery codes before verifying the authenticator.");
        return;
      }

      const result =
        mode === "challenge" && factor === "backup"
          ? await authClient.twoFactor.verifyBackupCode({ code: code.trim() })
          : await authClient.twoFactor.verifyTotp({ code: code.trim() });

      if (result.error) {
        setMessage(
          mode === "setup"
            ? "The authenticator code was not accepted. Check the code and try again."
            : "Verification failed. Check the code or use another recovery code.",
        );
        return;
      }

      router.replace("/portal");
      router.refresh();
    } catch {
      setMessage("The verification request could not be completed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portal-auth-card">
      <p className="eyebrow">Shriha Technologies portal</p>
      <h1>{mode === "setup" ? "Secure your administrator account." : "Verify your sign-in."}</h1>
      <p className="portal-auth-intro">
        {mode === "setup"
          ? "Administrator access requires an authenticator app and saved recovery codes."
          : "Enter an authenticator code or a single-use recovery code to continue."}
      </p>

      {mode === "challenge" && (
        <div
          aria-label="Verification method"
          className="portal-auth-links"
          role="group"
        >
          <button
            aria-pressed={factor === "totp"}
            className="portal-inline-action"
            onClick={() => {
              setFactor("totp");
              setCode("");
              setMessage("");
            }}
            type="button"
          >
            Authenticator code
          </button>
          <button
            aria-pressed={factor === "backup"}
            className="portal-inline-action"
            onClick={() => {
              setFactor("backup");
              setCode("");
              setMessage("");
            }}
            type="button"
          >
            Recovery code
          </button>
        </div>
      )}

      <form className="portal-auth-form" onSubmit={submit}>
        {mode === "setup" && !setup && (
          <label>
            Current password
            <input
              autoComplete="current-password"
              onChange={(event) => setPassword(event.currentTarget.value)}
              required
              type="password"
              value={password}
            />
          </label>
        )}

        {setup && (
          <section aria-label="Authenticator setup" className="portal-two-factor-setup">
            <p>
              Add this authenticator setup URI to your authenticator app. Keep it
              private.
            </p>
            <p><code className="portal-two-factor-setup-uri">{setup.totpURI}</code></p>
            <h2>Save your recovery codes</h2>
            <p>Each code can be used once. Store them somewhere secure.</p>
            <ul className="portal-two-factor-recovery-list">
              {setup.backupCodes.map((backupCode) => (
                <li key={backupCode}><code>{backupCode}</code></li>
              ))}
            </ul>
            <label className="portal-two-factor-acknowledgement">
              <input
                checked={backupCodesSaved}
                onChange={(event) => setBackupCodesSaved(event.currentTarget.checked)}
                type="checkbox"
              />
              I have saved these recovery codes securely.
            </label>
          </section>
        )}

        {(mode === "challenge" || setup) && (
          <label>
            {mode === "setup"
              ? "Authenticator code"
              : factor === "totp"
                ? "Authenticator code"
                : "Recovery code"}
            <input
              autoComplete={factor === "totp" ? "one-time-code" : "off"}
              inputMode={factor === "totp" ? "numeric" : "text"}
              maxLength={factor === "totp" ? 6 : 64}
              onChange={(event) => setCode(event.currentTarget.value)}
              required
              value={code}
            />
          </label>
        )}

        <button className="button button-primary portal-auth-submit" disabled={busy} type="submit">
          {busy
            ? "Please wait…"
            : mode === "setup" && !setup
              ? "Start authenticator setup"
              : mode === "setup"
                ? "Verify and enable MFA"
                : "Verify and continue"}
          {!busy && <span aria-hidden="true">↗</span>}
        </button>
        {message && <p aria-live="polite" className="portal-form-message" role="status">{message}</p>}
      </form>

      <div className="portal-auth-links">
        <Link href="/portal/login">Return to sign in</Link>
      </div>
    </div>
  );
}
