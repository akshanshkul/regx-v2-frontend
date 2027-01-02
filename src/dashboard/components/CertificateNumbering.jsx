import React, { useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { hasField, numberFrom } from '../utils/certificateNumber';

const control =
    'w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm bg-white focus:ring-1 focus:ring-regx-orange focus:border-regx-orange outline-none';

const PARTS = [
    ['{SEQ:4}', 'Counting number (0001)'],
    ['{SEQ:1}', 'Counting number (1)'],
    ['{YYYY}', 'Year'],
    ['{YY}', 'Short year'],
    ['{MM}', 'Month'],
    ['{DD}', 'Day'],
];

/**
 * How the certificate number is written and counted: the pattern, where it
 * starts and how many numbers it skips between two people. The pattern may
 * carry the person's own answer to a question on the form, such as their state.
 */
const CertificateNumbering = ({ value, issued, fields, person, sheetNeeded, dirty, saving, errors, onChange, onSave }) => {
    const pattern = useRef(null);
    const start = Number(value.start) || 0;
    const step = (Number(value.skip) || 0) + 1;

    const insert = (part) => {
        const box = pattern.current;
        const at = box?.selectionStart ?? value.pattern.length;
        const to = box?.selectionEnd ?? at;

        onChange({ pattern: value.pattern.slice(0, at) + part + value.pattern.slice(to) });
        requestAnimationFrame(() => {
            box?.focus();
            box?.setSelectionRange(at + part.length, at + part.length);
        });
    };

    return (
        <div className="space-y-3 rounded-lg bg-gray-50 p-3">
            <div>
                <label htmlFor="number-pattern" className="block text-[11px] font-medium text-gray-600 mb-1">Number pattern</label>
                <input
                    ref={pattern}
                    id="number-pattern"
                    className={`${control} font-mono`}
                    value={value.pattern}
                    maxLength={200}
                    spellCheck={false}
                    aria-invalid={Boolean(errors.pattern)}
                    onChange={(e) => onChange({ pattern: e.target.value })}
                />
                {errors.pattern && <p role="alert" className="mt-1 text-[11px] text-red-600">{errors.pattern}</p>}
                <div className="mt-1.5 flex flex-wrap gap-1">
                    {PARTS.map(([part, label]) => (
                        <button
                            key={part}
                            type="button"
                            onClick={() => insert(part)}
                            title={`Add ${part}`}
                            className="rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[11px] text-gray-700 hover:border-regx-orange hover:text-regx-orange"
                        >
                            {label}
                        </button>
                    ))}
                </div>
                {fields.length > 0 && (
                    <select
                        aria-label="Add a form field to the number"
                        className={`${control} mt-1.5 text-xs`}
                        value=""
                        onChange={(e) => insert(`{${e.target.value}}`)}
                    >
                        <option value="" disabled>+ Add a form field…</option>
                        {fields.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                    </select>
                )}
            </div>

            <div className="grid grid-cols-2 gap-2">
                {[['start', 'Start at'], ['skip', 'Skip']].map(([key, label]) => (
                    <div key={key}>
                        <label htmlFor={`number-${key}`} className="block text-[11px] font-medium text-gray-600 mb-1">{label}</label>
                        <input
                            id={`number-${key}`}
                            type="number"
                            min="0"
                            step="1"
                            className={control}
                            value={value[key]}
                            aria-invalid={Boolean(errors[key])}
                            onChange={(e) => onChange({ [key]: e.target.value })}
                        />
                        {errors[key] && <p role="alert" className="mt-1 text-[11px] text-red-600">{errors[key]}</p>}
                    </div>
                ))}
            </div>

            <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-[11px] text-blue-900">
                <p>They will run:</p>
                <p className="mt-0.5 font-mono break-all">
                    {[0, 1, 2, 3].map((n) => numberFrom(value.pattern, start + n * step, person)).join(', ')}…
                </p>
                {hasField(value.pattern) && (
                    <p className="mt-1">Shown with one person&apos;s answers. Everyone gets their own; a blank answer is left out.</p>
                )}
            </div>

            {dirty && issued > 0 && (
                <fieldset className="space-y-1.5 text-xs text-gray-700">
                    <legend className="mb-1 text-[11px] font-medium text-gray-600">
                        {issued} {issued === 1 ? 'person already has a number' : 'people already have a number'}
                    </legend>
                    {[[false, 'Keep theirs, use this for new people'], [true, 'Give everyone a new number']].map(([renumber, label]) => (
                        <label key={label} className="flex items-start gap-2 cursor-pointer">
                            <input
                                type="radio"
                                name="renumber"
                                className="mt-0.5 accent-regx-orange"
                                checked={value.renumber === renumber}
                                onChange={() => onChange({ renumber })}
                            />
                            {label}
                        </label>
                    ))}
                    {value.renumber && (
                        <p className="text-[11px] text-amber-700">Certificates already given out will show as replaced when they are checked.</p>
                    )}
                </fieldset>
            )}

            {sheetNeeded && (
                <p className="text-[11px] text-amber-700">Upload your sheet again to use these numbers for the people in it.</p>
            )}

            <button
                type="button"
                onClick={onSave}
                disabled={!dirty || saving}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-regx-orange px-3 py-2 text-xs font-medium text-white hover:bg-orange-600 disabled:opacity-50"
            >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {dirty ? 'Save numbers' : 'Numbers saved'}
            </button>
        </div>
    );
};

export default CertificateNumbering;
