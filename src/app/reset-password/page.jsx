'use client';

/**
 * Set a new password.
 *
 * The "Forgot password?" email sends people here (see resetPassword in
 * src/lib/supabase.js). Until this page existed, that link opened "page not found."
 *
 * The link carries a one-time sign-in in the address. The Supabase client reads it
 * on load and signs the person in to the account the email was sent to. This page
 * only shows the form when that link is present, and it names the account, so
 * nobody changes the password of a different account that happens to be signed in.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { C } from "../constants/colors";
import { supabase, updatePassword } from "../../lib/supabase";

const box = {
  width: "100%", maxWidth: 440, background: "#fff", borderRadius: 16,
  boxShadow: "0 10px 30px rgba(0,0,0,0.08)", padding: 40, boxSizing: "border-box",
};
const labelStyle = { display: "block", fontSize: 14, fontWeight: 500, color: "#374151", marginBottom: 6 };
const errorStyle = { padding: "12px 16px", borderRadius: 8, background: "#FEE2E2", color: "#DC2626", fontSize: 14, marginBottom: 20 };

// Read the link once, when this file first loads. The Supabase client clears it
// from the address while it signs in, so reading it later can miss it.
function linkInAddress() {
  if (typeof window === "undefined") return { hasLink: false, linkError: false, token: null };
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const query = new URLSearchParams(window.location.search);
  const linkError = !!(hash.get("error") || hash.get("error_code") || query.get("error"));
  const token = hash.get("access_token");
  const hasLink = !!token;
  return { hasLink, linkError, token };
}
const LINK = linkInAddress();

export default function ResetPasswordPage() {
  const router = useRouter();
  // checking, ready, expired, saved
  const [stage, setStage] = useState("checking");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [focused, setFocused] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const { hasLink, linkError, token } = LINK;
    if (linkError || !hasLink) {
      setStage("expired");
      return;
    }

    // Only accept the session the link itself created. If the link failed, the
    // client keeps whatever account was already signed in, and that one must
    // never get its password changed here.
    let done = false;
    const ready = (session) => {
      if (done || !session?.user) return;
      if (token && session.access_token !== token) return;
      done = true;
      setEmail(session.user.email || "");
      setStage("ready");
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") ready(session);
    });
    // getSession waits for the client to finish reading the link.
    supabase.auth.getSession().then(({ data }) => ready(data?.session));
    const timer = setTimeout(() => { if (!done) setStage("expired"); }, 8000);

    return () => { subscription.unsubscribe(); clearTimeout(timer); };
  }, []);

  const inputStyle = (field) => ({
    width: "100%", height: 48, padding: "0 16px", borderRadius: 8, fontSize: 16,
    border: `1px solid ${focused === field ? C.blue : "#D1D5DB"}`,
    boxShadow: focused === field ? "0 0 0 3px rgba(41,182,246,0.1)" : "none",
    outline: "none", boxSizing: "border-box", background: "#fff", color: C.text,
  });

  const save = async (e) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("Your password needs at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setSaving(true);
    try {
      await updatePassword(password);
      setStage("saved");
      setTimeout(() => router.replace("/app"), 1500);
    } catch (err) {
      setError(err.message || "Your password didn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const button = (disabled) => ({
    width: "100%", padding: "14px 24px", borderRadius: 8, border: "none",
    background: disabled ? "#9CA3AF" : C.blue, color: "#fff", fontSize: 16, fontWeight: 600,
    cursor: disabled ? "default" : "pointer",
  });

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "linear-gradient(160deg, #E3F7FF 0%, #F0FAF0 100%)" }}>
      <div style={box}>
        <div style={{ fontSize: 13, fontWeight: 800, color: C.text, letterSpacing: "0.5px", marginBottom: 24 }}>LOVE WHERE YOU LEAD</div>

        {stage === "checking" && (
          <div style={{ fontSize: 15, color: C.muted }}>Checking your link...</div>
        )}

        {stage === "ready" && (
          <>
            <div style={{ fontSize: 26, fontWeight: 700, color: C.text, marginBottom: 8 }}>Set a new password</div>
            <div style={{ fontSize: 15, color: C.muted, marginBottom: 28 }}>
              For <span style={{ fontWeight: 600, color: C.text }}>{email}</span>
            </div>
            {error && <div style={errorStyle}>{error}</div>}
            <form onSubmit={save} aria-label="Set a new password">
              <div style={{ marginBottom: 20 }}>
                <label style={labelStyle} htmlFor="new-password">New password</label>
                <input id="new-password" type="password" value={password} onChange={e => setPassword(e.target.value)}
                  onFocus={() => setFocused("p1")} onBlur={() => setFocused(null)}
                  style={inputStyle("p1")} autoComplete="new-password" required />
              </div>
              <div style={{ marginBottom: 28 }}>
                <label style={labelStyle} htmlFor="confirm-password">Type it again</label>
                <input id="confirm-password" type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
                  onFocus={() => setFocused("p2")} onBlur={() => setFocused(null)}
                  style={inputStyle("p2")} autoComplete="new-password" required />
              </div>
              <button type="submit" disabled={saving} style={button(saving)}>
                {saving ? "Saving..." : "Save my new password"}
              </button>
            </form>
          </>
        )}

        {stage === "saved" && (
          <>
            <div style={{ fontSize: 26, fontWeight: 700, color: C.text, marginBottom: 8 }}>Your password is saved</div>
            <div style={{ fontSize: 15, color: C.muted }}>Taking you to the app...</div>
          </>
        )}

        {stage === "expired" && (
          <>
            <div style={{ fontSize: 26, fontWeight: 700, color: C.text, marginBottom: 8 }}>This link doesn&apos;t work anymore</div>
            <div style={{ fontSize: 15, color: C.muted, marginBottom: 28, lineHeight: 1.5 }}>
              Each reset link works once. Go back to sign in, choose Forgot password?, and use the newest email.
            </div>
            <button type="button" onClick={() => router.replace("/app")} style={button(false)}>Back to sign in</button>
          </>
        )}
      </div>
    </div>
  );
}
