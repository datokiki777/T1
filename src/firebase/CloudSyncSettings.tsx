import { useState } from "react";
import { useAppStore } from "../app/store";
import { manualCloudSave, resolveCloudConflict } from "./cloudSyncController";
import { RestoreSourcePicker } from "./RestoreSourcePicker";
import { DataBackupPanel } from "../features/backup/DataBackupPanel";
import { signInWithEmail, signOutOfCloud } from "./auth";
import { isFirebaseConfigured } from "./config";
import styles from "../features/settings/SettingsPanel.module.css";
import { useBackToClose } from "../shared/hooks/useBackToClose";
import { t, useT } from "../i18n";
import { rich } from "../i18n/rich";
import { FixedLabel } from "../i18n/FixedLabel";

const STATUS_KEYS = {
  idle: "cloud.status.idle",
  syncing: "cloud.status.syncing",
  synced: "cloud.status.synced",
  local: "cloud.status.local",
  error: "cloud.status.error",
} as const;

function statusText(status: string): string {
  return status in STATUS_KEYS ? t(STATUS_KEYS[status as keyof typeof STATUS_KEYS]) : status;
}

function formatSyncTime(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return t("cloud.syncedAt", {
    time: d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
  });
}

function describeAuthError(err: unknown): string {
  const code = err && typeof err === "object" && "code" in err ? String((err as { code: unknown }).code) : "";
  switch (code) {
    case "auth/user-not-found":
      return t("cloud.err.userNotFound");
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return t("cloud.err.wrongPassword");
    case "auth/invalid-email":
      return t("cloud.err.invalidEmail");
    case "auth/user-disabled":
      return t("cloud.err.disabled");
    case "auth/too-many-requests":
      return t("cloud.err.tooMany");
    case "auth/network-request-failed":
      return t("cloud.err.network");
    case "auth/operation-not-allowed":
      return t("cloud.err.notAllowed");
    default:
      return code ? t("cloud.err.failedCode", { code }) : t("cloud.err.failed");
  }
}

function SignInForm() {
  useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !password) {
      setError(t("cloud.enterBoth"));
      return;
    }
    setSigningIn(true);
    setError(null);
    try {
      await signInWithEmail(email, password);
      // onAuthStateChanged (subscribed in startCloudSync) picks this up
      // and triggers the first sync automatically.
    } catch (err) {
      console.error("Sign in failed:", err);
      setError(describeAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <p className={styles.hint}>
        {t("cloud.signInHint")}
      </p>
      <div className={styles.fieldRow}>
        <label className={styles.field}>
          <span>{t("cloud.email")}</span>
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>{t("cloud.password")}</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
      </div>
      {error && (
        <div role="alert" style={{ color: "var(--danger)", fontSize: 13 }}>
          {error}
        </div>
      )}
      <button
        type="submit"
        className={styles.clearBtn}
        style={{ background: "var(--accent)", alignSelf: "flex-start" }}
        disabled={signingIn}
      >
        {signingIn ? t("cloud.signingIn") : t("cloud.signIn")}
      </button>
    </form>
  );
}

