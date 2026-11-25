import { useEffect, useState } from 'react';
import api from '../../services/api';

const CACHE_TIME_MS = 30_000;
const drawCache = new Map();

const cacheKey = (formId, category) => `${formId}\u0000${category}`;

export const getFixtureDraw = (formId, category) => {
    const key = cacheKey(formId, category);
    const cached = drawCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.promise;

    const entry = { promise: null, expiresAt: Number.POSITIVE_INFINITY };
    entry.promise = api.get(`/forms/${formId}/fixture/draw`, { params: { category } });
    drawCache.set(key, entry);

    entry.promise.then(
        () => {
            if (drawCache.get(key) === entry) entry.expiresAt = Date.now() + CACHE_TIME_MS;
        },
        () => {
            if (drawCache.get(key) === entry) drawCache.delete(key);
        }
    );

    return entry.promise;
};

export const invalidateFixtureDrawCache = (formId, category) => {
    if (category !== undefined) {
        drawCache.delete(cacheKey(formId, category));
        return;
    }

    const prefix = `${formId}\u0000`;
    drawCache.forEach((_, key) => {
        if (key.startsWith(prefix)) drawCache.delete(key);
    });
};

export const cacheFixtureDraw = (formId, category, draw) => {
    drawCache.set(cacheKey(formId, category), {
        promise: Promise.resolve(draw),
        expiresAt: Date.now() + CACHE_TIME_MS,
    });
};

export const useLazyFixtureDraw = (formId, category, refreshKey = 0, enabled = true) => {
    const [element, setElement] = useState(null);
    const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');
    const [state, setState] = useState({ draw: null, loading: false, error: null });

    useEffect(() => {
        if (!enabled || !element || visible) return undefined;

        if (typeof IntersectionObserver === 'undefined') return undefined;

        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                setVisible(true);
                observer.disconnect();
            }
        }, { rootMargin: '0px' });

        observer.observe(element);
        return () => observer.disconnect();
    }, [element, enabled, visible]);

    useEffect(() => {
        if (!enabled || !visible) return undefined;

        let current = true;
        Promise.resolve().then(() => {
            if (current) setState({ draw: null, loading: true, error: null });
        });
        getFixtureDraw(formId, category)
            .then((draw) => {
                if (current) setState({ draw, loading: false, error: null });
            })
            .catch((error) => {
                if (current) setState({ draw: null, loading: false, error });
            });

        return () => { current = false; };
    }, [category, enabled, formId, refreshKey, visible]);

    return { ref: setElement, loadNow: () => setVisible(true), ...state };
};
