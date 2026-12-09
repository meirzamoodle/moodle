var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
import { jsxDEV } from "react/jsx-dev-runtime";
/**
 * User selector for the grade history report.
 *
 * @module     gradereport_history/UserSelector
 * @copyright  Meirza Arson <meirza.arson@moodle.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {
  use,
  useEffect,
  useRef,
  useState
} from "react";
import { Combobox } from "@moodlehq/design-system";
import { loadUsers } from "./repository";
import Pending from "@moodle/lms/core/pending";
import { getString } from "@moodle/lms/core/stringUtils";
const SEARCH_DELAY = 300;
const toOption = /* @__PURE__ */ __name((user) => ({
  value: String(user.userid),
  label: user.fullname,
  email: user.extrafields,
  avatar: { imageSrc: user.profileimageurl }
}), "toOption");
const fill = /* @__PURE__ */ __name((template, value) => template.replaceAll("{$a}", () => String(value)), "fill");
function UserSelector({ courseid, selectedusers, placeholder }) {
  const [
    label,
    showusers,
    removeuser,
    foundoneuser,
    foundnusers,
    errajaxsearch,
    clearall,
    loadinglabel,
    noresults,
    nomatchingusers
  ] = [
    getString("selectusers", "gradereport_history"),
    getString("showusers", "gradereport_history"),
    getString("removeselecteduser", "gradereport_history"),
    getString("foundoneuser", "gradereport_history"),
    getString("foundnusers", "gradereport_history"),
    getString("errajaxsearch", "gradereport_history"),
    getString("clearall"),
    getString("loading"),
    getString("noresults"),
    getString("nomatchingusers")
  ].map((promise) => use(promise));
  const input = useRef(null);
  const [search, setSearch] = useState(null);
  const [found, setFound] = useState({ search: null, options: [], failed: false });
  const [selected, setSelected] = useState(() => selectedusers.map((user) => toOption(user)));
  useEffect(() => {
    if (search === null) {
      return;
    }
    let cancelled = false;
    const pending = new Pending("gradereport_history/UserSelector:search");
    const timer = setTimeout(() => {
      loadUsers(courseid, search).then((users) => {
        if (!cancelled) {
          setFound({ search, options: users.map((user) => toOption(user)), failed: false });
        }
        return void 0;
      }).catch(() => {
        if (!cancelled) {
          setFound({ search, options: [], failed: true });
        }
      }).finally(() => {
        pending.resolve();
      });
    }, search === "" ? 0 : SEARCH_DELAY);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      pending.resolve();
    };
  }, [courseid, search]);
  const changeValue = /* @__PURE__ */ __name((values) => {
    const known = [...selected, ...found.options];
    setSelected(values.map((value) => known.find((option) => option.value === value)));
    const field = input.current.form.elements.namedItem("userids");
    field.value = values.join(",");
  }, "changeValue");
  return /* @__PURE__ */ jsxDEV(
    Combobox,
    {
      ref: input,
      multiple: true,
      hideLabel: true,
      label,
      placeholder,
      options: found.options,
      selectedOptions: selected,
      value: selected.map((option) => option.value),
      loading: found.search !== search,
      clearLabel: clearall,
      showOptionsLabel: showusers,
      loadingLabel: loadinglabel,
      filterOptions: (listed) => listed,
      removeLabel: (name) => fill(removeuser, name),
      noResultsLabel: (text) => {
        if (found.failed) {
          return errajaxsearch;
        }
        return text === "" ? noresults : fill(nomatchingusers, text);
      },
      resultsAnnouncement: (count) => count === 1 ? foundoneuser : fill(foundnusers, count),
      onInputChange: setSearch,
      onFocus: () => {
        setSearch((current) => current ?? "");
      },
      onValueChange: changeValue
    },
    void 0,
    false,
    {
      fileName: "public/grade/report/history/js/esm/src/UserSelector.tsx",
      lineNumber: 147,
      columnNumber: 9
    },
    this
  );
}
__name(UserSelector, "UserSelector");
export {
  UserSelector as default
};
//# sourceMappingURL=UserSelector.dev.js.map
