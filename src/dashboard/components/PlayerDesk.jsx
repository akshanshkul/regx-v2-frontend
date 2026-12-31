import React from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { Link } from 'react-router-dom';

import { formatDate, parseServerDate } from '../../shared/utils/dates';
import { control, plainButton } from './deskStyles';

const PAGE_SIZES = [10, 25, 50];

const count = (value) => Number(value ?? 0).toLocaleString('en-IN');

/** Every category a registration entered, as short lines like "Senior · 75 kg · Right". */
const categoriesOf = (row) => {
    const lines = (row.entries ?? []).flatMap((grid) => {
        const columns = grid.columns.filter((column) => column.type === 'select');

        return grid.rows.map((entry) => columns.map((column) => entry[column.key]).filter(Boolean).join(' · '));
    });
    const unique = [...new Set(lines.filter(Boolean))];

    return unique.length ? unique : [row.category || row.participantType?.label].filter(Boolean);
};

/** Page numbers to offer around the current one, with gaps as null. */
const pageNumbers = (page, pages) => {
    const near = [1, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages);

    return [...new Set(near)].sort((a, b) => a - b)
        .flatMap((n, i, all) => (i > 0 && n - all[i - 1] > 1 ? [null, n] : [n]));
};

/** The photo taken at the desk, or initials until there is one. */
export const Avatar = ({ row, onOpen }) => {
    const photo = row.attendance?.photoUrl;
    const initials = (row.participant || '').split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join('');

    if (!photo) {
        return (
            <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gray-100 text-xs font-medium text-gray-500">
                {initials || '–'}
            </span>
        );
    }

    if (!onOpen) return <img src={photo} alt="" className="h-9 w-9 shrink-0 rounded-full border border-gray-200 object-cover" />;

    return (
        <button type="button" onClick={onOpen} aria-label={`View photo of ${row.participant || row.reference}`} className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-gray-200">
            <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" />
        </button>
    );
};

