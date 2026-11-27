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
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {
    Suspense,
    use,
    useEffect,
    useId,
    useRef,
    useState,
    type SubmitEvent,
} from 'react';
import {createPortal} from 'react-dom';
import {Avatar, Button} from '@moodlehq/design-system';
import {requireManyAsync} from '@moodle/lms/core/amd';
import Fetch from '@moodle/lms/core/fetch';
import Pending from '@moodle/lms/core/pending';
import String from '@moodle/lms/core/String';
import {getString} from '@moodle/lms/core/stringUtils';

type User = {
    id: number;
    fullname: string;
    profileimageurl: string;
    identity: string;
};

type UsersResponse = {
    users: User[];
    totalusers: number;
};

/** The parts of a core/modal_save_cancel instance used here. */
type Modal = {
    getBody: () => ArrayLike<HTMLElement>;
    getRoot: () => {
        on: (event: string, handler: () => void) => void;
        off: (event: string, handler: () => void) => void;
    };
    show: () => void;
};

type ModalSaveCancel = {
    create: (config: Record<string, unknown>) => Promise<Modal>;
};

type Dialogue = {
    modal: Modal;
    saveevent: string;
};

/** User id => full name. */
type Selection = Map<number, string>;

export type UserSelectorProps = {
    courseid: number;
    /** The users already selected in the filter form. */
    selectedusers: Array<{id: number; fullname: string}>;
};

type UserListProps = {
    courseid: number;
    draft: Selection;
    onToggle: (user: User, checked: boolean) => void;
};

/**
 * Create the dialogue that the user list is rendered into.
 *
 * @returns The modal, and the event it fires when saved.
 */
const createDialogue = async (): Promise<Dialogue> => {
    const [ModalSaveCancel, ModalEvents] = await requireManyAsync(['core/modal_save_cancel', 'core/modal_events']) as [
        ModalSaveCancel,
        {save: string},
    ];
    const modal = await ModalSaveCancel.create({
        title: getString('selectusers', 'gradereport_history'),
        body: '',
        buttons: {save: getString('finishselectingusers', 'gradereport_history')},
    });
    return {modal, saveevent: ModalEvents.save};
};

/**
 * Copy the selection to the filter form, which submits it.
 *
 * @param selection The users to select.
 */
const applySelection = (selection: Selection) => {
    const names = Array.from(selection, ([, name]) => name);
    document.querySelector<HTMLInputElement>('input[name="userids"]')!.value = Array.from(selection, ([id]) => id).join(',');
    document.querySelector<HTMLInputElement>('input[name="userfullnames"]')!.value = names.join(',');
    document.querySelector('.selectednames')!.textContent = names.join(', ');
};

/**
 * The search form and the users it finds.
 *
 * @param props Component props.
 * @returns The dialogue body.
 */
