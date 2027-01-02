import React, { useState } from 'react';
import { Loader2, Settings2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { messageOf, scanLabelOf } from './fixtureData';

const control =
    'mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-regx-orange focus:ring-1 focus:ring-regx-orange';

/** [["id", "UP01216"], ["key", "3ffb…"]] for a scanned link. */
const partsOf = (link) => [...new URLSearchParams(link.slice(link.indexOf('?') + 1).split('#')[0])].filter(([name, value]) => name && value.trim());

/**
 * What a scanned card stands for: which answer on the form it is matched with
 * and, where the card holds a link, which part of the link to use.
 *
 * Saved with the form, so every device that scans for it reads cards the same way.
 */
const ScanSettings = ({ stored, onClosed }) => {
    const saved = stored.playerDisplay;
    const [draft, setDraft] = useState(null); // { scanField, scanParam }
    const [saving, setSaving] = useState(false);

    // One card scanned into the box, instead of the name typed by hand.
    const isLink = draft?.scanParam.includes('?');
    const parts = isLink ? partsOf(draft.scanParam) : [];

    const close = () => {
        setDraft(null);
        onClosed();
    };

    const save = async (event) => {
        event.preventDefault();
        // A scanner presses Enter after the link; the part is still to be chosen.
        if (isLink || saving) return;

        setSaving(true);
        try {
            await stored.savePlayerDisplay({
                mode: saved.mode, duplicates: saved.duplicates, fields: saved.fields,
                scanField: draft.scanField, scanParam: draft.scanParam.trim(),
            });
            close();
            toast.success('Scan settings saved for this form');
        } catch (error) {
            toast.error(messageOf(error, 'Could not save the scan settings'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="rounded-xl border border-gray-200 bg-white p-4 text-sm">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2"><Settings2 className="w-4 h-4 text-regx-orange" /> Scan settings</h2>
                    <p className="mt-1 text-gray-600">
                        Finds players by {scanLabelOf(stored) ? `${scanLabelOf(stored)} or registration number` : 'registration number'}.
                        {saved.scanParam
                            ? <> From a link, uses <strong className="font-mono text-gray-900">{saved.scanParam}</strong>.</>
                            : ' If your cards hold a link, choose which part of it to use.'}
                    </p>
                </div>
                {!draft && (
                    <button type="button" onClick={() => setDraft({ scanField: saved.scanField ?? '', scanParam: saved.scanParam ?? '' })}
                        className="shrink-0 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange">
                        Change
                    </button>
                )}
            </div>

            {draft && (
                <form onSubmit={save} className="mt-4 space-y-4 border-t border-gray-100 pt-4">
                    <label className="block font-medium text-gray-900">
                        Find players by
                        <select value={draft.scanField} onChange={(e) => setDraft({ ...draft, scanField: e.target.value })} className={control}>
                            <option value="">Registration number only</option>
                            {(saved.scanOptions ?? []).map((option) => (
                                <option key={option.key} value={option.key}>{option.label} or registration number</option>
                            ))}
                        </select>
                    </label>

                    <div>
                        <label className="block font-medium text-gray-900">
                            If the card holds a link, use this part of it
                            <input value={draft.scanParam} onChange={(e) => setDraft({ ...draft, scanParam: e.target.value })}
                                placeholder="Scan one card here, or type the name, such as id"
                                autoComplete="off" autoCapitalize="none" spellCheck={false} className={control} />
                        </label>

                        {isLink ? (
                            parts.length > 0 ? (
                                <div className="mt-2">
                                    <p className="text-xs text-gray-600">Which one is the player&apos;s number?</p>
                                    <div className="mt-1.5 flex flex-wrap gap-2">
                                        {parts.map(([name, value], i) => (
                                            <button key={i} type="button" onClick={() => setDraft({ ...draft, scanParam: name })}
                                                className="max-w-full truncate rounded-lg border border-gray-300 px-3 py-1.5 font-mono text-xs text-gray-800 hover:border-regx-orange hover:text-regx-orange">
                                                {name} = <strong>{value}</strong>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : <p className="mt-2 text-xs text-amber-700">This link has no values in it to choose from.</p>
                        ) : (
                            <p className="mt-1.5 text-xs text-gray-500">Example: with <span className="font-mono">id</span>, a card holding …/verify-player?id=UP01216 counts as UP01216. Leave it empty if your cards hold only the number.</p>
                        )}
                    </div>

                    <div className="flex justify-end gap-3">
                        <button type="button" disabled={saving} onClick={close} className="px-3 py-2 text-gray-600 hover:text-gray-900">Cancel</button>
                        <button type="submit" disabled={saving || isLink}
                            className="inline-flex items-center gap-2 rounded-lg bg-regx-orange px-4 py-2 font-semibold text-white disabled:opacity-50">
                            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save for this form
                        </button>
                    </div>
                </form>
            )}
        </section>
    );
};

export default ScanSettings;
