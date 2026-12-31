import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, ShieldCheck } from 'lucide-react';
import api from '../../services/api';
import VerificationFields from '../../shared/VerificationFields';

const MAPPABLE_TYPES = new Set([
    'text', 'textarea', 'email', 'phone', 'number', 'date', 'datetime',
    'select', 'radio', 'multiselect', 'checkbox', 'gender', 'address',
    'country', 'state', 'district', 'city', 'yes_no',
    // A photo the API sends: RegX downloads it and stores it as a normal upload.
    'image',
]);

const MAX_VERIFY_FIELDS = 10;
const VERIFY_FIELD_TYPES = new Set(['text', 'email', 'phone', 'number', 'date']);

const initialConfig = {
    enabled: false,
    url: '',
    method: 'GET',
    keyLocation: 'query',
    keyName: 'key',
    keyField: '',
    keyLabel: 'Verification key',
    extraFields: [],
    successPath: 'data.verified',
    failureMessage: '',
    failureUrl: '',
    headers: [],
    mapping: [],
    photoHosts: [],
    photoSendHeaders: false,
};

const errorText = (error) => {
    const messages = error.response?.data?.messages;
    if (typeof messages === 'string') return messages;
    if (messages && typeof messages === 'object') return Object.values(messages)[0];
    return error.response?.data?.message || 'Could not save advanced validation settings.';
};