function UserList({courseid, draft, onToggle}: UserListProps) {
    const uniqid = useId();
    // The design system Button takes its label as a string, not as children.
    const searchlabel = use(getString('search'));
    const loadmorelabel = use(getString('loadmoreusers', 'gradereport_history'));
    // A new object for every search, so searching again for the same text reloads.
    const [query, setQuery] = useState({search: '', page: 0});
    const [users, setUsers] = useState<User[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const list = useRef<HTMLUListElement>(null);
    const firstnew = useRef<number | null>(null);

    useEffect(() => {
        let cancelled = false;
        Fetch.performGet('gradereport_history', 'users', {
            params: {
                course: `${courseid}`,
                search: query.search,
                page: `${query.page}`,
            },
        }).then(async response => response.json() as Promise<UsersResponse>).then(result => {
            if (!cancelled) {
                setUsers(previous => query.page > 0 ? [...previous, ...result.users] : result.users);
                setTotal(result.totalusers);
                setFailed(false);
            }

            return undefined;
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

    // Hold Behat until the results are on screen, not just received.
    useEffect(() => {
        if (!loading) {
            return undefined;
        }

        const pending = new Pending('gradereport_history/UserSelector:load');
        return () => {
            pending.resolve();
        };
    }, [loading]);

    useEffect(() => {
        if (firstnew.current === null) {
            return;
        }

        list.current?.querySelectorAll('input')[firstnew.current]?.focus();
        firstnew.current = null;
    }, [users]);

    const search = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const field = event.currentTarget.elements.namedItem('search') as HTMLInputElement;
        setQuery({search: field.value, page: 0});
        setLoading(true);
    };

    const loadMore = () => {
        firstnew.current = users.length;
        setQuery(previous => ({...previous, page: previous.page + 1}));
        setLoading(true);
    };

    let count;
    if (failed) {
        count = <String identifier='errajaxsearch' component='gradereport_history' />;
    } else if (loading && query.page === 0) {
        count = <String identifier='loading' component='admin' />;
    } else if (total === 0) {
        count = <String identifier='noresults' />;
    } else if (total === 1) {
        count = <String identifier='foundoneuser' component='gradereport_history' />;
    } else {
        count = <String identifier='foundnusers' component='gradereport_history' params={total} />;
    }

    return (
        <>
            <form className='d-flex gap-2 mb-3' role='search' onSubmit={search}>
                <input type='search' name='search' className='form-control' aria-label={searchlabel} />
                <Button type='submit' variant='secondary' label={searchlabel} />
            </form>
            <p className='mb-2' aria-live='polite'>{count}</p>
            <div className='gradereport_history_users border-top border-bottom overflow-auto'>
                <ul ref={list} className='list-unstyled mb-0'>
                    {users.map(user => {
                        const id = `usp-${uniqid}-${user.id}`;
                        return (
                            <li key={user.id} className='form-check d-flex align-items-center py-2 border-bottom'>
                                <input
                                    id={id}
                                    type='checkbox'
                                    className='form-check-input me-2'
                                    checked={draft.has(user.id)}
                                    aria-describedby={`${id}-identity`}
                                    onChange={event => {
                                        onToggle(user, event.target.checked);
                                    }}
                                />
                                <label htmlFor={id} className='form-check-label d-flex align-items-center'>
                                    <Avatar className='me-2' imageSrc={user.profileimageurl} />
                                    {user.fullname}
                                </label>
                                <span id={`${id}-identity`} className='ms-2 small text-muted'>{user.identity}</span>
                            </li>
                        );
                    })}
                </ul>
                {!failed && users.length < total && (
                    <Button
                        variant='secondary'
                        className='w-100 my-2'
                        label={loadmorelabel}
                        disabled={loading}
                        onClick={loadMore}
                    />
                )}
            </div>
        </>
    );
}

/**
 * The Select users button, and the dialogue it opens.
 *
 * @param props Component props.
 * @returns The trigger button, plus the dialogue body once it has been opened.
 */
export default function UserSelector({courseid, selectedusers}: UserSelectorProps) {
    const label = use(getString('selectusers', 'gradereport_history'));
    const selected = useRef<Selection>(new Map(selectedusers.map(({id, fullname}) => [id, fullname])));
    const [draft, setDraft] = useState(selected.current);
    const [dialogue, setDialogue] = useState<Dialogue | null>(null);
    const creating = useRef<Promise<Dialogue> | null>(null);

    useEffect(() => {
        if (!dialogue) {
            return undefined;
        }

        const save = () => {
            // List users by id, not by the order they were ticked.
            selected.current = new Map([...draft].sort(([a], [b]) => a - b));
            applySelection(selected.current);
        };

        const root = dialogue.modal.getRoot();
        root.on(dialogue.saveevent, save);
        return () => {
            root.off(dialogue.saveevent, save);
        };
    }, [dialogue, draft]);

    const open = async () => {
        const pending = new Pending('gradereport_history/UserSelector:open');
        // Show the applied selection rather than any changes abandoned last time.
        setDraft(selected.current);
        creating.current ??= createDialogue();
        const created = await creating.current;
        setDialogue(created);
        created.modal.show();
        pending.resolve();
    };

    const toggle = (user: User, checked: boolean) => {
        setDraft(previous => {
            const next = new Map(previous);
            if (checked) {
                next.set(user.id, user.fullname);
            } else {
                next.delete(user.id);
            }

            return next;
        });
    };

    return (
        <>
            <Button variant='secondary' label={label} onClick={open} />
            {dialogue && createPortal(
                <Suspense>
                    <UserList courseid={courseid} draft={draft} onToggle={toggle} />
                </Suspense>,
                dialogue.modal.getBody()[0],
            )}
        </>
    );
}
