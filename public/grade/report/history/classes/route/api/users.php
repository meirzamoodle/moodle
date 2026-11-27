<?php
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

namespace gradereport_history\route\api;

use core\context\course;
use core\exception\access_denied_exception;
use core\param;
use core\router\parameters\query_course;
use core\router\require_login;
use core\router\route;
use core\router\schema\objects\array_of_things;
use core\router\schema\objects\scalar_type;
use core\router\schema\objects\schema_object;
use core\router\schema\parameters\query_parameter;
use core\router\schema\response\content\json_media_type;
use core\router\schema\response\payload_response;
use core\router\schema\response\response;
use core\router\scope\scopeset;
use gradereport_history\helper;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Users who can be picked in the grade history report.
 *
 * @package    gradereport_history
 * @copyright  Meirza Arson <meirza.arson@moodle.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class users {
    /** @var int Number of users returned per page. */
    public const PERPAGE = 25;

    /**
     * List the users who have grade history in a course.
     *
     * @param ServerRequestInterface $request
     * @param ResponseInterface $response
     * @param course $coursecontext The course context.
     * @return payload_response The page of users and the total number of matches.
     */
    #[route(
        path: '/users', // Resolves to /api/rest/v2/gradereport_history/users.
        method: ['GET'],
        queryparams: [
            new query_course(required: true),
            new query_parameter(name: 'search', type: param::RAW, default: ''),
            new query_parameter(name: 'page', type: param::INT, default: 0),
        ],
        responses: [
            new response(
                content: [
                    new json_media_type(
                        schema: new schema_object(
                            content: [
                                'users' => new array_of_things(
                                    thingtype: new schema_object(
                                        content: [
                                            'id' => new scalar_type(param::INT),
                                            'fullname' => new scalar_type(param::TEXT),
                                            'profileimageurl' => new scalar_type(param::URL),
                                            'identity' => new scalar_type(param::TEXT),
                                        ],
                                    ),
                                ),
                                'totalusers' => new scalar_type(param::INT),
                            ],
                        ),
                    ),
                ],
            ),
        ],
        requirelogin: new require_login(false, true, 'course'),
    )]
    #[scopeset(
        new \core_grades\route\scope\grade\read(),
    )]
    public function get_users(
        ServerRequestInterface $request,
        ResponseInterface $response,
        course $coursecontext,
    ): payload_response {
        global $PAGE;

        // Thrown rather than require_capability(), whose exception the router reports as a 500.
        if (!has_all_capabilities(['gradereport/history:view', 'moodle/grade:viewall'], $coursecontext)) {
            throw new access_denied_exception('nopermissions', 'error', '', get_string('pluginname', 'gradereport_history'));
        }
        // The user picture URL needs the page's theme, which needs a context. Nothing else sets one in an API request.
        $PAGE->set_context($coursecontext);

        $params = $request->getQueryParams();
        $search = $params['search'] ?? '';
        $users = helper::get_users($coursecontext, $search, $params['page'] ?? 0, self::PERPAGE);
        $identityfields = \core_user\fields::get_identity_fields($coursecontext);
        $countries = get_string_manager()->get_list_of_countries();

        $result = [];
        foreach ($users as $user) {
            $identity = [];
            foreach ($identityfields as $field) {
                if (!empty($user->{$field})) {
                    $identity[] = $field === 'country' ? ($countries[$user->country] ?? $user->country) : $user->{$field};
                }
            }
            $result[] = [
                'id' => (int) $user->id,
                'fullname' => fullname($user),
                'profileimageurl' => (new \user_picture($user))->get_url($PAGE)->out(false),
                'identity' => implode(', ', $identity),
            ];
        }

        return new payload_response(
            payload: [
                'users' => $result,
                'totalusers' => helper::get_users_count($coursecontext, $search),
            ],
            request: $request,
            response: $response,
        );
    }
}
