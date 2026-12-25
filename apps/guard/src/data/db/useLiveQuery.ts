import { useEffect, useState } from "react";
import {
  getGateDatabase,
  onGateDatabaseHandleChange,
} from "./gateDatabaseHandle";

/**
 * Runs a repository read and runs it again whenever one of `tables` changes
 * (guard ARCHITECTURE section 6). `read` is called with no database open
 * too, so it must cope with that and return its empty value.
 */
export function useLiveQuery<Result>(
  tables: readonly string[],
  read: () => Result,
  dependencies: readonly unknown[] = [],
): Result {
  const [result, setResult] = useState<Result>(read);
  const tableList = tables.join(",");

  useEffect(() => {
    let unsubscribeFromChanges: (() => void) | undefined;

    function subscribe() {
      unsubscribeFromChanges?.();
      setResult(read());
      unsubscribeFromChanges = getGateDatabase()?.onChange((changedTables) => {
        if (
          changedTables.some((changedTable) =>
            tableList.split(",").includes(changedTable),
          )
        ) {
          setResult(read());
        }
      });
    }

    subscribe();
    const unsubscribeFromHandle = onGateDatabaseHandleChange(subscribe);
    return () => {
      unsubscribeFromHandle();
      unsubscribeFromChanges?.();
    };
    // `read` is rebuilt by the caller on every render; `dependencies` names
    // what it actually reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableList, ...dependencies]);

  return result;
}
