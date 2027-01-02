import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api';
import useVisibleInterval from '../hooks/useVisibleInterval';
import { useRefreshShortcut } from './useRefreshShortcut';

const REFRESH_SECONDS = 6;

export const messageOf = (error, fallback) =>
    error?.response?.data?.messages?.error
    || Object.values(error?.response?.data?.messages ?? {})[0]
    || error?.response?.data?.message
    || fallback;

/**
 * What a referee link shows, kept up to date. `url` is null while there is
 * nothing to load, and nothing is read while something is being saved (`busy`),
 * so an older answer never replaces the one that came back with the save.
 */
export const useRefereeLink = (url, busy) => {
    const [state, setState] = useState({ loading: true, error: null, data: null });
    const polling = useRef(null);

    const cancelPoll = () => {
        polling.current?.abort();
        polling.current = null;
    };
    const load = useCallback(() => {
        if (!url) {
            setState({ loading: false, error: null, data: null });
            return;
        }

        if (polling.current || busy) return;
        const request = new AbortController();
        polling.current = request;
        api.get(url, { signal: request.signal, timeout: 20000 })
            .then(data => {
                if (!request.signal.aborted) setState({ loading: false, error: null, data });
            })
            .catch(error => {
                if (!request.signal.aborted) setState(s => ({
                    ...s, loading: false, error: messageOf(error, 'Could not reach the server'),
                }));
            })
            .finally(() => {
                if (polling.current === request) polling.current = null;
            });
    }, [url, busy]);

    useRefreshShortcut(load);

    useEffect(() => {
        load();
        return cancelPoll;
    }, [load]);
    useVisibleInterval(load, REFRESH_SECONDS);

    const apply = (payload) => setState({ loading: false, error: null, data: payload });

    return { state, load, apply, cancelPoll };
};
