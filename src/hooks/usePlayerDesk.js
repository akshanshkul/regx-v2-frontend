import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import api from '../services/api';
import useDebouncedValue from './useDebouncedValue';

const NO_FILTERS = { from: '', to: '', parameters: {} };

/**
 * The players of one form, a page at a time, for a desk that deals with each of
 * them once: checked in, or weighed.
 *
 * `done` is what the server calls having been dealt with ('attended' or
 * 'weighed'): the name of its filter and of its count.
 */
const usePlayerDesk = (form, done) => {
    const [tab, setTab] = useState('all');
    const [search, setSearch] = useState('');
    const [filters, setFilters] = useState(NO_FILTERS);
    const [sort, setSort] = useState({ field: 'created_at', dir: 'desc' });
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(25);
    const [refresh, setRefresh] = useState(0);
    const [state, setState] = useState({ loading: true, failed: false, rows: [], meta: null, scanLabel: null, optionLists: {} });
    const [choices, setChoices] = useState([]);
    const hasChoices = useRef(false);

    const term = useDebouncedValue(search.trim(), 350);
    const filterKey = JSON.stringify(filters);

    useEffect(() => {
        const request = new AbortController();
        const { from, to, parameters } = JSON.parse(filterKey);
        const params = {
            // Only what the desk shows, with each list of category choices sent once.
            slim: 1, sharedOptions: 1, deskFilters: hasChoices.current ? undefined : 1,
            page, perPage, sort: sort.field, dir: sort.dir,
            search: term || undefined,
            [done]: tab === 'done' ? 'yes' : tab === 'pending' ? 'no' : undefined,
            attendedFrom: from || undefined,
            attendedTo: to || undefined,
        };

        Object.entries(parameters).forEach(([key, value]) => {
            if (value) params[`parameters[${key}]`] = value;
        });

        setState((current) => ({ ...current, loading: true }));

        api.get(`/forms/${form.id}/submissions`, { params, signal: request.signal })
            .then((response) => {
                if (request.signal.aborted) return;

                if (response.deskFilters) {
                    hasChoices.current = true;
                    setChoices(response.deskFilters);
                }
                setState({
                    loading: false, failed: false, rows: response.data ?? [], meta: response.meta ?? null,
                    scanLabel: response.scanLabel ?? null, optionLists: response.optionLists ?? {},
                });
            })
            .catch(() => {
                // A newer request replacing this one is not a failure.
                if (request.signal.aborted) return;

                setState((current) => ({ ...current, loading: false, failed: true }));
                toast.error('Failed to load players');
            });

        return () => request.abort();
    }, [form.id, done, tab, page, perPage, term, sort, filterKey, refresh]);

    const reload = useCallback(() => setRefresh((n) => n + 1), []);

    /** Puts a saved change on screen at once. `step` is how it moves the done count. */
    const patch = useCallback((id, changes, step = 0) => {
        setState((current) => ({
            ...current,
            rows: current.rows.map((row) => (row.id === id ? { ...row, ...changes } : row)),
            meta: current.meta && { ...current.meta, [done]: (current.meta[done] ?? 0) + step },
        }));

        // The player no longer belongs in this list, and everyone after them has
        // moved up a place: without a reload the next page would skip someone.
        if (tab !== 'all' && step !== 0) setRefresh((n) => n + 1);
    }, [done, tab]);

    const change = (apply) => (...values) => {
        apply(...values);
        setPage(1);
    };

    const registered = state.meta?.registered ?? form.submission_count ?? null;
    const doneCount = state.meta?.[done] ?? null;

    return {
        ...state,
        choices,
        tab,
        search,
        filters,
        sort,
        perPage,
        reload,
        patch,
        setPage,
        filtered: Boolean(search || filters.from || filters.to || Object.values(filters.parameters).some(Boolean)),
        counts: {
            all: registered,
            done: doneCount,
            pending: registered === null || doneCount === null ? null : Math.max(0, registered - doneCount),
        },
        setTab: change((next) => {
            setTab(next);
            // Someone still to arrive has no arrival date to filter by.
            if (next === 'pending') setFilters((current) => ({ ...current, from: '', to: '' }));
        }),
        setSearch: change(setSearch),
        setPerPage: change(setPerPage),
        setDates: change((dates) => setFilters((current) => ({ ...current, ...dates }))),
        setChoice: change((key, value) => setFilters((current) => {
            const parameters = { ...current.parameters, [key]: value };

            // What hung on the old answer means nothing under the new one.
            const clearBelow = (parent) => choices.filter((item) => item.parent === parent).forEach((item) => {
                delete parameters[item.key];
                clearBelow(item.key);
            });
            clearBelow(key);

            return { ...current, parameters };
        })),
        sortBy: change((field) => setSort((current) => ({ field, dir: current.field === field && current.dir === 'desc' ? 'asc' : 'desc' }))),
        clear: change(() => {
            setSearch('');
            setFilters(NO_FILTERS);
        }),
    };
};

export default usePlayerDesk;
