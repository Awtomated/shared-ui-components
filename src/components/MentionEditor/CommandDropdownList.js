import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from "react";
import { List as VirtualList } from "react-window";
import { useSharedStyles } from "../../styles/useSharedStyles";
import { useDropdownKeyboardNav } from "./useDropdownKeyboardNav";

const VIRTUALIZE_THRESHOLD = 100;
const ROW_HEIGHT = 36;
const HEADER_HEIGHT = 26;
const LIST_MAX_HEIGHT = 320;
const SEARCH_DEBOUNCE_MS = 280;
const CARD = "awt-sui awt-sui-card";

const NO_MENTIONS = () => [];
const NO_MODULES = () => [];
// Registered slot with no data source provided - resolves empty so the picker
// shows a "coming soon" state instead of crashing.
const EMPTY_ENTITY_PROVIDER = { isEmpty: true, load: async () => [] };
const NO_ENTITY_PROVIDER = () => EMPTY_ENTITY_PROVIDER;

function highlightLabel(label, query) {
  if (!query) return label;
  const index = label.toLowerCase().indexOf(query.toLowerCase());
  if (index === -1) return label;
  return (
    <>
      {label.slice(0, index)}
      <b>{label.slice(index, index + query.length)}</b>
      {label.slice(index + query.length)}
    </>
  );
}

function flattenGroups(groups) {
  const rows = [];
  groups.forEach((group) => {
    rows.push({
      kind: "header",
      key: `header-${group.entityType}`,
      label: group.label,
    });
    group.items.forEach((item) => {
      rows.push({
        kind: "item",
        key: `${group.entityType}-${item.id}`,
        entityType: group.entityType,
        ...item,
      });
    });
  });
  return rows;
}

function flattenModules(modules) {
  return modules.map((module) => ({
    kind: "item",
    key: module.moduleKey,
    moduleKey: module.moduleKey,
    label: module.label,
    Icon: module.icon,
  }));
}

function flattenEntities(entities) {
  return entities.map((entity) => ({
    kind: "item",
    key: entity.id,
    id: entity.id,
    label: entity.label,
    code: entity.code,
  }));
}

function CommandRow({
  flatRows,
  selectedIndex,
  query,
  onSelectRow,
  index,
  style,
  ariaAttributes,
}) {
  const row = flatRows[index];
  if (row.kind === "header") {
    return (
      <div
        {...ariaAttributes}
        style={{ height: HEADER_HEIGHT, ...style }}
        className="awt-sui-group awt-sui-heading"
      >
        {row.label}
      </div>
    );
  }
  const selected = index === selectedIndex;
  return (
    <div {...ariaAttributes} style={style} className="awt-sui-row-slot">
      {/* The editor keeps the focus: a row is picked with the arrows and Enter
          there, or with the mouse (mousedown, so the editor does not blur). */}
      <div
        role="button"
        tabIndex={-1}
        aria-pressed={selected}
        data-selected={selected ? "true" : undefined}
        className="awt-sui-row"
        style={{ minHeight: ROW_HEIGHT }}
        onMouseDown={(event) => {
          event.preventDefault();
          onSelectRow(index);
        }}
      >
        {row.Icon && (
          <span className="awt-sui-row-icon">
            <row.Icon fontSize="small" />
          </span>
        )}
        <div className="awt-sui-row-text">
          <div>{highlightLabel(row.label, query)}</div>
          {row.email && (
            <div className="awt-sui-row-email awt-sui-muted">{row.email}</div>
          )}
        </div>
      </div>
    </div>
  );
}

function LoadingRows() {
  return (
    <div className="awt-sui-skeletons">
      {[0, 1, 2].map((key) => (
        <div key={key} className="awt-sui-skeleton" style={{ height: ROW_HEIGHT - 8 }} />
      ))}
    </div>
  );
}

/**
 * Single dropdown used by every trigger:
 * - mode "grouped" (@mention): headers + rows, sourced from searchMentions.
 * - mode "module" (first "/"): flat icon rows, sourced from searchModules.
 * - mode "entity" (second "/"): flat rows scoped to a module, sourced from
 *   getEntityProvider - the seam a host app wires its own data into without
 *   touching this component.
 * Mode/moduleKey come from whichever trigger mounted this list: @mention
 * pins mode via a static prop, "/" reports it dynamically through `items`
 * (the descriptor slashCommandExtension's items() resolves per keystroke).
 * searchMentions/searchModules/getEntityProvider arrive the same way, merged
 * in by mountFloatingList's extraProps (see mentionSuggestion.js /
 * slashCommandExtension.js) - each defaults to an empty result set so a host
 * app that only wires up "@" (say) doesn't have to stub out the others.
 */
