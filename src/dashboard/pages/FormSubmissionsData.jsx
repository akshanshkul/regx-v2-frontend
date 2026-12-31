import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowLeft, ExternalLink, Settings2, Inbox, FileSpreadsheet, Search } from 'lucide-react';
import SubmissionsTable from '../components/SubmissionsTable';
import ImportRegistrations from '../components/ImportRegistrations';
import PublicSearchLink from '../components/PublicSearchLink';
import Skeleton from '../../shared/components/Skeleton';
import {
    selectSubmissionsMetaFor,
    selectSubmissionsContextFor,
} from '../../store/slices/formsSlice';
import { encodeId } from '../../shared/utils/ids';
import { useRouteIds } from '../../shared/utils/ids';

/**
 * Everything that has been submitted to one form, on a page of its own.
 *
 * The builder's Submissions tab is for glancing at while editing; this is where
 * an organiser sits down with the registrations — full width, and with the
 * outputs the event actually needs. Which outputs those are depends on the
 * event: a tournament gets category lists and weigh-in sheets, anything else
 * gets the plain exports and nothing it would never use.
 */
const FormSubmissionsData = () => {
    // Reachable two ways: /forms/6, and /events/1/forms/6/data from inside an
    // event. The event is in the URL only on the second, and the submissions
    // response carries it either way — so the links out are built from whichever
    // is known rather than from the path.
    const { eventId: eventIdFromPath, formId } = useRouteIds();
    const navigate = useNavigate();

    const meta = useSelector(selectSubmissionsMetaFor(formId));
    const context = useSelector(selectSubmissionsContextFor(formId));

    const form = context?.form;
    const event = context?.event;

    const eventId = eventIdFromPath ?? event?.id;

    const location = useLocation();
    const [importing, setImporting] = useState(location.state?.importRegistrations === true);
    const [sharingSearch, setSharingSearch] = useState(false);
    // Changing it remounts the table, so imported registrations show at once.
    const [importedAt, setImportedAt] = useState(0);

    useEffect(() => {
        document.title = form?.name ? `${form.name} — registrations` : 'Registrations';
    }, [form?.name]);

    return (
        <div className=" mx-auto space-y-5 pb-12">
            {/* Header */}

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 lg:gap-4">

                {/* Title section */}
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <button
                        onClick={() => navigate(eventId ? `/events/${encodeId(eventId)}` : '/dashboard/my-events')}
                        aria-label="Back to the event"
                        disabled={!eventId && !form}
                        className="p-1.5 sm:p-2 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-colors shrink-0 disabled:opacity-40"
                    >
                        <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>

                    <div className="min-w-0 flex-1">
                        {form ? (
                            <>
                                <h1 className="text-base sm:text-lg md:text-xl font-bold text-gray-900 truncate">
                                    {form.name}
                                </h1>
                                <p className="text-[11px] sm:text-xs md:text-sm text-gray-500 truncate mt-0.5">
                                    {[event?.title, event?.subtype ?? event?.type].filter(Boolean).join(' · ') || 'Registrations'}
                                </p>
                            </>
                        ) : (
                            <>
                                <Skeleton className="h-5 sm:h-6 w-40 sm:w-56 mb-1.5" />
                                <Skeleton className="h-3.5 sm:h-4 w-28 sm:w-40" />
                            </>
                        )}
                    </div>
                </div>

                {/* Action buttons */}
                <div className="flex items-center flex-wrap gap-1.5 sm:gap-2 lg:shrink-0">

                    {form?.slug && form.status === 'published' && (
                        <a
                            href={`/form/${form.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex flex-1 sm:flex-none justify-center items-center gap-1 sm:gap-1.5 px-2 py-1.5 sm:px-2.5 sm:py-2 md:px-3 rounded-md sm:rounded-lg border border-gray-200 text-[10px] sm:text-xs md:text-sm font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange transition-colors whitespace-nowrap"
                        >
                            <ExternalLink className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 shrink-0" />
                            Public form
                        </a>
                    )}

                    {form && (
                        <button
                            type="button"
                            onClick={() => setSharingSearch(true)}
                            className="inline-flex flex-1 sm:flex-none justify-center items-center gap-1 sm:gap-1.5 px-2 py-1.5 sm:px-2.5 sm:py-2 md:px-3 rounded-md sm:rounded-lg border border-gray-200 text-[10px] sm:text-xs md:text-sm font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange transition-colors whitespace-nowrap"
                        >
                            <Search className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 shrink-0" />
                            Public search
                        </button>
                    )}

                    {form?.status === 'published' && (
                        <button
                            type="button"
                            onClick={() => setImporting(true)}
                            className="inline-flex flex-1 sm:flex-none justify-center items-center gap-1 sm:gap-1.5 px-2 py-1.5 sm:px-2.5 sm:py-2 md:px-3 rounded-md sm:rounded-lg border border-gray-200 text-[10px] sm:text-xs md:text-sm font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange transition-colors whitespace-nowrap"
                        >
                            <FileSpreadsheet className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 shrink-0" />
                            Import
                        </button>
                    )}

                    {(eventId || form) && (
                        <Link
                            to={
                                eventId
                                    ? `/events/${encodeId(eventId)}/forms/${encodeId(formId)}`
                                    : `/forms/${encodeId(formId)}/builder`
                            }
                            className="inline-flex flex-1 sm:flex-none justify-center items-center gap-1 sm:gap-1.5 px-2 py-1.5 sm:px-2.5 sm:py-2 md:px-3 rounded-md sm:rounded-lg border border-gray-200 text-[10px] sm:text-xs md:text-sm font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange transition-colors whitespace-nowrap"
                        >
                            <Settings2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 shrink-0" />
                            Edit form
                        </Link>
                    )}

                </div>
            </div>


            {/* Counts — a quick read before touching the filters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Stat label="Registrations" value={meta?.total} icon={Inbox} />
                <Stat label="Event type" value={event?.type} />
                <Stat label="Sport" value={event?.subtype} />
                <Stat label="Form status" value={form?.status} capitalize />
            </div>

            <SubmissionsTable key={importedAt} formId={formId} eventId={eventId} isSport={event?.isSport ?? false} />

            {importing && form?.status === 'published' && (
                <ImportRegistrations formId={formId} onClose={() => setImporting(false)} onImported={() => setImportedAt(Date.now())} />
            )}

            {sharingSearch && <PublicSearchLink formId={formId} onClose={() => setSharingSearch(false)} />}
        </div>
    );
};



const Stat = ({ label, value, icon: Icon, capitalize = false }) => (
    <div className="bg-white rounded-md sm:rounded-xl border border-gray-200 p-2 sm:p-3.5 min-w-0 transition-colors hover:border-gray-300">

        <p className="text-[8px] sm:text-[11px] font-semibold text-gray-400 uppercase tracking-wide sm:tracking-wider mb-0.5 sm:mb-1.5 truncate">
            {label}
        </p>

        {value === undefined || value === null ? (
            <Skeleton className="h-3.5 sm:h-5 w-12 sm:w-20" />
        ) : (
            <p className={`text-xs sm:text-lg font-bold text-gray-900 flex items-center gap-1 sm:gap-1.5 min-w-0 ${capitalize ? 'capitalize' : ''}`}>
                {Icon && (
                    <Icon className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 shrink-0" />
                )}

                <span className="truncate">
                    {value === '' ? '—' : value}
                </span>
            </p>
        )}
    </div>
);


export default FormSubmissionsData;
