// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Data access for the grade history report.
 *
 * @module     gradereport_history/repository
 * @copyright  Meirza Arson <meirza.arson@moodle.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {relativeUrl} from '@moodle/lms/core/url';

/** A user as users_ajax.php returns them. */
export type User = {
    userid: number;
    fullname: string;
    profileimageurl: string;
    extrafields: string;
};

type AjaxResponse = {
    success?: boolean;
    response: {users: User[]};
};

/**
 * Load the first page of users who have grade history in the course.
 *
 * @param courseid The course id.
 * @param search The text to search for.
 * @returns The users who match the search.
 */
export const loadUsers = async (courseid: number, search: string): Promise<User[]> => {
    const url = relativeUrl('/grade/report/history/users_ajax.php', {id: courseid, search}, true);
    const response = await fetch(url);
    const result = await response.json() as AjaxResponse;
    // An exception in users_ajax.php still comes back as JSON, just without success.
    if (result.success !== true) {
        throw new Error('Could not load the users');
    }

    return result.response.users;
};
