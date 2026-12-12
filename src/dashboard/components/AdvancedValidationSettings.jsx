import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, ShieldCheck } from 'lucide-react';
import api from '../../services/api';

const MAPPABLE_TYPES = new Set([
    'text', 'textarea', 'email', 'phone', 'number', 'date', 'datetime',
    'select', 'radio', 'multiselect', 'checkbox', 'gender', 'address',
    'country', 'state', 'district', 'city', 'yes_no',
]);

const initialConfig = {
    enabled: false,
    url: '',
    method: 'GET',
    keyLocation: 'query',
    keyName: 'key',
    keyLabel: 'Verification key',
    successPath: 'data.verified',
    headers: [],
    mapping: [],
};

const errorText = (error) => {
    const messages = error.response?.data?.messages;
    if (typeof messages === 'string') return messages;
    if (messages && typeof messages === 'object') return Object.values(messages)[0];
    return error.response?.data?.message || 'Could not save advanced validation settings.';
};

const AdvancedValidationSettings = ({ formId, schema }) => {
    const [config, setConfig] = useState(initialConfig);
    const [keyToTest, setKeyToTest] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loadError, setLoadError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);

    const fields = useMemo(
        () => (schema?.fields || []).filter((field) => field.enabled !== false && MAPPABLE_TYPES.has(field.type)),
        [schema]
    );

    useEffect(() => {
        let cancelled = false;
        api.get(`/forms/${formId}/verification?refresh=${Date.now()}`)
            .then((response) => {
                if (!cancelled) {
                    setConfig({ ...initialConfig, ...response.data });
                    setLoadError('');
                }
            })
            .catch((requestError) => {
                if (!cancelled) setLoadError(errorText(requestError));
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [formId, reloadKey]);

    const patch = (values) => setConfig((current) => ({ ...current, ...values }));

    const persist = async () => {
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const response = await api.put(`/forms/${formId}/verification`, config);
            const saved = { ...initialConfig, ...response.data };
            setConfig(saved);
            setMessage('Advanced validation settings saved.');
            return saved;
        } catch (requestError) {
            setError(errorText(requestError));
            throw requestError;
        } finally {
            setSaving(false);
        }
    };

    const save = async (event) => {
        event.preventDefault();
        try {
            await persist();
        } catch {
            // The error is shown beside the settings form.
        }
    };

    const test = async () => {
        setTesting(true);
        setError('');
        setMessage('');
        try {
            await persist();
            const response = await api.post(`/forms/${formId}/verification/test`, { key: keyToTest });
            const mappedFields = response.data?.mappedFields || [];
            setMessage(mappedFields.length
                ? `API approved the key and returned values for: ${mappedFields.join(', ')}.`
                : 'The API approved the key; no mapped values were returned.');
        } catch (requestError) {
            setError(errorText(requestError));
        } finally {
            setTesting(false);
        }
    };

    const updateRow = (listName, index, values) => {
        const rows = [...config[listName]];
        rows[index] = { ...rows[index], ...values };
        patch({ [listName]: rows });
    };

    const removeRow = (listName, index) => {
        patch({ [listName]: config[listName].filter((_, rowIndex) => rowIndex !== index) });
    };

    if (loading) {
        return <div className="rounded-2xl border border-gray-200 bg-white p-6 text-sm text-gray-500">Loading advanced validation…</div>;
    }

    if (loadError) {
        return (
            <div className="max-w-4xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
                <p role="alert">Could not load saved advanced validation settings: {loadError}</p>
                <button
                    type="button"
                    onClick={() => {
                        setLoadError('');
                        setLoading(true);
                        setReloadKey((key) => key + 1);
                    }}
                    className="mt-3 rounded-lg border border-red-300 px-3 py-1.5 font-medium hover:bg-red-100"
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <form onSubmit={save} className="max-w-4xl space-y-5">
            <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 space-y-5">
                <div className="flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-regx-orange mt-0.5" />
                    <div>
                        <h2 className="font-semibold text-gray-900">Advanced validation</h2>
                        <p className="mt-1 text-sm text-gray-500">
                            Ask participants for a key, verify it with your HTTPS API, then unlock the form and prefill mapped fields.
                            Mapped values are read-only and the server uses the verified values at submission.
                        </p>
                    </div>
                </div>

                <label className="flex items-center gap-3 rounded-xl bg-gray-50 p-3 text-sm text-gray-700">
                    <input
                        type="checkbox"
                        checked={Boolean(config.enabled)}
                        onChange={(event) => patch({ enabled: event.target.checked })}
                        className="rounded border-gray-300 text-regx-orange focus:ring-regx-orange"
                    />
                    Require API verification before showing this form
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block sm:col-span-2">
                        <span className="mb-1 block text-sm font-medium text-gray-700">HTTPS API URL</span>
                        <input
                            type="url"
                            value={config.url}
                            onChange={(event) => patch({ url: event.target.value })}
                            placeholder="https://api.example.com/verify"
                            maxLength={2048}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                    </label>
                    <label className="block">
                        <span className="mb-1 block text-sm font-medium text-gray-700">HTTP method</span>
                        <select
                            value={config.method}
                            onChange={(event) => patch({
                                method: event.target.value,
                                keyLocation: event.target.value === 'GET' && config.keyLocation === 'body' ? 'query' : config.keyLocation,
                            })}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        >
                            <option value="GET">GET</option>
                            <option value="POST">POST</option>
                        </select>
                    </label>
                    <label className="block">
                        <span className="mb-1 block text-sm font-medium text-gray-700">Send key in</span>
                        <select
                            value={config.keyLocation}
                            onChange={(event) => patch({ keyLocation: event.target.value })}
                            disabled={config.method === 'GET'}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-100"
                        >
                            <option value="query">URL query parameter</option>
                            <option value="body">JSON request body</option>
                        </select>
                    </label>
                    <label className="block">
                        <span className="mb-1 block text-sm font-medium text-gray-700">Key parameter name</span>
                        <input
                            value={config.keyName}
                            onChange={(event) => patch({ keyName: event.target.value })}
                            maxLength={64}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                    </label>
                    <label className="block">
                        <span className="mb-1 block text-sm font-medium text-gray-700">Participant-facing label</span>
                        <input
                            value={config.keyLabel}
                            onChange={(event) => patch({ keyLabel: event.target.value })}
                            maxLength={80}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                    </label>
                    <label className="block sm:col-span-2">
                        <span className="mb-1 block text-sm font-medium text-gray-700">Success response path</span>
                        <input
                            value={config.successPath}
                            onChange={(event) => patch({ successPath: event.target.value })}
                            placeholder="data.verified"
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                        <span className="mt-1 block text-xs text-gray-500">
                            The path must resolve to boolean true, for example <code>data.verified</code>.
                        </span>
                    </label>
                </div>

                <div>
                    <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-gray-800">Custom headers</h3>
                        <button
                            type="button"
                            onClick={() => patch({ headers: [...config.headers, { name: '', value: '', hasSecret: false }] })}
                            className="inline-flex items-center gap-1 text-sm font-medium text-regx-orange"
                        >
                            <Plus className="h-4 w-4" /> Add header
                        </button>
                    </div>
                    <p className="mb-3 text-xs text-gray-500">Header values are encrypted on the server and never returned. Leave a saved value blank to keep it; remove the row to delete it.</p>
                    <div className="space-y-2">
                        {config.headers.map((header, index) => (
                            <div key={`${index}-${header.name}`} className="grid gap-2 sm:grid-cols-[1fr_1.5fr_auto]">
                                <input
                                    aria-label="Header name"
                                    value={header.name}
                                    onChange={(event) => updateRow('headers', index, { name: event.target.value })}
                                    placeholder="Authorization"
                                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                                <input
                                    aria-label="Header value"
                                    type="password"
                                    value={header.value}
                                    onChange={(event) => updateRow('headers', index, { value: event.target.value })}
                                    placeholder={header.hasSecret ? 'Saved securely — blank keeps existing value' : 'Header value'}
                                    autoComplete="new-password"
                                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                                <button
                                    type="button"
                                    onClick={() => removeRow('headers', index)}
                                    aria-label="Remove header"
                                    className="inline-flex items-center justify-center rounded-lg border border-gray-200 px-3 text-gray-500 hover:bg-gray-50"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                <div>
                    <div className="mb-2 flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-semibold text-gray-800">Prefill field mapping</h3>
                            <p className="mt-1 text-xs text-gray-500">Use dot paths such as <code>data.name</code>. Mapped values are locked after verification.</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => patch({ mapping: [...config.mapping, { field: '', path: '' }] })}
                            className="inline-flex items-center gap-1 text-sm font-medium text-regx-orange"
                        >
                            <Plus className="h-4 w-4" /> Add field
                        </button>
                    </div>
                    <div className="space-y-2">
                        {config.mapping.map((mapping, index) => (
                            <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                                <select
                                    aria-label="Form field"
                                    value={mapping.field}
                                    onChange={(event) => updateRow('mapping', index, { field: event.target.value })}
                                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                >
                                    <option value="">Choose a form field</option>
                                    {fields.map((field) => (
                                        <option key={field.key} value={field.key}>{field.label} ({field.key})</option>
                                    ))}
                                </select>
                                <input
                                    aria-label="API response path"
                                    value={mapping.path}
                                    onChange={(event) => updateRow('mapping', index, { path: event.target.value })}
                                    placeholder="data.name"
                                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                                <button
                                    type="button"
                                    onClick={() => removeRow('mapping', index)}
                                    aria-label="Remove field mapping"
                                    className="inline-flex items-center justify-center rounded-lg border border-gray-200 px-3 text-gray-500 hover:bg-gray-50"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        ))}
                        {config.mapping.length === 0 && (
                            <p className="rounded-lg bg-gray-50 px-3 py-4 text-sm text-gray-500">No prefill fields configured.</p>
                        )}
                    </div>
                </div>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 space-y-3">
                <h3 className="font-semibold text-gray-900">Test the API</h3>
                <p className="text-sm text-gray-500">Save settings and test with a real key. The key is sent only to your configured HTTPS endpoint.</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                        type="password"
                        value={keyToTest}
                        onChange={(event) => setKeyToTest(event.target.value)}
                        placeholder="Test verification key"
                        autoComplete="new-password"
                        maxLength={256}
                        className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
                    />
                    <button
                        type="button"
                        onClick={test}
                        disabled={testing || saving || !keyToTest.trim()}
                        className="rounded-lg border border-regx-orange px-4 py-2 text-sm font-semibold text-regx-orange disabled:opacity-50"
                    >
                        {testing ? 'Testing…' : 'Save and test'}
                    </button>
                    <button
                        type="submit"
                        disabled={saving || testing}
                        className="rounded-lg bg-regx-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                        {saving ? 'Saving…' : 'Save settings'}
                    </button>
                </div>
                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                {message && <p role="status" className="text-sm text-green-700">{message}</p>}
            </section>
        </form>
    );
};

export default AdvancedValidationSettings;
