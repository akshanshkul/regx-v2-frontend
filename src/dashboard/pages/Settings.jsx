import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Bell,
    Globe,
    CalendarCog,
    ShieldCheck,
    Save,
    ChevronRight,
    KeyRound,
    Coins,
    UserRound,
    Plus,
    Trash2,
    SmartphoneNfc,
    Copy,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useDispatch, useSelector } from 'react-redux';
import {
    fetchSettings,
    saveSettings,
    setSetting,
    selectSettings,
    selectSettingsOptions,
    selectSettingsStatus,
    selectSettingsSaving,
    selectSettingsDirty,
    selectPaymentGateways,
    setPaymentGateways,
} from '../../store/slices/settingsSlice';
import {
    fetchEventTypes,
    selectEventTypes,
} from '../../store/slices/eventTypesSlice';
import SettingsSkeleton from '../components/SettingsSkeleton';
import FormIntegrationsSettings from '../components/FormIntegrationsSettings';
import api from '../../services/api';

const NOTIFICATIONS = [
    {
        key: 'notify_registrations',
        label: 'New registrations',
        hint: 'Email me when someone registers for one of my events.',
    },
    {
        key: 'notify_payments',
        label: 'Payments received',
        hint: 'Email me when a registration payment succeeds.',
    },
    {
        key: 'notify_event_reminders',
        label: 'Event reminders',
        hint: 'Remind me shortly before an event of mine goes live.',
    },
    {
        key: 'notify_weekly_summary',
        label: 'Weekly summary',
        hint: 'A Monday digest of registrations and revenue across my events.',
    },
    {
        key: 'notify_login_alerts',
        label: 'Login alerts',
        hint: 'Email me when my account is signed into from a new device.',
    },
    {
        key: 'notify_product_updates',
        label: 'Product updates',
        hint: 'Occasional news about new RegX features. No marketing spam.',
    },
];

const Toggle = ({ checked, onChange, id }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        id={id}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-regx-orange/30 ${
            checked ? 'bg-regx-orange' : 'bg-gray-200'
        }`}
    >
        <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                checked ? 'translate-x-6' : 'translate-x-1'
            }`}
        />
    </button>
);

const Card = ({ icon: Icon, title, description, children }) => (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm">
        <div className="p-6 border-b border-gray-100 flex items-start gap-3">
            <Icon className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" />
            <div>
                <h2 className="font-bold text-gray-900">{title}</h2>
                {description && <p className="text-sm text-gray-500 mt-0.5">{description}</p>}
            </div>
        </div>
        <div className="p-6">{children}</div>
    </div>
);