/** One mark for every desk: a filled dot once the player has been dealt with. */
const Status = ({ done, labels }) => (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap text-sm ${done ? 'text-gray-900' : 'text-gray-500'}`}>
        <span className={`h-2 w-2 shrink-0 rounded-full ${done ? 'bg-green-600' : 'border border-gray-400'}`} />
        {done ? labels.done : labels.pending}
    </span>
);

const Categories = ({ row }) => {
    const lines = categoriesOf(row);

    if (lines.length === 0) return <span className="text-gray-400">—</span>;

    return (
        <span title={lines.join('\n')}>
            {lines[0]}
            {lines.length > 1 && <span className="text-gray-400"> +{lines.length - 1} more</span>}
        </span>
    );
};

const SortHeader = ({ label, field, sort, onSort }) => {
    const active = sort.field === field;
    const Arrow = sort.dir === 'asc' ? ArrowUp : ArrowDown;

    return (
        <th scope="col" aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined} className="px-4 py-2.5 font-medium">
            <button type="button" onClick={() => onSort(field)} className="inline-flex items-center gap-1 hover:text-gray-900">
                {label}
                <Arrow className={`h-3.5 w-3.5 ${active ? '' : 'opacity-0'}`} />
            </button>
        </th>
    );
};

const Summary = ({ counts, labels }) => {
    const known = counts.all !== null && counts.done !== null;
    const share = known && counts.all > 0 ? Math.min(100, Math.round((counts.done / counts.all) * 100)) : 0;

    return (
        <dl className="grid grid-cols-3 rounded-lg border border-gray-200 bg-white lg:grid-cols-[1fr_1fr_1fr_1.6fr]">
            {[['Registered', counts.all], [labels.done, counts.done], [labels.pending, counts.pending]].map(([label, value], index) => (
                <div key={label} className={`px-4 py-3.5 sm:px-5 ${index > 0 ? 'border-l border-gray-200' : ''}`}>
                    <dt className="text-xs text-gray-500 sm:text-sm">{label}</dt>
                    <dd className="mt-1 text-xl font-semibold tabular-nums text-gray-900 sm:text-2xl">{value === null ? '–' : count(value)}</dd>
                </div>
            ))}
            <div className="col-span-3 border-t border-gray-200 px-4 py-3.5 sm:px-5 lg:col-span-1 lg:border-l lg:border-t-0">
                <dt className="flex justify-between text-xs text-gray-500 sm:text-sm">
                    {labels.share} <span className="tabular-nums text-gray-900">{known ? `${share}%` : '–'}</span>
                </dt>
                <dd className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-100">
                    <div className="h-full bg-green-600" style={{ width: `${share}%` }} />
                </dd>
            </div>
        </dl>
    );
};

/** Gender, then the ages of that gender, then the weights of that age. */
const CategoryFilters = ({ desk }) => {
    const byKey = Object.fromEntries(desk.choices.map((item) => [item.key, item]));

    // "45 kg" is offered once per age group, so it says which until one is chosen.
    const fullLabel = (item, option) => {
        const parent = byKey[item.parent];
        const above = parent && !desk.filters.parameters[parent.key] && parent.options.find((choice) => choice.value === option.parent);

        return above ? `${option.label} · ${fullLabel(parent, above)}` : option.label;
    };

    return desk.choices.map((item) => {
        const chosenAbove = desk.filters.parameters[item.parent];
        const options = chosenAbove ? item.options.filter((option) => option.parent === null || option.parent === chosenAbove) : item.options;

        return (
            <select
                key={item.key}
                value={desk.filters.parameters[item.key] ?? ''}
                onChange={(e) => desk.setChoice(item.key, e.target.value)}
                aria-label={item.label}
                className={`${control} min-w-[8rem] flex-1 sm:w-44 sm:flex-none`}
            >
                <option value="">{item.label}: All</option>
                {options.map((option) => <option key={option.value} value={option.value}>{fullLabel(item, option)}</option>)}
            </select>
        );
    });
};

const Pager = ({ desk }) => {
    const { meta, loading } = desk;
    const current = meta?.page ?? 1;
    const pages = meta?.pages ?? 1;
    const step = 'grid h-8 w-8 place-items-center rounded-md text-gray-600 hover:bg-gray-100 disabled:opacity-40';

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-4 py-3 text-sm text-gray-500">
            <div className="flex items-center gap-4">
                <span className="tabular-nums">{count(meta?.from)}–{count(meta?.to)} of {count(meta?.total)}</span>
                <label className="flex items-center gap-2">
                    Rows
                    <select value={desk.perPage} onChange={(e) => desk.setPerPage(Number(e.target.value))} className="h-8 rounded-md border border-gray-300 bg-white px-1.5 text-gray-700">
                        {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
                    </select>
                </label>
            </div>

            {pages > 1 && (
                <nav aria-label="Pages" className="flex items-center gap-1">
                    <button type="button" aria-label="Previous page" onClick={() => desk.setPage(current - 1)} disabled={current <= 1 || loading} className={step}>
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    {pageNumbers(current, pages).map((n, i) => (n === null ? (
                        <span key={`gap-${i}`} className="px-1">…</span>
                    ) : (
                        <button key={n} type="button" aria-current={n === current ? 'page' : undefined} onClick={() => desk.setPage(n)} disabled={loading} className={`h-8 min-w-8 rounded-md px-2 tabular-nums ${n === current ? 'border border-gray-300 font-medium text-gray-900' : 'text-gray-600 hover:bg-gray-100'}`}>
                            {n}
                        </button>
                    )))}
                    <button type="button" aria-label="Next page" onClick={() => desk.setPage(current + 1)} disabled={current >= pages || loading} className={step}>
                        <ChevronRight className="h-4 w-4" />
                    </button>
                </nav>
            )}
        </div>
    );
};

const Nobody = ({ desk, labels }) => {
    const link = 'text-gray-900 underline underline-offset-2';

    if (desk.failed) return <>The players could not be loaded. <button type="button" onClick={desk.reload} className={link}>Try again</button></>;
    if (desk.filtered) return <>No player matches these filters. <button type="button" onClick={desk.clear} className={link}>Clear filters</button></>;

    return { all: 'No registrations on this form yet.', done: labels.noneDone, pending: labels.nonePending }[desk.tab];
};

/** "8:28 am" over "1 Jan 2027". */
export const When = ({ at }) => (
    <>
        <p className="tabular-nums text-gray-900">{parseServerDate(at)?.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</p>
        <p className="text-gray-500">{formatDate(at)}</p>
    </>
);

/**
 * One form's players, with search, category filters and pages.
 *
 * `desk` comes from usePlayerDesk. `result` is the column for what was recorded
 * ({label, field, render}; `field` makes it sortable), and `actions` draws a
 * row's buttons.
 */
const PlayerDesk = ({ form, page, desk, labels, isDone, result, actions, onPhoto, dates = false }) => {
    const { rows, loading, tab, filters } = desk;
    const dash = <span className="text-gray-400">—</span>;

    return (
        <>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                    <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
                        <Link to={page.to} className="hover:text-gray-900">{page.title}</Link>
                        {form.event_name && <span> / {form.event_name}</span>}
                    </nav>
                    <h1 className="mt-1 text-xl font-semibold text-gray-900">{form.name}</h1>
                </div>

                <button type="button" onClick={desk.reload} disabled={loading} className={plainButton}>
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
                </button>
            </div>

            <Summary counts={desk.counts} labels={labels} />

            <section aria-label="Players" className="mt-5 rounded-lg border border-gray-200 bg-white">
                <div className="flex gap-6 overflow-x-auto overflow-y-hidden border-b border-gray-200 px-4">
                    {[['all', 'All'], ['pending', labels.pending], ['done', labels.done]].map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={tab === key}
                            onClick={() => desk.setTab(key)}
                            className={`whitespace-nowrap border-b-2 py-3 text-sm font-medium ${tab === key ? 'border-regx-orange text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-900'}`}
                        >
                            {label}
                            {desk.counts[key] !== null && <span className="ml-1.5 font-normal tabular-nums text-gray-400">{count(desk.counts[key])}</span>}
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 p-4">
                    <div className="relative w-full sm:w-72">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input type="search" value={desk.search} onChange={(e) => desk.setSearch(e.target.value)} placeholder="Name, mobile, email or ID" aria-label="Search players" className={`${control} w-full pl-8`} />
                    </div>

                    <CategoryFilters desk={desk} />

                    {dates && (
                        <div className="flex w-full items-center gap-2 text-sm text-gray-500 sm:w-auto">
                            <input type="date" aria-label={`${labels.done} from`} value={filters.from} max={filters.to || undefined} disabled={tab === 'pending'} onChange={(e) => desk.setDates({ from: e.target.value })} className={`${control} min-w-0 flex-1 sm:flex-none`} />
                            to
                            <input type="date" aria-label={`${labels.done} until`} value={filters.to} min={filters.from || undefined} disabled={tab === 'pending'} onChange={(e) => desk.setDates({ to: e.target.value })} className={`${control} min-w-0 flex-1 sm:flex-none`} />
                        </div>
                    )}

                    {desk.filtered && (
                        <button type="button" onClick={desk.clear} className="h-9 px-2 text-sm text-gray-600 underline underline-offset-2 hover:text-gray-900">Clear filters</button>
                    )}
                </div>

                {rows.length === 0 && loading && (
                    <div className="divide-y divide-gray-100" role="status" aria-label="Loading players">
                        {[1, 2, 3, 4, 5].map((i) => (
                            <div key={i} className="flex animate-pulse items-center gap-3 px-4 py-3.5">
                                <div className="h-9 w-9 rounded-full bg-gray-100" />
                                <div className="h-3 w-40 rounded bg-gray-100" />
                                <div className="ml-auto h-3 w-24 rounded bg-gray-100" />
                            </div>
                        ))}
                    </div>
                )}

                {rows.length === 0 && !loading && (
                    <div className="px-4 py-14 text-center text-sm text-gray-500"><Nobody desk={desk} labels={labels} /></div>
                )}

                {rows.length > 0 && (
                    <div aria-busy={loading} className={loading ? 'opacity-60 transition-opacity delay-200' : ''}>
                        <table className="hidden w-full text-left text-sm md:table">
                            <thead className="border-b border-gray-200 bg-gray-50 text-gray-500">
                                <tr>
                                    <th scope="col" className="px-4 py-2.5 font-medium">Player</th>
                                    <SortHeader label="Registration ID" field="reference" sort={desk.sort} onSort={desk.sortBy} />
                                    <th scope="col" className="hidden px-4 py-2.5 font-medium xl:table-cell">Category</th>
                                    <SortHeader label={result.label} field={result.field} sort={desk.sort} onSort={desk.sortBy} />
                                    <th scope="col" className="hidden px-4 py-2.5 font-medium lg:table-cell">Status</th>
                                    <th scope="col" className="px-4 py-2.5"><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {rows.map((row) => (
                                    <tr key={row.id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <Avatar row={row} onOpen={onPhoto && (() => onPhoto(row))} />
                                                <div className="min-w-0">
                                                    <p className="font-medium text-gray-900">{row.participant || 'Unnamed player'}</p>
                                                    <p className="break-all text-gray-500">{row.phone || row.email}</p>
                                                    <p className="text-gray-500 xl:hidden"><Categories row={row} /></p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <p className="whitespace-nowrap tabular-nums text-gray-700">{row.reference}</p>
                                            {row.scanId && <p className="text-gray-500" title={desk.scanLabel || undefined}>{row.scanId}</p>}
                                        </td>
                                        <td className="hidden px-4 py-3 text-gray-700 xl:table-cell"><Categories row={row} /></td>
                                        <td className="whitespace-nowrap px-4 py-3">{isDone(row) ? result.render(row) : dash}</td>
                                        <td className="hidden px-4 py-3 lg:table-cell"><Status done={isDone(row)} labels={labels} /></td>
                                        <td className="px-4 py-3"><div className="flex items-center justify-end gap-2">{actions(row)}</div></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        <ul className="divide-y divide-gray-100 md:hidden">
                            {rows.map((row) => (
                                <li key={row.id} className="p-4 text-sm">
                                    <div className="flex items-start gap-3">
                                        <Avatar row={row} onOpen={onPhoto && (() => onPhoto(row))} />
                                        <div className="min-w-0 flex-1">
                                            <p className="font-medium text-gray-900">{row.participant || 'Unnamed player'}</p>
                                            <p className="text-gray-500">{[row.reference, row.scanId].filter(Boolean).join(' · ')}</p>
                                            <p className="text-gray-500"><Categories row={row} /></p>
                                        </div>
                                    </div>
                                    <div className="mt-3 flex items-center justify-between gap-3 pl-12">
                                        {isDone(row) ? <div>{result.render(row)}</div> : <Status done={false} labels={labels} />}
                                        <div className="flex items-center gap-2">{actions(row)}</div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {(desk.meta?.total ?? 0) > 0 && <Pager desk={desk} />}
            </section>
        </>
    );
};

export default PlayerDesk;
