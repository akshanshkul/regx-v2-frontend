import PlayerDisplaySettings from './PlayerDisplaySettings';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
    FileSpreadsheet, EllipsisVertical,
    ArrowLeft, Save, Swords, Users, Eye, Inbox, Loader2, AlertTriangle, Play, CheckCircle2, Lock, LockOpen, PlugZap, RotateCcw, Info, X, Trash2, Shuffle, MonitorPlay, LayoutGrid, Medal, Flag, History, Scale, ListOrdered, Maximize2,
} from 'lucide-react';
import { scanLabelOf, useFixtureData, useFixtureState } from './fixtureData';
import ResultScanner from './ResultScanner';
import { inPlayingOrder, buildRanking, downloadRankingPdf } from './FixtureCategory';
import { getFixtureDraw } from '../../utils/fixtureDrawCache';
import TableSettings from './TableSettings';
import FoulSettings from './FoulSettings';
import PublicScreenGuide from './PublicScreenGuide';
import FixtureHistory from './FixtureHistory';
import WeighCheck from './WeighCheck';
import CategoryLimits from './CategoryLimits';
import { encodeId } from '../../../shared/utils/ids';
import { useRouteIds } from '../../../shared/utils/ids';

/** Asks before a draw that already exists is thrown away. */
const ConfirmDraw = ({ request, onAnswer }) => {
    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && onAnswer(false);
        document.addEventListener('keydown', onKey);

        return () => document.removeEventListener('keydown', onKey);
    }, [onAnswer]);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={() => onAnswer(false)}>
            <div role="dialog" aria-modal="true" className="w-full max-w-sm bg-white rounded-xl shadow-xl p-5" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                        <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-base font-bold text-gray-900">{request.title}</h2>
                        <p className="text-sm text-gray-600 mt-1">{request.message}</p>
                        <p className="text-xs text-gray-500 mt-2 break-words">{request.category}</p>
                    </div>
                </div>

                <div className="flex justify-end gap-2 mt-5">
                    <button type="button" onClick={() => onAnswer(false)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50">
                        Cancel
                    </button>
                    <button type="button" onClick={() => onAnswer(true)} className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700">
                        {request.confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
};

/** The selected fixture type's details, before it is saved. */
const FixtureTypeModal = ({ type, onClose, onSave, saving, canSave }) => {
    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);

        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="fixture-type-title"
                className="w-full max-w-md bg-white rounded-xl shadow-xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start gap-3 p-5 border-b border-gray-100">
                    <div className="w-10 h-10 rounded-lg bg-orange-50 text-regx-orange flex items-center justify-center shrink-0">
                        <Swords className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <h2 id="fixture-type-title" className="text-base font-bold text-gray-900">{type.name}</h2>
                        <p className="text-xs text-gray-500 font-mono">{type.slug}</p>
                    </div>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100" aria-label="Close">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-5 space-y-4 text-sm">
                    <p className="text-gray-700 leading-relaxed">
                        {type.description || 'No description provided by the fixture service.'}
                    </p>

                    <div className="rounded-lg bg-amber-50 border border-amber-200 text-amber-800 p-3 text-xs space-y-1">
                        <p className="font-medium">This type is not saved yet.</p>
                        <p>Saving creates this form's collection in the fixture service. Once a category is started, the type is locked.</p>
                    </div>
                </div>

                <div className="flex justify-end gap-2 p-4 border-t border-gray-100">
                    <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50">
                        Close
                    </button>
                    <button
                        type="button"
                        onClick={onSave}
                        disabled={!canSave || saving}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-regx-orange text-white text-sm font-medium hover:opacity-90 disabled:opacity-50"
                    >
                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save this type
                    </button>
                </div>
            </div>
        </div>
    );
};

