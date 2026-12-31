import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CalendarDays, ChevronDown, CircleCheck, CircleX, ClipboardList, Clock, Loader2, Lock, MapPin, Search, SearchX, X } from 'lucide-react';
// The same two typefaces as the event's public fixture screens.
import '@fontsource-variable/oswald';
import '@fontsource-variable/exo-2';
import api from '../../services/api';
import Spinner from '../../shared/components/Spinner';
import FormHead from '../../shared/forms/FormHead';
import { formatDate } from '../../shared/utils/dates';

const BODY = "[font-family:'Exo_2_Variable',sans-serif] text-regx-dark";
const DISPLAY = "[font-family:'Oswald_Variable','Arial_Narrow',sans-serif]";
const FOCUS = 'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-regx-orange';
const BUTTON = `inline-flex items-center justify-center gap-2 rounded-lg bg-regx-dark px-7 text-lg font-semibold text-white transition-colors hover:bg-gray-700 disabled:opacity-70 ${FOCUS}`;

const STATUS = {
    good: { Icon: CircleCheck, band: 'bg-green-700 text-white', text: 'text-green-700' },
    wait: { Icon: Clock, band: 'bg-amber-400 text-regx-dark', text: 'text-amber-700' },
    bad: { Icon: CircleX, band: 'bg-red-700 text-white', text: 'text-red-700' },
};

/** Up to this many are shown open. A whole team is easier to look through as a list. */
const MOST_OPEN = 3;

const messageOf = (error, fallback) =>
    Object.values(error?.response?.data?.messages ?? {})[0] || error?.response?.data?.message || fallback;

/** What is below the name: the categories entered, and the details the organiser shows. */
const PassDetails = ({ item }) => (
    <div className="border-t-2 border-dashed border-gray-300 px-5 py-5 space-y-5">
        {item.locked && <p>The details of this registration cannot be shown yet. Please ask the organiser.</p>}

        {item.categories.length > 0 && (
            <section>
                <h3 className="text-sm text-gray-600">{item.categories.length === 1 ? 'Category' : 'Categories'}</h3>
                <ul className="mt-2 divide-y divide-gray-200">
                    {item.categories.map((category) => (
                        <li key={category} className="flex flex-wrap gap-1.5 py-2.5 first:pt-0 last:pb-0">
                            {category.split(' · ').map((part, i) => (
                                <span key={i} className="rounded bg-gray-100 px-2.5 py-1 font-semibold break-words min-w-0">{part}</span>
                            ))}
                        </li>
                    ))}
                </ul>
            </section>
        )}

        {item.details.length > 0 && (
            <dl className="grid grid-flow-row-dense grid-cols-2 gap-x-6 gap-y-4">
                {item.details.map(({ label, value }, i) => (
                    <div key={i} className={`min-w-0 ${value.length > 16 || label.length > 24 ? 'col-span-2' : ''}`}>
                        <dt className="text-sm text-gray-600 break-words">{label}</dt>
                        <dd className="mt-0.5 font-semibold [overflow-wrap:anywhere]">{value}</dd>
                    </div>
                ))}
            </dl>
        )}
    </div>
);

/**
 * One registration, as an entry pass: first whether they are in, then who, then
 * the rest. It holds only what the organiser chose to show. What is hidden never
 * reaches the browser: the server sends it already covered.
 */
