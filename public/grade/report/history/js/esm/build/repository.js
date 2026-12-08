import{relativeUrl as t}from"@moodle/lms/core/url";/**
 * Data access for the grade history report.
 *
 * @module     gradereport_history/repository
 * @copyright  Meirza Arson <meirza.arson@moodle.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */const u=async(s,r)=>{const o=t("/grade/report/history/users_ajax.php",{id:s,search:r},!0),e=await(await fetch(o)).json();if(e.success!==!0)throw new Error("Could not load the users");return e.response.users};export{u as loadUsers};
