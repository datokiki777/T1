import { useEffect, useState } from "react";
import { listRestoreSources, restoreFromSource } from "./cloudSyncController";
import type { HistoryEntry } from "./cloudBackend";
import { confirmDialog } from "../shared/modal/modalStore";
import modalStyles from "../shared/modal/ModalHost.module.css";
import { t, useT } from "../i18n";
import { FixedLabel } from "../i18n/FixedLabel";

function formatEntryLabel(entry: HistoryEntry, index: number): string {
  if (entry.id === "latest") {
    const d = new Date(entry.savedAt);
    return t("restore.latest", { n: 1, date: Number.isNaN(d.getTime()) ? entry.savedAt : d.toLocaleDateString() });
  }
  return t("restore.history", { n: index + 1, date: entry.id.split("-").reverse().join("/") });
}

export function RestoreSourcePicker({ onClose }: { onClose: () => void }) {
  useT();
  const [sources, setSources] = useState<HistoryEntry[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    listRestoreSources()
      .then(setSources)
      .catch((err) => {
        console.error("Failed to list restore sources:", err);
        setError(t("restore.loadFailed"));
        setSources([]);
      });
  }, []);

  async function handleRestore() {
    if (!selected) return;
    if (
      !(await confirmDialog(
        t("restore.confirm"),
        { danger: true, confirmLabel: t("restore.confirmLabel") }
      ))
    ) {
      return;
    }
    setRestoring(true);
    setError(null);
    try {
      await restoreFromSource(selected);
      onClose();
    } catch (err) {
      console.error("Restore failed:", err);
      setError(err instanceof Error ? err.message : t("restore.failed"));
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div className={modalStyles.overlay}>
      <div className={modalStyles.card} role="dialog" aria-modal="true" style={{ maxWidth: 380 }}>
        <p className={modalStyles.message} style={{ fontWeight: 700, fontSize: 16 }}>
          {t("restore.title")}
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 320, overflowY: "auto" }}>
          {sources === null && <p className={modalStyles.message}>{t("restore.loading")}</p>}
          {sources?.length === 0 && <p className={modalStyles.message}>{t("restore.none")}</p>}
          {sources?.map((entry, i) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setSelected(entry.id)}
              style={{
                textAlign: "left",
                padding: "10px 14px",
                borderRadius: 999,
                border: selected === entry.id ? "1px solid var(--accent)" : "1px solid var(--border-soft)",
                background: selected === entry.id ? "rgba(var(--accent-rgb), 0.12)" : "rgba(var(--shade-rgb), 0.2)",
                color: "var(--text)",
                cursor: "pointer",
              }}
            >
              {formatEntryLabel(entry, i)}
            </button>
          ))}
        </div>

        {error && (
          <div className={modalStyles.message} style={{ color: "var(--danger)" }}>
            {error}
          </div>
        )}

        <div className={modalStyles.actions}>
          <button type="button" className={modalStyles.cancelBtn} onClick={onClose}>
            <FixedLabel k="common.cancel" />
          </button>
          <button
            type="button"
            className={modalStyles.confirmBtn}
            onClick={handleRestore}
            disabled={!selected || restoring}
          >
            {restoring ? t("restore.busy") : t("restore.confirmLabel")}
          </button>
        </div>
      </div>
    </div>
  );
}
