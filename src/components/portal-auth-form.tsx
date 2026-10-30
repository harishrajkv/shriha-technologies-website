"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";

type AuthMode = "login" | "register" | "forgot" | "reset";

type PortalAuthFormProps = {
  mode: AuthMode;
  role?: "client" | "freelancer";
  token?: string;
  disabledReason?: string;
};

function isTwoFactorRedirect(data: unknown): boolean {
  return typeof data === "object" && data !== null &&
    "twoFactorRedirect" in data && data.twoFactorRedirect === true;
}

const titles: Record<AuthMode, string> = {
  login: "Welcome back.",
  register: "Create your account.",
  forgot: "Reset your password.",
  reset: "Choose a new password.",
};

export default function PortalAuthForm({
  mode,
  role = "client",
  token,
  disabledReason,
}: PortalAuthFormProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");

    try {
      if (mode === "register") {
        const result = await authClient.signUp.email({
          name: String(data.get("name") ?? ""),
          email,
          password,
          role,
          organizationName: String(data.get("organizationName") ?? "") || undefined,
          callbackURL: `${window.location.origin}/portal`,
        });
        if (result.error) {
          setMessage("Registration could not be completed. Check your details or try again later.");
          return;
        }
        setMessage(
          role === "freelancer"
            ? "Registration was accepted. Verify your email before signing in; freelancer access also requires administrator approval. If the message does not arrive, check spam or contact support@shrihatechnologies.com."
            : "Registration was accepted. Verify your email before signing in. If the message does not arrive, check spam or contact support@shrihatechnologies.com.",
        );
        return;
      }

      if (mode === "login") {
        const result = await authClient.signIn.email({
          email,
          password,
          callbackURL: "/portal",
        });
        if (result.error) {
          setMessage("Sign-in was unsuccessful. Check your details and email verification.");
          return;
        }
        if (isTwoFactorRedirect(result.data)) {
          return;
        }
        if (result.data?.user.role === "admin" && !result.data.user.twoFactorEnabled) {
          router.replace("/portal/two-factor");
          return;
        }
        router.push("/portal");
        return;
      }

      if (mode === "forgot") {
        const result = await authClient.requestPasswordReset({
          email,
          redirectTo: `${window.location.origin}/portal/reset-password`,
        });
        if (result.error) {
          setMessage("The reset request could not be completed. Try again later.");
          return;
        }
        setMessage("If an account exists for that address, check your inbox and spam folder for a reset link. If no message arrives, contact support@shrihatechnologies.com.");
        return;
      }

      const newPassword = String(data.get("newPassword") ?? "");
      const result = await authClient.resetPassword({
        newPassword,
        token: token ?? "",
      });
      if (result.error) {
        setMessage("The reset link may have expired. Request a new password reset.");
        return;
      }
      setMessage("Password updated. You can now sign in.");
    } catch {
      setMessage("The request could not be completed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resendVerification() {
    const form = document.getElementById("portal-auth-form");
    if (!(form instanceof HTMLFormElement)) {
      setMessage("Enter your email address first.");
      return;
    }

    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    if (!email) {
      setMessage("Enter your email address first.");
      return;
    }

    setBusy(true);
    try {
      const result = await authClient.sendVerificationEmail({
        email,
        callbackURL: `${window.location.origin}/portal`,
      });
      setMessage(
        result.error
          ? "A verification email could not be sent. Try again later."
          : "If the address needs verification, a new link was accepted for delivery. Check spam too; if no message arrives, contact support@shrihatechnologies.com.",
      );
    } catch {
      setMessage("A verification email could not be sent. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portal-auth-card">
      <p className="eyebrow">Shriha Technologies portal</p>
      <h1>{titles[mode]}</h1>
      <p className="portal-auth-intro">
        {mode === "register"
          ? role === "freelancer"
            ? "Create a freelancer account. Access begins after email verification and administrator approval."
            : "Create a client account to request quotations and follow your projects."
          : mode === "login"
            ? "Sign in to continue to your secure workspace."
            : "We’ll guide you through the next step by email."}
      </p>
      <form className="portal-auth-form" id="portal-auth-form" onSubmit={submit}>
        {mode === "register" && (
          <>
            <label>
              Full name
              <input autoComplete="name" maxLength={100} minLength={2} name="name" required />
            </label>
            {role === "client" && (
              <label>
                Organisation
                <input autoComplete="organization" maxLength={160} name="organizationName" />
              </label>
            )}
          </>
        )}
        {mode !== "reset" && (
          <label>
            Email address
            <input autoComplete="email" name="email" required type="email" />
          </label>
        )}
        {mode === "login" && (
          <label>
            Password
            <input autoComplete="current-password" name="password" required type="password" />
          </label>
        )}
        {mode === "register" && (
          <label>
            Password <span className="portal-field-hint">(at least 12 characters)</span>
            <input autoComplete="new-password" minLength={12} name="password" required type="password" />
          </label>
        )}
        {mode === "reset" && (
          <label>
            New password <span className="portal-field-hint">(at least 12 characters)</span>
            <input autoComplete="new-password" minLength={12} name="newPassword" required type="password" />
          </label>
        )}
        <button className="button button-primary portal-auth-submit" disabled={busy || Boolean(disabledReason)} type="submit">
          {busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Update password"}
          {!busy && <span aria-hidden="true">↗</span>}
        </button>
        {disabledReason && <p className="portal-form-message">{disabledReason}</p>}
        {mode === "login" && (
          <button className="portal-inline-action" disabled={busy || Boolean(disabledReason)} onClick={resendVerification} type="button">
            Resend verification email
          </button>
        )}
        {message && <p aria-live="polite" className="portal-form-message" role="status">{message}</p>}
      </form>
      <div className="portal-auth-links">
        {mode === "login" && (
          <>
            <Link href="/portal/forgot-password">Forgot password?</Link>
            <span>New here?</span>
            <Link href="/portal/register">Create a client account</Link>
            <Link href="/portal/register/freelancer">Freelancer registration</Link>
            <Link href="/portal/admin/login">Administrator sign-in</Link>
          </>
        )}
        {mode === "register" && (
          <>
            <span>Already registered?</span>
            <Link href="/portal/login">Sign in</Link>
            <Link href={role === "client" ? "/portal/register/freelancer" : "/portal/register"}>Register as {role === "client" ? "a freelancer" : "a client"}</Link>
          </>
        )}
        {(mode === "forgot" || mode === "reset") && (
          <Link href="/portal/login">Return to sign in</Link>
        )}
      </div>
    </div>
  );
}