const AdvancedValidationSettings = ({ formId, schema }) => {
    const [config, setConfig] = useState(initialConfig);
    const [testValues, setTestValues] = useState({});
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

    // The photo options only matter once an image field is mapped.
    const photoMapped = config.mapping.some((row) => fields.find((field) => field.key === row.field)?.type === 'image');

    const checkable = useMemo(() => fields.filter((field) => VERIFY_FIELD_TYPES.has(field.type)), [fields]);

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
            const response = await api.post(`/forms/${formId}/verification/test`, { key: testValues['#key'], extra: testValues });
            const mappedFields = response.data?.mappedFields || [];
            const photos = response.data?.photos || [];
            const photoNote = photos.map((photo) => ` Photo (${photo.field}): ${photo.message}`).join('');
            setMessage((mappedFields.length
                ? `API approved the key and returned values for: ${mappedFields.join(', ')}.`
                : 'The API approved the key; no mapped values were returned.') + photoNote);
        } catch (requestError) {
            setError(errorText(requestError));
        } finally {
            setTesting(false);
        }
    };

    // The first field is the key the API looks people up by; the rest are checked against it.
    // To the organiser they are one list.
    const verifyFields = [
        { field: config.keyField, name: config.keyName, label: config.keyLabel },
        ...config.extraFields,
    ];

    const setVerifyFields = ([key, ...extraFields]) => patch({
        keyField: key.field || '',
        keyName: key.name,
        keyLabel: key.label ?? '',
        extraFields,
    });

    const updateVerifyField = (index, values) => setVerifyFields(
        verifyFields.map((row, rowIndex) => (rowIndex === index ? { ...row, ...values } : row))
    );

    const testFields = verifyFields.map((row, index) => (index === 0 ? { ...row, name: '#key' } : row));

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
                            Ask participants for one or more fields, verify them with your HTTPS API, then unlock the form and prefill mapped fields.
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
                        <span className="mb-1 block text-sm font-medium text-gray-700">Send fields in</span>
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
                    <div className="sm:col-span-2">
                        <div className="mb-1 flex items-center justify-between">
                            <h3 className="text-sm font-medium text-gray-700">Fields to verify</h3>
                            {verifyFields.length < MAX_VERIFY_FIELDS && (
                                <button
                                    type="button"
                                    onClick={() => setVerifyFields([...verifyFields, { field: '', name: '' }])}
                                    className="inline-flex items-center gap-1 text-sm font-medium text-regx-orange"
                                >
                                    <Plus className="h-4 w-4" /> Add field
                                </button>
                            )}
                        </div>
                        <p className="mb-3 text-xs text-gray-500">
                            Choose fields of this form and the name your API knows each one by. Participants fill them in first, all
                            of them go to your API in one call, and the answers then fill the form and are locked. Your API must
                            refuse a value that does not match. To use a new field, add it to the form and save the draft first.
                        </p>
                        <div className="space-y-2">
                            {verifyFields.map((row, index) => (
                                <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                                    <select
                                        aria-label={`Form field ${index + 1}`}
                                        value={row.field || ''}
                                        onChange={(event) => updateVerifyField(index, { field: event.target.value })}
                                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                    >
                                        <option value="">{index === 0 ? 'Not a form field, use my own label' : 'Choose a form field'}</option>
                                        {checkable.map((option) => (
                                            <option key={option.key} value={option.key}>{option.label} ({option.key})</option>
                                        ))}
                                    </select>
                                    <input
                                        aria-label={`API parameter name ${index + 1}`}
                                        value={row.name}
                                        onChange={(event) => updateVerifyField(index, { name: event.target.value })}
                                        placeholder={index === 0 ? 'API name, e.g. playerId' : 'API name, e.g. dateOfBirth'}
                                        maxLength={64}
                                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setVerifyFields(verifyFields.filter((_, rowIndex) => rowIndex !== index))}
                                        disabled={verifyFields.length === 1}
                                        aria-label={`Remove field ${index + 1}`}
                                        className="inline-flex items-center justify-center rounded-lg border border-gray-200 px-3 py-2 text-gray-500 hover:bg-gray-50 disabled:opacity-40"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                    {index === 0 && !row.field && (
                                        <input
                                            aria-label="Label participants see"
                                            value={row.label}
                                            onChange={(event) => updateVerifyField(0, { label: event.target.value })}
                                            placeholder="Label participants see"
                                            maxLength={80}
                                            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                        />
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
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
                    <label className="block sm:col-span-2">
                        <span className="mb-1 block text-sm font-medium text-gray-700">Message when verification fails</span>
                        <textarea
                            value={config.failureMessage}
                            onChange={(event) => patch({ failureMessage: event.target.value })}
                            placeholder="We could not find this ID. Check it and try again, or contact the organiser."
                            maxLength={300}
                            rows={2}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                        <span className="mt-1 block text-xs text-gray-500">
                            Participants see this when your API does not approve their key. Leave it blank for the standard message.
                            If your API is not working, they are asked to try again later instead.
                        </span>
                    </label>
                    <label className="block sm:col-span-2">
                        <span className="mb-1 block text-sm font-medium text-gray-700">Link when verification fails</span>
                        <input
                            type="url"
                            value={config.failureUrl}
                            onChange={(event) => patch({ failureUrl: event.target.value })}
                            placeholder="https://example.com/register"
                            maxLength={2048}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                        <span className="mt-1 block text-xs text-gray-500">
                            Shown as a button under that message, for example the page where they can register or find their ID. Leave it blank to show no button.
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

                    {photoMapped && (
                        <div className="mt-4 space-y-3 rounded-xl border border-sky-200 bg-sky-50/60 p-4">
                            <div>
                                <h4 className="text-sm font-semibold text-gray-800">Profile photo from the API</h4>
                                <p className="mt-1 text-xs text-gray-600">
                                    RegX downloads the photo as soon as the player is verified and stores its own copy, like a normal upload,
                                    so it keeps working after the API link expires. The path can point to a link, a path on the API's server,
                                    or the image as base64 (up to about 190 KB inline). If it cannot be had, the player can upload one.
                                    Use <strong>Save and test</strong> below to check the photo.
                                </p>
                            </div>
                            <label className="block text-xs font-medium text-gray-700">
                                Other hosts the photo may come from (optional, one per line)
                                <textarea
                                    rows={2}
                                    value={(config.photoHosts || []).join('\n')}
                                    onChange={(event) => patch({ photoHosts: event.target.value.split(/\s+/).filter(Boolean) })}
                                    placeholder="my-bucket.s3.ap-south-1.amazonaws.com"
                                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono"
                                />
                                <span className="mt-1 block text-[11px] text-gray-500">The API's own host is always allowed. Add a host only if the photo link points somewhere else, such as an S3 bucket.</span>
                            </label>
                            <label className="flex items-start gap-2 text-xs text-gray-700">
                                <input
                                    type="checkbox"
                                    checked={Boolean(config.photoSendHeaders)}
                                    onChange={(event) => patch({ photoSendHeaders: event.target.checked })}
                                    className="mt-0.5 h-4 w-4 rounded accent-regx-orange"
                                />
                                <span>Send the custom headers above when downloading the photo (for links that need your API key). Only sent to the API's own host.</span>
                            </label>
                        </div>
                    )}
                </div>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 space-y-3">
                <h3 className="font-semibold text-gray-900">Test the API</h3>
                <p className="text-sm text-gray-500">Save settings and test with real details. They are sent only to your configured HTTPS endpoint.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                    <VerificationFields fields={testFields} schema={schema} values={testValues} onChange={setTestValues} />
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={test}
                        disabled={testing || saving || testFields.some((row) => !String(testValues[row.name] ?? '').trim())}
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
