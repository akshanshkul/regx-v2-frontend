import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Contact } from 'lucide-react';
import toast from 'react-hot-toast';
import { messageOf } from './fixtureData';

const MAX_FIELDS = 2;

const SAMPLE_BY_TYPE = { number: '25', gender: 'Female', yes_no: 'Yes', country: 'India', state: 'Delhi', district: 'New Delhi', city: 'New Delhi' };

/** A made-up answer for the preview, guessed from the question. */
const sampleOf = ({ label, type }) => {
    if (/\b(id|no|number|code)\b/i.test(label)) return 'AAD0001';
    if (SAMPLE_BY_TYPE[type]) return SAMPLE_BY_TYPE[type];
    if (/club|team|academy|school|college/i.test(label)) return 'Tigers Club';
    if (/state/i.test(label)) return 'Delhi';
    if (/name/i.test(label)) return 'Anjali Sharma';
    return label;
};

export default function PlayerDisplaySettings({ stored, onSaved }) {
    const dialog = useRef(null);
    const [draft, setDraft] = useState(null);
    const [saving, setSaving] = useState(false);

    const options = draft?.fieldOptions ?? [];
    const chosen = draft?.fields ?? [];
    const picked = chosen.map(key => options.find(option => option.key === key)).filter(Boolean);
    const extra = picked.map(sampleOf).join(' · ');

    const toggleField = (key) => setDraft({
        ...draft,
        fields: chosen.includes(key) ? chosen.filter(item => item !== key) : [...chosen, key],
    });

    const save = async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
            await stored.savePlayerDisplay({ mode: draft.mode, duplicates: draft.duplicates, fields: chosen, scanField: draft.scanField ?? '' });
            dialog.current.close();
            toast.success('Player display saved for this form');
            onSaved?.();
        } catch (error) {
            toast.error(messageOf(error, 'Could not save player display'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <button type="button" disabled={!stored.playerDisplay}
                onClick={() => {
                    setDraft(stored.playerDisplay);
                    dialog.current.showModal();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange">
                <Contact className="w-4 h-4" /> Player display
            </button>
            {createPortal(
                <dialog ref={dialog} aria-label="Player display" onCancel={event => saving && event.preventDefault()}
                    className="m-auto w-[min(92vw,28rem)] rounded-2xl p-0 shadow-xl backdrop:bg-black/50">
                    {draft && (
                        <form onSubmit={save} className="p-6 space-y-4 text-sm text-gray-800">
                            <h2 className="text-lg font-bold">Player display</h2>
                            <p>Applies to every category, table and public screen for this form.</p>
                            {chosen.length === 0 && <label className="block font-medium">Show players by
                                <select value={draft.mode} onChange={e => setDraft({ ...draft, mode: e.target.value })}
                                    className="block mt-2 w-full rounded-lg border border-gray-300 bg-white p-2">
                                    <option value="name">Player name</option>
                                    <option value="number">Registration number only</option>
                                    <option value="both">Name + registration number</option>
                                </select>
                            </label>}
                            {chosen.length > 0 || draft.mode === 'name' ? (
                                <label className="flex items-start gap-2">
                                    <input type="checkbox" className="mt-1 accent-orange-600" checked={draft.duplicates}
                                        onChange={e => setDraft({ ...draft, duplicates: e.target.checked })} />
                                    Add (1), (2) when two players in a category look the same
                                </label>
                            ) : <p className="text-xs text-gray-600">Registration numbers will be visible to public viewers.</p>}
                            {options.length > 0 && (
                                <fieldset>
                                    <legend className="font-medium">Show a form field instead <span className="font-normal text-gray-500">(up to {MAX_FIELDS})</span></legend>
                                    <div className="mt-2 max-h-44 overflow-y-auto rounded-lg border border-gray-300 divide-y divide-gray-100">
                                        {options.map(option => {
                                            const checked = chosen.includes(option.key);
                                            const full = !checked && chosen.length >= MAX_FIELDS;
                                            return (
                                                <label key={option.key} className={`flex items-center gap-2 px-3 py-2 ${full ? 'text-gray-400' : 'cursor-pointer hover:bg-gray-50'}`}>
                                                    <input type="checkbox" className="accent-orange-600" checked={checked} disabled={full}
                                                        onChange={() => toggleField(option.key)} />
                                                    <span className="min-w-0 break-words">{option.label}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                    {chosen.length > 0 && (
                                        <p className="mt-2 text-xs text-gray-600">Only this is shown, not the name or registration number. It will be visible to public viewers. A player who left it blank shows by name.</p>
                                    )}
                                </fieldset>
                            )}
                            <div className="break-words bg-gray-50 rounded-lg p-3 font-semibold">
                                {extra && (
                                    <span className="mb-1 block text-xs font-normal text-gray-500">
                                        {picked.map(option => `[${option.label}]`).join(' · ')} — example:
                                    </span>
                                )}
                                {extra ? extra : (draft.mode === 'both' ? 'Anjali Sharma (REG1025)' : draft.mode === 'number' ? 'REG1025'
                                    : draft.duplicates ? 'Anjali Sharma (1) vs Anjali Sharma (2)' : 'Anjali Sharma')}
                                {extra && draft.duplicates && (
                                    <span className="mt-2 block">
                                        <span className="block text-xs font-normal text-gray-500">If two players look the same:</span>
                                        {extra} (1) vs {extra} (2)
                                    </span>
                                )}
                            </div>
                            <div className="border-t border-gray-100 pt-4">
                                <label className="block font-medium">Scan players by
                                    <select value={draft.scanField ?? ''} onChange={e => setDraft({ ...draft, scanField: e.target.value })}
                                        className="block mt-2 w-full rounded-lg border border-gray-300 bg-white p-2">
                                        <option value="">Registration number only</option>
                                        {(draft.scanOptions ?? []).map(option => (
                                            <option key={option.key} value={option.key}>{option.label} or registration number</option>
                                        ))}
                                    </select>
                                </label>
                                <p className="mt-2 text-xs text-gray-600">What a scanner, the camera or typing can use to find a player. Used for match winners, and for Scan attendance in the RegX app. If two players have the same value, you choose the right one.</p>
                            </div>
                            <div className="flex justify-end gap-3">
                                <button disabled={saving} type="button" onClick={() => dialog.current.close()}>Cancel</button>
                                <button disabled={saving} className="rounded-lg bg-regx-orange text-white font-semibold px-4 py-2">
                                    {saving ? 'Saving...' : 'Save for this form'}
                                </button>
                            </div>
                        </form>
                    )}
                </dialog>, document.body
            )}
        </>
    );
}
