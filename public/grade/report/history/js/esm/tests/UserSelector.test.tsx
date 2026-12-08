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

import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {getRequestedStrings} from '@moodle/lms/core/stringUtils';
import UserSelector from '../src/UserSelector';

type Option = {value: string; label: string; email?: string; avatar?: {imageSrc?: string}};

type ComboboxProps = {
    label: string;
    options: Option[];
    selectedOptions?: Option[];
    value: string[];
    onValueChange: (value: string[]) => void;
    onInputChange: (value: string) => void;
    filterOptions: (options: Option[], input: string) => Option[];
    loading: boolean;
    removeLabel: (label: string) => string;
    loadingLabel: string;
    noResultsLabel: (input: string) => string;
    resultsAnnouncement: (count: number) => string;
    onFocus: () => void;
};

// The design system can't be loaded by Jest (MDL-90797), so this stands in for its Combobox:
// it lists the options that aren't chosen, shows the chosen ones as removable tags, and
// reports typing and choices through the same callbacks.
jest.mock('@moodlehq/design-system', () => {
    const {forwardRef, useState} = jest.requireActual<typeof import('react')>('react');
    return {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        Combobox: forwardRef<HTMLInputElement, ComboboxProps>((props, ref) => {
            const [input, setInput] = useState('');
            const chosen = props.value.map(value => [...props.options, ...props.selectedOptions ?? []]
                .find(option => option.value === value)!);
            const listed = props.filterOptions(props.options, input).filter(option => !props.value.includes(option.value));
            const type = (text: string) => {
                setInput(text);
                props.onInputChange(text);
            };

            let status;
            if (props.loading) {
                status = props.loadingLabel;
            } else if (listed.length === 0) {
                status = props.noResultsLabel(input);
            } else {
                status = props.resultsAnnouncement(listed.length);
            }

            return (
                <div>
                    {chosen.map(option => (
                        <span key={option.value}>
                            <img src={option.avatar?.imageSrc} alt='' />
                            {option.label}
                            <span>{option.email}</span>
                            <button
                                type='button'
                                aria-label={props.removeLabel(option.label)}
                                onClick={() => {
                                    props.onValueChange(props.value.filter(value => value !== option.value));
                                }}
                            />
                        </span>
                    ))}
                    <input
                        ref={ref}
                        role='combobox'
                        aria-label={props.label}
                        value={input}
                        onFocus={props.onFocus}
                        onChange={event => {
                            type(event.target.value);
                        }}
                    />
                    <div role='status'>{status}</div>
                    <div role='listbox'>
                        {listed.map(option => (
                            <div
                                key={option.value}
                                role='option'
                                aria-selected={false}
                                onClick={() => {
                                    props.onValueChange([...props.value, option.value]);
                                    type('');
                                }}
                            >
                                <img src={option.avatar?.imageSrc} alt='' />
                                {option.label}
                                <span>{option.email}</span>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }),
    };
}, {virtual: true});

type User = {userid: number; fullname: string; profileimageurl: string; extrafields: string};

const user = (id: number): User => ({
    userid: id,
    fullname: `Student ${id}`,
    profileimageurl: `https://example.com/pic/${id}`,
    extrafields: `s${id}@example.com`,
});

const fetchMock = jest.fn();

/** Users the mocked users_ajax.php returns, keyed by search text. */
let results: Record<string, User[]>;

/**
 * Render the selector inside a filter form, letting the suspended strings resolve.
 *
 * @param selectedusers The users already selected.
 */
const renderSelector = async (selectedusers: User[] = []) => {
    await act(async () => {
        render(
            <form>
                <input type='hidden' name='userids' defaultValue={selectedusers.map(({userid}) => userid).join(',')} />
                <UserSelector courseid={2} selectedusers={selectedusers} placeholder='Search by name' />
            </form>,
        );
    });
};

/** Move focus to the field, which starts the first search. */
const focusSelector = () => {
    fireEvent.focus(screen.getByRole('combobox', {name: 'Select users'}));
};

const userids = () => document.querySelector<HTMLInputElement>('input[name="userids"]')!.value;

beforeEach(() => {
    [
        ['selectusers', 'gradereport_history', 'Select users'],
        ['showusers', 'gradereport_history', 'Show users'],
        ['removeselecteduser', 'gradereport_history', 'Remove {$a}'],
        ['foundoneuser', 'gradereport_history', '1 user found'],
        ['foundnusers', 'gradereport_history', '{$a} users found'],
        ['errajaxsearch', 'gradereport_history', 'Error when searching users'],
        ['clearall', 'core', 'Clear all'],
        ['loading', 'core', 'Loading'],
        ['noresults', 'core', 'No results'],
        ['nomatchingusers', 'core', 'No users match \'{$a}\''],
    ].forEach(([identifier, component, text]) => {
        mockString(identifier, component, text);
    });

    results = {'': [user(1), user(2)]};
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url: string) => {
        const users = results[new URL(url).searchParams.get('search')!];
        // Like users_ajax.php, failures still come back as JSON, without success.
        const body = users
            ? {success: true, error: '', response: {users, totalusers: users.length}}
            : {error: 'Error', errorcode: 'invalidrecord'};
        return {json: async () => body} as unknown as Response;
    });
    global.fetch = fetchMock;
});

describe('gradereport_history/UserSelector', () => {
    it('requests all of its strings at once', async () => {
        const strings = [
            ['selectusers', 'gradereport_history'],
            ['showusers', 'gradereport_history'],
            ['removeselecteduser', 'gradereport_history'],
            ['foundoneuser', 'gradereport_history'],
            ['foundnusers', 'gradereport_history'],
            ['errajaxsearch', 'gradereport_history'],
            ['clearall', 'core'],
            ['loading', 'core'],
            ['noresults', 'core'],
            ['nomatchingusers', 'core'],
        ];
        // No string ever arrives, so a component that waits for each before asking for the next asks for one.
        strings.forEach(([identifier, component]) => {
            mockPendingString(identifier, component);
        });

        await renderSelector();

        const requested = jest.mocked(getRequestedStrings).mock.calls.flat(2).map(({key, component}) => [key, component]);
        expect(requested).toEqual(expect.arrayContaining(strings));
    });

    it('waits for the field to get focus before searching', async () => {
        await renderSelector();
        // Give a search started on load time to be sent.
        await act(async () => new Promise(resolve => {
            setTimeout(resolve, 50);
        }));
        expect(fetchMock).not.toHaveBeenCalled();

        focusSelector();

        expect(await screen.findByRole('option', {name: /Student 1/u})).toBeInTheDocument();
    });

    it('offers the users with grade history', async () => {
        await renderSelector();
        focusSelector();

        const option = await screen.findByRole('option', {name: /Student 1/u});
        expect(option).toHaveTextContent('s1@example.com');
        expect(option.querySelector('img')).toHaveAttribute('src', 'https://example.com/pic/1');
        expect(screen.getByRole('option', {name: /Student 2/u})).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('2 users found');
        const requested = new URL(fetchMock.mock.calls[0][0] as string);
        expect(requested.pathname).toMatch(/\/grade\/report\/history\/users_ajax\.php$/u);
        expect(Object.fromEntries(requested.searchParams)).toEqual(expect.objectContaining({id: '2', search: ''}));
        expect(requested.searchParams.get('sesskey')).toBeTruthy();
    });

    it('searches for users on the server as the user types', async () => {
        results['Student 2'] = [user(2)];
        await renderSelector();
        focusSelector();
        await screen.findByRole('option', {name: /Student 1/u});

        fireEvent.change(screen.getByRole('combobox', {name: 'Select users'}), {target: {value: 'Student 2'}});

        await waitFor(() => {
            expect(screen.queryByRole('option', {name: /Student 1/u})).not.toBeInTheDocument();
        });
        expect(screen.getByRole('option', {name: /Student 2/u})).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('1 user found');
    });

    it('says when no users match the search', async () => {
        results.zzz = [];
        await renderSelector();
        focusSelector();
        await screen.findByRole('option', {name: /Student 1/u});

        fireEvent.change(screen.getByRole('combobox', {name: 'Select users'}), {target: {value: 'zzz'}});

        expect(await screen.findByText('No users match \'zzz\'')).toBeInTheDocument();
    });

    it('writes the chosen users to the filter form', async () => {
        await renderSelector();
        focusSelector();

        fireEvent.click(await screen.findByRole('option', {name: /Student 2/u}));
        fireEvent.click(await screen.findByRole('option', {name: /Student 1/u}));

        expect(userids()).toBe('2,1');
        expect(screen.getByRole('button', {name: 'Remove Student 2'})).toBeInTheDocument();
    });

    it('shows the users already selected, and lets them be removed', async () => {
        await renderSelector([user(1)]);
        focusSelector();
        await screen.findByRole('option', {name: /Student 2/u});
        expect(screen.queryByRole('option', {name: /Student 1/u})).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Remove Student 1'}));

        expect(userids()).toBe('');
        expect(await screen.findByRole('option', {name: /Student 1/u})).toBeInTheDocument();
    });

    it('shows the picture and identity of a selected user that the search does not list', async () => {
        await renderSelector([user(30)]);

        const tag = screen.getByRole('button', {name: 'Remove Student 30'}).parentElement!;
        expect(tag).toHaveTextContent('s30@example.com');
        expect(tag.querySelector('img')).toHaveAttribute('src', 'https://example.com/pic/30');
    });

    it('announces an error when the users cannot be loaded', async () => {
        results = {};
        await renderSelector();
        focusSelector();

        await waitFor(() => {
            expect(screen.getByRole('status')).toHaveTextContent('Error when searching users');
        });
    });
});
