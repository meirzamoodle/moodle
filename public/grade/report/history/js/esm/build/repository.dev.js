var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
/**
 * Data access for the grade history report.
 *
 * @module     gradereport_history/repository
 * @copyright  Meirza Arson <meirza.arson@moodle.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import { relativeUrl } from "@moodle/lms/core/url";
const loadUsers = /* @__PURE__ */ __name(async (courseid, search) => {
  const url = relativeUrl("/grade/report/history/users_ajax.php", { id: courseid, search }, true);
  const response = await fetch(url);
  const result = await response.json();
  if (result.success !== true) {
    throw new Error("Could not load the users");
  }
  return result.response.users;
}, "loadUsers");
export {
  loadUsers
};
//# sourceMappingURL=repository.dev.js.map
