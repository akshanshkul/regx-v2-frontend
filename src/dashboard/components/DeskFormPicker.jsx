import React, { useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';

import { fetchFormsList, selectAllForms, selectFormsStatus } from '../../store/slices/formsSlice';
import { decodeId, encodeId } from '../../shared/utils/ids';
import { control, plainButton } from './deskStyles';

/**
 * A desk page: first the forms to choose from, then the desk of the chosen one.
 *
 * The choice is kept in the address, so a refresh stays on the desk and the
 * back button returns to the list.
 */
const DeskFormPicker = ({ page, hint, empty, accepts = () => true, children }) => {
    const dispatch = useDispatch();
    const [searchParams] = useSearchParams();
    const selectedId = decodeId(searchParams.get('form'));

    const forms = useSelector(selectAllForms);
    const status = useSelector(selectFormsStatus);
    const [search, setSearch] = useState('');

    const loading = status === 'idle' || status === 'loading';

    // The refresh button asks the server again; opening the page reuses a
    // recently loaded list.
    const load = (force = false) =>
        dispatch(fetchFormsList({ force })).catch((message) => toast.error(message || 'Failed to load registration forms'));

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dispatch]);

    const usable = (forms || []).filter((form) => form.status !== 'archived' && accepts(form));
    const selected = usable.find((form) => Number(form.id) === selectedId);

    if (selected) return <div className="mx-auto max-w-7xl">{children(selected)}</div>;

    const wanted = search.trim().toLowerCase();
    const shown = usable.filter((form) => `${form.name} ${form.event_name ?? ''}`.toLowerCase().includes(wanted));

    return (
        <div className="mx-auto max-w-7xl">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
                        <Link to="/dashboard/operations" className="hover:text-gray-900">Tournament Operations</Link>
                    </nav>
                    <h1 className="mt-1 text-xl font-semibold text-gray-900">{page.title}</h1>
                    <p className="mt-1 text-sm text-gray-500">{hint}</p>
                </div>

                <button type="button" onClick={() => load(true)} disabled={loading} className={plainButton}>
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
                </button>
            </div>

            <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                <div className="border-b border-gray-200 p-4">
                    <div className="relative w-full sm:w-72">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search forms or events" aria-label="Search forms" className={`${control} w-full pl-8`} />
                    </div>
                </div>

                {loading && usable.length === 0 ? (
                    <div className="divide-y divide-gray-100" role="status" aria-label="Loading forms">
                        {[1, 2, 3].map((i) => <div key={i} className="px-4 py-4"><div className="h-4 w-56 animate-pulse rounded bg-gray-100" /></div>)}
                    </div>
                ) : shown.length === 0 ? (
                    <p className="px-4 py-14 text-center text-sm text-gray-500">{usable.length === 0 ? empty : 'No form matches that search.'}</p>
                ) : (
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-gray-200 bg-gray-50 text-gray-500">
                            <tr>
                                <th scope="col" className="px-4 py-2.5 font-medium">Form</th>
                                <th scope="col" className="hidden px-4 py-2.5 font-medium md:table-cell">Event</th>
                                <th scope="col" className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Registrations</th>
                                <th scope="col" className="px-4 py-2.5"><span className="sr-only">Open</span></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {shown.map((form) => {
                                const to = `${page.to}?form=${encodeId(form.id)}`;

                                return (
                                    <tr key={form.id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3">
                                            <Link to={to} className="font-medium text-gray-900 hover:underline">{form.name}</Link>
                                            <p className="text-gray-500 md:hidden">{form.event_name}</p>
                                        </td>
                                        <td className="hidden px-4 py-3 text-gray-600 md:table-cell">{form.event_name || '—'}</td>
                                        <td className="hidden px-4 py-3 text-right tabular-nums text-gray-600 sm:table-cell">{form.submission_count == null ? '—' : Number(form.submission_count).toLocaleString('en-IN')}</td>
                                        <td className="px-4 py-3 text-right">
                                            <Link to={to} aria-label={`Open ${form.name}`} className="inline-flex h-8 items-center whitespace-nowrap rounded-md border border-gray-300 px-3 font-medium text-gray-700 hover:bg-white hover:text-gray-900">Open</Link>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

export default DeskFormPicker;