const FixtureActions = ({
    category,
    started,
    disabled,
    redrawDisabled = false,
    onAction,
    onGenerateWithoutShuffle,
    onRedrawWithoutShuffle,
    onUnlock,
}) => {
    const [open, setOpen] = useState(false);
    const root = React.useRef(null);
    const trigger = React.useRef(null);

    useEffect(() => {
        if (!open) return;
        const dismiss = (event) => {
            if (!root.current?.contains(event.target)) setOpen(false);
        };
        document.addEventListener('pointerdown', dismiss);
        document.addEventListener('focusin', dismiss);
        return () => {
            document.removeEventListener('pointerdown', dismiss);
            document.removeEventListener('focusin', dismiss);
        };
    }, [open]);

    return (
        <div
            ref={root}
            className="relative -mr-1.5 -my-1.5 shrink-0"
            onKeyDown={(event) => {
                if (event.key === 'Escape' && open) {
                    setOpen(false);
                    trigger.current.focus();
                }
            }}
        >
            <button
                ref={trigger}
                type="button"
                aria-label={`Fixture options for ${category}`}
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="grid size-8 place-items-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-800 focus-visible:ring-2 focus-visible:ring-regx-orange aria-expanded:bg-gray-100 aria-expanded:text-gray-800"
            >
                <EllipsisVertical className="size-4" />
            </button>
            {open && (
                <div className="absolute right-0 top-full z-20 mt-1 w-60 max-w-[75vw] rounded-xl border border-gray-200 bg-white p-1.5 text-sm shadow-lg">
                    {onAction && (
                        <button
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                                setOpen(false);
                                onAction();
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left font-medium text-gray-800 hover:bg-orange-50 hover:text-orange-800 disabled:opacity-50"
                        >
                            {started ? <Eye className="size-4" /> : <Shuffle className="size-4" />}
                            {started ? 'Open generated fixture' : 'Generate fixture'}
                        </button>
                    )}
                    {onUnlock && (
                        <button
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                                setOpen(false);
                                onUnlock();
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left font-medium text-gray-800 hover:bg-orange-50 hover:text-orange-800 disabled:opacity-50"
                        >
                            <LockOpen className="size-4" /> Unlock category
                        </button>
                    )}
                    {!started && (
                        <button
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                                setOpen(false);
                                onGenerateWithoutShuffle();
                            }}
                            className="flex w-full items-start gap-2 rounded-lg px-3 py-2.5 text-left font-medium text-gray-800 hover:bg-orange-50 hover:text-orange-800 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <ListOrdered className="mt-0.5 size-4 shrink-0" />
                            <span>
                                Generate without shuffle
                                <span className="block text-xs font-normal text-gray-400">Keep registration order</span>
                            </span>
                        </button>
                    )}
                    {started && onRedrawWithoutShuffle && (
                        <button
                            type="button"
                            disabled={redrawDisabled}
                            onClick={() => {
                                setOpen(false);
                                onRedrawWithoutShuffle();
                            }}
                            className="flex w-full items-start gap-2 rounded-lg px-3 py-2.5 text-left font-medium text-gray-800 hover:bg-orange-50 hover:text-orange-800 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <ListOrdered className="mt-0.5 size-4 shrink-0" />
                            <span>
                                Redraw without shuffle
                                <span className="block text-xs font-normal text-gray-400">Keep registration order</span>
                            </span>
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};

const selectClass =
    'border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white text-gray-700 focus:ring-1 focus:ring-regx-orange focus:border-regx-orange outline-none disabled:bg-gray-50 disabled:text-gray-500';

const STATUS_TABS = [
    { key: 'all', label: 'All' },
    { key: 'waiting', label: 'Not started', dot: 'bg-gray-400' },
    { key: 'started', label: 'Started', dot: 'bg-green-600' },
    { key: 'completed', label: 'Completed', dot: 'bg-amber-400' },
    { key: 'failed', label: 'Incomplete', dot: 'bg-red-500' },
];

/**
 * Fixture engine: pick the fixture type, start categories, open their draws.
 *
 * Saving the type creates the form's collection in the fixture service;
 * starting a category creates its bracket, players and draw there.
 */
const FixtureEngine = () => {
    const { eventId: eventIdFromPath, formId } = useRouteIds();
    const navigate = useNavigate();

    // Asked first: it is the quick one, and the buttons wait for it.
    const stored = useFixtureState(formId);
    const { loading, error, form, event, categories } = useFixtureData(formId);
    const { limits } = stored;

    const savedType = stored.fixture?.type ?? '';
    const locked = stored.categories.some((item) => item.bracketId);
    const supported = stored.types.filter((type) => type.supported);
    const ready = stored.service.configured && !stored.service.error;

    const [fixtureType, setFixtureType] = useState('');
    const [category, setCategory] = useState('');
    const [busy, setBusy] = useState(null);
    const [showType, setShowType] = useState(false);
    const [showTables, setShowTables] = useState(false);
    const [showFouls, setShowFouls] = useState(false);
    const [showScreenGuide, setShowScreenGuide] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [showWeigh, setShowWeigh] = useState(false);
    const [showLimits, setShowLimits] = useState(false);
    // Which cards are listed: 'all', or the key of one status.
    const [show, setShow] = useState('all');

    const playerCardCounts = categories.reduce((counts, group) => {
        const limit = limits[group.category] ?? null;
        const count = limit ? Math.min(group.entries.length, limit) : group.entries.length;

        if (count === 1) return { ...counts, one: counts.one + 1 };
        if (count === 2) return { ...counts, two: counts.two + 1 };
        if (count >= 3) return { ...counts, threeOrMore: counts.threeOrMore + 1 };

        return counts;
    }, { one: 0, two: 0, threeOrMore: 0 });

    const showPlayerCardCounts = () => toast.custom((t) => (
        <div
            role="status"
            className={`w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-gray-200 bg-white p-4 shadow-lg transition-opacity ${t.visible ? 'opacity-100' : 'opacity-0'
                }`}
        >
            <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-regx-orange" />
                <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-gray-900">Category cards by player count</p>
                        <button
                            type="button"
                            onClick={() => toast.dismiss(t.id)}
                            aria-label="Close player count summary"
                            className="-mr-1 -mt-1 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs text-gray-600">
                        <li className="flex justify-between gap-3">
                            <span>1 player</span>
                            <span className="font-medium text-gray-900">{playerCardCounts.one} {playerCardCounts.one === 1 ? 'card' : 'cards'}</span>
                        </li>
                        <li className="flex justify-between gap-3">
                            <span>2 players</span>
                            <span className="font-medium text-gray-900">{playerCardCounts.two} {playerCardCounts.two === 1 ? 'card' : 'cards'}</span>
                        </li>
                        <li className="flex justify-between gap-3">
                            <span>3+ players</span>
                            <span className="font-medium text-gray-900">{playerCardCounts.threeOrMore} {playerCardCounts.threeOrMore === 1 ? 'card' : 'cards'}</span>
                        </li>
                        <small className="flex items-center justify-center gap-3 text-gray-500 text-xs font-medium text-center whitespace-nowrap">
                            <span>1: {playerCardCounts.one}</span>
                            <span>2: {playerCardCounts.one + playerCardCounts.two}</span>
                            <span>3: {playerCardCounts.one + playerCardCounts.two + playerCardCounts.threeOrMore}</span>
                        </small>
                    </ul>
                </div>
            </div>
        </div>
    ), { duration: 6000, position: 'top-center' });

    const [confirm, setConfirm] = useState(null);

    useEffect(() => {
        if (!stored.loading) setFixtureType(savedType || supported[0]?.slug || '');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stored.loading, savedType, stored.types.length]);

    const eventId = eventIdFromPath ?? event?.id;
    const base = eventIdFromPath
        ? `/events/${encodeId(eventIdFromPath)}/form/${encodeId(formId)}/fixture`
        : `/forms/${encodeId(formId)}/fixture`;
    const dataPath = eventId
        ? `/events/${encodeId(eventId)}/forms/${encodeId(formId)}/data`
        : `/forms/${encodeId(formId)}/data`;
    const categoryPath = (name) => `${base}/${encodeURIComponent(name)}`;

    useEffect(() => {
        document.title = form?.name ? `Fixture engine — ${form.name}` : 'Fixture engine';
    }, [form?.name]);

    const competitors = categories.reduce((n, group) => n + group.entries.length, 0);
    const dirty = fixtureType !== '' && fixtureType !== savedType;
    const connected = Boolean(stored.fixture?.connected) && !dirty;
    const selected = categories.find((group) => group.category === category);
    const selectedType = stored.types.find((type) => type.slug === fixtureType) ?? null;

    const save = async () => {
        setBusy('save');
        const result = await stored.saveType(fixtureType);
        setBusy(null);

        if (result.ok) {
            toast.success('Fixture type saved');
            setShowType(false);
        } else {
            toast.error(result.message);
        }
    };

    const start = async (name = selected?.category, { shuffle = true } = {}) => {
        if (!name) return;

        if (stored.isStarted(name)) {
            navigate(categoryPath(name));
            return;
        }

        setBusy(`start:${name}`);
        const result = await stored.startCategory(name, false, shuffle);
        setBusy(null);

        if (!result.ok) {
            toast.error(result.message);
            return;
        }

        toast.success(shuffle ? 'Draw created' : 'Draw created without shuffle');
        navigate(categoryPath(name));
    };

    // The screen is worth opening only once a category has a draw on it.
    const publicToken = stored.fixture?.publicToken ?? null;
    const anyStarted = stored.categories.some((item) => ['started', 'completed'].includes(item.status));
    const publicUrl = publicToken ? `${window.location.origin}/draw/${publicToken}` : null;

    const ask = (request) => new Promise((resolve) => setConfirm({ ...request, resolve }));

    const answer = (value) => {
        confirm?.resolve(value);
        setConfirm(null);
    };

    const completeSingle = async (name) => {
        const agreed = await ask({
            title: 'Complete this single-entry category?',
            message: 'Its only competitor will be recorded as the winner. No draw will be created.',
            category: name,
            confirmLabel: 'Declare winner',
        });

        if (!agreed) return;

        setBusy(`complete:${name}`);
        const result = await stored.completeSingleCategory(name);
        setBusy(null);

        if (result.ok) toast.success('Category completed — sole competitor declared winner.');
        else toast.error(result.message);
    };

    /** Throw the draw away and build a new one from whoever is registered now. */
    const exportPlayers = async (name) => {
        setBusy(`export:${name}`);
        try {
            const { players } = await getFixtureDraw(formId, name);
            if (!players?.length) return toast.error('No players in this draw');

            const ExcelJS = (await import('exceljs')).default;
            const workbook = new ExcelJS.Workbook();
            const sheet = workbook.addWorksheet('Players');
            sheet.columns = [
                { header: 'Player Name', width: 36 },
                { header: 'Ref No', width: 24 },
            ];
            sheet.getRow(1).font = { bold: true };
            sheet.addRows(players.map(player => [player.originalName ?? player.name, String(player.playerId ?? '').split(':')[0]]));

            const buffer = await workbook.xlsx.writeBuffer();
            const url = URL.createObjectURL(new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            }));
            const link = document.createElement('a');
            link.href = url;
            link.download = `${name.replace(/[\\/:*?"<>|]/g, '-')}-players.xlsx`;
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch {
            toast.error('Could not export fixture players');
        } finally {
            setBusy(null);
        }
    };

    /** The ranking list of a completed category: reads its draw, then builds the PDF. */
    const rankingPdf = async (name, info) => {
        setBusy(`rank:${name}`);

        try {
            const draw = await getFixtureDraw(formId, name);
            const sides = inPlayingOrder(draw.rounds);
            const decisive = draw.rounds?.grand_final ?? sides[sides.length - 1]?.[1];
            const champion = decisive?.[decisive.length - 1]?.matches?.[0]?.winner?.name ?? null;

            await downloadRankingPdf({
                sheetName: form?.name?.trim() || draw.category?.sheetName || event?.title,
                title: draw.bracket?.name ?? info?.name ?? name,
                typeName: draw.category?.typeName ?? draw.bracket?.type,
                ranking: buildRanking(sides, draw.players ?? [], champion),
                champion,
            });
        } catch {
            toast.error('Could not build the ranking list.');
        } finally {
            setBusy(null);
        }
    };

    const redraw = async (name, { shuffle = true } = {}) => {
        const agreed = await ask({
            title: shuffle ? 'Redraw this category?' : 'Redraw this category without shuffle?',
            message: shuffle
                ? 'The current draw and any results recorded in it are deleted, and a new draw is made from everyone registered now.'
                : 'The current draw and any results recorded in it are deleted, and a new draw is made in registration order without shuffling.',
            category: name,
            confirmLabel: 'Delete and redraw',
        });

        if (!agreed) return;

        setBusy(`start:${name}`);
        const result = await stored.startCategory(name, true, shuffle);
        setBusy(null);

        if (result.ok) {
            toast.success(shuffle ? 'Redrawn' : 'Redrawn without shuffle');
            navigate(categoryPath(name));
        } else {
            toast.error(result.message);
        }
    };

    /** Late registrations into a draw nobody has played yet: drawn again, nothing lost. */
    const addLate = async (name, added) => {
        const agreed = await ask({
            title: `Add ${added} late entr${added === 1 ? 'y' : 'ies'}?`,
            message: 'No match in this category has a result yet, so it is simply drawn again with everyone registered now. Nothing played is lost; the pairings change.',
            category: name,
            confirmLabel: 'Add and draw again',
        });

        if (!agreed) return;

        setBusy(`late:${name}`);
        const result = await stored.addLateEntries(name);
        setBusy(null);

        result.ok ? toast.success(result.message || 'Late entries added') : toast.error(result.message);
    };

    const unlock = async (name, walkover) => {
        const agreed = await ask({
            title: 'Unlock this category?',
            message: walkover
                ? 'This removes the automatic win and returns the category to Not started. The registration stays in place.'
                : 'The draw and match results will be kept. You can edit results again. The category will leave the standings until you complete it again.',
            category: name,
            confirmLabel: 'Unlock category',
        });
        if (!agreed) return;

        setBusy(`unlock:${name}`);
        const result = await stored.unlockCategory(name);
        setBusy(null);
        if (result.ok) toast.success('Category unlocked');
        else toast.error(result.message);
    };

    /** Delete the draw and forget the category, so it can be started again. */
    const reset = async (name) => {
        const agreed = await ask({
            title: 'Reset this category?',
            message: 'Its draw and any results are deleted in the fixture service. The category goes back to not started.',
            category: name,
            confirmLabel: 'Delete the draw',
        });

        if (!agreed) return;

        setBusy(`reset:${name}`);
        const result = await stored.resetCategory(name);
        setBusy(null);

        if (result.ok) toast.success('Category reset');
        else toast.error(result.message);
    };

    const statusOf = (name) => {
        const status = stored.stateOf(name)?.status;

        if (status === 'started' || status === 'completed') return status;
        return status === 'failed' || status === 'starting' ? 'failed' : 'waiting';
    };
    // Until the statuses have arrived nothing may be called "not started".
    const statusKnown = !stored.loading && !stored.error;
    const tally = { all: categories.length, waiting: 0, started: 0, completed: 0, failed: 0 };
    categories.forEach((group) => { tally[statusOf(group.category)] += 1; });
    const visible = show === 'all' || !statusKnown ? categories : categories.filter((group) => statusOf(group.category) === show);

    return (
        <div className=" mx-auto space-y-5">
            {/* Header: title, fixture type, save */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 flex flex-col gap-4">
                <div className="flex items-center gap-3 min-w-0">
                    <button
                        type="button"
                        onClick={() => navigate(dataPath)}
                        className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 shrink-0"
                        aria-label="Back to registrations"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>

                    <div className="w-10 h-10 rounded-lg bg-orange-50 text-regx-orange flex items-center justify-center shrink-0">
                        <Swords className="w-5 h-5" />
                    </div>

                    <div className="min-w-0">
                        <h1 className="text-lg sm:text-xl font-bold text-gray-900 truncate">
                            Fixture engine{form?.name ? ` — ${form.name}` : ''}
                        </h1>
                        <p className="text-xs text-gray-500 truncate">
                            {[event?.title, event?.subtype ?? event?.type].filter(Boolean).join(' · ') || ' '}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={showPlayerCardCounts}
                        disabled={loading || categories.length === 0}
                        title="Show how many category cards have 1, 2, or 3+ players"
                        aria-label="Show category player-count summary"
                        className="ml-auto inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-200 text-gray-500 hover:border-regx-orange hover:text-regx-orange disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <Info className="h-4 w-4" />
                    </button>
                </div>

                <div className="flex items-center gap-x-2 gap-y-2 flex-wrap pt-4 border-t border-gray-100">
                    <label htmlFor="fixture-type" className="text-sm text-gray-600">Fixture type</label>
                    <select
                        id="fixture-type"
                        value={fixtureType}
                        onChange={(e) => setFixtureType(e.target.value)}
                        disabled={stored.loading || locked || !ready}
                        title={locked ? 'Locked — categories have already been started' : undefined}
                        className={`${selectClass} w-auto min-w-[10rem]`}
                    >
                        {stored.types.length === 0 && <option value="">{stored.loading ? 'Loading…' : 'Unavailable'}</option>}
                        {stored.types.map((type) => (
                            <option key={type.slug} value={type.slug} disabled={!type.supported}>
                                {type.name}{type.supported ? '' : ' (coming soon)'}
                            </option>
                        ))}
                    </select>

                    {/* Details of the chosen type, while it is still unsaved */}
                    {selectedType && !connected && !locked && (
                        <button
                            type="button"
                            onClick={() => setShowType(true)}
                            className="p-2 rounded-lg text-regx-orange hover:bg-orange-50 transition-colors"
                            aria-label={`About ${selectedType.name}`}
                            title={`About ${selectedType.name}`}
                        >
                            <Info className="w-5 h-5" />
                        </button>
                    )}

                    {/* The hall's tables: how many, and which match is on each. */}
                    {connected && ready && (
                        <button
                            type="button"
                            onClick={() => setShowTables(true)}
                            title="Table settings — how many tables, and which match plays on each"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange transition-colors"
                        >
                            <LayoutGrid className="w-4 h-4" /> Tables
                        </button>
                    )}

                    <PlayerDisplaySettings stored={stored} />

                    {/* Counting fouls on matches, and how many lose one. */}
                    {connected && ready && (
                        <button
                            type="button"
                            onClick={() => setShowFouls(true)}
                            title="Foul settings — count fouls, how many lose a match, and whether that is recorded automatically"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange transition-colors"
                        >
                            <Flag className="w-4 h-4" /> Fouls
                        </button>
                    )}

                    {/* How many may compete per category; the rest wait in order. */}
                    <button
                        type="button"
                        onClick={() => setShowLimits(true)}
                        title="Category limits — how many may compete, and the waitlist"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange transition-colors"
                    >
                        <ListOrdered className="w-4 h-4" /> Limits
                    </button>

                    {/* Before the draw: weigh-ins outside the class entered. */}
                    <button
                        type="button"
                        onClick={() => setShowWeigh(true)}
                        title="Weigh-in check — who weighed in outside their weight class"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange transition-colors"
                    >
                        <Scale className="w-4 h-4" /> Weigh-in check
                    </button>

                    {/* Who changed which draw or result, and when. */}
                    {connected && (
                        <button
                            type="button"
                            onClick={() => setShowHistory(true)}
                            title="History — every change to the draws and results"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange transition-colors"
                        >
                            <History className="w-4 h-4" /> History
                        </button>
                    )}

                    {/* The hall screen, single tables and stream overlays: links and how to use them. */}
                    {publicUrl && (
                        <button
                            type="button"
                            onClick={() => setShowScreenGuide(true)}
                            title="Public screen — links for the hall, each table and live streams"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-medium hover:bg-gray-800 transition-colors"
                        >
                            <MonitorPlay className="w-4 h-4" /> Public screen
                        </button>
                    )}

                    {locked ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 text-gray-600 text-xs">
                            <Lock className="w-4 h-4" /> Locked
                        </span>
                    ) : (
                        <button
                            type="button"
                            onClick={save}
                            disabled={!ready || busy !== null || fixtureType === '' || connected}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-regx-orange text-white text-xs font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                        >
                            {busy === 'save' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            {connected ? 'Saved' : 'Save'}
                        </button>
                    )}
                </div>
            </div>

            {confirm && <ConfirmDraw request={confirm} onAnswer={answer} />}

            {showTables && <TableSettings formId={formId} publicUrl={publicUrl} onClose={() => setShowTables(false)} />}
            {showFouls && <FoulSettings formId={formId} onClose={() => setShowFouls(false)} />}
            {showHistory && <FixtureHistory formId={formId} onClose={() => setShowHistory(false)} />}
            {showWeigh && <WeighCheck formId={formId} onClose={() => setShowWeigh(false)} />}
            {showLimits && <CategoryLimits formId={formId} onClose={() => setShowLimits(false)} onSaved={stored.setLimits} />}
            {showScreenGuide && (
                <PublicScreenGuide formId={formId} publicUrl={publicUrl} anyStarted={anyStarted} onRenewPublic={stored.renewPublicLink} onClose={() => setShowScreenGuide(false)} />
            )}

            {showType && selectedType && (
                <FixtureTypeModal
                    type={selectedType}
                    onClose={() => setShowType(false)}
                    onSave={save}
                    saving={busy === 'save'}
                    canSave={ready && busy === null}
                />
            )}

            {/* Service status */}
            {!stored.loading && !ready && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 text-sm flex items-start gap-3">
                    <PlugZap className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                        <p className="font-medium">
                            {stored.service.configured ? 'The fixture service is not responding' : 'The fixture service is not connected'}
                        </p>
                        <p className="mt-0.5">
                            {stored.service.error ||
                                stored.error ||
                                'Set FIXTURE_API_URL and FIXTURE_API_KEY in the backend .env to create draws. You can still browse categories below.'}
                        </p>
                    </div>
                </div>
            )}

            {/* Start a category */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <label htmlFor="fixture-category" className="text-sm font-medium text-gray-700 shrink-0">Category</label>
                <select
                    id="fixture-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    disabled={loading || categories.length === 0}
                    className={`${selectClass} w-full sm:w-96`}
                >
                    <option value="">Select a category</option>
                    {categories.map((group) => {
                        const started = stored.isStarted(group.category);

                        return (
                            <option key={group.category} value={group.category} disabled={group.entries.length < 2}>
                                {started ? '✓ ' : ''}
                                {group.category} ({group.entries.length}){group.entries.length < 2 ? ' — needs 2+' : ''}
                                {started ? ' — started' : ''}
                            </option>
                        );
                    })}
                </select>

                {selected && stored.isStarted(selected.category) ? (
                    <button
                        type="button"
                        onClick={() => start()}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-colors shrink-0"
                    >
                        <Eye className="w-4 h-4" /> Open
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={() => start()}
                        disabled={!selected || busy !== null || !connected || !ready}
                        title={!connected ? 'Save the fixture type first' : undefined}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-regx-orange text-white text-sm font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity shrink-0"
                    >
                        {busy === `start:${selected?.category}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                        Start
                    </button>
                )}

                {!stored.loading && ready && !connected && (
                    <p className="text-xs text-amber-700">Save a fixture type to start categories.</p>
                )}

                {!loading && categories.length > 0 && (
                    <p className="text-xs text-gray-500 sm:ml-auto">
                        {categories.length} categor{categories.length === 1 ? 'y' : 'ies'} · {competitors} competitor{competitors === 1 ? '' : 's'}
                    </p>
                )}

                {/* Results by scanning the winner's registration code — once there
                    is a started category for a match to be waiting in. */}
                {ready && anyStarted && (
                    <div className="sm:ml-auto sm:pl-3 sm:border-l sm:border-gray-200 flex min-w-0 items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto">

                        <ResultScanner formId={formId} scanLabel={scanLabelOf(stored)} enabled compact />
                        {/* The same, on a page of its own — for a results desk. */}
                        <Link
                            to={`${base}/scan`}
                            title="Open the scan page — a full screen just for scanning winners"
                            aria-label="Open the scan page"
                            className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-md sm:rounded-lg border border-gray-200 text-gray-500 hover:border-regx-orange hover:text-regx-orange shrink-0"
                        >
                            <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </Link>
                    </div>
                )}
            </div>

            {/* Cards */}
            {loading && (
                <div className="flex items-center justify-center py-20 text-gray-400">
                    <Loader2 className="w-6 h-6 animate-spin" />
                </div>
            )}

            {!loading && error && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">{error}</div>
            )}

            {!loading && !error && categories.length === 0 && (
                <div className="bg-white border border-gray-200 rounded-xl py-16 text-center">
                    <Inbox className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                    <p className="text-sm text-gray-500">No competitors in any category yet.</p>
                    <Link to={dataPath} className="text-sm text-regx-orange font-medium hover:underline mt-2 inline-block">
                        Back to registrations
                    </Link>
                </div>
            )}

            {!loading && !error && categories.length > 0 && statusKnown && (
                <div role="group" aria-label="Show categories by status" className="flex flex-wrap gap-2">
                    {STATUS_TABS.filter(({ key }) => key !== 'failed' || tally.failed > 0).map(({ key, label, dot }) => (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={show === key}
                            onClick={() => setShow(key)}
                            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:border-gray-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-regx-orange aria-pressed:border-regx-dark aria-pressed:bg-regx-dark aria-pressed:text-white"
                        >
                            {dot && <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />}
                            {label} <span className="tabular-nums opacity-70">{tally[key]}</span>
                        </button>
                    ))}
                </div>
            )}

            {!loading && !error && categories.length > 0 && visible.length === 0 && (
                <div className="bg-white border border-gray-200 rounded-xl py-12 text-center text-sm text-gray-600">
                    <p>No category has this status now.</p>
                    <button type="button" onClick={() => setShow('all')} className="mt-2 font-medium text-regx-orange hover:underline">
                        Show all categories
                    </button>
                </div>
            )}

            {!loading && !error && visible.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {visible.map((group) => {
                        // A limited category draws only its first comers; the rest wait.
                        const limit = limits[group.category] ?? null;
                        const count = limit ? Math.min(group.entries.length, limit) : group.entries.length;
                        const waiting = group.entries.length - count;
                        const playable = count > 1;
                        const singleEntrant = count === 1 && group.entries.length === 1;
                        const info = stored.stateOf(group.category);
                        const completed = info?.status === 'completed';
                        const started = info?.status === 'started' || completed;
                        const failed = info?.status === 'failed' || info?.status === 'starting';
                        const starting = busy === `start:${group.category}`;
                        const completing = busy === `complete:${group.category}`;

                        return (
                            <div
                                key={group.category}
                                className={`border rounded-xl p-3 flex flex-col hover:shadow-sm transition ${completed
                                    ? 'bg-yellow-50 border-yellow-300'
                                    : started
                                        ? 'bg-green-50 border-green-300'
                                        : failed
                                            ? 'bg-white border-red-200'
                                            : 'bg-white border-gray-200 hover:border-regx-orange/40'
                                    }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <h2 className="min-w-0 flex-1 break-words text-sm font-semibold text-gray-900 leading-snug">{group.category}</h2>
                                    {started && (
                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-white text-[11px] font-medium shrink-0 ${completed ? 'bg-yellow-500' : 'bg-green-600'}`}>
                                            {completed ? <Lock className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />} {completed ? 'Completed' : 'Started'}
                                        </span>
                                    )}
                                    {failed && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-medium shrink-0">
                                            <AlertTriangle className="w-3 h-3" /> Incomplete
                                        </span>
                                    )}
                                    {(started || (playable && !failed)) && (
                                        <FixtureActions
                                            category={group.category}
                                            started={started}
                                            disabled={busy !== null || (!started && (!ready || !connected))}
                                            redrawDisabled={busy !== null || !ready}
                                            onUnlock={completed ? () => unlock(group.category, info.walkover) : undefined}
                                            onAction={info?.walkover ? undefined : () => started ? navigate(categoryPath(group.category)) : start(group.category)}
                                            onGenerateWithoutShuffle={() => start(group.category, { shuffle: false })}
                                            onRedrawWithoutShuffle={!completed ? () => redraw(group.category, { shuffle: false }) : undefined}
                                        />
                                    )}
                                </div>

                                {group.parts?.length > 0 && (
                                    <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
                                        {group.parts.map((part) => (
                                            <React.Fragment key={part.label}>
                                                <dt className="text-gray-500 truncate">{part.label}</dt>
                                                <dd className="text-gray-800 font-medium truncate">{part.value}</dd>
                                            </React.Fragment>
                                        ))}
                                    </dl>
                                )}

                                <div className="mt-3 flex items-center gap-1.5 flex-wrap text-[11px]">
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-700">
                                        <Users className="w-3 h-3" /> {count} competitor{count === 1 ? '' : 's'}
                                    </span>
                                    {limit && (
                                        <span className="px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-600" title="Category limit — set in Limits">
                                            Limit {limit}{waiting > 0 ? ` · ${waiting} waiting` : ''}
                                        </span>
                                    )}
                                    {!playable && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700">
                                            <AlertTriangle className="w-3 h-3" /> Needs 2+ to draw
                                        </span>
                                    )}
                                    {started && info.playersSynced > 0 && (
                                        <span className="px-1.5 py-0.5 rounded-md bg-green-100 text-green-700">
                                            {info.playersSynced} in the draw
                                        </span>
                                    )}
                                    {started && info.entrants !== count && (
                                        <span className="px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700">
                                            Drawn with {info.entrants}
                                        </span>
                                    )}
                                    {/* Registered since the draw: brought in while nothing is played. */}
                                    {started && !completed && !info.walkover && count > info.entrants && (
                                        <button
                                            type="button"
                                            onClick={() => addLate(group.category, count - info.entrants)}
                                            disabled={busy !== null}
                                            title="Draw again with the late registrations — only while no match has a result"
                                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-regx-orange text-white font-semibold hover:opacity-90 disabled:opacity-50"
                                        >
                                            {busy === `late:${group.category}` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Users className="w-3 h-3" />}
                                            Add {count - info.entrants} late
                                        </button>
                                    )}
                                </div>

                                {failed && info?.error && (
                                    <p className="mt-2 text-[11px] text-red-700">{info.error}</p>
                                )}

                                <div className={`mt-3 pt-3 border-t flex flex-wrap gap-1.5 ${started ? 'border-green-200' : 'border-gray-100'}`}>
                                    {started && !info.walkover && (
                                        <button
                                            type="button"
                                            onClick={() => exportPlayers(group.category)}
                                            disabled={busy !== null}
                                            title="Export players to Excel"
                                            aria-label={`Export players to Excel for ${group.category}`}
                                            className="inline-flex items-center justify-center p-1.5 rounded-lg border border-green-200 bg-white text-green-700 hover:bg-green-50 disabled:opacity-50"
                                        >
                                            {busy === `export:${group.category}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
                                        </button>
                                    )}
                                    {failed && (
                                        <button
                                            type="button"
                                            onClick={() => start(group.category)}
                                            disabled={busy !== null || !ready || !connected}
                                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-50 transition-colors"
                                        >
                                            {starting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />} Retry
                                        </button>
                                    )}
                                    {/* A drawn category can be looked at, drawn again, or thrown away. */}
                                    {(started || failed) && !completed && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => reset(group.category)}
                                                disabled={busy !== null}
                                                title="Delete the draw and start over"
                                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-600 hover:border-red-300 hover:text-red-600 disabled:opacity-50 transition-colors"
                                            >
                                                {busy === `reset:${group.category}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />} Reset
                                            </button>

                                            {started && (
                                                <button
                                                    type="button"
                                                    onClick={() => redraw(group.category)}
                                                    disabled={busy !== null || !ready}
                                                    title="Delete this draw and make a new one from everyone registered now"
                                                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange disabled:opacity-50 transition-colors"
                                                >
                                                    {starting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Shuffle className="w-3.5 h-3.5" />} Redraw
                                                </button>
                                            )}
                                        </>
                                    )}

                                    {/* Completed with its only competitor: no draw to open. */}
                                    {info?.walkover ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-yellow-800 truncate">
                                            <Medal className="w-3.5 h-3.5 shrink-0" /> Winner: {info.walkover.name}
                                        </span>
                                    ) : <>
                                        {completed && (
                                            <button
                                                type="button"
                                                onClick={() => rankingPdf(group.category, info)}
                                                disabled={busy !== null}
                                                title="Download the ranking list: 1st, 2nd, 3rd and so on"
                                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-yellow-300 bg-white text-xs font-medium text-yellow-800 hover:bg-yellow-100 disabled:opacity-50 transition-colors"
                                            >
                                                {busy === `rank:${group.category}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Medal className="w-3.5 h-3.5" />} Ranking
                                            </button>
                                        )}

                                        {started ? (
                                            <Link
                                                to={categoryPath(group.category)}
                                                className={`ml-auto inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-white text-xs font-medium transition-colors ${completed ? 'bg-yellow-500 hover:bg-yellow-600' : 'bg-green-600 hover:bg-green-700'}`}
                                            >
                                                <Eye className="w-3.5 h-3.5" /> View
                                            </Link>
                                        ) : !failed && (
                                            singleEntrant ? (
                                                <button
                                                    type="button"
                                                    onClick={() => completeSingle(group.category)}
                                                    disabled={busy !== null || !stored.fixture?.type}
                                                    title={!stored.fixture?.type ? 'Save a fixture type first' : 'Declare the only competitor as the winner'}
                                                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                                >
                                                    {completing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Complete
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => start(group.category)}
                                                    disabled={!playable || busy !== null || !ready || !connected}
                                                    title={!playable ? 'Needs at least 2 competitors' : !connected ? 'Save the fixture type first' : undefined}
                                                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-regx-orange text-white text-xs font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                                                >
                                                    {starting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />} Start
                                                </button>
                                            )
                                        )}
                                    </>}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default FixtureEngine;
