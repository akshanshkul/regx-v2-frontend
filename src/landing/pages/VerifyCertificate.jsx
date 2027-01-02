import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { BadgeCheck, History, Loader2, Search, ShieldX, WifiOff } from 'lucide-react';
import api from '../../services/api';
import Spinner from '../../shared/components/Spinner';
import { formatDate } from '../../shared/utils/dates';

const messageOf = (error, fallback) =>
    Object.values(error?.response?.data?.messages ?? {})[0] || error?.response?.data?.message || fallback;

/** What the certificate says, under whether it is real. */
const Certificate = ({ data }) => {
    const what = data.type === 'id_card' ? 'ID card' : 'certificate';
    const { Icon, band, title, note } = data.replaced
        ? {
            Icon: History,
            band: 'bg-amber-50 text-amber-800',
            title: `This ${what} was replaced`,
            note: `It is real, but the organiser made it again with a new number. Ask for the newer ${what}.`,
        }
        : {
            Icon: BadgeCheck,
            band: 'bg-green-50 text-green-800',
            title: `This ${what} is genuine`,
            note: `It was made on RegX. The details printed on the ${what} should match these.`,
        };

    const rows = [
        ['Name', data.name],
        ['Event', data.event],
        ['Event date', data.eventDate && formatDate(data.eventDate)],
        ['Category', data.category],
        ['Result', data.result],
        [data.type === 'id_card' ? 'Card number' : 'Certificate number', data.number],
        ['First issued', data.issuedAt && formatDate(data.issuedAt)],
        ['Organised by', data.organiser],
    ].filter(([, value]) => value);

    return (
        <article className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
            <div className={`flex items-start gap-3 px-6 py-5 ${band}`}>
                <Icon className="mt-0.5 h-7 w-7 shrink-0" aria-hidden="true" />
                <div>
                    <h1 className="font-display text-xl font-bold">{title}</h1>
                    <p className="mt-1 text-sm">{note}</p>
                </div>
            </div>
            <dl className="divide-y divide-gray-100 px-6">
                {rows.map(([label, value]) => (
                    <div key={label} className="flex flex-col gap-0.5 py-3.5 sm:flex-row sm:gap-4">
                        <dt className="shrink-0 text-sm text-gray-500 sm:w-40">{label}</dt>
                        <dd className="min-w-0 font-semibold text-gray-900 [overflow-wrap:anywhere]">{value}</dd>
                    </div>
                ))}
            </dl>
        </article>
    );
};

/** For a QR that is torn, blurred or only in a photo. Number and name together. */
const ByNumber = ({ onFound }) => {
    const [number, setNumber] = useState('');
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const submit = async (event) => {
        event.preventDefault();

        if (!number.trim() || !name.trim()) {
            setError('Enter the certificate number and the name on it.');

            return;
        }

        setBusy(true);
        setError('');

        try {
            const response = await api.post('/public/certificates/find', { number, name });
            onFound(response.data);
        } catch (e) {
            setError(e?.response?.status === 404
                ? 'No certificate has this number and name. Type both exactly as printed.'
                : messageOf(e, 'Could not check just now. Try again in a minute.'));
        } finally {
            setBusy(false);
        }
    };

    const box = 'mt-1.5 h-12 w-full rounded-xl border border-gray-300 bg-white px-4 outline-none focus:border-regx-orange focus:ring-1 focus:ring-regx-orange';

    return (
        <form onSubmit={submit} noValidate className="space-y-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <label className="block text-sm font-medium text-gray-700">
                Certificate number
                <input className={box} value={number} onChange={(e) => setNumber(e.target.value)} maxLength={100} autoComplete="off" spellCheck={false} />
            </label>
            <label className="block text-sm font-medium text-gray-700">
                Name on the certificate
                <input className={box} value={name} onChange={(e) => setName(e.target.value)} maxLength={160} autoComplete="off" />
            </label>
            {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
            <button
                type="submit"
                disabled={busy}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-regx-orange px-6 font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-60"
            >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Check
            </button>
        </form>
    );
};

const Problem = ({ icon: Icon, title, children }) => (
    <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
        <Icon className="h-9 w-9 text-red-600" aria-hidden="true" />
        <h1 className="mt-3 font-display text-xl font-bold text-gray-900">{title}</h1>
        <div className="mt-1.5 text-sm text-gray-600">{children}</div>
    </div>
);

/**
 * Is this certificate real?
 *
 * /verify/{code} is what the QR on a certificate opens. /verify is the same
 * question asked by hand, with the number and the name.
 */
const VerifyCertificate = () => {
    const { code } = useParams();
    const [state, setState] = useState({ code: null, status: 'loading', data: null });

    const load = useCallback(() => {
        if (!code) return;
        api.get(`/public/certificates/${encodeURIComponent(code)}`)
            .then((response) => setState({ code, status: 'found', data: response.data }))
            .catch((error) => setState({ code, status: error?.response?.status === 404 ? 'missing' : 'failed', data: null }));
    }, [code]);

    useEffect(load, [load]);

    const byHand = state.code === '' ? state.data : null;
    const status = state.code === code ? state.status : 'loading';
    const reset = () => setState({ code: null, status: 'loading', data: null });

    return (
        <div className="min-h-screen bg-[#Fbfaf8] px-4 pb-24 pt-32">
            <Helmet>
                <title>Verify a certificate | RegX</title>
                <meta name="description" content="Check that a certificate or ID card was really made on RegX." />
                {/* People's names: the page is for whoever holds the paper, not for search engines. */}
                {code && <meta name="robots" content="noindex, nofollow" />}
            </Helmet>

            <div className="mx-auto max-w-xl space-y-5" aria-live="polite">
                {code && status === 'loading' && <div className="grid place-items-center py-24"><Spinner /></div>}
                {code && status === 'found' && <Certificate data={state.data} />}
                {code && status === 'missing' && (
                    <Problem icon={ShieldX} title="We could not find this certificate">
                        RegX has no certificate for this QR. Scan it again, or check it by its number and name.
                    </Problem>
                )}
                {code && status === 'failed' && (
                    <Problem icon={WifiOff} title="Could not check just now">
                        Check your internet and{' '}
                        <button type="button" onClick={load} className="font-semibold text-regx-orange hover:underline">try again</button>.
                    </Problem>
                )}

                {!code && byHand && <Certificate data={byHand} />}
                {!code && !byHand && (
                    <>
                        <div>
                            <h1 className="font-display text-3xl font-bold text-gray-900">Verify a certificate</h1>
                            <p className="mt-2 text-gray-600">Scan the QR on the certificate, or type its number and the name on it.</p>
                        </div>
                        <ByNumber onFound={(data) => setState({ code: '', status: 'found', data })} />
                    </>
                )}

                {(code ? status !== 'loading' : byHand) && (
                    <p className="text-center text-sm">
                        {code
                            ? <Link to="/verify" className="font-semibold text-regx-orange hover:underline">Check by number and name</Link>
                            : <button type="button" onClick={reset} className="font-semibold text-regx-orange hover:underline">Check another certificate</button>}
                    </p>
                )}
            </div>
        </div>
    );
};

export default VerifyCertificate;
