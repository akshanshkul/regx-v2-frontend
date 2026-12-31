import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { Loader2, Printer, TriangleAlert, X } from 'lucide-react';

import { recordWeighIn } from '../../store/slices/formsSlice';
import usePlayerDesk from '../../hooks/usePlayerDesk';
import { formatDateTime } from '../../shared/utils/dates';
import { printWeighInReceipt } from '../utils/submissionExport';
import PlayerDesk, { Avatar } from './PlayerDesk';
import { control, mainButton, plainButton, quietRowButton, rowButton } from './deskStyles';

export const PAGE = { title: 'Weigh-in', to: '/operations/weigh-in' };
const LABELS = {
    done: 'Weighed', pending: 'Not weighed', share: 'Progress',
    noneDone: 'Nobody has been weighed yet.', nonePending: 'Everyone has been weighed.',
};

const loadReceiptPaperSize = (formId) => {
    try {
        const savedSize = window.localStorage.getItem(`regx-weigh-in-paper-size:${formId}`);

        return ['80mm', '58mm', 'A4'].includes(savedSize) ? savedSize : '80mm';
    } catch {
        toast.error('Could not load the saved receipt paper size.');
        return '80mm';
    }
};

/** A category column's choices: on the column itself, or in the lists the rows share. */
const optionsOf = (column, lists) => column.options ?? lists[column.optionsRef] ?? [];

/** "75 kg" → { limit: 75, over: false }, "75+ kg" → { limit: 75, over: true }. */
const parseClass = (label) => {
    const match = /^\s*(\d+(?:\.\d+)?)\s*(\+)?/.exec(String(label ?? ''));

    return match ? { limit: Number(match[1]), over: match[2] === '+' } : null;
};

/** Every category a player entered, as short lines like "Senior · 75 kg · Right". */
const enteredClasses = (registration) =>
    (registration.entries ?? []).flatMap((grid) =>
        (grid.rows ?? []).map((row) => ({
            text: (grid.columns ?? [])
                .map((column) => row[column.key])
                .filter(Boolean)
                .join(' · '),
            weight: parseClass(row.weight_category),
        }))
    ).filter((entry) => entry.text);

/**
 * Whether the scale reading fits the class the player entered. A hint, never a
 * block: the organiser at the desk decides what to do about a miss.
 */
const mismatches = (classes, kg) =>
    classes
        .filter((entry) => entry.weight)
        .filter(({ weight }) => (weight.over ? kg <= weight.limit : kg > weight.limit))
        .map(({ text, weight }) =>
            weight.over
                ? `${text}: ${kg} kg is not over ${weight.limit} kg`
                : `${text}: ${kg} kg is over the ${weight.limit} kg limit`
        );

const weighed = (row) => row.weighIn?.kg != null;

/** The weigh-in desk for one form: who registered, what they entered, and what the scale said. */
const WeighInDesk = ({ form }) => {
    const desk = usePlayerDesk(form, 'weighed');
    const [weighing, setWeighing] = useState(null);

    return (
        <>
            <PlayerDesk
                form={form}
                page={PAGE}
                desk={desk}
                labels={LABELS}
                isDone={weighed}
                result={{
                    label: 'Weight',
                    field: 'weigh_in_kg',
                    render: (row) => (
                        <>
                            <p className="font-medium tabular-nums text-gray-900">{row.weighIn.kg} kg</p>
                            <p className="text-gray-500">{formatDateTime(row.weighIn.at)}</p>
                        </>
                    ),
                }}
                actions={(row) => (
                    <button type="button" onClick={() => setWeighing(row)} className={weighed(row) ? quietRowButton : rowButton}>
                        {weighed(row) ? 'Edit' : 'Weigh in'}
                    </button>
                )}
            />

            {weighing && (
                <WeightDialog
                    formId={form.id}
                    formName={form.name}
                    registration={weighing}
                    optionLists={desk.optionLists}
                    onSaved={({ weighIn, entries }) => desk.patch(weighing.id, { weighIn, ...(entries ? { entries } : {}) }, weighed(weighing) ? 0 : 1)}
                    onClose={() => setWeighing(null)}
                />
            )}
        </>
    );
};

