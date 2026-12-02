import { useMemo } from "react";
import { useAppStore } from "../../app/store";
import type { Group } from "../../shared/types/domain";

/**
 * Which groups the Overview and Review views report on: the groups of the
 * current workspace tab (Active / Archive), narrowed to just the selected
 * group when the scope is "current", or all of them when it is "all".
 */
export function useScopedGroups(): { workspaceGroups: Group[]; scopedGroups: Group[] } {
  const workspace = useAppStore((s) => s.workspace);
  const scope = useAppStore((s) => s.totalsScope);
  const activeGroupId = useAppStore((s) => s.activeGroupId);
  const allGroups = useAppStore((s) => s.groups);

  const workspaceGroups = useMemo(
    () => allGroups.filter((g) => (workspace === "archive" ? g.archived : !g.archived)),
    [allGroups, workspace]
  );

  const scopedGroups = useMemo(() => {
    if (scope === "all") return workspaceGroups;
    const current = workspaceGroups.find((g) => g.id === activeGroupId);
    return current ? [current] : [];
  }, [scope, workspaceGroups, activeGroupId]);

  return { workspaceGroups, scopedGroups };
}
