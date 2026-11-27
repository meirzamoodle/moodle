var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
import { Fragment, jsxDEV } from "react/jsx-dev-runtime";
/**
 * User selector for the grade history report.
 *
 * @module     gradereport_history/UserSelector
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {
  Suspense,
  use,
  useEffect,
  useId,
  useRef,
  useState
} from "react";
import { createPortal } from "react-dom";
import { Avatar, Button } from "@moodlehq/design-system";
import { requireManyAsync } from "@moodle/lms/core/amd";
import Fetch from "@moodle/lms/core/fetch";
import Pending from "@moodle/lms/core/pending";
import String from "@moodle/lms/core/String";
import { getString } from "@moodle/lms/core/stringUtils";
const createDialogue = /* @__PURE__ */ __name(async () => {
  const [ModalSaveCancel, ModalEvents] = await requireManyAsync(["core/modal_save_cancel", "core/modal_events"]);
  const modal = await ModalSaveCancel.create({
    title: getString("selectusers", "gradereport_history"),
    body: "",
    buttons: { save: getString("finishselectingusers", "gradereport_history") }
  });
  return { modal, saveevent: ModalEvents.save };
}, "createDialogue");
const applySelection = /* @__PURE__ */ __name((selection) => {
  const names = Array.from(selection, ([, name]) => name);
  document.querySelector('input[name="userids"]').value = Array.from(selection, ([id]) => id).join(",");
  document.querySelector('input[name="userfullnames"]').value = names.join(",");
  document.querySelector(".selectednames").textContent = names.join(", ");
}, "applySelection");
function UserList({ courseid, draft, onToggle }) {
  const uniqid = useId();
  const searchlabel = use(getString("search"));
  const loadmorelabel = use(getString("loadmoreusers", "gradereport_history"));
  const [query, setQuery] = useState({ search: "", page: 0 });
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const list = useRef(null);
  const firstnew = useRef(null);
  useEffect(() => {
    let cancelled = false;
    Fetch.performGet("gradereport_history", "users", {
      params: {
        course: `${courseid}`,
        search: query.search,
        page: `${query.page}`
      }
    }).then(async (response) => response.json()).then((result) => {
      if (!cancelled) {
        setUsers((previous) => query.page > 0 ? [...previous, ...result.users] : result.users);
        setTotal(result.totalusers);
        setFailed(false);
      }
      return void 0;
    }).catch(() => {
      if (cancelled) {
        return;
      }
      setUsers([]);
      setFailed(true);
    }).finally(() => {
      if (!cancelled) {
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [courseid, query]);
  useEffect(() => {
    if (!loading) {
      return void 0;
    }
    const pending = new Pending("gradereport_history/UserSelector:load");
    return () => {
      pending.resolve();
    };
  }, [loading]);
  useEffect(() => {
    if (firstnew.current === null) {
      return;
    }
    list.current?.querySelectorAll("input")[firstnew.current]?.focus();
    firstnew.current = null;
  }, [users]);
  const search = /* @__PURE__ */ __name((event) => {
    event.preventDefault();
    const field = event.currentTarget.elements.namedItem("search");
    setQuery({ search: field.value, page: 0 });
    setLoading(true);
  }, "search");
  const loadMore = /* @__PURE__ */ __name(() => {
    firstnew.current = users.length;
    setQuery((previous) => ({ ...previous, page: previous.page + 1 }));
    setLoading(true);
  }, "loadMore");
  let count;
  if (failed) {
    count = /* @__PURE__ */ jsxDEV(String, { identifier: "errajaxsearch", component: "gradereport_history" }, void 0, false, {
      fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
      lineNumber: 205,
      columnNumber: 17
    }, this);
  } else if (loading && query.page === 0) {
    count = /* @__PURE__ */ jsxDEV(String, { identifier: "loading", component: "admin" }, void 0, false, {
      fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
      lineNumber: 207,
      columnNumber: 17
    }, this);
  } else if (total === 0) {
    count = /* @__PURE__ */ jsxDEV(String, { identifier: "noresults" }, void 0, false, {
      fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
      lineNumber: 209,
      columnNumber: 17
    }, this);
  } else if (total === 1) {
    count = /* @__PURE__ */ jsxDEV(String, { identifier: "foundoneuser", component: "gradereport_history" }, void 0, false, {
      fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
      lineNumber: 211,
      columnNumber: 17
    }, this);
  } else {
    count = /* @__PURE__ */ jsxDEV(String, { identifier: "foundnusers", component: "gradereport_history", params: total }, void 0, false, {
      fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
      lineNumber: 213,
      columnNumber: 17
    }, this);
  }
  return /* @__PURE__ */ jsxDEV(Fragment, { children: [
    /* @__PURE__ */ jsxDEV("form", { className: "d-flex gap-2 mb-3", role: "search", onSubmit: search, children: [
      /* @__PURE__ */ jsxDEV("input", { type: "search", name: "search", className: "form-control", "aria-label": searchlabel }, void 0, false, {
        fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
        lineNumber: 219,
        columnNumber: 17
      }, this),
      /* @__PURE__ */ jsxDEV(Button, { type: "submit", variant: "secondary", label: searchlabel }, void 0, false, {
        fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
        lineNumber: 220,
        columnNumber: 17
      }, this)
    ] }, void 0, true, {
      fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
      lineNumber: 218,
      columnNumber: 13
    }, this),
    /* @__PURE__ */ jsxDEV("p", { className: "mb-2", "aria-live": "polite", children: count }, void 0, false, {
      fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
      lineNumber: 222,
      columnNumber: 13
    }, this),
    /* @__PURE__ */ jsxDEV("div", { className: "gradereport_history_users border-top border-bottom overflow-auto", children: [
      /* @__PURE__ */ jsxDEV("ul", { ref: list, className: "list-unstyled mb-0", children: users.map((user) => {
        const id = `usp-${uniqid}-${user.id}`;
        return /* @__PURE__ */ jsxDEV("li", { className: "form-check d-flex align-items-center py-2 border-bottom", children: [
          /* @__PURE__ */ jsxDEV(
            "input",
            {
              id,
              type: "checkbox",
              className: "form-check-input me-2",
              checked: draft.has(user.id),
              "aria-describedby": `${id}-identity`,
              onChange: (event) => {
                onToggle(user, event.target.checked);
              }
            },
            void 0,
            false,
            {
              fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
              lineNumber: 229,
              columnNumber: 33
            },
            this
          ),
          /* @__PURE__ */ jsxDEV("label", { htmlFor: id, className: "form-check-label d-flex align-items-center", children: [
            /* @__PURE__ */ jsxDEV(Avatar, { className: "me-2", imageSrc: user.profileimageurl }, void 0, false, {
              fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
              lineNumber: 240,
              columnNumber: 37
            }, this),
            user.fullname
          ] }, void 0, true, {
            fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
            lineNumber: 239,
            columnNumber: 33
          }, this),
          /* @__PURE__ */ jsxDEV("span", { id: `${id}-identity`, className: "ms-2 small text-muted", children: user.identity }, void 0, false, {
            fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
            lineNumber: 243,
            columnNumber: 33
          }, this)
        ] }, user.id, true, {
          fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
          lineNumber: 228,
          columnNumber: 29
        }, this);
      }) }, void 0, false, {
        fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
        lineNumber: 224,
        columnNumber: 17
      }, this),
      !failed && users.length < total && /* @__PURE__ */ jsxDEV(
        Button,
        {
          variant: "secondary",
          className: "w-100 my-2",
          label: loadmorelabel,
          disabled: loading,
          onClick: loadMore
        },
        void 0,
        false,
        {
          fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
          lineNumber: 249,
          columnNumber: 21
        },
        this
      )
    ] }, void 0, true, {
      fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
      lineNumber: 223,
      columnNumber: 13
    }, this)
  ] }, void 0, true, {
    fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
    lineNumber: 217,
    columnNumber: 9
  }, this);
}
__name(UserList, "UserList");
function UserSelector({ courseid, selectedusers }) {
  const label = use(getString("selectusers", "gradereport_history"));
  const selected = useRef(new Map(selectedusers.map(({ id, fullname }) => [id, fullname])));
  const [draft, setDraft] = useState(selected.current);
  const [dialogue, setDialogue] = useState(null);
  const creating = useRef(null);
  useEffect(() => {
    if (!dialogue) {
      return void 0;
    }
    const save = /* @__PURE__ */ __name(() => {
      selected.current = new Map([...draft].sort(([a], [b]) => a - b));
      applySelection(selected.current);
    }, "save");
    const root = dialogue.modal.getRoot();
    root.on(dialogue.saveevent, save);
    return () => {
      root.off(dialogue.saveevent, save);
    };
  }, [dialogue, draft]);
  const open = /* @__PURE__ */ __name(async () => {
    const pending = new Pending("gradereport_history/UserSelector:open");
    setDraft(selected.current);
    creating.current ??= createDialogue();
    const created = await creating.current;
    setDialogue(created);
    created.modal.show();
    pending.resolve();
  }, "open");
  const toggle = /* @__PURE__ */ __name((user, checked) => {
    setDraft((previous) => {
      const next = new Map(previous);
      if (checked) {
        next.set(user.id, user.fullname);
      } else {
        next.delete(user.id);
      }
      return next;
    });
  }, "toggle");
  return /* @__PURE__ */ jsxDEV(Fragment, { children: [
    /* @__PURE__ */ jsxDEV(Button, { variant: "secondary", label, onClick: open }, void 0, false, {
      fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
      lineNumber: 319,
      columnNumber: 13
    }, this),
    dialogue && createPortal(
      /* @__PURE__ */ jsxDEV(Suspense, { children: /* @__PURE__ */ jsxDEV(UserList, { courseid, draft, onToggle: toggle }, void 0, false, {
        fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
        lineNumber: 322,
        columnNumber: 21
      }, this) }, void 0, false, {
        fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
        lineNumber: 321,
        columnNumber: 17
      }, this),
      dialogue.modal.getBody()[0]
    )
  ] }, void 0, true, {
    fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
    lineNumber: 318,
    columnNumber: 9
  }, this);
}
__name(UserSelector, "UserSelector");
export {
  UserSelector as default
};
//# sourceMappingURL=UserSelector.dev.js.map
