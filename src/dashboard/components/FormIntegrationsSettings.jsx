import React, { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';

const fieldClass =
    'w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-regx-orange focus:ring-1 focus:ring-regx-orange';
const apiRoot = String(api.defaults.baseURL || '').replace(/\/+$/, '');

const responseMessage = (error, fallback) => {
    const messages = error?.response?.data?.messages;
    return (messages && Object.values(messages).join(', '))
        || error?.response?.data?.message
        || error?.message
        || fallback;
};

const FormIntegrationsSettings = () => {
    const [forms, setForms] = useState([]);
    const [integrations, setIntegrations] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [name, setName] = useState('');
    const [formId, setFormId] = useState('');
    const [token, setToken] = useState('');
    const [error, setError] = useState('');
    const selectedForm = forms.find((form) => String(form.id) === formId);

    const refresh = useCallback(async () => {
        const response = await api.get('/user/settings/integrations');
        if (!response?.success) throw new Error(response?.message || 'Could not load form integrations.');
        setForms(response.data.forms);
        setIntegrations(response.data.integrations);
        setFormId((current) => current || String(response.data.forms[0]?.id || ''));
        setError('');
    }, []);

    useEffect(() => {
        let mounted = true;
        api.get('/user/settings/integrations')
            .then((response) => {
                if (!response?.success) throw new Error(response?.message || 'Could not load form integrations.');
                if (mounted) {
                    setForms(response.data.forms);
                    setIntegrations(response.data.integrations);
                    setFormId(String(response.data.forms[0]?.id || ''));
                }
            })
            .catch((requestError) => {
                if (mounted) setError(responseMessage(requestError, 'Could not load form integrations.'));
            })
            .finally(() => {
                if (mounted) setIsLoading(false);
            });

        return () => {
            mounted = false;
        };
    }, []);

    const createIntegration = async (event) => {
        event.preventDefault();
        setIsSaving(true);
        try {
            const response = await api.post('/user/settings/integrations', {
                name,
                form_id: Number(formId),
            });
            if (!response?.success) throw new Error(response?.message || 'Could not create the integration.');
            setToken(response.data.token);
            setName('');
            await refresh();
            toast.success('Integration created. Copy the token now.');
        } catch (requestError) {
            toast.error(responseMessage(requestError, 'Could not create the integration.'));
        } finally {
            setIsSaving(false);
        }
    };

    const toggleIntegration = async (integration) => {
        setIsSaving(true);
        try {
            const response = await api.put(`/user/settings/integrations/${integration.id}`, {
                enabled: !integration.enabled,
            });
            if (!response?.success) throw new Error(response?.message || 'Could not update the integration.');
            await refresh();
            toast.success(integration.enabled ? 'Integration disabled.' : 'Integration enabled.');
        } catch (requestError) {
            toast.error(responseMessage(requestError, 'Could not update the integration.'));
        } finally {
            setIsSaving(false);
        }
    };

    const rotateToken = async (integration) => {
        if (!window.confirm(`Rotate the token for "${integration.name}"? The current token will stop working immediately.`)) return;
        setIsSaving(true);
        try {
            const response = await api.post(`/user/settings/integrations/${integration.id}/rotate`);
            if (!response?.success) throw new Error(response?.message || 'Could not rotate the token.');
            setToken(response.data.token);
            toast.success('Token rotated. Copy the new token now.');
        } catch (requestError) {
            toast.error(responseMessage(requestError, 'Could not rotate the token.'));
        } finally {
            setIsSaving(false);
        }
    };

    const revokeIntegration = async (integration) => {
        if (!window.confirm(`Revoke "${integration.name}"? Its token will stop working immediately.`)) return;
        setIsSaving(true);
        try {
            const response = await api.delete(`/user/settings/integrations/${integration.id}`);
            if (!response?.success) throw new Error(response?.message || 'Could not revoke the integration.');
            await refresh();
            toast.success('Integration revoked.');
        } catch (requestError) {
            toast.error(responseMessage(requestError, 'Could not revoke the integration.'));
        } finally {
            setIsSaving(false);
        }
    };

    const copyToken = async () => {
        try {
            await navigator.clipboard.writeText(token);
            toast.success('Integration token copied.');
        } catch {
            toast.error('Could not copy the integration token.');
        }
    };

    return (
        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <header className="flex items-start gap-3 border-b border-gray-100 p-6">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" />
                <div>
                    <h2 className="font-bold text-gray-900">External form integrations</h2>
                    <p className="mt-0.5 text-sm text-gray-500">
                        Accept submissions from another application directly into a selected published RegX form.
                    </p>
                </div>
            </header>

            <div className="space-y-5 p-6">
                {isLoading ? (
                    <p className="text-sm text-gray-500">Loading integrations…</p>
                ) : error ? (
                    <div>
                        <p role="alert" className="text-sm text-red-600">{error}</p>
                        <button
                            type="button"
                            onClick={() => {
                                setIsLoading(true);
                                refresh().catch((requestError) => setError(responseMessage(requestError, 'Could not load form integrations.')))
                                    .finally(() => setIsLoading(false));
                            }}
                            className="mt-2 text-sm font-medium text-regx-orange hover:underline"
                        >
                            Retry
                        </button>
                    </div>
                ) : (
                    <>
                        <p className="text-sm text-gray-600">
                            Each token is limited to one form. Send submissions from your application’s backend, never from browser JavaScript.
                        </p>

                        <form onSubmit={createIntegration} className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_auto]">
                            <input
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                placeholder="Integration name"
                                aria-label="Integration name"
                                maxLength={100}
                                required
                                className={fieldClass}
                            />
                            <select
                                value={formId}
                                onChange={(event) => setFormId(event.target.value)}
                                aria-label="Published RegX form"
                                required
                                disabled={forms.length === 0}
                                className={fieldClass}
                            >
                                {forms.length === 0 ? (
                                    <option value="">No published forms available</option>
                                ) : forms.map((form) => (
                                    <option key={form.id} value={form.id}>{form.name}</option>
                                ))}
                            </select>
                            <button
                                type="submit"
                                disabled={isSaving || forms.length === 0}
                                className="inline-flex items-center justify-center gap-2 rounded-lg bg-regx-orange px-4 py-2.5 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50"
                            >
                                <Plus className="h-4 w-4" />
                                Create token
                            </button>
                        </form>

                        {token && (
                            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                                <p className="text-sm font-semibold text-amber-900">Copy your new token now</p>
                                <p className="mt-1 text-xs text-amber-800">RegX stores only a hash and will not show the token again.</p>
                                <div className="mt-3 flex items-start gap-2">
                                    <code className="min-w-0 flex-1 break-all rounded-lg bg-white p-3 text-xs text-gray-800">{token}</code>
                                    <button
                                        type="button"
                                        onClick={copyToken}
                                        aria-label="Copy integration token"
                                        className="shrink-0 rounded-lg border border-amber-300 bg-white p-2 text-gray-600 hover:bg-amber-100"
                                    >
                                        <Copy className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        )}

                        {integrations.length === 0 ? (
                            <p className="rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-500">
                                No form integrations yet. Publish a form, then create a token for it.
                            </p>
                        ) : (
                            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
                                {integrations.map((integration) => (
                                    <li key={integration.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex min-w-0 items-start gap-3">
                                            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-gray-900">{integration.name}</p>
                                                <p className="text-xs text-gray-500">Form: {integration.form_name} · Slug: {integration.form_slug}</p>
                                                <p className="text-xs text-gray-500">
                                                    {integration.last_used_at
                                                        ? `Last used ${integration.last_used_at}`
                                                        : 'Not used yet'}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => toggleIntegration(integration)}
                                                disabled={isSaving}
                                                className={`rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-50 ${
                                                    integration.enabled
                                                        ? 'border-green-200 bg-green-50 text-green-700'
                                                        : 'border-gray-200 bg-gray-50 text-gray-600'
                                                }`}
                                            >
                                                {integration.enabled ? 'Enabled' : 'Disabled'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => rotateToken(integration)}
                                                disabled={isSaving}
                                                aria-label={`Rotate token for ${integration.name}`}
                                                className="rounded-lg border border-gray-200 p-2 text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                                            >
                                                <RefreshCw className="h-4 w-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => revokeIntegration(integration)}
                                                disabled={isSaving || !integration.enabled}
                                                aria-label={`Revoke ${integration.name}`}
                                                className="rounded-lg border border-gray-200 p-2 text-gray-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <div className="rounded-lg bg-gray-50 px-4 py-3 text-xs text-gray-600">
                            <p className="font-medium">API endpoint</p>
                            {selectedForm ? (
                                <>
                                    <code className="mt-1 block break-all text-gray-800">
                                        GET {apiRoot}/integrations/forms/{selectedForm.slug}/schema
                                    </code>
                                    <code className="mt-1 block break-all text-gray-800">
                                        POST {apiRoot}/integrations/forms/{selectedForm.slug}/submissions
                                    </code>
                                </>
                            ) : (
                                <p className="mt-1">Select a published form to see its endpoint.</p>
                            )}
                            <p className="mt-1">Maximum 100 records per request. The token must be sent in the Authorization header.</p>
                        </div>
                    </>
                )}
            </div>
        </section>
    );
};

export default FormIntegrationsSettings;