export function CloudSyncSettings() {
  useT();
  const cloudUserEmail = useAppStore((s) => s.cloudUserEmail);
  const cloudStatus = useAppStore((s) => s.cloudStatus);
  const cloudError = useAppStore((s) => s.cloudError);
  const cloudConflict = useAppStore((s) => s.cloudConflict);
  const cloudLastSyncedAt = useAppStore((s) => s.cloudLastSyncedAt);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dataPanelOpen, setDataPanelOpen] = useState(false);
  useBackToClose(pickerOpen, () => setPickerOpen(false));
  useBackToClose(dataPanelOpen, () => setDataPanelOpen(false));

  async function handleSave() {
    setBusy(true);
    setMessage(null);
    try {
      await manualCloudSave();
      setMessage(t("cloud.saved"));
    } catch {
      setMessage(t("cloud.saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setMessage(null);
    try {
      await signOutOfCloud();
      // No success message needed — signing out immediately swaps this
      // view back to the sign-in form (cloudUserEmail becomes null via
      // the auth-state listener), which is its own clear confirmation.
    } catch {
      setMessage(t("cloud.signOutFailed"));
      setBusy(false);
    }
  }

  const syncTimeLabel = formatSyncTime(cloudLastSyncedAt);

  if (!isFirebaseConfigured) {
    return (
      <div>
        <p className={styles.hint}>
          ☁️ Cloud sync isn't set up for this app yet. Your data is still safe
          and fully usable — everything is stored on this device. Backup/
          restore via Export/Import JSON below still works as normal.
        </p>
      </div>
    );
  }

  if (cloudConflict) {
    return (
      <div>
        <p className={styles.hint}>
          {rich(t("cloud.conflict"), { b: (c) => <b>{c}</b> })}
        </p>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            className={styles.pillBlue}
            style={{ flex: 1 }}
            onClick={() => resolveCloudConflict("keep-local")}
          >
            <FixedLabel k="cloud.saveCloud" />
          </button>
          <button
            type="button"
            className={styles.pillBlue}
            style={{ flex: 1 }}
            onClick={() => resolveCloudConflict("use-cloud")}
          >
            <FixedLabel k="cloud.restoreCloud" />
          </button>
        </div>
        <button
          type="button"
          className={styles.pillPurple}
          style={{ marginTop: 10, alignSelf: "center" }}
          onClick={() => setDataPanelOpen(true)}
        >
          <FixedLabel k="cloud.dataDetails" />
        </button>
        {dataPanelOpen && <DataBackupPanel onClose={() => setDataPanelOpen(false)} />}
      </div>
    );
  }

  if (!cloudUserEmail) {
    return <SignInForm />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div className={styles.infoGrid}>
        <span>{t("cloud.account")}</span>
        <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          {cloudUserEmail}
          <button
            type="button"
            onClick={handleSignOut}
            disabled={busy}
            style={{
              background: "none",
              border: "none",
              color: "var(--text-muted)",
              textDecoration: "underline",
              cursor: "pointer",
              fontSize: 13,
              padding: 0,
            }}
          >
            <FixedLabel k="cloud.signOut" />
          </button>
        </span>
        <span>{t("cloud.status")}</span>
        <span>{statusText(cloudStatus)}</span>
        {cloudStatus === "error" && cloudError && (
          <>
            <span>{t("cloud.details")}</span>
            <span>{cloudError}</span>
          </>
        )}
      </div>
      {syncTimeLabel && (
        <div style={{ fontSize: 13, color: "var(--success)" }}>{syncTimeLabel}</div>
      )}
      <div style={{ display: "flex", gap: 10 }}>
        <button
          type="button"
          className={styles.pillBlue}
          style={{ flex: 1 }}
          onClick={handleSave}
          disabled={busy}
        >
          <FixedLabel k="cloud.saveNow" />
        </button>
        <button
          type="button"
          className={styles.pillBlue}
          style={{ flex: 1 }}
          onClick={() => setPickerOpen(true)}
          disabled={busy}
        >
          <FixedLabel k="cloud.loadFrom" />
        </button>
      </div>
      {message && <div style={{ fontSize: 13, color: "var(--text-muted)" }}>{message}</div>}
      {pickerOpen && <RestoreSourcePicker onClose={() => setPickerOpen(false)} />}

      <button
        type="button"
        className={styles.pillPurple}
        style={{ marginTop: 6, alignSelf: "center" }}
        onClick={() => setDataPanelOpen(true)}
      >
        <FixedLabel k="cloud.dataDetails" />
      </button>
      {dataPanelOpen && <DataBackupPanel onClose={() => setDataPanelOpen(false)} />}
    </div>
  );
}