const Pass = ({ item, folded }) => {
    const title = item.name || item.reference || 'Registration';
    const number = item.reference !== title && item.reference;
    const hasMore = item.locked || item.categories.length > 0 || item.details.length > 0;
    const { Icon, band, text } = STATUS[item.status?.tone] ?? {};

    if (folded) {
        const Box = hasMore ? 'details' : 'div';
        const Row = hasMore ? 'summary' : 'div';

        return (
            <Box className="group rounded-lg border border-gray-300 bg-white">
                <Row className={`flex items-center gap-3 rounded-lg px-4 py-3 list-none [&::-webkit-details-marker]:hidden ${hasMore ? `cursor-pointer hover:bg-gray-50 ${FOCUS}` : ''}`}>
                    <div className="min-w-0 flex-1">
                        <p className={`${DISPLAY} text-xl font-semibold leading-tight break-words`}>{title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm">
                            {number && <span className="break-all text-gray-600">{number}</span>}
                            {item.status && <span className={`inline-flex items-center gap-1 font-semibold ${text}`}><Icon className="w-4 h-4" aria-hidden="true" /> {item.status.label}</span>}
                        </p>
                    </div>
                    {hasMore && <ChevronDown className="w-5 h-5 shrink-0 text-gray-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />}
                </Row>
                {hasMore && <PassDetails item={item} />}
            </Box>
        );
    }

    return (
        <article className="overflow-hidden rounded-xl border border-gray-300 bg-white [clip-path:inset(0)] transition-[clip-path] duration-500 ease-out starting:[clip-path:inset(0_0_100%_0)] motion-reduce:transition-none">
            {item.status && (
                <p className={`${DISPLAY} ${band} flex items-center gap-2.5 px-5 py-3 text-2xl font-semibold`}>
                    <Icon className="w-7 h-7 shrink-0" aria-hidden="true" /> {item.status.label}
                </p>
            )}
            <div className="px-5 py-5">
                <h2 className={`${DISPLAY} text-3xl sm:text-4xl font-bold leading-[1.15] [overflow-wrap:anywhere]`}>{title}</h2>
                {number && <p className="mt-1.5 text-lg font-semibold text-gray-600 break-all">{number}</p>}
            </div>
            {hasMore && <PassDetails item={item} />}
        </article>
    );
};

/**
 * A form's search page: /search/{token}
 *
 * Anyone with the link finds a registration by typing the whole of its number,
 * its email address or whatever else the organiser allows. The organiser makes
 * the link, picks what it shows and can switch it off.
 */
const PublicSearch = () => {
    const { token } = useParams();
    const [page, setPage] = useState({ loading: true, data: null, closed: false });
    const [query, setQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState('');
    const [found, setFound] = useState(null); // { query, results, more }
    const main = useRef(null);
    const input = useRef(null);

    const load = useCallback(() => {
        api.get(`/public/search/${token}`)
            .then((payload) => setPage({ loading: false, data: payload.data, closed: false }))
            .catch((e) => setPage({ loading: false, data: null, closed: e?.response?.status === 404 }));
    }, [token]);

    useEffect(load, [load]);

    // On a phone the answer comes up below the fold: bring it into view, with the search box still above it.
    useEffect(() => {
        if (!found) return;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        main.current?.scrollIntoView({ behavior: still ? 'instant' : 'smooth', block: 'start' });
    }, [found]);

    const retry = () => {
        setPage({ loading: true, data: null, closed: false });
        load();
    };

    const search = async (event) => {
        event.preventDefault();
        const text = query.trim();

        setError(text ? '' : `Type your ${page.data.searchBy}.`);
        if (!text) input.current?.focus();
        if (!text || searching) return;

        // On a phone the keyboard would otherwise stay over the answer.
        document.activeElement?.blur();
        setSearching(true);

        try {
            const payload = await api.post(`/public/search/${token}/find`, { query: text });
            setFound({ query: text, ...payload.data });
        } catch (e) {
            setFound(null);
            if (e?.response?.status === 404) setPage({ loading: false, data: null, closed: true });
            else setError(messageOf(e, 'Could not search just now. Check your internet and try again.'));
        } finally {
            setSearching(false);
        }
    };

    if (page.loading) {
        return <div className="min-h-dvh bg-gray-100 grid place-items-center"><Spinner /></div>;
    }

    if (!page.data) {
        return (
            <div className={`${BODY} min-h-dvh bg-gray-100 grid place-items-center px-6`}>
                <FormHead seo={{ title: 'Find your registration', description: 'Look up a registration.', robots: 'noindex, nofollow' }} />
                <main className="max-w-md">
                    <SearchX className="w-12 h-12 text-regx-orange" aria-hidden="true" />
                    <h1 className={`${DISPLAY} mt-4 text-3xl font-bold leading-tight`}>{page.closed ? 'This search page is not available' : 'Could not open this page'}</h1>
                    <p className="mt-3 text-lg text-gray-700">
                        {page.closed ? 'The organiser may have switched it off. Check the link, or ask them about it.' : 'Check your internet and try again.'}
                    </p>
                    {!page.closed && <button type="button" onClick={retry} className={`${BUTTON} mt-6 h-13`}>Try again</button>}
                </main>
            </div>
        );
    }

    const { form, event, searchBy } = page.data;
    const title = event?.name || form;
    const about = [
        [CalendarDays, event?.date && formatDate(event.date)],
        [MapPin, event?.venue?.trim().replace(/\s+,/g, ',')],
        // Many organisers give the form and the event one name.
        [ClipboardList, form?.trim().toLowerCase() !== title?.trim().toLowerCase() && form],
    ].filter(([, text]) => text);

    return (
        <div className={`${BODY} min-h-dvh bg-gray-100 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}>
            <FormHead seo={{ title: `Find your registration — ${title}`, description: `Look up a registration for ${title}.`, image: event?.logoUrl, robots: 'noindex, nofollow' }} />

            <header className="bg-regx-orange px-5 py-7 sm:px-10 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:px-12 lg:py-12 lg:flex lg:flex-col lg:justify-between">
                {event?.logoUrl && <img src={event.logoUrl} alt="" className="mb-5 w-16 h-16 lg:w-28 lg:h-28 rounded-lg bg-white object-contain p-1" />}
                <div className="lg:mt-auto">
                    <p className={`${DISPLAY} text-[2.125rem] sm:text-5xl lg:text-[clamp(2.25rem,3.6vw,4.5rem)] font-bold leading-[1.12] text-white text-balance [overflow-wrap:anywhere]`}>{title}</p>
                    {about.length > 0 && (
                        <ul className="mt-5 lg:mt-8 space-y-1.5 text-lg font-semibold leading-snug">
                            {about.map(([Icon, text]) => (
                                <li key={text} className="flex items-start gap-2.5">
                                    <Icon className="mt-0.5 w-5 h-5 shrink-0" aria-hidden="true" />
                                    <span className={`min-w-0 break-words ${Icon === MapPin ? 'capitalize' : ''}`}>{text}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </header>

            <main ref={main} className="px-5 py-7 sm:px-10 lg:px-16 lg:py-24">
                <div className="mx-auto max-w-xl lg:mx-0">
                    <h1 className={`${DISPLAY} text-3xl lg:text-5xl font-bold leading-tight`}>Find your registration</h1>

                    <form onSubmit={search} noValidate className="mt-5 lg:mt-8">
                        <label htmlFor="search-query" className="block text-lg font-semibold break-words">{searchBy.charAt(0).toUpperCase() + searchBy.slice(1)}</label>
                        <div className="mt-2.5 flex flex-col gap-3 sm:flex-row">
                            <div className="relative min-w-0 flex-1">
                                <input
                                    ref={input}
                                    id="search-query"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    aria-describedby={error ? 'search-error' : 'search-help'}
                                    aria-invalid={error !== ''}
                                    autoComplete="off"
                                    autoCapitalize="none"
                                    autoCorrect="off"
                                    spellCheck={false}
                                    enterKeyHint="search"
                                    maxLength={160}
                                    className={`h-14 w-full rounded-lg border-2 bg-white pl-4 pr-12 text-xl font-semibold outline-none focus:border-regx-orange focus:ring-3 focus:ring-regx-orange/25 ${error ? 'border-red-700' : 'border-regx-dark'}`}
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => { setQuery(''); setError(''); input.current?.focus(); }}
                                        className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-gray-600 hover:bg-gray-100 hover:text-regx-dark ${FOCUS}`}
                                        aria-label="Clear"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                )}
                            </div>
                            <button type="submit" disabled={searching} className={`${BUTTON} h-14 shrink-0`}>
                                {searching ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <Search className="w-5 h-5" aria-hidden="true" />} Search
                            </button>
                        </div>
                        {error
                            ? <p id="search-error" role="alert" className="mt-2.5 font-semibold text-red-700">{error}</p>
                            : <p id="search-help" className="mt-2.5 text-gray-600">Type all of it. Capitals do not matter.</p>}
                    </form>

                    <div aria-live="polite" className="mt-7 space-y-4">
                        {found?.results.length === 0 && (
                            <div className="border-l-4 border-regx-orange pl-4 py-1">
                                <p className={`${DISPLAY} text-2xl font-semibold leading-snug [overflow-wrap:anywhere]`}>No registration found for “{found.query}”</p>
                                <ul className="mt-2.5 list-disc space-y-1 pl-5 text-gray-700">
                                    <li>Check it for a typing mistake.</li>
                                    <li>You can search by {searchBy}.</li>
                                    {searchBy.includes('registration number') && <li>Your registration number was shown when you finished registering.</li>}
                                </ul>
                            </div>
                        )}
                        {found?.results.length > 1 && (
                            <p className={`${DISPLAY} text-2xl font-semibold`}>
                                {found.more ? `Showing the newest ${found.results.length} registrations` : `${found.results.length} registrations found`}
                            </p>
                        )}
                        {found && (
                            <div key={found.query} className={found.results.length > MOST_OPEN ? 'space-y-2' : 'space-y-5'}>
                                {found.results.map((item, i) => <Pass key={i} item={item} folded={found.results.length > MOST_OPEN} />)}
                            </div>
                        )}
                    </div>

                    {found?.results.some((item) => item.details.some(({ value }) => value.includes('•••••'))) && (
                        <p className="mt-5 flex items-start gap-2 text-sm text-gray-600">
                            <Lock className="mt-0.5 w-4 h-4 shrink-0" aria-hidden="true" /> Mobile numbers and email addresses are partly hidden.
                        </p>
                    )}
                </div>
            </main>
        </div>
    );
};

export default PublicSearch;
