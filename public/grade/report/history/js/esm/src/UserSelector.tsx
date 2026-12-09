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
    useState,
} from 'react';
import {Combobox} from '@moodlehq/design-system';
import {loadUsers, type User} from './repository';
import Pending from '@moodle/lms/core/pending';
import {getString} from '@moodle/lms/core/stringUtils';

export type UserSelectorProps = {
    courseid: number;
    /** The users already selected in the filter form, in the shape users_ajax.php returns them. */
    selectedusers: User[];
    /** Says what the search matches. */
    placeholder: string;
};

/** The parts of a design system Option used here. */
type Option = {
    value: string;
    label: string;
    email?: string;
    avatar?: {imageSrc: string};
};

type Found = {
    search: string | null;
    options: Option[];
    failed: boolean;
};

/** How long to wait after the last key press before searching. */
const SEARCH_DELAY = 300;

const toOption = (user: User): Option => ({
    value: String(user.userid),
    label: user.fullname,
    email: user.extrafields,
    avatar: {imageSrc: user.profileimageurl},
});

/**
 * Put a value into a string's {$a} placeholder.
 *
 * The Combobox asks for some of its labels synchronously, so they are fetched once as templates.
 *
 * @param template The string, with its {$a} placeholder.
 * @param value The value to put in it.
 * @returns The string.
 */
const fill = (template: string, value: string | number) => template.replaceAll('{$a}', () => String(value));

/**
 * Pick the users to filter the report by, searching the users with grade history in the course.
 *
 * @param props Component props.
 * @returns The user combobox.
 */
export default function UserSelector({courseid, selectedusers, placeholder}: UserSelectorProps) {
    // Ask for every string before waiting for any, so they load together rather than one after another.
    const [
        label, showusers, removeuser, foundoneuser, foundnusers, errajaxsearch, clearall, loadinglabel, noresults, nomatchingusers,
    ] = [
        getString('selectusers', 'gradereport_history'),
        getString('showusers', 'gradereport_history'),
        getString('removeselecteduser', 'gradereport_history'),
        getString('foundoneuser', 'gradereport_history'),
        getString('foundnusers', 'gradereport_history'),
        getString('errajaxsearch', 'gradereport_history'),
        getString('clearall'),
        getString('loading'),
        getString('noresults'),
        getString('nomatchingusers'),
    ].map(promise => use(promise));

    const input = useRef<HTMLInputElement>(null);
    // Null until the field first gets focus, so the page doesn't wait on a search nobody has asked for yet.
    const [search, setSearch] = useState<string | null>(null);
    // The latest search results, and the search they are for.
    const [found, setFound] = useState<Found>({search: null, options: [], failed: false});
    // The options for the chosen users, so their tags keep a name when a search no longer lists them.
    const [selected, setSelected] = useState<Option[]>(() => selectedusers.map(user => toOption(user)));

    useEffect(() => {
        if (search === null) {
            return;
        }

        let cancelled = false;
        const pending = new Pending('gradereport_history/UserSelector:search');
        const timer = setTimeout(() => {
            loadUsers(courseid, search).then(users => {
                if (!cancelled) {
                    setFound({search, options: users.map(user => toOption(user)), failed: false});
                }

                return undefined;
            }).catch(() => {
                if (!cancelled) {
                    setFound({search, options: [], failed: true});
                }
            }).finally(() => {
                pending.resolve();
            });
        }, search === '' ? 0 : SEARCH_DELAY);
        return () => {
            cancelled = true;
            clearTimeout(timer);
            pending.resolve();
        };
    }, [courseid, search]);

    const changeValue = (values: string[]) => {
        const known = [...selected, ...found.options];
        setSelected(values.map(value => known.find(option => option.value === value)!));
        // The filter form submits the selection, as a comma separated list of user ids.
        const field = input.current!.form!.elements.namedItem('userids') as HTMLInputElement;
        field.value = values.join(',');
    };

    return (
        <Combobox
            ref={input}
            multiple
            hideLabel
            label={label}
            placeholder={placeholder}
            options={found.options}
            selectedOptions={selected}
            value={selected.map(option => option.value)}
            loading={found.search !== search}
            clearLabel={clearall}
            showOptionsLabel={showusers}
            loadingLabel={loadinglabel}
            // The server has already searched.
            filterOptions={(listed: Option[]) => listed}
            removeLabel={(name: string) => fill(removeuser, name)}
            // A failed search is reported where results go, so the live region announces it too.
            noResultsLabel={(text: string) => {
                if (found.failed) {
                    return errajaxsearch;
                }

                return text === '' ? noresults : fill(nomatchingusers, text);
            }}
            resultsAnnouncement={(count: number) => count === 1 ? foundoneuser : fill(foundnusers, count)}
            onInputChange={setSearch}
            onFocus={() => {
                setSearch(current => current ?? '');
            }}
            onValueChange={changeValue}
        />
    );
}