/** One player, one number. */
const WeightDialog = ({ formId, formName, registration, optionLists, onSaved, onClose }) => {
    const dispatch = useDispatch();

    const [weight, setWeight] = useState(
        registration.weighIn?.kg != null ? String(registration.weighIn.kg) : ''
    );
    const [categoryEntries, setCategoryEntries] = useState(() =>
        Object.fromEntries((registration.entries ?? []).map((entry) => [entry.key, entry.values ?? []]))
    );
    const [paperSize, setPaperSize] = useState(() => loadReceiptPaperSize(formId));
    const [saving, setSaving] = useState(false);

    const editedRegistration = useMemo(() => ({
        ...registration,
        entries: (registration.entries ?? []).map((entry) => ({
            ...entry,
            rows: (entry.values ?? []).map((values, rowIndex) => {
                const editedValues = categoryEntries[entry.key]?.[rowIndex] ?? values;

                return Object.fromEntries(entry.columns.map((column) => {
                    const value = editedValues[column.key] ?? '';
                    const option = optionsOf(column, optionLists).find((item) => String(item.value) === String(value));
                    return [column.key, option?.label ?? String(value)];
                }));
            }),
        })),
    }), [registration, categoryEntries, optionLists]);
    const classes = useMemo(() => enteredClasses(editedRegistration), [editedRegistration]);

    const kg = Number(weight);
    const valid = weight !== '' && Number.isFinite(kg) && kg >= 0.1 && kg <= 500;
    const warnings = valid ? mismatches(classes, kg) : [];

    useEffect(() => {
        const onKey = (event) => event.key === 'Escape' && !saving && onClose();

        document.addEventListener('keydown', onKey);

        return () => document.removeEventListener('keydown', onKey);
    }, [saving, onClose]);

    const submit = async (event, shouldPrint = false) => {
        event.preventDefault();

        if (!valid) return;

        setSaving(true);

        let result;
        try {
            result = await dispatch(
                recordWeighIn({
                    formId,
                    submissionId: registration.id,
                    weight: kg,
                    categoryEntries,
                })
            ).unwrap();
        } catch (message) {
            toast.error(typeof message === 'string' ? message : 'Could not save the weight.');
            setSaving(false);
            return;
        }

        toast.success(result.message || 'Weight saved.');
        onSaved(result);
        if (shouldPrint) {
            try {
                printWeighInReceipt({
                    formName,
                    registration: editedRegistration,
                    weight: kg,
                    weighedAt: result.weighIn.at,
                    paperSize,
                });
            } catch {
                toast.error('Weight saved, but the receipt could not be opened for printing.');
            }
        }
        onClose();
    };

    const updating = registration.weighIn?.kg != null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gray-900/50" onClick={() => !saving && onClose()}>
            <form
                role="dialog"
                aria-modal="true"
                aria-label={`Weigh in ${registration.participant ?? 'player'}`}
                onSubmit={submit}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl max-h-[90vh] bg-white rounded-lg shadow-xl overflow-hidden flex flex-col"
            >
                <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-gray-200">
                    <div className="flex min-w-0 items-center gap-3">
                        <Avatar row={registration} />
                        <div className="min-w-0">
                            <h2 className="truncate text-base font-semibold text-gray-900">{registration.participant || 'Unnamed player'}</h2>
                            <p className="truncate text-sm text-gray-500">{[registration.reference, registration.phone || registration.email].filter(Boolean).join(' · ')}</p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Close"
                        className="p-1.5 -m-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-5 overflow-y-auto">
                    <label className="block">
                        <span className="block text-sm font-medium text-gray-700 mb-1.5">Weight on the scale</span>

                        <div className="relative">
                            <input
                                type="number"
                                inputMode="decimal"
                                min="0.1"
                                max="500"
                                step="0.1"
                                value={weight}
                                onChange={(e) => setWeight(e.target.value)}
                                placeholder="0.0"
                                autoFocus
                                className="w-full rounded-md border border-gray-300 px-3 py-2.5 pr-12 text-xl font-semibold tabular-nums text-gray-900 outline-none focus:border-gray-500 focus:ring-1 focus:ring-gray-500"
                            />
                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-gray-500">kg</span>
                        </div>
                    </label>

                    {warnings.length > 0 && (
                        <div role="status" className="mt-3 flex gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
                            <TriangleAlert className="w-4 h-4 shrink-0 mt-px" />
                            <div>
                                <p className="font-medium">Does not match what they entered</p>
                                {warnings.map((line) => <p key={line}>{line}</p>)}
                                <p className="mt-1 text-amber-700">You can still save it.</p>
                            </div>
                        </div>
                    )}

                    {registration.entries?.map((entry) => (
                        <fieldset key={entry.key} className="mt-5">
                            <legend className="text-sm font-medium text-gray-700 mb-1.5">{entry.label}</legend>
                            <div className="space-y-3">
                                {entry.values.map((values, rowIndex) => (
                                    <div key={rowIndex} className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
                                        {entry.columns.map((column) => {
                                                const rowValues = categoryEntries[entry.key]?.[rowIndex] ?? values;
                                                const value = rowValues[column.key] ?? '';
                                                const options = optionsOf(column, optionLists).filter((option) =>
                                                    !column.dependsOn
                                                    || String(option.parentValue ?? '') === String(rowValues[column.dependsOn] ?? '')
                                                );

                                                const setValue = (nextValue) => setCategoryEntries((current) => ({
                                                    ...current,
                                                    [entry.key]: current[entry.key].map((row, index) => index !== rowIndex
                                                        ? row
                                                        : {
                                                            ...row,
                                                            [column.key]: nextValue,
                                                            ...Object.fromEntries(
                                                                entry.columns
                                                                    .filter((dependent) => dependent.dependsOn === column.key)
                                                                    .map((dependent) => [dependent.key, ''])
                                                            ),
                                                        }),
                                                }));

                                                return (
                                                    <label key={column.key} className="block min-w-0">
                                                        <span className="mb-1 block text-xs text-gray-500">{column.label}</span>
                                                        {column.type === 'select' ? (
                                                            <select
                                                                value={value}
                                                                required={column.required}
                                                                onChange={(event) => setValue(event.target.value)}
                                                                className={`${control} w-full`}
                                                            >
                                                                <option value="">Select {column.label.toLowerCase()}</option>
                                                                {!options.some((option) => String(option.value) === String(value)) && value !== '' && (
                                                                    <option value={value}>{value}</option>
                                                                )}
                                                                {options.map((option) => (
                                                                    <option key={option.value} value={option.value}>{option.label}</option>
                                                                ))}
                                                            </select>
                                                        ) : (
                                                            <input
                                                                type={['number', 'date', 'email'].includes(column.type) ? column.type : 'text'}
                                                                value={value}
                                                                required={column.required}
                                                                onChange={(event) => setValue(event.target.value)}
                                                                className={`${control} w-full`}
                                                            />
                                                        )}
                                                    </label>
                                                );
                                        })}
                                    </div>
                                ))}
                            </div>
                        </fieldset>
                    ))}
                </div>

                <div className="px-5 py-4 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-sm text-gray-600">
                        Receipt paper
                        <select
                            value={paperSize}
                            disabled={saving}
                            onChange={(event) => {
                                const size = event.target.value;
                                setPaperSize(size);
                                try {
                                    window.localStorage.setItem(`regx-weigh-in-paper-size:${formId}`, size);
                                } catch {
                                    toast.error('Could not save the receipt paper size.');
                                }
                            }}
                            className="h-9 rounded-md border border-gray-300 bg-white px-2 text-sm text-gray-700"
                        >
                            <option value="80mm">80 mm thermal</option>
                            <option value="58mm">58 mm thermal</option>
                            <option value="A4">A4</option>
                        </select>
                    </label>

                    <div className="flex flex-wrap justify-end gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className={plainButton}
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={saving || !valid}
                            className={mainButton}
                        >
                            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                            {updating ? 'Update weight' : 'Save weight'}
                        </button>

                        <button
                            type="button"
                            onClick={(event) => submit(event, true)}
                            disabled={saving || !valid}
                            className={plainButton}
                        >
                            <Printer className="w-4 h-4" />
                            Save &amp; print
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default WeighInDesk;