const CommandDropdownList = forwardRef(
  (
    {
      mode: staticMode,
      query = "",
      items,
      command,
      moduleKey: staticModuleKey,
      moduleLabel: staticModuleLabel,
      searchMentions = NO_MENTIONS,
      searchModules = NO_MODULES,
      getEntityProvider = NO_ENTITY_PROVIDER,
    },
    ref
  ) => {
    useSharedStyles();
    const resolvedMode = staticMode || items?.mode || "module";
    const moduleKey = staticModuleKey || items?.moduleKey;
    const moduleLabel = staticModuleLabel || items?.moduleLabel;

    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(resolvedMode !== "module");
    const [isEmptyProvider, setIsEmptyProvider] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [retryToken, setRetryToken] = useState(0);

    useEffect(() => {
      if (resolvedMode === "module") {
        setRows(flattenModules(searchModules(query)));
        setLoadError(false);
        setLoading(false);
        return undefined;
      }

      let active = true;
      setLoading(true);
      setLoadError(false);
      const timer = setTimeout(async () => {
        try {
          if (resolvedMode === "grouped") {
            const groups = await Promise.resolve(searchMentions(query));
            if (active) {
              setRows(flattenGroups(groups));
              setLoading(false);
            }
          } else if (resolvedMode === "entity") {
            const provider = getEntityProvider(moduleKey) || EMPTY_ENTITY_PROVIDER;
            const results = await provider.load(query);
            if (active) {
              setRows(flattenEntities(results));
              setIsEmptyProvider(provider.isEmpty);
              setLoading(false);
            }
          }
        } catch {
          if (active) {
            setRows([]);
            setLoadError(true);
            setLoading(false);
          }
        }
      }, SEARCH_DEBOUNCE_MS);

      return () => {
        active = false;
        clearTimeout(timer);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [resolvedMode, moduleKey, query, retryToken]);

    const selectableIndexes = useMemo(
      () =>
        rows.reduce(
          (acc, row, index) => (row.kind === "item" ? [...acc, index] : acc),
          []
        ),
      [rows]
    );

    function commitRow(rowIndex) {
      const row = rows[rowIndex];
      if (!row || row.kind !== "item") return;
      if (resolvedMode === "grouped") {
        command({ id: row.id, label: row.label, entityType: row.entityType });
      } else if (resolvedMode === "module") {
        command({
          mode: "module",
          moduleKey: row.moduleKey,
          moduleLabel: row.label,
        });
      } else if (resolvedMode === "entity") {
        command({
          mode: "entity",
          moduleKey,
          moduleLabel,
          entityId: row.id,
          entityCode: row.code,
          entityLabel: row.label,
        });
      }
    }

    const { selectedIndex, onKeyDown } = useDropdownKeyboardNav(
      selectableIndexes,
      commitRow
    );

    useImperativeHandle(ref, () => ({ onKeyDown }));

    if (loading) {
      return (
        <div className={`${CARD} awt-sui-list`}>
          <LoadingRows />
        </div>
      );
    }

    if (loadError) {
      return (
        <div className={`${CARD} awt-sui-message`}>
          <div className="awt-sui-muted">Something went wrong.</div>
          <button
            type="button"
            className="awt-sui-retry"
            // The editor keeps the focus.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setRetryToken((token) => token + 1)}
          >
            Retry
          </button>
        </div>
      );
    }

    if (!rows.length) {
      const emptyMessage = (() => {
        if (resolvedMode === "module") return "No modules available";
        if (resolvedMode === "entity") {
          return isEmptyProvider
            ? `${moduleLabel || "This module"} search coming soon`
            : `No ${moduleLabel || "results"} found`;
        }
        return "No results found";
      })();
      return (
        <div className={`${CARD} awt-sui-message awt-sui-muted`}>
          {emptyMessage}
        </div>
      );
    }

    const rowProps = {
      flatRows: rows,
      selectedIndex,
      query,
      onSelectRow: commitRow,
    };

    return (
      <div className={`${CARD} awt-sui-list`} style={{ maxHeight: LIST_MAX_HEIGHT }}>
        {rows.length > VIRTUALIZE_THRESHOLD ? (
          <VirtualList
            className="awt-sui-virtual"
            style={{ height: LIST_MAX_HEIGHT }}
            rowCount={rows.length}
            rowHeight={(index) =>
              rows[index].kind === "header" ? HEADER_HEIGHT : ROW_HEIGHT
            }
            rowComponent={CommandRow}
            rowProps={rowProps}
          />
        ) : (
          <div className="awt-sui-scroll" style={{ maxHeight: LIST_MAX_HEIGHT }}>
            {rows.map((row, index) => (
              <CommandRow key={row.key} {...rowProps} index={index} />
            ))}
          </div>
        )}
      </div>
    );
  }
);

CommandDropdownList.displayName = "CommandDropdownList";

export default CommandDropdownList;
