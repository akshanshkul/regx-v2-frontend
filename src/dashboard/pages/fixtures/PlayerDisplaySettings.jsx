import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Contact } from 'lucide-react';
import toast from 'react-hot-toast';
import { messageOf } from './fixtureData';

export default function PlayerDisplaySettings({ stored, onSaved }) {
    const dialog = useRef(null);
    const [draft, setDraft] = useState(null);
    const [saving, setSaving] = useState(false);

    const save = async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
            await stored.savePlayerDisplay(draft);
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
                            <label className="block font-medium">Show players by
                                <select value={draft.mode} onChange={e => setDraft({ ...draft, mode: e.target.value })}
                                    className="block mt-2 w-full rounded-lg border border-gray-300 bg-white p-2">
                                    <option value="name">Player name</option>
                                    <option value="number">Registration number only</option>
                                    <option value="both">Name + registration number</option>
                                </select>
                            </label>
                            {draft.mode === 'name' ? (
                                <label className="flex items-start gap-2">
                                    <input type="checkbox" className="mt-1 accent-orange-600" checked={draft.duplicates}
                                        onChange={e => setDraft({ ...draft, duplicates: e.target.checked })} />
                                    Number duplicate names within each category
                                </label>
                            ) : <p className="text-xs text-gray-600">Registration numbers will be visible to public viewers.</p>}
                            <div className="bg-gray-50 rounded-lg p-3 font-semibold">
                                {draft.mode === 'both' ? 'Anjali Sharma (REG1025)' : draft.mode === 'number' ? 'REG1025'
                                    : draft.duplicates ? 'Anjali Sharma (1) vs Anjali Sharma (2)' : 'Anjali Sharma'}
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