const Field = ({ label, hint, children }) => (
    <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
        {children}
        {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
);

const selectClass =
    'w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm bg-white focus:ring-1 focus:ring-regx-orange focus:border-regx-orange outline-none';
const inputClass = selectClass;
const razorpayWebhookUrl = `${api.defaults.baseURL.replace(/\/+$/, '')}/webhooks/razorpay`;

const paymentGatewayError = (error, fallback) => {
    const messages = error?.response?.data?.messages;
    return (messages && Object.values(messages).join(', '))
        || error?.response?.data?.message
        || error?.message
        || fallback;
};

const Settings = () => {
    const dispatch = useDispatch();
    const [isAddingGateway, setIsAddingGateway] = useState(false);
    const [isSavingGateway, setIsSavingGateway] = useState(false);
    const [gatewayProvider, setGatewayProvider] = useState('');
    const [gatewayKeyId, setGatewayKeyId] = useState('');
    const [gatewayKeySecret, setGatewayKeySecret] = useState('');
    const [gatewayWebhookSecret, setGatewayWebhookSecret] = useState('');
    const [ssoSettings, setSsoSettings] = useState(null);
    const [isLoadingSso, setIsLoadingSso] = useState(true);
    const [isSavingSso, setIsSavingSso] = useState(false);
    const [ssoError, setSsoError] = useState('');
    const [ssoEmail, setSsoEmail] = useState('');
    const [ssoEmployeeId, setSsoEmployeeId] = useState('');
    const [ssoSecret, setSsoSecret] = useState('');

    const settings = useSelector(selectSettings);
    const options = useSelector(selectSettingsOptions);
    const status = useSelector(selectSettingsStatus);
    const isSaving = useSelector(selectSettingsSaving);
    const isDirty = useSelector(selectSettingsDirty);
    const paymentGateway = useSelector(selectPaymentGateways);
    const eventTypes = useSelector(selectEventTypes);

    const isLoading = status === 'idle' || status === 'loading';

    useEffect(() => {
        dispatch(fetchSettings())
            .unwrap()
            .catch((message) => toast.error(message || 'Failed to load settings.'));

        // Shared lookup data; no-ops when another page already loaded it.
        dispatch(fetchEventTypes());

    }, [dispatch]);

    const refreshSsoSettings = useCallback(async () => {
        try {
            const response = await api.get('/user/settings/sso');
            if (!response?.success) throw new Error(response?.message || 'Failed to load SSO settings.');
            setSsoSettings(response.data);
            setSsoError('');
        } catch (error) {
            const message = paymentGatewayError(error, 'Failed to load SSO settings.');
            setSsoError(message);
            throw new Error(message);
        } finally {
            setIsLoadingSso(false);
        }
    }, []);

    useEffect(() => {
        let isMounted = true;

        api.get('/user/settings/sso')
            .then((response) => {
                if (!response?.success) throw new Error(response?.message || 'Failed to load SSO settings.');
                if (isMounted) {
                    setSsoSettings(response.data);
                    setSsoError('');
                }
            })
            .catch((error) => {
                if (isMounted) {
                    const message = paymentGatewayError(error, 'Failed to load SSO settings.');
                    setSsoError(message);
                    toast.error(message);
                }
            })
            .finally(() => {
                if (isMounted) setIsLoadingSso(false);
            });

        return () => {
            isMounted = false;
        };
    }, []);

    const update = (key, value) => dispatch(setSetting({ key, value }));

    const handleSave = async () => {
        try {
            await dispatch(saveSettings(settings)).unwrap();
            toast.success('Settings saved.');
        } catch (message) {
            toast.error(message || 'Failed to save settings.');
        }
    };

    const openGatewayForm = () => {
        const currentGateway = paymentGateway?.find((item) => item.provider?.toLowerCase() === 'razorpay');
        setGatewayProvider(currentGateway?.provider || 'Razorpay');
        setGatewayKeyId(currentGateway?.api_key || '');
        setGatewayKeySecret('');
        setGatewayWebhookSecret('');
        setIsAddingGateway(true);
    };

    const savePaymentGateway = async (event) => {
        event.preventDefault();
        setIsSavingGateway(true);
        try {
            const response = await api.put('/user/settings/payment-gateway', {
                provider: gatewayProvider,
                key_id: gatewayKeyId,
                key_secret: gatewayKeySecret,
                webhook_secret: gatewayWebhookSecret,
            });
            dispatch(setPaymentGateways(response.paymentGateway || []));
            setIsAddingGateway(false);
            setGatewayKeyId('');
            setGatewayKeySecret('');
            setGatewayWebhookSecret('');
            toast.success(response.message || 'Payment gateway saved.');
        } catch (error) {
            toast.error(paymentGatewayError(error, 'Failed to save payment gateway credentials.'));
        } finally {
            setIsSavingGateway(false);
        }
    };

    const removePaymentGateway = async () => {
        if (!window.confirm('Remove the saved Razorpay credentials?')) return;
        setIsSavingGateway(true);
        try {
            await api.delete('/user/settings/payment-gateway');
            dispatch(setPaymentGateways([]));
            setIsAddingGateway(false);
            toast.success('Payment gateway removed.');
        } catch (error) {
            toast.error(paymentGatewayError(error, 'Failed to remove payment gateway credentials.'));
        } finally {
            setIsSavingGateway(false);
        }
    };

    const saveSsoSettings = async () => {
        if (!ssoSettings) return;
        setIsSavingSso(true);
        try {
            const response = await api.put('/user/settings/sso', {
                enabled: ssoSettings.enabled,
            });
            if (!response?.success) throw new Error(response?.message || 'Failed to save SSO settings.');
            await refreshSsoSettings();
            toast.success(response.message || 'SSO settings saved.');
        } catch (error) {
            toast.error(paymentGatewayError(error, 'Failed to save SSO settings.'));
        } finally {
            setIsSavingSso(false);
        }
    };

    const rotateSsoCredentials = async () => {
        if (ssoSettings?.has_client_secret
            && !window.confirm('Rotating the secret disables SSO and invalidates the current External integration secret. Continue?')) {
            return;
        }

        setIsSavingSso(true);
        try {
            const response = await api.post('/user/settings/sso/credentials');
            if (!response?.success) throw new Error(response?.message || 'Could not create SSO credentials.');
            setSsoSecret(response.data.client_secret);
            await refreshSsoSettings();
            toast.success('SSO client credentials are ready. Copy the secret now.');
        } catch (error) {
            toast.error(paymentGatewayError(error, 'Could not create SSO credentials.'));
        } finally {
            setIsSavingSso(false);
        }
    };

    const addSsoIdentity = async (event) => {
        event.preventDefault();
        setIsSavingSso(true);
        try {
            const response = await api.post('/user/settings/sso/identities', {
                email: ssoEmail,
                employee_id: ssoEmployeeId,
            });
            if (!response?.success) throw new Error(response?.message || 'Could not add this employee.');
            setSsoEmail('');
            setSsoEmployeeId('');
            await refreshSsoSettings();
            toast.success('Approved employee added.');
        } catch (error) {
            toast.error(paymentGatewayError(error, 'Could not add this employee.'));
        } finally {
            setIsSavingSso(false);
        }
    };

    const removeSsoIdentity = async (identity) => {
        if (!window.confirm(`Remove SSO access for ${identity.email}?`)) return;
        setIsSavingSso(true);
        try {
            const response = await api.delete(`/user/settings/sso/identities/${identity.id}`);
            if (!response?.success) throw new Error(response?.message || 'Could not remove this employee.');
            await refreshSsoSettings();
            toast.success('Employee SSO access removed.');
        } catch (error) {
            toast.error(paymentGatewayError(error, 'Could not remove this employee.'));
        } finally {
            setIsSavingSso(false);
        }
    };

    const copySsoValue = async (value, label) => {
        try {
            await navigator.clipboard.writeText(value);
            toast.success(`${label} copied.`);
        } catch {
            toast.error(`Could not copy the ${label.toLowerCase()}.`);
        }
    };

    const copyWebhookUrl = async () => {
        try {
            await navigator.clipboard.writeText(razorpayWebhookUrl);
            toast.success('Webhook URL copied.');
        } catch {
            toast.error('Could not copy the webhook URL.');
        }
    };

    return (
        <div className=" mx-auto space-y-6 pb-12">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 font-display">Settings</h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Control notifications, regional formats and defaults for your account.
                    </p>
                </div>

                <button
                    onClick={handleSave}
                    disabled={isSaving || isLoading || !isDirty}
                    className="flex items-center gap-2 px-5 py-2.5 bg-regx-orange text-white rounded-lg text-sm font-medium hover:bg-orange-600 transition-colors disabled:opacity-50 disabled:hover:bg-regx-orange shrink-0"
                >
                    <Save className="w-4 h-4" />
                    {isSaving ? 'Saving…' : 'Save changes'}
                </button>
            </div>

            {isLoading || !settings ? (
                <SettingsSkeleton />
            ) : (
                <>
                    {/* Notifications */}
                    <Card
                        icon={Bell}
                        title="Email notifications"
                        description="Choose what RegX emails you about."
                    >
                        <div className="space-y-5">
                            {NOTIFICATIONS.map(({ key, label, hint }) => (
                                <div key={key} className="flex items-start justify-between gap-4">
                                    <div className="min-w-0">
                                        <label htmlFor={key} className="text-sm font-medium text-gray-900 cursor-pointer">
                                            {label}
                                        </label>
                                        <p className="text-xs text-gray-500 mt-0.5">{hint}</p>
                                    </div>
                                    <Toggle
                                        id={key}
                                        checked={Boolean(settings[key])}
                                        onChange={(value) => update(key, value)}
                                    />
                                </div>
                            ))}
                        </div>
                    </Card>

                    {/* Regional */}
                    <Card
                        icon={Globe}
                        title="Regional"
                        description="How dates, times and amounts are shown to you."
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <Field label="Timezone" hint="Used for event dates and reminder timing.">
                                <select
                                    value={settings.timezone}
                                    onChange={(e) => update('timezone', e.target.value)}
                                    className={selectClass}
                                >
                                    {(options?.timezones ?? [settings.timezone]).map((tz) => (
                                        <option key={tz} value={tz}>
                                            {tz}
                                        </option>
                                    ))}
                                </select>
                            </Field>

                            <Field label="Date format">
                                <select
                                    value={settings.date_format}
                                    onChange={(e) => update('date_format', e.target.value)}
                                    className={selectClass}
                                >
                                    {(options?.date_formats ?? []).map((format) => (
                                        <option key={format} value={format}>
                                            {format}
                                        </option>
                                    ))}
                                </select>
                            </Field>

                            <Field label="Time format">
                                <select
                                    value={settings.time_format}
                                    onChange={(e) => update('time_format', e.target.value)}
                                    className={selectClass}
                                >
                                    {(options?.time_formats ?? []).map((format) => (
                                        <option key={format} value={format}>
                                            {format === '12' ? '12-hour (3:30 PM)' : '24-hour (15:30)'}
                                        </option>
                                    ))}
                                </select>
                            </Field>

                            <Field label="Currency">
                                <select
                                    value={settings.currency}
                                    onChange={(e) => update('currency', e.target.value)}
                                    className={selectClass}
                                >
                                    {(options?.currencies ?? []).map((currency) => (
                                        <option key={currency} value={currency}>
                                            {currency}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        </div>
                    </Card>

                    {/* Event defaults */}
                    <Card
                        icon={CalendarCog}
                        title="Event defaults"
                        description="What a new event starts with, so you type less each time."
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <Field label="Default status" hint="Applied when you create a new event.">
                                <select
                                    value={settings.default_event_status}
                                    onChange={(e) => update('default_event_status', e.target.value)}
                                    className={selectClass}
                                >
                                    {(options?.statuses ?? []).map((status) => (
                                        <option key={status} value={status}>
                                            {status}
                                        </option>
                                    ))}
                                </select>
                            </Field>

                            <Field label="Default event type">
                                <select
                                    value={settings.default_event_type ?? ''}
                                    onChange={(e) => update('default_event_type', e.target.value)}
                                    className={selectClass}
                                >
                                    <option value="">No default</option>
                                    {eventTypes.map((type) => (
                                        <option key={type.id} value={type.name}>
                                            {type.name}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        </div>
                    </Card>

                    {/* Privacy & security */}
                    <Card
                        icon={ShieldCheck}
                        title="Privacy & security"
                        description="Who can see you, and how you sign in."
                    >
                        <div className="space-y-5">
                            <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                    <label htmlFor="public_profile" className="text-sm font-medium text-gray-900 cursor-pointer">
                                        Public organiser profile
                                    </label>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        Show your organiser name on the public pages of your events.
                                    </p>
                                </div>
                                <Toggle
                                    id="public_profile"
                                    checked={Boolean(settings.public_profile)}
                                    onChange={(value) => update('public_profile', value)}
                                />
                            </div>

                            <div className="pt-2 border-t border-gray-100 divide-y divide-gray-100">
                                <Link
                                    to="/dashboard/profile"
                                    className="flex items-center justify-between gap-3 py-3 group"
                                >
                                    <span className="flex items-center gap-3 min-w-0">
                                        <KeyRound className="w-4 h-4 text-gray-400 shrink-0" />
                                        <span className="min-w-0">
                                            <span className="block text-sm font-medium text-gray-900">Change password</span>
                                            <span className="block text-xs text-gray-500">Managed on your profile page.</span>
                                        </span>
                                    </span>
                                    <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-regx-orange transition-colors shrink-0" />
                                </Link>

                                <Link
                                    to="/dashboard/profile"
                                    className="flex items-center justify-between gap-3 py-3 group"
                                >
                                    <span className="flex items-center gap-3 min-w-0">
                                        <UserRound className="w-4 h-4 text-gray-400 shrink-0" />
                                        <span className="min-w-0">
                                            <span className="block text-sm font-medium text-gray-900">Personal information</span>
                                            <span className="block text-xs text-gray-500">Name, email and contact details.</span>
                                        </span>
                                    </span>
                                    <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-regx-orange transition-colors shrink-0" />
                                </Link>

                                <Link
                                    to="/dashboard/wallet"
                                    className="flex items-center justify-between gap-3 py-3 group"
                                >
                                    <span className="flex items-center gap-3 min-w-0">
                                        <Coins className="w-4 h-4 text-gray-400 shrink-0" />
                                        <span className="min-w-0">
                                            <span className="block text-sm font-medium text-gray-900">RegX Paisa wallet</span>
                                            <span className="block text-xs text-gray-500">Your RP balance, recharges and activity.</span>
                                        </span>
                                    </span>
                                    <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-regx-orange transition-colors shrink-0" />
                                </Link>
                            </div>
                        </div>
                    </Card>

                    <FormIntegrationsSettings />

                    <Card
                        icon={KeyRound}
                        title="Single sign-on (SSO)"
                        description="Let approved sign in to this account using their External identity. This does not create RegX user accounts for users."
                    >
                        {isLoadingSso ? (
                            <p className="text-sm text-gray-500">Loading SSO configuration…</p>
                        ) : ssoError ? (
                            <div>
                                <p role="alert" className="text-sm text-red-600">{ssoError}</p>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSsoError('');
                                        setIsLoadingSso(true);
                                        refreshSsoSettings().catch((error) => toast.error(error.message));
                                    }}
                                    className="mt-3 text-sm font-medium text-regx-orange hover:underline"
                                >
                                    Retry
                                </button>
                            </div>
                        ) : ssoSettings && (
                            <div className="space-y-6">
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-gray-900">Enable SSO login</p>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            Only employees approved here and authenticated by External can enter this RegX account.
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-3">
                                        <Toggle
                                            id="sso_enabled"
                                            checked={Boolean(ssoSettings.enabled)}
                                            onChange={(enabled) => setSsoSettings((current) => ({ ...current, enabled }))}
                                        />
                                        <button
                                            type="button"
                                            onClick={saveSsoSettings}
                                            disabled={isSavingSso}
                                            className="rounded-lg bg-regx-orange px-4 py-2 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50"
                                        >
                                            {isSavingSso ? 'Saving…' : 'Save SSO settings'}
                                        </button>
                                    </div>
                                </div>

                                {Boolean(ssoSettings.enabled) && (
                                    <>
                                        <div className="rounded-lg bg-gray-50 px-4 py-3">
                                            <p className="text-xs font-medium text-gray-500">RegX callback URL for External</p>
                                            {ssoSettings.callback_url ? (
                                                <code className="mt-1 block break-all text-sm text-gray-800">
                                                    {ssoSettings.callback_url}
                                                </code>
                                            ) : (
                                                <p role="alert" className="mt-1 text-sm text-red-600">
                                                    Configure FRONTEND_URL on the RegX backend to generate the callback URL.
                                                </p>
                                            )}
                                            <p className="mt-1 text-xs text-gray-500">
                                                Generated automatically from the RegX frontend URL. External must use this exact URL.
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={rotateSsoCredentials}
                                                disabled={isSavingSso}
                                                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                            >
                                                {ssoSettings.client_id ? 'Rotate client secret' : 'Generate client credentials'}
                                            </button>
                                        </div>

                                        {ssoSettings.client_id && (
                                            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                                                <div>
                                                    <p className="text-xs font-medium text-gray-500">SSO client ID</p>
                                                    <div className="mt-1 flex items-center gap-2">
                                                        <code className="min-w-0 break-all text-sm text-gray-800">{ssoSettings.client_id}</code>
                                                        <button
                                                            type="button"
                                                            aria-label="Copy SSO client ID"
                                                            onClick={() => copySsoValue(ssoSettings.client_id, 'Client ID')}
                                                            className="shrink-0 rounded p-1.5 text-gray-500 hover:bg-white"
                                                        >
                                                            <Copy className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                                {ssoSecret && (
                                                    <div>
                                                        <p className="text-xs font-medium text-gray-500">New client secret — shown only once</p>
                                                        <div className="mt-1 flex items-center gap-2">
                                                            <code className="min-w-0 break-all text-sm text-gray-800">{ssoSecret}</code>
                                                            <button
                                                                type="button"
                                                                aria-label="Copy new SSO client secret"
                                                                onClick={() => copySsoValue(ssoSecret, 'Client secret')}
                                                                className="shrink-0 rounded p-1.5 text-gray-500 hover:bg-white"
                                                            >
                                                                <Copy className="h-4 w-4" />
                                                            </button>
                                                        </div>
                                                        <p className="mt-1 text-xs text-amber-700">
                                                            Save this in the External backend. It is not stored in the browser or shown again.
                                                        </p>
                                                    </div>
                                                )}
                                                {!ssoSettings.has_client_secret && (
                                                    <p className="text-xs text-amber-700">Generate credentials before configuring the External backend.</p>
                                                )}
                                            </div>
                                        )}

                                        <div className="border-t border-gray-100 pt-5">
                                            <h3 className="text-sm font-semibold text-gray-900">Approved External employees</h3>
                                            <p className="mt-1 text-xs text-gray-500">
                                                Email and employee ID must both match the signed External identity. Each employee gets an individual session in this account.
                                            </p>
                                            <form onSubmit={addSsoIdentity} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
                                                <input
                                                    type="email"
                                                    value={ssoEmail}
                                                    onChange={(event) => setSsoEmail(event.target.value)}
                                                    placeholder="employee@upawa.com"
                                                    aria-label="Employee email"
                                                    required
                                                    className={inputClass}
                                                />
                                                <input
                                                    type="text"
                                                    value={ssoEmployeeId}
                                                    onChange={(event) => setSsoEmployeeId(event.target.value)}
                                                    placeholder="EMP001"
                                                    aria-label="Employee ID"
                                                    maxLength={100}
                                                    required
                                                    className={inputClass}
                                                />
                                                <button
                                                    type="submit"
                                                    disabled={isSavingSso || !ssoSettings.client_id}
                                                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                                >
                                                    <Plus className="h-4 w-4" />
                                                    Add employee
                                                </button>
                                            </form>

                                            {ssoSettings.identities.length === 0 ? (
                                                <p className="mt-4 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-500">
                                                    No employees have been approved yet.
                                                </p>
                                            ) : (
                                                <ul className="mt-4 divide-y divide-gray-100 rounded-lg border border-gray-200">
                                                    {ssoSettings.identities.map((identity) => (
                                                        <li key={identity.id} className="flex items-center justify-between gap-3 px-4 py-3">
                                                            <div className="min-w-0">
                                                                <p className="truncate text-sm font-medium text-gray-900">{identity.email}</p>
                                                                <p className="text-xs text-gray-500">Employee ID: {identity.employee_id}</p>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                aria-label={`Remove ${identity.email} from SSO`}
                                                                onClick={() => removeSsoIdentity(identity)}
                                                                disabled={isSavingSso}
                                                                className="shrink-0 rounded p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </button>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                    </Card>

                    <Card
                        icon={SmartphoneNfc}
                        title="Payment gateway"
                        description="Connect a payment provider for your account."
                    >
                        <div className="space-y-4">
                            {paymentGateway?.some((item) => item.provider?.toLowerCase() === 'razorpay') && !isAddingGateway ? (
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div>
                                        <p className="text-sm font-medium text-gray-900">Razorpay connected</p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            Key ID ending in {paymentGateway.find((item) => item.provider?.toLowerCase() === 'razorpay')?.api_key?.slice(-4)}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {paymentGateway.find((item) => item.provider?.toLowerCase() === 'razorpay')?.has_webhook_secret
                                                ? 'Webhook signing secret configured.'
                                                : 'Webhook signing secret not configured yet.'}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={openGatewayForm}
                                            disabled={isSavingGateway}
                                            className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                        >
                                            Edit credentials
                                        </button>
                                        <button
                                            type="button"
                                            onClick={removePaymentGateway}
                                            disabled={isSavingGateway}
                                            aria-label="Remove Razorpay credentials"
                                            className="p-2 border border-gray-300 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-50"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ) : !isAddingGateway ? (
                                <button
                                    type="button"
                                    onClick={openGatewayForm}
                                    disabled={paymentGateway === null}
                                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-regx-orange text-white rounded-lg text-sm font-medium hover:bg-orange-600 disabled:opacity-50"
                                >
                                    <Plus className="w-4 h-4" />
                                    Add new
                                </button>
                            ) : (
                                <form onSubmit={savePaymentGateway} className="space-y-4">
                                    <Field label="Payment provider">
                                        <select
                                            value={gatewayProvider}
                                            onChange={(event) => setGatewayProvider(event.target.value)}
                                            className={selectClass}
                                        >
                                            <option value="Razorpay">Razorpay</option>
                                        </select>
                                    </Field>
                                    <Field label="Razorpay Key ID" hint="Found in the API Keys section of your Razorpay dashboard.">
                                        <input
                                            type="text"
                                            value={gatewayKeyId}
                                            onChange={(event) => setGatewayKeyId(event.target.value)}
                                            autoComplete="off"
                                            required
                                            maxLength={255}
                                            className={inputClass}
                                        />
                                    </Field>
                                    <Field
                                        label="Razorpay Key Secret"
                                        hint={paymentGateway?.some((item) => item.provider?.toLowerCase() === 'razorpay')
                                            ? 'Leave blank to keep the currently saved secret.'
                                            : 'This secret is encrypted before it is stored and is never shown again.'}
                                    >
                                        <input
                                            type="password"
                                            value={gatewayKeySecret}
                                            onChange={(event) => setGatewayKeySecret(event.target.value)}
                                            autoComplete="new-password"
                                            required={!paymentGateway?.some((item) => item.provider?.toLowerCase() === 'razorpay')}
                                            maxLength={512}
                                            className={inputClass}
                                        />
                                    </Field>
                                    <Field
                                        label="Razorpay Webhook Secret"
                                        hint={paymentGateway?.some((item) => item.provider?.toLowerCase() === 'razorpay')
                                            ? 'Leave blank to keep the current webhook secret. Use the same secret configured in Razorpay.'
                                            : 'Optional for now. After saving, copy the webhook URL, configure it in Razorpay, then edit this gateway to save the matching secret.'}
                                    >
                                        <input
                                            type="password"
                                            value={gatewayWebhookSecret}
                                            onChange={(event) => setGatewayWebhookSecret(event.target.value)}
                                            autoComplete="new-password"
                                            maxLength={512}
                                            className={inputClass}
                                        />
                                    </Field>
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="submit"
                                            disabled={isSavingGateway || !gatewayKeyId.trim()}
                                            className="px-4 py-2.5 bg-regx-orange text-white rounded-lg text-sm font-medium hover:bg-orange-600 disabled:opacity-50"
                                        >
                                            {isSavingGateway ? 'Saving…' : 'Save credentials'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setIsAddingGateway(false)}
                                            disabled={isSavingGateway}
                                            className="px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </form>
                            )}
                            {paymentGateway?.some((item) => item.provider?.toLowerCase() === 'razorpay') && !isAddingGateway && (
                                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-sm font-medium text-gray-900">Razorpay webhook URL</p>
                                            <p className="text-xs text-gray-500 mt-1">
                                                Add this URL to your Razorpay webhook settings.
                                            </p>
                                            <code className="block mt-2 text-xs text-gray-700 break-all">
                                                {razorpayWebhookUrl}
                                            </code>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={copyWebhookUrl}
                                            className="inline-flex items-center justify-center gap-2 px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-white shrink-0"
                                        >
                                            <Copy className="w-4 h-4" />
                                            Copy URL
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </Card>
                </>
            )}
        </div>
    );
};

export default Settings;
