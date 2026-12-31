import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { RefreshCw, Search } from 'lucide-react';
import api from '../../services/api';
import AccountSwitcher from '../components/AccountSwitcher';

const control = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm';

/** Moves a player to another category: the lists they entered, with the options each column offers. */
function CategoryEditor({ entries, values, onChange }) {
    return entries.map((entry) => (
        <fieldset key={entry.key} className="w-full mt-1">
            <legend className="text-xs font-semibold text-gray-600 mb-1">{entry.label}</legend>
            {(values[entry.key] ?? []).map((row, index) => (
                <div key={index} className="flex flex-wrap gap-2 mb-2">
                    {entry.columns.map((column) => {
                        const options = (column.options ?? []).filter(option =>
                            !column.dependsOn || String(option.parentValue ?? '') === String(row[column.dependsOn] ?? ''));
                        const change = (value) => onChange({
                            ...values,
                            [entry.key]: values[entry.key].map((item, i) => i !== index ? item : {
                                ...item,
                                [column.key]: value,
                                // A column that depends on this one starts again.
                                ...Object.fromEntries(entry.columns.filter(c => c.dependsOn === column.key).map(c => [c.key, ''])),
                            }),
                        });
                        return column.type === 'select' ? (
                            <select key={column.key} aria-label={column.label} className={control} value={row[column.key] ?? ''} onChange={e => change(e.target.value)}>
                                <option value="">{column.label}</option>
                                {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                            </select>
                        ) : (
                            <input key={column.key} aria-label={column.label} placeholder={column.label} className={control}
                                value={row[column.key] ?? ''} onChange={e => change(e.target.value)} />
                        );
                    })}
                </div>
            ))}
        </fieldset>
    ));
}

function Participant({ formId, row }) {
    const [weight, setWeight] = useState(row.weight ?? '');
    const [categories, setCategories] = useState(() =>
        Object.fromEntries((row.entries ?? []).map(entry => [entry.key, entry.values ?? []])));
    const [present, setPresent] = useState(row.present);
    const [busy, setBusy] = useState(false);
    const path = `/forms/${formId}/submissions/${row.id}`;

    async function save(weighing) {
        setBusy(true);
        try {
            const result = weighing
                ? await api.put(`${path}/weigh-in`, row.entries ? { weight, categoryEntries: categories } : { weight })
                : await api.post(`${path}/attendance`, { present: !present });
            if (weighing) setWeight(result.data.weighIn.kg);
            else setPresent(Boolean(result.data.attendance.at));
            toast.success(result.message);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Could not save. Refresh and try again.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <li className="flex items-center flex-wrap gap-4 p-4">
            <div className="flex-1 min-w-40 break-words">
                <p className="font-semibold">{row.name || 'Participant'}</p>
                <p className="text-sm text-gray-600">Ref. {row.reference}</p>
                {(row.email || row.phone) && <p className="text-sm">{[row.email, row.phone].filter(Boolean).join(' · ')}</p>}
                {row.status && <p className="text-sm">Registration: {row.status}{row.review && ' / Review: ' + row.review}</p>}
                {row.payment && <p className="text-sm mt-1">Payment · {row.payment.currency} {row.payment.amount} · {row.payment.status} {row.payment.method}</p>}
            </div>
            {'weight' in row && (
                <form className="flex flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); save(true); }}>
                    <input aria-label={`Weight in kg for ${row.reference}`} className={control + ' w-24'} type="number"
                        min="0.1" max="500" step="0.01" required value={weight} disabled={busy}
                        onChange={e => setWeight(e.target.value)} />
                    <span className="text-sm">kg</span>
                    <button disabled={busy} className="rounded-lg bg-regx-orange text-white px-3 py-2 text-sm disabled:opacity-50">Save</button>
                    {row.entries?.length > 0 && (
                        <div className="basis-full">
                            <CategoryEditor entries={row.entries} values={categories} onChange={setCategories} />
                        </div>
                    )}
                </form>
            )}
            {'present' in row && (
                <div className="flex items-center gap-3 text-sm">
                    <span className={present ? 'text-green-700' : 'text-gray-500'}>{present ? 'Present' : 'Absent'}</span>
                    <button className={control} disabled={busy} onClick={() => save(false)}>
                        {present ? 'Mark absent' : 'Mark present'}
                    </button>
                </div>
            )}
        </li>
    );
}

function Roster({ formId }) {
    const [rows, setRows] = useState(null);
    const [search, setSearch] = useState('');
    const [version, refresh] = useState(0);
    useEffect(() => {
        let active = true;
        api.get(`/team/forms/${formId}/roster`)
            .then(result => { if (active) setRows(result.data); })
            .catch(() => { if (active) setRows(false); });
        return () => { active = false; };
    }, [formId, version]);
    const visible = (rows || []).filter(row =>
        `${row.reference} ${row.name ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));

    return (
        <section className="mt-5 bg-white rounded-xl border border-gray-200">
            <div className="flex gap-3 p-4 items-center border-b border-gray-100">
                <Search className="w-4 text-gray-500" />
                <input className="flex-1 min-w-0 text-sm" aria-label="Search participants" placeholder="Search name or reference number"
                    value={search} onChange={e => setSearch(e.target.value)} />
                <button aria-label="Refresh participants" onClick={() => { setRows(null); refresh(v => v + 1); }}>
                    <RefreshCw className="w-4" />
                </button>
            </div>
            {visible.length ? (
                <ul className="divide-y divide-gray-100">
                    {visible.map(row => <Participant key={row.id} formId={formId} row={row} />)}
                </ul>
            ) : <p className="p-5 text-gray-600">{rows === null ? 'Loading participants…' : rows === false ? 'Could not load this form. Refresh to retry.' : 'No matching participants.'}</p>}
        </section>
    );
}

export default function StaffWorkspace({ workspace }) {
    const { forms } = workspace;
    const [formId, setFormId] = useState(forms.length === 1 ? forms[0].id : '');
    return (
        <main className="min-h-screen bg-gray-50 text-gray-900">
            <div className="max-w-8xl mx-auto px-4 py-8">
                <div className="flex justify-between items-center flex-wrap gap-3 mb-6">
                    <h1 className="text-2xl font-bold">My assigned forms</h1>
                    <AccountSwitcher />
                </div>
                {forms.length ? (
                    <select aria-label="Assigned form" className={control + ' w-full'} value={formId} onChange={e => setFormId(e.target.value)}>
                        <option value="">Choose a form</option>
                        {forms.map(form => <option key={form.id} value={form.id}>{[form.eventName, form.name].filter(Boolean).join(' · ')}</option>)}
                    </select>
                ) : <p>No forms assigned. Contact the organiser.</p>}
                {formId && <Roster key={formId} formId={formId} />}
            </div>
        </main>
    );
}
