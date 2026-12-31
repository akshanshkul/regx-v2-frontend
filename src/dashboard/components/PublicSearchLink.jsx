import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import Button from '../../shared/components/Button';
import LinkRow from '../../shared/components/LinkRow';
import Spinner from '../../shared/components/Spinner';

const messageOf = (error, fallback) =>
    Object.values(error?.response?.data?.messages ?? {})[0] || error?.response?.data?.message || fallback;

const HINT = { phone: 'last 2 digits only', email: 'partly hidden' };

const same = (a, b) => a.length === b.length && a.every((key) => b.includes(key));

const Choices = ({ title, options, chosen, hints = {}, disabled, onChange }) => (
    <fieldset disabled={disabled} className="min-w-0">
        <legend className="text-sm font-semibold text-gray-900 mb-2">{title}</legend>
        <div className="max-h-56 overflow-y-auto rounded-lg border border-gray-200 divide-y divide-gray-100">
            {options.map(({ key, label, kind }) => (
                <label key={key} className="flex items-start gap-2.5 px-3 py-2.5 text-sm text-gray-800 cursor-pointer hover:bg-gray-50">
                    <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 shrink-0 accent-orange-600"
                        checked={chosen.includes(key)}
                        onChange={(e) => onChange(e.target.checked ? [...chosen, key] : chosen.filter((k) => k !== key))}
                    />
                    <span className="min-w-0 break-words">
                        {label}
                        {hints[kind] && <span className="text-gray-500"> ({hints[kind]})</span>}
                    </span>
                </label>
            ))}
        </div>
        {chosen.length === 0 && <p role="alert" className="mt-1.5 text-xs text-red-600">Tick at least one.</p>}
    </fieldset>
);

/**
 * The link to a form's public search page: made here the first time, then
 * switched off and on. The link itself never changes. The organiser also picks
 * what people can search by and which details they see.
 */
const PublicSearchLink = ({ formId, onClose }) => {
    // { token, enabled, opens, searchBy, show, searchOptions, showOptions }
    const [link, setLink] = useState(null);
    const [searchBy, setSearchBy] = useState([]);
    const [show, setShow] = useState([]);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(''); // which button is working

    const receive = (data) => {
        setLink(data);
        setSearchBy(data.searchBy);
        setShow(data.show);
    };

    useEffect(() => {
        api.get(`/forms/${formId}/public-search`)
            .then((payload) => receive(payload.data))
            .catch((e) => setError(messageOf(e, 'Could not load the search page')));
    }, [formId]);

    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    const send = async (button, changes) => {
        setSaving(button);

        try {
            const payload = await api.put(`/forms/${formId}/public-search`, changes);
            // Switching off sends no ticks, so any not saved yet stay as they are.
            if (changes.show) receive(payload.data);
            else setLink(payload.data);
            toast.success(payload.message);
        } catch (e) {
            toast.error(messageOf(e, 'Could not change the search page'));
        } finally {
            setSaving('');
        }
    };

    const complete = searchBy.length > 0 && show.length > 0;
    const changed = link !== null && !(same(searchBy, link.searchBy) && same(show, link.show));

    // It opens with what is ticked now, never with older choices.
    const turnOn = () => send('switch', { enabled: true, searchBy, show });

    return (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start sm:items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
            <div
                className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-8"
                role="dialog"
                aria-modal="true"
                aria-label="Public search page"
                onClick={(e) => e.stopPropagation()}
            >
                <header className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-lg bg-orange-50 text-regx-orange flex items-center justify-center shrink-0">
                            <Search className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="font-bold text-gray-900 text-lg">Public search page</h2>
                            <p className="text-sm text-gray-500">Anyone with the link can find a registration. You choose how, and what they see.</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="Close">
                        <X className="w-5 h-5" />
                    </button>
                </header>

                <div className="p-5 space-y-5">
                    {error && <p role="alert" className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm p-4">{error}</p>}
                    {!error && !link && <div className="py-8 text-center"><Spinner /></div>}

                    {link && (
                        <>
                            {link.token && (
                                <div className="space-y-4 border-b border-gray-100 pb-5">
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <p className="text-sm font-semibold text-gray-900">Search page is {link.enabled ? 'on' : 'off'}</p>
                                            <p className="text-xs text-gray-500">{link.enabled ? 'Switch it off to stop the link at once.' : 'The link opens nothing. Switch it on to use the same link again.'}</p>
                                        </div>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={link.enabled}
                                            aria-label="Public search page"
                                            disabled={saving !== '' || (!link.enabled && !complete)}
                                            onClick={() => (link.enabled ? send('switch', { enabled: false }) : turnOn())}
                                            className={`relative w-11 h-6 rounded-full transition-colors shrink-0 disabled:opacity-60 ${link.enabled ? 'bg-regx-orange' : 'bg-gray-300'}`}
                                        >
                                            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${link.enabled ? 'translate-x-5' : ''}`} />
                                        </button>
                                    </div>
                                    {link.enabled && <LinkRow label="Search page" url={`${window.location.origin}/search/${link.token}`} />}
                                </div>
                            )}

                            {!link.opens && (
                                <p className="rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm p-3">
                                    {link.searchBy.length === 0
                                        ? 'The link will not open: the form no longer has what people searched by. Tick something else and save.'
                                        : 'The link will not open until your event and this form are published.'}
                                </p>
                            )}

                            <div className="grid gap-5 sm:grid-cols-2">
                                <Choices title="People can search by" options={link.searchOptions} chosen={searchBy} disabled={saving !== ''} onChange={setSearchBy} />
                                <Choices title="People see" options={link.showOptions} chosen={show} hints={HINT} disabled={saving !== ''} onChange={setShow} />
                            </div>
                            <p className="text-xs text-gray-500">
                                Everyone with the link sees what you tick, so leave out anything private. ID and bank numbers, photos, files and medical details are never offered.
                            </p>

                            {link.token ? (
                                <Button className="w-full" isLoading={saving === 'save'} disabled={!changed || !complete || saving !== ''} onClick={() => send('save', { searchBy, show })}>
                                    {changed ? 'Save changes' : 'Saved'}
                                </Button>
                            ) : (
                                <Button className="w-full" isLoading={saving === 'switch'} disabled={!complete || saving !== ''} onClick={turnOn}>Create public link</Button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PublicSearchLink;
