import React, { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, CheckCircle2, CreditCard, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../services/api';
import { selectUser } from '../../../store/slices/authSlice';
import Button from '../../../shared/components/Button';
import Spinner from '../../../shared/components/Spinner';
import { loadCheckout } from '../../../forms/checkout';
import WalletNav from './WalletNav';
import { formatInr, formatRp } from './walletFormat';

const bundleServiceLabels = {
    'registration.standard': 'Registration',
    'certificate.collection': 'Certificate / ID-card setup',
    'certificate.registration': 'Certificates from registrations',
    'certificate.upload': 'Certificates from uploads',
    'id_card.registration': 'ID cards from registrations',
    'id_card.upload': 'ID cards from uploads',
    'fixture.registration': 'Fixtures from registrations',
    'fixture.direct': 'Direct fixtures',
    'broadcast.email': 'Broadcast email',
    weigh_in: 'Weigh-in',
    'report.export': 'Report export',
    'registration.offline': 'Offline registration',
    'email.registration': 'Registration email',
    'email.certificate': 'Certificate email',
    'email.id_card': 'ID-card email',
};

const serviceLabel = (serviceKey) => bundleServiceLabels[serviceKey]
    || serviceKey.replaceAll('.', ' ').replaceAll('_', ' ');

const WalletRecharge = () => {
    const navigate = useNavigate();
    const user = useSelector(selectUser);
    const [catalog, setCatalog] = useState(null);
    const [purchaseMode, setPurchaseMode] = useState('normal');
    const [selectedRule, setSelectedRule] = useState(null);
    const [selectedBundleId, setSelectedBundleId] = useState(null);
    const [customAmount, setCustomAmount] = useState('');
    const [loading, setLoading] = useState(true);
    const [paying, setPaying] = useState(false);

    useEffect(() => {
        api.get('/wallet/recharge-plans')
            .then((response) => {
                if (!response?.success) throw new Error(response?.message || 'Could not load recharge options.');
                setCatalog(response.data);
            })
            .catch((error) => toast.error(error.response?.data?.message || error.message || 'Could not load recharge options.'))
            .finally(() => setLoading(false));
    }, []);

    const selectedBundle = useMemo(
        () => catalog?.bundles?.find((bundle) => bundle.id === selectedBundleId) || null,
        [catalog?.bundles, selectedBundleId]
    );
    const customValue = Number(customAmount);
    const customValid = Number.isFinite(customValue)
        && customValue >= Number(catalog?.minAmount || 0)
        && customValue <= Number(catalog?.maxAmount || 0);
    const customPurchaseAmount = Number.isFinite(customValue) ? Number(customValue.toFixed(2)) : 0;
    const matchingTierAmount = customValid
        ? (catalog?.plans || []).reduce((highest, plan) => (
            Number(plan.minimumAmount) <= customValue
                ? Math.max(highest, Number(plan.minimumAmount))
                : highest
        ), -Infinity)
        : -Infinity;
    const matchingPlans = Number.isFinite(matchingTierAmount)
        ? (catalog?.plans || []).filter((plan) => Number(plan.minimumAmount).toFixed(2) === matchingTierAmount.toFixed(2))
        : [];
    const selected = matchingPlans.find((plan) => plan.id === selectedRule)
        || (matchingPlans.length === 1 ? matchingPlans[0] : null);
    const rpCredited = selected && customValid
        ? Number((customPurchaseAmount * Number(selected.rpMultiplier)).toFixed(4))
        : 0;
    const expiryDays = selected?.expiryDays;
    const bundlePurchaseAmount = selectedBundle?.variableAmount
        ? customPurchaseAmount
        : Number(selectedBundle?.purchaseAmount || 0);
    const bundleRpCredited = selectedBundle?.variableAmount && customValid
        ? Number((bundlePurchaseAmount * Number(selectedBundle.rpMultiplier)).toFixed(4))
        : Number(selectedBundle?.rpCredited || 0);
    const canPay = customValid && (
        purchaseMode === 'normal'
            ? Boolean(selected)
            : Boolean(selectedBundle)
    );

    const startRecharge = async () => {
        if (!canPay) {
            toast.error('Enter a valid amount and select a recharge option.');
            return;
        }

        const useBundle = purchaseMode === 'bundle';
        const purchaseAmount = useBundle ? bundlePurchaseAmount : customPurchaseAmount;
        setPaying(true);
        try {
            const orderResponse = await api.post('/wallet/recharge/create-order', {
                rule_id: useBundle ? selectedBundle.id : selected.id,
                amount: purchaseAmount,
            });
            if (!orderResponse?.success) throw new Error(orderResponse?.message || 'Could not create the payment order.');

            const intent = orderResponse.data;
            const Razorpay = await loadCheckout();
            const checkout = new Razorpay({
                key: intent.keyId,
                order_id: intent.orderId,
                amount: intent.amountPaise,
                currency: intent.currency,
                name: 'RegX',
                description: useBundle ? `Purchase ${selectedBundle.name}` : `Recharge ${formatRp(intent.rpCredited)}`,
                prefill: {
                    name: user?.name || '',
                    email: user?.email || '',
                    contact: user?.phone || '',
                },
                theme: { color: '#F26522' },
                handler: async (paymentResponse) => {
                    try {
                        await api.post('/wallet/recharge/verify-payment', {
                            razorpay_order_id: paymentResponse.razorpay_order_id,
                            razorpay_payment_id: paymentResponse.razorpay_payment_id,
                            razorpay_signature: paymentResponse.razorpay_signature,
                        });
                        toast.success(useBundle
                            ? `${formatRp(intent.rpCredited)} bundle credits added.`
                            : `${formatRp(intent.rpCredited)} added to your wallet.`);
                        window.dispatchEvent(new Event('regx:wallet-updated'));
                        navigate('/dashboard/wallet', { replace: true });
                    } catch (error) {
                        toast.error(error.response?.data?.message
                            || 'Payment was received but could not yet be verified. Your wallet will update after confirmation.');
                    } finally {
                        setPaying(false);
                    }
                },
                modal: {
                    ondismiss: () => setPaying(false),
                    escape: true,
                    confirm_close: true,
                },
            });

            checkout.on('payment.failed', (event) => {
                setPaying(false);
                toast.error(event?.error?.description || 'Payment did not complete. No RP was added.');
            });
            checkout.open();
        } catch (error) {
            setPaying(false);
            toast.error(
                error.response?.data?.messages?.error
                || error.response?.data?.message
                || error.message
                || 'Could not start wallet recharge.'
            );
        }
    };

    if (loading) return <div className="flex min-h-[50vh] items-center justify-center"><Spinner size="lg" /></div>;

    return (
        <div className="mx-auto max-w-8xl pb-12"> 
            <div className="mb-6">
                <p className="text-sm font-semibold text-regx-orange">RegX Paisa</p>
                <h1 className="mt-1 text-2xl font-bold text-gray-900">Recharge wallet</h1>
                <p className="mt-1 text-sm text-gray-500">Enter an amount to see your RP options. Restricted bundles calculate RP from the amount you enter and their configured rate. Credits are added after payment confirmation.</p>
            </div>
            <WalletNav />

            {!catalog?.enabled ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                    Wallet recharges are not enabled right now.
                </div>
            ) : (
                <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
                    <div className="space-y-6">
                        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                            <div className="flex items-start gap-3">
                                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-regx-orange text-sm font-bold text-white">1</span>
                                <div>
                                    <h2 className="font-semibold text-gray-900">Enter your payment amount</h2>
                                    <p className="mt-1 text-sm text-gray-500">
                                        Pay this amount, from {formatInr(catalog.minAmount)} to {formatInr(catalog.maxAmount)}.
                                    </p>
                                </div>
                            </div>
                            <label className="mt-4 flex max-w-sm items-center gap-3 rounded-xl border border-gray-300 px-4 focus-within:border-regx-orange focus-within:ring-2 focus-within:ring-orange-100">
                                <span className="text-sm font-semibold text-gray-500">₹</span>
                                <input
                                    aria-label="Payment amount in rupees"
                                    type="number"
                                    min={catalog.minAmount}
                                    max={catalog.maxAmount}
                                    step="0.01"
                                    value={customAmount}
                                    onChange={(event) => {
                                        setCustomAmount(event.target.value);
                                        if (purchaseMode === 'normal') setSelectedRule(null);
                                    }}
                                    placeholder="Enter INR amount"
                                    className="w-full border-0 bg-transparent py-3 text-base font-semibold text-gray-900 outline-none focus:ring-0"
                                />
                            </label>
                            {customAmount !== '' && !customValid && (
                                <p className="mt-2 text-sm text-rose-700">Enter an amount within the displayed wallet limits.</p>
                            )}
                        </section>

                        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                            <div className="flex items-start gap-3">
                                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-regx-orange text-sm font-bold text-white">2</span>
                                <div>
                                    <h2 className="font-semibold text-gray-900">Choose how you want to use RP</h2>
                                    <p className="mt-1 text-sm text-gray-500">Normal RP works for any enabled service. Bundle RP is limited to its listed services.</p>
                                </div>
                            </div>
                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                <button
                                    type="button"
                                    aria-pressed={purchaseMode === 'normal'}
                                    onClick={() => {
                                        setPurchaseMode('normal');
                                        setSelectedBundleId(null);
                                    }}
                                    className={`rounded-xl border p-4 text-left transition ${purchaseMode === 'normal' ? 'border-regx-orange bg-orange-50 ring-1 ring-regx-orange' : 'border-gray-200 hover:border-gray-300'}`}
                                >
                                    <span className="block font-semibold text-gray-900">Normal RP</span>
                                    <span className="mt-1 block text-sm text-gray-600">Usable across any service enabled for your account.</span>
                                </button>
                                <button
                                    type="button"
                                    aria-pressed={purchaseMode === 'bundle'}
                                    disabled={catalog.bundles.length === 0}
                                    onClick={() => {
                                        setPurchaseMode('bundle');
                                        setSelectedRule(null);
                                    }}
                                    className={`rounded-xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${purchaseMode === 'bundle' ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500' : 'border-gray-200 hover:border-gray-300'}`}
                                >
                                    <span className="block font-semibold text-gray-900">Restricted bundle</span>
                                    <span className="mt-1 block text-sm text-gray-600">
                                        {catalog.bundles.length > 0
                                            ? 'Use only for services included in the bundle.'
                                            : 'No bundles are currently available.'}
                                    </span>
                                </button>
                            </div>
                        </section>

                        {purchaseMode === 'bundle' && (
                            <section className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-5">
                                <div className="flex items-start gap-3">
                                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-indigo-600 text-sm font-bold text-white">3</span>
                                    <div>
                                        <h2 className="font-semibold text-gray-900">Choose a restricted bundle</h2>
                                        <p className="mt-1 text-sm text-gray-600">The amount above is converted at the bundle rate. These credits can only pay for included services.</p>
                                    </div>
                                </div>
                                {catalog.bundles.length === 0 ? (
                                    <p className="mt-4 rounded-lg bg-white p-4 text-sm text-gray-500">No restricted bundles are available right now.</p>
                                ) : (
                                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                        {catalog.bundles.map((bundle) => {
                                            const eligibleServices = bundle.eligibleServices || [];
                                            const isSelected = selectedBundleId === bundle.id;
                                            const bundleEstimate = bundle.variableAmount && customValid
                                                ? Number((customPurchaseAmount * Number(bundle.rpMultiplier)).toFixed(4))
                                                : Number(bundle.rpCredited || 0);

                                            return <article key={bundle.id} className={`rounded-xl border bg-white p-4 transition ${isSelected ? 'border-indigo-500 ring-1 ring-indigo-500' : 'border-gray-200'}`}>
                                                <button
                                                    type="button"
                                                    aria-pressed={isSelected}
                                                    onClick={() => setSelectedBundleId(bundle.id)}
                                                    className="w-full text-left"
                                                >
                                                    <span className="flex items-start justify-between gap-2">
                                                        <span className="font-semibold text-gray-900">{bundle.name}</span>
                                                        {isSelected && <span className="shrink-0 text-xs font-semibold text-indigo-700">Selected</span>}
                                                    </span>
                                                    <span className="mt-2 block text-sm text-gray-600">
                                                        {bundle.variableAmount
                                                            ? `${bundle.rpMultiplier} RP per ₹1`
                                                            : `${formatInr(bundle.purchaseAmount)} fixed`}
                                                    </span>
                                                    {customValid && <span className="mt-2 block text-lg font-bold text-indigo-700">
                                                        {formatRp(bundleEstimate)} restricted RP
                                                    </span>}
                                                    <span className="mt-1 block text-xs text-gray-500">
                                                        {bundle.expiryDays ? `Valid for ${bundle.expiryDays} days` : 'No expiry'} · {eligibleServices.length} included services
                                                    </span>
                                                </button>
                                                <details className="mt-3 border-t border-gray-100 pt-3 text-xs text-gray-600">
                                                    <summary className="cursor-pointer font-semibold text-indigo-700">View included services</summary>
                                                    <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                                                        {eligibleServices.map((item) => (
                                                            <li key={`${item.serviceKey}:${item.dimension}`}>
                                                                {serviceLabel(item.serviceKey)}{item.dimension ? ` · ${item.dimension}` : ''}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </details>
                                            </article>;
                                        })}
                                    </div>
                                )}
                            </section>
                        )}

                        {purchaseMode === 'normal' && (
                            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                                <div className="flex items-start gap-3">
                                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-regx-orange text-sm font-bold text-white">3</span>
                                    <div>
                                        <h2 className="font-semibold text-gray-900">Choose a normal RP rate</h2>
                                        {customValid && matchingPlans.length > 0
                                            ? <p className="mt-1 text-sm text-gray-500">
                                                ₹{formatInr(customPurchaseAmount)} qualifies for the {formatInr(matchingTierAmount)} minimum tier. You pay the amount entered above.
                                            </p>
                                            : <p className="mt-1 text-sm text-gray-500">Enter an amount to see eligible rates and how much RP you’ll receive.</p>}
                                    </div>
                                </div>
                                {!customValid ? (
                                    <p className="mt-4 rounded-lg bg-gray-50 p-4 text-sm text-gray-500">Add a valid payment amount to see your normal RP options.</p>
                                ) : matchingPlans.length === 0 ? (
                                    <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">No normal recharge option matches this amount. Try a higher amount or choose a restricted bundle.</p>
                                ) : (
                                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                        {matchingPlans.map((plan) => {
                                            const isSelected = selected?.id === plan.id;
                                            const amountCredited = Number((customPurchaseAmount * Number(plan.rpMultiplier)).toFixed(4));

                                            return <button
                                                key={plan.id}
                                                type="button"
                                                aria-pressed={isSelected}
                                                onClick={() => setSelectedRule(plan.id)}
                                                className={`rounded-xl border p-4 text-left transition ${isSelected ? 'border-regx-orange bg-orange-50 ring-1 ring-regx-orange' : 'border-gray-200 hover:border-gray-300'}`}
                                            >
                                                <span className="flex items-center justify-between gap-2">
                                                    <span className="text-sm font-semibold text-gray-800">{plan.expiryDays ? `Valid for ${plan.expiryDays} days` : 'No expiry'}</span>
                                                    {isSelected && <span className="text-xs font-semibold text-regx-orange">Selected</span>}
                                                </span>
                                                <span className="mt-3 block text-xs text-gray-500">You receive</span>
                                                <span className="mt-0.5 block text-2xl font-bold text-regx-orange">{formatRp(amountCredited)}</span>
                                                <span className="mt-1 block text-xs text-gray-600">{plan.rpMultiplier} RP per ₹1</span>
                                            </button>;
                                        })}
                                    </div>
                                )}
                            </section>
                        )}

                    </div>

                    <aside className="h-fit rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:sticky lg:top-6">
                        <h2 className="font-semibold text-gray-900">Payment summary</h2>
                        <p className="mt-1 text-sm text-gray-500">
                            {purchaseMode === 'normal' ? 'Normal RP · usable across enabled services' : 'Restricted RP · limited to bundle services'}
                        </p>
                        {canPay ? (
                            <>
                                <dl className="mt-4 space-y-3 text-sm">
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-gray-500">You pay</dt>
                                        <dd className="font-semibold text-gray-900">{formatInr(purchaseMode === 'bundle' ? bundlePurchaseAmount : customPurchaseAmount)}</dd>
                                    </div>
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-gray-500">{purchaseMode === 'bundle' ? 'Restricted RP received' : 'Normal RP received'}</dt>
                                        <dd className="font-semibold text-regx-orange">{formatRp(purchaseMode === 'bundle' ? bundleRpCredited : rpCredited)}</dd>
                                    </div>
                                    {purchaseMode === 'bundle' && (
                                        <div className="flex justify-between gap-4">
                                            <dt className="text-gray-500">Selected bundle</dt>
                                            <dd className="text-right font-medium text-gray-900">{selectedBundle.name}</dd>
                                        </div>
                                    )}
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-gray-500">Rate</dt>
                                        <dd className="font-medium text-gray-900">{purchaseMode === 'bundle' ? selectedBundle.rpMultiplier : selected.rpMultiplier} RP / ₹1</dd>
                                    </div>
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-gray-500">Validity</dt>
                                        <dd className="font-medium text-gray-900">{(purchaseMode === 'bundle' ? selectedBundle.expiryDays : expiryDays) ? `${purchaseMode === 'bundle' ? selectedBundle.expiryDays : expiryDays} days` : 'No expiry'}</dd>
                                    </div>
                                </dl>
                                <div className={`mt-5 rounded-lg p-3 text-xs leading-5 ${purchaseMode === 'bundle' ? 'bg-indigo-50 text-indigo-900' : 'bg-orange-50 text-orange-900'}`}>
                                    <CalendarClock className="mr-1 inline h-4 w-4" />
                                    {purchaseMode === 'bundle'
                                        ? 'Bundle RP can only be spent on the included services.'
                                        : 'Normal RP is available for any enabled service. Expiry begins after payment confirmation.'}
                                </div>
                            </>
                        ) : (
                            <p className="mt-4 rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                                {!customValid
                                    ? 'Enter a valid payment amount to continue.'
                                    : purchaseMode === 'normal'
                                        ? matchingPlans.length === 1
                                            ? 'Your normal RP option is selected automatically.'
                                            : 'Select a normal RP rate above to see your total.'
                                        : 'Select a restricted bundle above to see your total.'}
                            </p>
                        )}
                        <Button className="mt-5 w-full" isLoading={paying} onClick={startRecharge} disabled={paying || !canPay}>
                            <CreditCard className="mr-2 h-4 w-4" />Pay securely
                        </Button>
                        <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-gray-500">
                            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                            RP is credited after server-side payment confirmation.
                        </p>
                        <p className="mt-3 flex items-center gap-1 text-xs text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" /> Secure Razorpay checkout
                        </p>
                    </aside>
                </div>
            )}
        </div>
    );
};

export default WalletRecharge;
