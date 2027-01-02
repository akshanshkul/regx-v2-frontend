import React from 'react';
import { CalendarClock, Loader2 } from 'lucide-react';
import { dayLabel, priceChange, rupees, shiftDay, today } from '../../shared/forms/priceDates';

const control =
    'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-1 focus:ring-regx-orange focus:border-regx-orange outline-none';

const KINDS = [
    { kind: 'early', dayKey: 'until', title: 'Early price', hint: 'Money off for people who register early.', dayLabel: 'Until (last day)', valueLabel: 'Take off' },
    { kind: 'late', dayKey: 'from', title: 'Late fee', hint: 'Extra for people who register late.', dayLabel: 'From (first day)', valueLabel: 'Add' },
];

const BLANK = { early: { until: '', type: 'amount', value: '' }, late: { from: '', type: 'amount', value: '' } };

/** What one registration costs before, between and after the dates. */
const timeline = (dates, fee) => {
    const at = (day) => priceChange(dates, fee, 1, day)?.fee ?? fee;
    const { early, late } = dates;

    return [
        early && [`Until ${dayLabel(early.until)}`, at(early.until)],
        // No days between them when the late fee starts the morning after.
        !(early && late && shiftDay(early.until, 1) === late.from) && [
            [early && `From ${dayLabel(shiftDay(early.until, 1))}`, late && `${early ? 'to' : 'Until'} ${dayLabel(shiftDay(late.from, -1))}`]
                .filter(Boolean).join(' '),
            fee,
        ],
        late && [`From ${dayLabel(late.from)}`, at(late.from)],
    ].filter(Boolean);
};

/**
 * An early price and a late fee by date, on top of whatever the form charges.
 *
 * Saved with the form like the flat fee, so it works at once without
 * publishing. The two go together because one has to end before the other starts.
 */
const PriceDates = ({ value, exampleFee, hasEntries, onSave }) => {
    const stored = { early: value?.early ?? null, late: value?.late ?? null };
    const [draft, setDraft] = React.useState(stored);
    const [saving, setSaving] = React.useState(false);

    const dirty = JSON.stringify(draft) !== JSON.stringify(stored);
    const set = (kind, patch) => setDraft((now) => ({ ...now, [kind]: patch && { ...(now[kind] ?? BLANK[kind]), ...patch } }));

    const complete = (rule, dayKey) => !rule || (rule[dayKey] && Number(rule.value) > 0);
    const overlap = draft.early?.until && draft.late?.from && draft.late.from <= draft.early.until;
    const ready = complete(draft.early, 'until') && complete(draft.late, 'from') && !overlap;
    const rows = ready && (draft.early || draft.late) && exampleFee > 0 ? timeline(draft, exampleFee) : [];

    const save = async () => {
        setSaving(true);
        try {
            await onSave(draft);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-gray-50 flex items-center justify-center shrink-0">
                    <CalendarClock className="w-4 h-4 text-gray-400" />
                </div>
                <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-gray-900">Early price and late fee</h3>
                    <p className="text-xs text-gray-500">
                        Changes the fee by the day someone registers. Works at once, no publishing needed.
                    </p>
                </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
                {KINDS.map(({ kind, dayKey, title, hint, dayLabel: dayText, valueLabel }) => {
                    const rule = draft[kind];

                    return (
                        <div key={kind} className="rounded-xl border border-gray-200 p-3">
                            <label className="flex items-start gap-2.5 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={Boolean(rule)}
                                    onChange={(e) => set(kind, e.target.checked ? {} : null)}
                                    className="mt-0.5 w-4 h-4 rounded accent-regx-orange"
                                />
                                <span>
                                    <span className="block text-sm font-medium text-gray-900">{title}</span>
                                    <span className="block text-xs text-gray-500">{hint}</span>
                                </span>
                            </label>

                            {rule && (
                                <div className="mt-3 space-y-2.5">
                                    <div>
                                        <label htmlFor={`${kind}-day`} className="block text-xs font-medium text-gray-600 mb-1">{dayText}</label>
                                        <input
                                            id={`${kind}-day`}
                                            type="date"
                                            value={rule[dayKey]}
                                            min={kind === 'late' && draft.early?.until ? shiftDay(draft.early.until, 1) : undefined}
                                            onChange={(e) => set(kind, { [dayKey]: e.target.value })}
                                            className={control}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <label htmlFor={`${kind}-value`} className="block text-xs font-medium text-gray-600 mb-1">{valueLabel}</label>
                                            <input
                                                id={`${kind}-value`}
                                                type="number"
                                                min="0"
                                                step="1"
                                                inputMode="decimal"
                                                placeholder={rule.type === 'percent' ? '10' : '100'}
                                                value={rule.value}
                                                onChange={(e) => set(kind, { value: e.target.value === '' ? '' : Number(e.target.value) })}
                                                className={control}
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor={`${kind}-type`} className="block text-xs font-medium text-gray-600 mb-1">In</label>
                                            <select
                                                id={`${kind}-type`}
                                                value={rule.type}
                                                onChange={(e) => set(kind, { type: e.target.value })}
                                                className={control}
                                            >
                                                <option value="amount">₹ per registration</option>
                                                {(hasEntries || rule.type === 'entry') && <option value="entry">₹ per category</option>}
                                                <option value="percent">% of the fee</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {overlap && (
                <p role="alert" className="mt-3 text-xs text-red-600">The late fee has to start after the early price ends.</p>
            )}

            {rows.length > 0 && (
                <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                    <p>{hasEntries ? `A registration with one category at ${rupees(exampleFee)} will pay:` : 'A registration will pay:'}</p>
                    <ul className="mt-1 space-y-0.5">
                        {rows.map(([when, fee]) => (
                            <li key={when} className="flex justify-between gap-4 max-w-sm">
                                <span>{when}</span>
                                <strong className="tabular-nums">{fee > 0 ? rupees(fee) : 'Nothing (free)'}</strong>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {(draft.early || draft.late) && (
                <p className="mt-3 text-[11px] text-gray-500">
                    The day they register decides the price, even if they pay later. The day changes at midnight, India time.
                    {draft.late?.from && draft.late.from <= today() && ' The late fee applies from now.'}
                </p>
            )}

            {(dirty || saving) && (
                <button
                    type="button"
                    onClick={save}
                    disabled={!ready || saving}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-regx-orange px-4 py-2 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50"
                >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    Save dates
                </button>
            )}
        </div>
    );
};

export default PriceDates;
