import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Loader2, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { exportExcelRows } from '../utils/submissionExport';

const money = (amount, currency = 'INR') =>
    `${currency === 'INR' ? '₹' : `${currency} `}${Number(amount || 0).toLocaleString('en-IN', {
        maximumFractionDigits: 2,
    })}`;

const label = (value) =>
    String(value || '—').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

const STYLES = {
    paid: 'bg-green-50 text-green-700',
    pending: 'bg-amber-50 text-amber-700',
    failed: 'bg-red-50 text-red-700',
    refunded: 'bg-gray-100 text-gray-600',
    waived: 'bg-blue-50 text-blue-700',
    abandoned: 'bg-orange-50 text-orange-700',
};

const UNPAID = ['pending', 'failed', 'abandoned'];

const FILTERS = [
    ['all', 'Everyone'],
    ['unpaid', 'Not paid'],
    ['paid', 'Paid'],
];

/**
 * What a form that takes payment has earned, and who still owes.
 *
 * Built from the registrations already loaded for the report, so it agrees with
 * the table. A waived fee is never counted as collected.
 */
const PaymentReport = ({ submissions, formName }) => {
    const [exporting, setExporting] = useState(false);
    const [filter, setFilter] = useState('all');
    const [query, setQuery] = useState('');

    const charged = useMemo(() => submissions.filter((row) => Number(row.amount) > 0), [submissions]);
    const currency = charged[0]?.currency || 'INR';
    const sum = (rows) => rows.reduce((total, row) => total + Number(row.amount || 0), 0);

    const stats = useMemo(() => {
        const paid = charged.filter((row) => row.payment_status === 'paid');

        return {
            paid,
            online: paid.filter((row) => row.payment_method !== 'cash'),
            cash: paid.filter((row) => row.payment_method === 'cash'),
            owed: charged.filter((row) => UNPAID.includes(row.payment_status)),
            waived: charged.filter((row) => row.payment_status === 'waived'),
            refunded: charged.filter((row) => row.payment_status === 'refunded'),
        };
    }, [charged]);

    // What was actually due: waived and refunded fees are not expected any more.
    const due = sum(stats.paid) + sum(stats.owed);
    const collected = sum(stats.paid);
    const share = due > 0 ? Math.round((collected / due) * 100) : 0;

    const rows = useMemo(() => {
        const needle = query.trim().toLowerCase();

        return charged
            .filter((row) => filter === 'all'
                || (filter === 'paid' && row.payment_status === 'paid')
                || (filter === 'unpaid' && UNPAID.includes(row.payment_status)))
            .filter((row) => !needle
                || [row.participant, row.email, row.reference].some((value) => String(value ?? '').toLowerCase().includes(needle)))
            // Whoever still owes comes first; that is who an organiser acts on.
            .sort((a, b) => Number(UNPAID.includes(b.payment_status)) - Number(UNPAID.includes(a.payment_status)));
    }, [charged, filter, query]);

    const counts = { all: charged.length, unpaid: stats.owed.length, paid: stats.paid.length };

    const exportSheet = async () => {
        setExporting(true);

        try {
            await exportExcelRows(
                {
                    columns: ['Reference', 'Participant', 'Email', 'Amount', 'Status', 'Method', 'Submitted'],
                    rows: rows.map((row) => [
                        row.reference,
                        row.participant ?? '',
                        row.email ?? '',
                        Number(row.amount),
                        label(row.payment_status),
                        row.payment_status === 'paid' ? label(row.payment_method || 'online') : '',
                        row.created_at ?? '',
                    ]),
                },
                `${formName} — payments`,
                'Payments'
            );
        } catch {
            toast.error('Could not export the payment report.');
        } finally {
            setExporting(false);
        }
    };

    if (charged.length === 0) {
        return (
            <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center text-sm text-gray-500">
                No registration on this form has a fee yet.
            </div>
        );
    }

    const extras = [
        stats.waived.length > 0 && `${stats.waived.length} fee${stats.waived.length === 1 ? '' : 's'} waived (${money(sum(stats.waived), currency)})`,
        stats.refunded.length > 0 && `${stats.refunded.length} refunded (${money(sum(stats.refunded), currency)})`,
    ].filter(Boolean);

    return (
        <div className="space-y-4">
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                    <div>
                        <p className="text-xs font-medium text-gray-500">Collected</p>
                        <p className="mt-1 text-3xl font-bold tracking-tight text-green-700">{money(collected, currency)}</p>
                        <p className="mt-1 text-xs text-gray-400">
                            {stats.paid.length} paid · {money(sum(stats.online), currency)} online, {money(sum(stats.cash), currency)} cash
                        </p>
                    </div>
                    <div>
                        <p className="text-xs font-medium text-gray-500">Still to collect</p>
                        <p className={`mt-1 text-3xl font-bold tracking-tight ${stats.owed.length ? 'text-amber-700' : 'text-gray-900'}`}>{money(sum(stats.owed), currency)}</p>
                        <p className="mt-1 text-xs text-gray-400">
                            {stats.owed.length ? `${stats.owed.length} registration${stats.owed.length === 1 ? '' : 's'} not paid` : 'Everyone has paid'}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs font-medium text-gray-500">Total due</p>
                        <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900">{money(due, currency)}</p>
                        <p className="mt-1 text-xs text-gray-400">{share}% collected</p>
                    </div>
                </div>

                <div className="mt-5 h-2 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuenow={share} aria-valuemin={0} aria-valuemax={100} aria-label="Share of fees collected">
                    <div className="h-full rounded-full bg-green-500 transition-all" style={{ width: `${share}%` }} />
                </div>
                {extras.length > 0 && <p className="mt-3 text-xs text-gray-400">Not included above: {extras.join(' · ')}.</p>}
            </section>

            <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b border-gray-100 p-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="inline-flex rounded-lg bg-gray-100 p-0.5 text-xs font-semibold" role="group" aria-label="Show">
                        {FILTERS.map(([key, name]) => (
                            <button
                                key={key}
                                type="button"
                                aria-pressed={filter === key}
                                onClick={() => setFilter(key)}
                                className={`rounded-md px-3 py-1.5 ${filter === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
                            >
                                {name} <span className="text-gray-400">{counts[key]}</span>
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2">
                        <label className="flex flex-1 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 lg:w-64 lg:flex-none">
                            <Search className="h-4 w-4 text-gray-400" />
                            <input
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Search name, email or reference"
                                aria-label="Search payments"
                                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                            />
                        </label>
                        <button
                            type="button"
                            onClick={exportSheet}
                            disabled={exporting || rows.length === 0}
                            title="Download the list below as a spreadsheet"
                            className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:border-orange-300 hover:text-regx-orange disabled:opacity-50"
                        >
                            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
                            Excel
                        </button>
                    </div>
                </div>

                <div className="max-h-[480px] overflow-auto">
                    <table className="w-full min-w-[520px] text-left">
                        <thead className="sticky top-0 bg-gray-50">
                            <tr>
                                {['Participant', 'Amount', 'Status'].map((heading) => (
                                    <th key={heading} className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500">{heading}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {rows.length === 0 ? (
                                <tr><td colSpan={3} className="px-4 py-10 text-center text-sm text-gray-400">No one matches.</td></tr>
                            ) : rows.map((row) => (
                                <tr key={row.id}>
                                    <td className="px-4 py-3">
                                        <p className="text-sm font-semibold text-gray-800">{row.participant || row.reference}</p>
                                        <p className="text-xs text-gray-400">{[row.email, row.reference].filter(Boolean).join(' · ')}</p>
                                    </td>
                                    <td className="px-4 py-3 text-sm font-medium tabular-nums text-gray-900">{money(row.amount, currency)}</td>
                                    <td className="px-4 py-3">
                                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${STYLES[row.payment_status] ?? 'bg-gray-100 text-gray-600'}`}>
                                            {label(row.payment_status)}
                                            {row.payment_status === 'paid' && row.payment_method ? ` · ${label(row.payment_method)}` : ''}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
};

export default PaymentReport;
