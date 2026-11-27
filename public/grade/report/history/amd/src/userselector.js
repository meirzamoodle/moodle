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
 * @module     gradereport_history/userselector
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Config from 'core/config';
import ModalEvents from 'core/modal_events';
import ModalSaveCancel from 'core/modal_save_cancel';
import Pending from 'core/pending';
import Templates from 'core/templates';
import {addIconToContainerRemoveOnCompletion} from 'core/loadingicon';
import {getString} from 'core/str';

const SELECTORS = {
    trigger: '.gradereport_history_plugin .selectortrigger',
    userids: 'input[name="userids"]',
    userfullnames: 'input[name="userfullnames"]',
    selectednames: '.selectednames',
    search: '[data-region="search"]',
    count: '[data-region="count"]',
    users: '[data-region="users"]',
    loadmore: '[data-action="loadmore"]',
    checkbox: 'input[data-userid]',
};

/**
 * Get the text describing how many users were found.
 *
 * @param {Number} total
 * @returns {Promise<String>}
 */
const getCountString = (total) => {
    if (total === 0) {
        return getString('noresults');
    }
    if (total === 1) {
        return getString('foundoneuser', 'gradereport_history');
    }
    return getString('foundnusers', 'gradereport_history', total);
};

/**
 * Set up the user selector.
 *
 * @param {Number} courseid
 * @param {Object} selectedusers The users already selected, as user id => full name.
 */
export const init = (courseid, selectedusers) => {
    // The applied selection, and the one being edited while the dialogue is open.
    let selected = new Map(Object.entries(selectedusers));
    let buffer = new Map();
    let page = 0;
    let modalpromise = null;

    /**
     * Fetch a page of users into the dialogue.
     *
     * @param {HTMLElement} root The dialogue.
     * @param {Boolean} append Whether to add the next page rather than start a new search.
     */
    const loadUsers = async(root, append) => {
        const pending = new Pending('gradereport_history/userselector:loadUsers');
        const count = root.querySelector(SELECTORS.count);
        const list = root.querySelector(SELECTORS.users);
        const loadmore = root.querySelector(SELECTORS.loadmore);
        const loaded = append ? list.querySelectorAll(SELECTORS.checkbox).length : 0;

        page = append ? page + 1 : 0;
        if (!append) {
            count.textContent = await getString('loading', 'admin');
        }

        const request = fetch(`${Config.wwwroot}/grade/report/history/users_ajax.php`, {
            method: 'POST',
            body: new URLSearchParams({
                id: courseid,
                search: root.querySelector(SELECTORS.search).search.value,
                page,
                sesskey: Config.sesskey,
            }),
        }).then((response) => response.json()).then((result) => {
            if (!result.success) {
                throw new Error(result.error);
            }
            return result.response;
        });
        // The icon is only removed when its promise resolves, so remove it on failure too.
        addIconToContainerRemoveOnCompletion(list.parentElement, request.catch(() => null));

        try {
            const {users, totalusers} = await request;
            users.forEach((user) => {
                user.checked = buffer.has(String(user.userid));
            });
            const {html, js} = await Templates.renderForPromise('gradereport_history/userselector_users', {users});
            if (append) {
                Templates.appendNodeContents(list, html, js);
                list.querySelectorAll(SELECTORS.checkbox)[loaded]?.focus();
            } else {
                Templates.replaceNodeContents(list, html, js);
                count.textContent = await getCountString(totalusers);
            }
            loadmore.hidden = list.querySelectorAll(SELECTORS.checkbox).length >= totalusers;
        } catch {
            list.replaceChildren();
            loadmore.hidden = true;
            count.textContent = await getString('errajaxsearch', 'gradereport_history');
        }
        pending.resolve();
    };

    /**
     * Copy the selection made in the dialogue to the filter form.
     */
    const applySelection = () => {
        // List users by id, not by the order they were ticked.
        selected = new Map([...buffer].sort(([a], [b]) => a - b));
        const names = [...selected.values()];
        document.querySelector(SELECTORS.userids).value = [...selected.keys()].join(',');
        document.querySelector(SELECTORS.userfullnames).value = names.join(',');
        document.querySelector(SELECTORS.selectednames).textContent = names.join(', ');
    };

    /**
     * Create the dialogue and wire up its controls.
     *
     * @returns {Promise<ModalSaveCancel>}
     */
    const createModal = async() => {
        const modal = await ModalSaveCancel.create({
            title: getString('selectusers', 'gradereport_history'),
            body: Templates.render('gradereport_history/userselector', {}),
            buttons: {save: getString('finishselectingusers', 'gradereport_history')},
        });
        await modal.getBodyPromise();
        const root = modal.getRoot()[0];

        root.querySelector(SELECTORS.search).addEventListener('submit', (e) => {
            e.preventDefault();
            loadUsers(root, false);
        });
        root.querySelector(SELECTORS.loadmore).addEventListener('click', () => loadUsers(root, true));
        root.querySelector(SELECTORS.users).addEventListener('change', (e) => {
            const {userid, fullname} = e.target.dataset;
            if (e.target.checked) {
                buffer.set(userid, fullname);
            } else {
                buffer.delete(userid);
            }
        });
        modal.getRoot().on(ModalEvents.save, applySelection);

        loadUsers(root, false);
        return modal;
    };

    document.querySelector(SELECTORS.trigger).addEventListener('click', async() => {
        buffer = new Map(selected);
        if (modalpromise) {
            // Keep the previous results, but show the applied selection rather than any abandoned changes.
            const modal = await modalpromise;
            modal.getRoot()[0].querySelectorAll(SELECTORS.checkbox).forEach((checkbox) => {
                checkbox.checked = buffer.has(checkbox.dataset.userid);
            });
        } else {
            modalpromise = createModal();
        }
        (await modalpromise).show();
    });
};
