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
 * Tests for the grade history user selector.
 *
 * @copyright  Meirza Arson <meirza.arson@moodle.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import Fetch from '@moodle/lms/core/fetch';
import UserSelector from '../src/UserSelector';

// Like the real component, Button shows its label prop and ignores children.
jest.mock('@moodlehq/design-system', () => ({
    Avatar: ({imageSrc}: {imageSrc: string}) => <img src={imageSrc} alt='' />,
    Button: ({label, variant, children, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
        label?: string;
        variant?: string;
    }) => (
        <button data-variant={variant} {...props}>{label}</button>
    ),
}), {virtual: true});

type User = {id: number; fullname: string; profileimageurl: string; identity: string};

const user = (id: number): User => ({
    id,
    fullname: `Student ${id}`,
    profileimageurl: `https://example.com/pic/${id}`,
    identity: `s${id}@example.com`,
});

/** Pages of users the mocked route returns, keyed by "search:page". */
let pages: Record<string, {users: User[]; totalusers: number}>;
let saveHandler: (() => void) | null;
let body: HTMLElement;
const show = jest.fn();

/**
 * Render, letting the suspended strings resolve.
 *
 * @param ui The element to render.
 */
const renderSelector = async (ui: React.ReactElement) => {
    await act(async () => {
        render(ui);
    });
};

/**
 * Click the trigger and wait for the dialogue to be shown.
 */
const openSelector = async () => {
    const trigger = await screen.findByRole('button', {name: 'Select users'});
    await act(async () => {
        fireEvent.click(trigger);
    });
    await waitFor(() => {
        expect(show).toHaveBeenCalled();
    });
};

const dialogue = () => within(body);

beforeEach(() => {
    // The filter form fields the selector writes its result to.
    document.body.innerHTML = `
        <input type="hidden" name="userids" value="">
        <input type="hidden" name="userfullnames" value="">
        <span class="selectednames"></span>
    `;
    body = document.createElement('div');
    document.body.append(body);
    saveHandler = null;
    show.mockClear();

    [
        ['selectusers', 'gradereport_history', 'Select users'],
        ['finishselectingusers', 'gradereport_history', 'Finish selecting users'],
        ['foundoneuser', 'gradereport_history', '1 user found'],
        ['foundnusers', 'gradereport_history', '{$a} users found'],
        ['loadmoreusers', 'gradereport_history', 'Load more users...'],
        ['errajaxsearch', 'gradereport_history', 'Error when searching users'],
        ['search', 'core', 'Search'],
        ['noresults', 'core', 'No results'],
        ['loading', 'admin', 'Loading'],
    ].forEach(([identifier, component, text]) => {
        mockString(identifier, component, text);
    });

    pages = {
        ':0': {users: [user(1), user(2)], totalusers: 2},
    };
    jest.spyOn(Fetch, 'performGet').mockImplementation(async (_component, _endpoint, options) => {
        const {search, page} = options!.params!;
        const result = pages[`${search}:${page}`];
        if (!result) {
            throw new Response(null, {status: 500});
        }

        return {json: async () => result} as unknown as Response;
    });

    mockAmdModule('core/modal_events', {save: 'modal-save-cancel:save'});
    mockAmdModule('core/modal_save_cancel', {
        create: jest.fn(async () => ({
            getBody: () => [body],
            getRoot: () => ({
                on: (_event: string, handler: () => void) => {
                    saveHandler = handler;
                },
                off: () => {
                    saveHandler = null;
                },
            }),
            show,
        })),
    });
});

describe('gradereport_history/UserSelector', () => {
    it('lists the users with history and how many were found', async () => {
        await renderSelector(<UserSelector courseid={2} selectedusers={[]} />);
        await openSelector();

        expect(await dialogue().findByLabelText('Student 1')).toBeInTheDocument();
        expect(dialogue().getByLabelText('Student 2')).toBeInTheDocument();
        expect(dialogue().getByText('s1@example.com')).toBeInTheDocument();
        // The Jest string stub does not substitute {$a}.
        expect(dialogue().getByText('{$a} users found')).toBeInTheDocument();
        expect(Fetch.performGet).toHaveBeenCalledWith('gradereport_history', 'users', {
            params: {course: '2', search: '', page: '0'},
        });
    });

    it('searches for users', async () => {
        pages['Student 2:0'] = {users: [user(2)], totalusers: 1};
        await renderSelector(<UserSelector courseid={2} selectedusers={[]} />);
        await openSelector();
        await dialogue().findByLabelText('Student 1');

        fireEvent.change(dialogue().getByRole('searchbox', {name: 'Search'}), {target: {value: 'Student 2'}});
        fireEvent.click(dialogue().getByRole('button', {name: 'Search'}));

        expect(await dialogue().findByText('1 user found')).toBeInTheDocument();
        expect(dialogue().queryByLabelText('Student 1')).not.toBeInTheDocument();
    });

    it('loads more users until all have been listed', async () => {
        pages[':0'] = {users: [user(1)], totalusers: 2};
        pages[':1'] = {users: [user(2)], totalusers: 2};
        await renderSelector(<UserSelector courseid={2} selectedusers={[]} />);
        await openSelector();
        await dialogue().findByLabelText('Student 1');

        fireEvent.click(dialogue().getByRole('button', {name: 'Load more users...'}));

        const second = await dialogue().findByLabelText('Student 2');
        expect(dialogue().getByLabelText('Student 1')).toBeInTheDocument();
        await waitFor(() => {
            expect(second).toHaveFocus();
        });
        expect(dialogue().queryByRole('button', {name: 'Load more users...'})).not.toBeInTheDocument();
    });

    it('writes the saved selection to the filter form in id order', async () => {
        await renderSelector(<UserSelector courseid={2} selectedusers={[]} />);
        await openSelector();

        fireEvent.click(await dialogue().findByLabelText('Student 2'));
        fireEvent.click(dialogue().getByLabelText('Student 1'));
        act(() => saveHandler!());

        expect(document.querySelector<HTMLInputElement>('input[name="userids"]')!.value).toBe('1,2');
        expect(document.querySelector<HTMLInputElement>('input[name="userfullnames"]')!.value).toBe('Student 1,Student 2');
        expect(document.querySelector('.selectednames')!.textContent).toBe('Student 1, Student 2');
    });

    it('discards unsaved changes when reopened', async () => {
        await renderSelector(<UserSelector courseid={2} selectedusers={[{id: 1, fullname: 'Student 1'}]} />);
        await openSelector();

        expect(await dialogue().findByLabelText('Student 1')).toBeChecked();
        fireEvent.click(dialogue().getByLabelText('Student 2'));
        await openSelector();

        expect(dialogue().getByLabelText('Student 1')).toBeChecked();
        expect(dialogue().getByLabelText('Student 2')).not.toBeChecked();
    });

    it('shows an error when the users cannot be loaded', async () => {
        pages = {};
        await renderSelector(<UserSelector courseid={2} selectedusers={[]} />);
        await openSelector();

        expect(await dialogue().findByText('Error when searching users')).toBeInTheDocument();
    });
});
