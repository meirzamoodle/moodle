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

use core\tests\router\route_testcase;
use PHPUnit\Framework\Attributes\CoversClass;

/**
 * Tests for the grade history users route.
 *
 * @package    gradereport_history
 * @copyright  Meirza Arson <meirza.arson@moodle.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
#[CoversClass(users::class)]
final class users_test extends route_testcase {
    #[\Override]
    public static function setUpBeforeClass(): void {
        global $CFG;
        require_once($CFG->libdir . '/gradelib.php');
        parent::setUpBeforeClass();
    }

    /**
     * Create a course with a teacher and a grade item.
     *
     * @return array The course, the teacher and the grade item.
     */
    private function create_course_with_grade_item(): array {
        $generator = self::getDataGenerator();
        $course = $generator->create_course();
        $teacher = $generator->create_and_enrol($course, 'editingteacher');
        $item = $generator->create_grade_item(['courseid' => $course->id]);
        return [$course, $teacher, \grade_item::fetch(['id' => $item->id])];
    }

    /**
     * Enrol a student and grade them, which records their grade history.
     *
     * @param \stdClass $course
     * @param \grade_item $item
     * @param array $record Fields for the new user.
     * @return \stdClass The student.
     */
    private function create_graded_student(\stdClass $course, \grade_item $item, array $record = []): \stdClass {
        $student = self::getDataGenerator()->create_and_enrol($course, 'student', $record);
        $item->update_final_grade($student->id, 50, 'test');
        return $student;
    }

    /**
     * Only users with grade history in the course are listed.
     */
    public function test_users_with_history_are_listed(): void {
        $this->resetAfterTest();
        $this->add_class_routes_to_route_loader(users::class);

        [$course, $teacher, $item] = $this->create_course_with_grade_item();
        $graded = $this->create_graded_student($course, $item, ['firstname' => 'Graded', 'lastname' => 'Student']);
        self::getDataGenerator()->create_and_enrol($course, 'student');

        $this->setUser($teacher);
        $response = $this->process_api_request('GET', "/users?course={$course->id}");

        $this->assert_valid_response($response);
        $payload = $this->decode_response($response, true);
        $this->assertSame(1, $payload['totalusers']);
        $this->assertCount(1, $payload['users']);
        $this->assertEquals($graded->id, $payload['users'][0]['id']);
        $this->assertSame('Graded Student', $payload['users'][0]['fullname']);
        $this->assertNotEmpty($payload['users'][0]['profileimageurl']);
    }

    /**
     * The search text narrows the list.
     */
    public function test_users_search(): void {
        $this->resetAfterTest();
        $this->add_class_routes_to_route_loader(users::class);

        [$course, $teacher, $item] = $this->create_course_with_grade_item();
        $this->create_graded_student($course, $item, ['firstname' => 'Alice']);
        $bob = $this->create_graded_student($course, $item, ['firstname' => 'Bob']);

        $this->setUser($teacher);
        $response = $this->process_api_request('GET', "/users?course={$course->id}&search=Bob");

        $this->assert_valid_response($response);
        $payload = $this->decode_response($response, true);
        $this->assertSame(1, $payload['totalusers']);
        $this->assertEquals($bob->id, $payload['users'][0]['id']);
    }

    /**
     * Results come back one page at a time.
     */
    public function test_users_paging(): void {
        $this->resetAfterTest();
        $this->add_class_routes_to_route_loader(users::class);

        [$course, $teacher, $item] = $this->create_course_with_grade_item();
        for ($i = 0; $i <= users::PERPAGE; $i++) {
            $this->create_graded_student($course, $item);
        }

        $this->setUser($teacher);
        $first = $this->decode_response($this->process_api_request('GET', "/users?course={$course->id}"), true);
        $second = $this->decode_response($this->process_api_request('GET', "/users?course={$course->id}&page=1"), true);

        $this->assertSame(users::PERPAGE + 1, $first['totalusers']);
        $this->assertCount(users::PERPAGE, $first['users']);
        $this->assertCount(1, $second['users']);
    }

    /**
     * Someone who cannot view the report cannot list its users.
     */
    public function test_users_requires_capability(): void {
        $this->resetAfterTest();
        $this->add_class_routes_to_route_loader(users::class);

        [$course, , $item] = $this->create_course_with_grade_item();
        $student = $this->create_graded_student($course, $item);

        $this->setUser($student);
        $response = $this->process_api_request('GET', "/users?course={$course->id}");

        $this->assert_access_denied_response($response);
    }

    /**
     * The route needs the grade read scope.
     */
    public function test_required_scopes(): void {
        $this->assert_route_required_scopes(
            [['core_grades:grade:read']],
            [users::class, 'get_users'],
        );
    }
}
