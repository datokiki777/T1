import { useEffect, useState } from "react";
import { useAppStore } from "../../app/store";
import { HISTORY_MAX_ENTRIES } from "../../firebase/cloudBackend";
import { listRestoreSources } from "../../firebase/cloudSyncController";
import modalStyles from "../../shared/modal/ModalHost.module.css";
import styles from "./DataBackupPanel.module.css";
import { t, useT } from "../../i18n";
import { FixedLabel } from "../../i18n/FixedLabel";

function formatBytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(2)} MB`;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return t("backup.never");
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return t("backup.never");
  const date = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return `${date}, ${time}`;
}

export function DataBackupPanel({ onClose }: { onClose: () => void }) {
  useT();
  const groups = useAppStore((s) => s.groups);
  const periods = useAppStore((s) => s.periods);
  const clientRows = useAppStore((s) => s.clientRows);
  const lastBackupAt = useAppStore((s) => s.lastBackupAt);
  const cloudUserEmail = useAppStore((s) => s.cloudUserEmail);
  const cloudLastSyncedAt = useAppStore((s) => s.cloudLastSyncedAt);
  const cloudStatus = useAppStore((s) => s.cloudStatus);

  const [usedStorage, setUsedStorage] = useState<string | null>(null);
  const [backupsCount, setBackupsCount] = useState<number | null>(null);

  useEffect(() => {
    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => setUsedStorage(est.usage != null ? formatBytes(est.usage) : "—"))
        .catch(() => setUsedStorage("—"));
    } else {
      setUsedStorage("—");
    }
  }, []);

  useEffect(() => {
    if (!cloudUserEmail) {
      setBackupsCount(null);
      return;
    }
    listRestoreSources()
      // Daily cloud copies only — "Latest Cloud" is the live state, not a daily copy.
      .then((sources) => setBackupsCount(sources.filter((s) => s.id !== "latest").length))
      .catch(() => setBackupsCount(null));
  }, [cloudUserEmail]);

  const activeGroupIds = new Set(groups.filter((g) => !g.archived).map((g) => g.id));
  const archivedGroupIds = new Set(groups.filter((g) => g.archived).map((g) => g.id));
  const activePeriods = periods.filter((p) => activeGroupIds.has(p.groupId));
  const archivedPeriods = periods.filter((p) => archivedGroupIds.has(p.groupId));
  const activePeriodIds = new Set(activePeriods.map((p) => p.id));
  const archivedPeriodIds = new Set(archivedPeriods.map((p) => p.id));
  const activeRows = clientRows.filter((r) => activePeriodIds.has(r.periodId)).length;
  const archivedRows = clientRows.filter((r) => archivedPeriodIds.has(r.periodId)).length;

  return (
    <div className={modalStyles.overlay}>
      <div className={modalStyles.card} style={{ maxWidth: 400 }}>
        <p className={modalStyles.message} style={{ fontWeight: 700, fontSize: 16 }}>
          {t("backup.panel.title")}
        </p>

        <div className={styles.statBox}>
          <div className={styles.row}>
            <span>{t("backup.panel.storage")}</span>
            <b>{usedStorage ?? "…"}</b>
          </div>
          <div className={styles.row}>
            <span>{t("backup.panel.active")}</span>
            <b>
              {t("backup.panel.groupsShort", { count: activeGroupIds.size })} · {t("review.periods", { count: activePeriods.length })} ·{" "}
              {t("review.rows", { count: activeRows })}
            </b>
          </div>
          <div className={styles.row}>
            <span>{t("backup.panel.archive")}</span>
            <b>
              {t("backup.panel.groupsShort", { count: archivedGroupIds.size })} · {t("review.periods", { count: archivedPeriods.length })} ·{" "}
              {t("review.rows", { count: archivedRows })}
            </b>
          </div>
          <div className={styles.row}>
            <span>{t("backup.panel.lastBackup")}</span>
            <b>{formatTimestamp(lastBackupAt)}</b>
          </div>
          <div className={styles.row}>
            <span>{t("backup.panel.cloudCopies")}</span>
            <b>{cloudUserEmail ? (backupsCount === null ? "…" : `${backupsCount} / ${HISTORY_MAX_ENTRIES}`) : "—"}</b>
          </div>
          <div className={styles.row}>
            <span>{t("backup.panel.status")}</span>
            <b className={lastBackupAt ? styles.safe : undefined}>
              {lastBackupAt ? t("backup.panel.safe") : t("backup.panel.noBackups")}
            </b>
          </div>
          <div className={styles.row}>
            <span>{t("backup.panel.cloudSync")}</span>
            <b
              className={
                cloudUserEmail
                  ? cloudStatus === "local"
                    ? styles.warning
                    : styles.safe
                  : undefined
              }
            >
              {cloudUserEmail
                ? cloudStatus === "local"
                  ? t("backup.panel.conflict")
                  : cloudLastSyncedAt
                    ? t("cloud.syncedAt", {
                        time: new Date(cloudLastSyncedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        }),
                      })
                    : cloudStatus
                : t("backup.panel.notSignedIn")}
            </b>
          </div>
        </div>

        <div className={modalStyles.actions} style={{ justifyContent: "center" }}>
          <button type="button" className={modalStyles.confirmBtn} onClick={onClose}>
            <FixedLabel k="common.close" />
          </button>
        </div>
      </div>
    </div>
  );
}
