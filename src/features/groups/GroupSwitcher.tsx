import { useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "../../app/store";
import { confirmDialog, promptDialog } from "../../shared/modal/modalStore";
import { NumericTextField } from "../../shared/ui/NumericTextField";
import { getGroupById } from "../../shared/lib/entityLookup";
import { parseDateOnly } from "../../shared/lib/dates";
import styles from "./GroupSwitcher.module.css";
import { useBackToClose } from "../../shared/hooks/useBackToClose";
import { useT } from "../../i18n";
import { FixedLabel } from "../../i18n/FixedLabel";

/** How long a press must be held before it counts as "long press" (ms). */
export const GROUP_SWITCHER_LONG_PRESS_MS = 500;

export function GroupSwitcher() {
  const t = useT();
  const groups = useAppStore((s) => s.groups);
  const periods = useAppStore((s) => s.periods);
  const workspace = useAppStore((s) => s.workspace);
  const mode = useAppStore((s) => s.mode);
  const activeGroupId = useAppStore((s) => s.activeGroupId);
  const setActiveGroup = useAppStore((s) => s.setActiveGroup);
  const addGroup = useAppStore((s) => s.addGroup);
  const renameGroup = useAppStore((s) => s.renameGroup);
  const deleteGroup = useAppStore((s) => s.deleteGroup);
  const toggleArchiveGroup = useAppStore((s) => s.toggleArchiveGroup);
  const updateGroupSettings = useAppStore((s) => s.updateGroupSettings);
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructiveActions);

  // In Review mode this menu is for browsing/switching groups only —
  // structural edits (add/rename/archive/delete a group, change its
  // default rate/salary) are disabled and visually faded, since Review
  // is meant to be a read-only look at the data.
  const isReviewMode = mode === "review";

  const [menuOpen, setMenuOpen] = useState(false);
  const [groupPickerOpen, setGroupPickerOpen] = useState(false);
  // Edit's management menu must not stay hanging open (faded) after switching
  // to Review, where it has nothing to offer.
  useEffect(() => {
    if (mode === "review") setMenuOpen(false);
  }, [mode]);
  useBackToClose(menuOpen, () => setMenuOpen(false));
  useBackToClose(groupPickerOpen, () => setGroupPickerOpen(false));
  const pressTimer = useRef<number | null>(null);
  const longPressFired = useRef(false);

  const visibleGroups = groups.filter((g) =>
    workspace === "active" ? !g.archived : g.archived
  );
  const activeGroup = getGroupById(groups, activeGroupId);

  // Picker order: most recently active group (by its latest period's own
  // date) first, oldest last — separate from visibleGroups/cycleGroup's
  // order so short-tap cycling behavior is unaffected.
  const pickerGroups = useMemo(() => {
    function latestDate(groupId: string): number {
      let latest = -Infinity;
      for (const p of periods) {
        if (p.groupId !== groupId) continue;
        const d = parseDateOnly(p.toDate) ?? parseDateOnly(p.fromDate);
        if (d && d.getTime() > latest) latest = d.getTime();
      }
      return latest;
    }
    return [...visibleGroups].sort((a, b) => latestDate(b.id) - latestDate(a.id));
  }, [visibleGroups, periods]);

  function cycleGroup() {
    if (visibleGroups.length === 0) return;
    const currentIndex = visibleGroups.findIndex((g) => g.id === activeGroupId);
    const next = visibleGroups[(currentIndex + 1) % visibleGroups.length];
    setActiveGroup(next.id);
  }

  function clearPressTimer() {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }

  function handlePointerDown() {
    longPressFired.current = false;
    clearPressTimer();
    pressTimer.current = window.setTimeout(() => {
      longPressFired.current = true;
      // Review mode's settings menu is entirely disabled/faded (nothing
      // in it does anything useful there) — a long-press jumps straight
      // to the group picker instead, which is actually useful there.
      // Edit mode keeps the existing settings menu (rate/salary/car/
      // rename/delete), with its own "Switch group" button opening the
      // same picker.
      if (isReviewMode) {
        setGroupPickerOpen((v) => !v);
      } else {
        setMenuOpen((v) => !v);
      }
    }, GROUP_SWITCHER_LONG_PRESS_MS);
  }

  function handleSwitcherClick() {
    if (longPressFired.current) {
      // The long-press already toggled the menu; a short tap wasn't intended.
      longPressFired.current = false;
      return;
    }
    cycleGroup();
  }

  async function handleAddGroup() {
    if (isReviewMode) return;
    const name = await promptDialog(t("group.prompt.name"));
    if (name === null) return;
    await addGroup(name);
  }

  async function handleRename() {
    if (isReviewMode || !activeGroup) return;
    const name = await promptDialog(t("group.prompt.newName"), activeGroup.name);
    if (name === null) return;
    await renameGroup(activeGroup.id, name);
  }

  async function handleDelete() {
    if (isReviewMode || !activeGroup) return;
    if (
      confirmDestructive &&
      !(await confirmDialog(t("group.confirmDelete", { name: activeGroup.name }), { danger: true }))
    ) {
      return;
    }
    await deleteGroup(activeGroup.id);
  }

  return (
    <div className={styles.wrap}>
      <button
        type="button"
        data-testid="group-switcher-btn"
        className={styles.switcherBtn}
        onPointerDown={handlePointerDown}
        onPointerUp={clearPressTimer}
        onPointerLeave={clearPressTimer}
        onPointerCancel={clearPressTimer}
        onClick={handleSwitcherClick}
        aria-haspopup="true"
        aria-expanded={menuOpen}
        title={t("group.switcher.tooltip")}
      >
        <span className={styles.switcherIcon} aria-hidden="true">
          👤
        </span>
        <span className={styles.switcherName}>{activeGroup ? activeGroup.name : t("group.select")}</span>
        {activeGroup?.currentCarNumber && (
          <span className={styles.switcherCarTag}>🚗 {activeGroup.currentCarNumber}</span>
        )}
      </button>

      {menuOpen && (
        <div
          className={isReviewMode ? `${styles.menuPanel} ${styles.menuPanelDimmed}` : styles.menuPanel}
          role="menu"
        >
          <div className={styles.row}>
            <button
              className={styles.btnSwitch}
              onClick={() => {
                setMenuOpen(false);
                setGroupPickerOpen(true);
              }}
              type="button"
            >
              <FixedLabel k="group.menu.switch" />
            </button>
            <button
              className={styles.btn}
              onClick={handleAddGroup}
              type="button"
              disabled={isReviewMode}
            >
              <FixedLabel k="group.menu.add" />
            </button>
            <button
              className={styles.btn}
              onClick={handleRename}
              type="button"
              disabled={!activeGroup || isReviewMode}
            >
              <FixedLabel k="group.menu.rename" />
            </button>
            <button
              className={styles.btnDanger}
              onClick={handleDelete}
              type="button"
              disabled={!activeGroup || isReviewMode}
            >
              <FixedLabel k="group.menu.delete" />
            </button>
            <button
              className={styles.btn}
              onClick={() => activeGroup && !isReviewMode && toggleArchiveGroup(activeGroup.id)}
              type="button"
              disabled={!activeGroup || isReviewMode}
              title={t("group.menu.archive")}
              aria-label={t("group.menu.archive")}
            >
              📦
            </button>
          </div>

          <div className={styles.settingsRow}>
            <label className={styles.settingsField}>
              <span>{t("group.salaryMonth")}</span>
              <NumericTextField
                disabled={!activeGroup || isReviewMode}
                syncKey={activeGroup?.id ?? "none"}
                value={activeGroup?.defaultSalary ?? 0}
                onChange={(n) => activeGroup && !isReviewMode && updateGroupSettings(activeGroup.id, { defaultSalary: n })}
              />
            </label>
            <label className={styles.settingsField}>
              <span>{t("group.carNumber")}</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="chrome-off"
                disabled={!activeGroup || isReviewMode}
                value={activeGroup?.currentCarNumber ?? ""}
                placeholder="—"
                onChange={(e) => {
                  if (!activeGroup || isReviewMode) return;
                  const digits = e.target.value.replace(/\D/g, "");
                  updateGroupSettings(activeGroup.id, { currentCarNumber: digits || null });
                }}
              />
            </label>
          </div>
        </div>
      )}

      {groupPickerOpen && (
        <div className={styles.pickerOverlay} onClick={() => setGroupPickerOpen(false)}>
          <div className={styles.pickerCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.pickerTitle}>
              {t("group.picker.title", {
                workspace: workspace === "active" ? t("app.workspace.active") : t("app.workspace.archive"),
              })}
            </div>
            {pickerGroups.length === 0 ? (
              <div className={styles.pickerEmpty}>{t("group.picker.empty")}</div>
            ) : (
              <div className={styles.pickerList}>
                {pickerGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className={g.id === activeGroupId ? styles.pickerItemActive : styles.pickerItem}
                    onClick={() => {
                      setActiveGroup(g.id);
                      setGroupPickerOpen(false);
                    }}
                  >
                    <span>{g.name}</span>
                    {g.currentCarNumber && <span className={styles.pickerItemCar}>🚗 {g.currentCarNumber}</span>}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              className={styles.pickerClose}
              onClick={() => setGroupPickerOpen(false)}
            >
              <FixedLabel k="common.cancel" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
