import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
    ArrowLeft, CheckCircle2, ChevronRight, CircleCheck, CircleX, ClipboardList,
    Activity, Clock3, LayoutGrid, Loader2, Medal, Play, Plus,
    RotateCcw, Save, Search, Settings2, Trash2, Trophy, UsersRound, X, Tv
} from 'lucide-react';
import api from '../../../services/api';
import { encodeId, useRouteIds } from '../../../shared/utils/ids';
import { buildPrintDocument, exportExcelRows } from '../../utils/submissionExport';

const templates = {
    Powerlifting: {
        name: 'Powerlifting',
        skills: [
            { id: 'squat', name: 'Squat', unit: 'kg', attempts: 3, aggregate: 'best', recordAttempt: false },
            { id: 'bench', name: 'Bench Press', unit: 'kg', attempts: 3, aggregate: 'best', recordAttempt: false },
            { id: 'deadlift', name: 'Deadlift', unit: 'kg', attempts: 3, aggregate: 'best', recordAttempt: false },
        ],
        rankOrder: 'higher',
        tieBreak: 'body_weight_asc',
        totalLabel: 'Total',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 1, includeInTotal: false },
    },
    Strengthlifting: {
        name: 'Strengthlifting',
        skills: [
            { id: 'curl', name: 'Barbell Curl', unit: 'kg', attempts: 3, aggregate: 'sum', recordAttempt: true },
            { id: 'incline_press', name: 'Incline Chest Press', unit: 'kg', attempts: 3, aggregate: 'sum', recordAttempt: true },
            { id: 'hack_squat', name: 'Hack Squat', unit: 'kg', attempts: 3, aggregate: 'sum', recordAttempt: true },
        ],
        rankOrder: 'higher',
        tieBreak: 'body_weight_asc',
        totalLabel: 'Total',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 1, includeInTotal: false },
    },
    'Olympic Weightlifting': {
        name: 'Olympic Weightlifting',
        skills: [
            { id: 'snatch', name: 'Snatch', unit: 'kg', attempts: 3, aggregate: 'best', recordAttempt: false },
            { id: 'clean_jerk', name: 'Clean & Jerk', unit: 'kg', attempts: 3, aggregate: 'best', recordAttempt: false },
        ],
        rankOrder: 'higher',
        tieBreak: 'body_weight_asc',
        totalLabel: 'Total (kg)',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 0, includeInTotal: false },
    },
    'Athletics — Track': {
        name: 'Athletics — Track',
        skills: [{ id: 'race_time', name: 'Race time', unit: 's', attempts: 1, aggregate: 'best', recordAttempt: false }],
        rankOrder: 'lower',
        tieBreak: 'none',
        totalLabel: 'Time (s)',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 0, includeInTotal: false },
    },
    'Athletics — Field': {
        name: 'Athletics — Field',
        skills: [{ id: 'field_mark', name: 'Field mark', unit: 'm', attempts: 3, aggregate: 'best', recordAttempt: false }],
        rankOrder: 'higher',
        tieBreak: 'none',
        totalLabel: 'Best mark (m)',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 0, includeInTotal: false },
    },
    Swimming: {
        name: 'Swimming',
        skills: [{ id: 'race_time', name: 'Race time', unit: 's', attempts: 1, aggregate: 'best', recordAttempt: false }],
        rankOrder: 'lower',
        tieBreak: 'none',
        totalLabel: 'Time (s)',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 0, includeInTotal: false },
    },
    Archery: {
        name: 'Archery',
        skills: [{ id: 'end_points', name: 'End points', unit: 'points', attempts: 12, aggregate: 'sum', recordAttempt: false }],
        rankOrder: 'higher',
        tieBreak: 'none',
        totalLabel: 'Total points',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 0, includeInTotal: false },
    },
    Strongman: {
        name: 'Strongman',
        skills: Array.from({ length: 5 }, (_, index) => ({
            id: `event_${index + 1}`,
            name: `Event ${index + 1} points`,
            unit: 'points',
            attempts: 1,
            aggregate: 'best',
            recordAttempt: false,
        })),
        rankOrder: 'higher',
        tieBreak: 'none',
        totalLabel: 'Total points',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 0, includeInTotal: false },
    },
    'Gymnastics — All-Around': {
        name: 'Gymnastics — All-Around',
        skills: ['Floor', 'Pommel Horse', 'Rings', 'Vault', 'Parallel Bars', 'Horizontal Bar'].map((name) => ({
            id: name.toLowerCase().replaceAll(' ', '_'),
            name,
            unit: 'points',
            attempts: 1,
            aggregate: 'best',
            recordAttempt: false,
        })),
        rankOrder: 'higher',
        tieBreak: 'none',
        totalLabel: 'All-around total',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 0, includeInTotal: false },
    },
    Shooting: {
        name: 'Shooting',
        skills: [{ id: 'series_points', name: 'Series points', unit: 'points', attempts: 10, aggregate: 'sum', recordAttempt: false }],
        rankOrder: 'higher',
        tieBreak: 'none',
        totalLabel: 'Total points',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 0, includeInTotal: false },
    },
    Rowing: {
        name: 'Rowing',
        skills: [{ id: 'race_time', name: 'Race time', unit: 's', attempts: 1, aggregate: 'best', recordAttempt: false }],
        rankOrder: 'lower',
        tieBreak: 'none',
        totalLabel: 'Time (s)',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 0, includeInTotal: false },
    },
    'Cycling — Time Trial': {
        name: 'Cycling — Time Trial',
        skills: [{ id: 'race_time', name: 'Race time', unit: 's', attempts: 1, aggregate: 'best', recordAttempt: false }],
        rankOrder: 'lower',
        tieBreak: 'none',
        totalLabel: 'Time (s)',
        weightLabel: 'Body weight',
        recordSettings: { minimumSuccessfulAttempts: 0, includeInTotal: false },
    },
};

const blankSkill = (index) => ({
    id: `skill_${Date.now()}_${index}`,
    name: '',
    unit: 'points',
    attempts: 3,
    aggregate: 'best',
    recordAttempt: false,
});

const makeDraftAttempts = (profile, athlete) => Object.fromEntries(
    (profile?.skills ?? []).map((skill) => {
        const count = Number(skill.attempts) + (skill.recordAttempt ? 1 : 0);
        const existing = athlete?.attempts?.[skill.id] ?? [];
        return [
            skill.id,
            Array.from({ length: count }, (_, index) => ({
                value: existing[index]?.value ?? '',
                successful: existing[index]?.successful ?? null,
            })),
        ];
    })
);

const messageOf = (error, fallback) =>
    error?.response?.data?.messages?.scoring
    || error?.response?.data?.message
    || fallback;

const categoryWeight = (label) => {
    const match = label.match(/(\d+(?:\.\d+)?)(?:\s*(?:-|–|—|to)\s*\d+(?:\.\d+)?)?\s*(kg|lb)\b/i);
    if (!match) return Number.POSITIVE_INFINITY;
    const weight = Number(match[1]);
    return match[2].toLowerCase() === 'lb' ? weight * 0.453592 : weight;
};

const categoryStatusOrder = { not_started: 0, in_progress: 1, completed: 2 };

const SportScoring = () => {
    const { formId, eventId } = useRouteIds();
    const dataPath = eventId
        ? `/events/${encodeId(eventId)}/forms/${encodeId(formId)}/data`
        : `/forms/${encodeId(formId)}/data`;
    const [state, setState] = useState({ loading: true, error: null, configuration: null, categories: [] });
    const [view, setView] = useState(() => {
        const query = new URLSearchParams(window.location.search);
        return query.has('setup') ? 'setup' : query.get('view') === 'history' ? 'history' : 'competition';
    });
    const [draftMode, setDraftMode] = useState('scoring');
    const [profile, setProfile] = useState(null);
    const [templateName, setTemplateName] = useState('Custom');
    const [busy, setBusy] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState('');
    const [selectedAthlete, setSelectedAthlete] = useState(null);
    const [selectedSkill, setSelectedSkill] = useState('');
    const [attemptDraft, setAttemptDraft] = useState({});
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [sortBy, setSortBy] = useState('category');
    const [athleteTab, setAthleteTab] = useState('athletes');
    const [search, setSearch] = useState('');
    const [startBlockedCategory, setStartBlockedCategory] = useState('');
    const [resetConfirmation, setResetConfirmation] = useState(null);
    const [history, setHistory] = useState({ loading: false, error: null, entries: [] });

    const load = async () => {
        setState((current) => ({ ...current, loading: true, error: null }));
        try {
            const payload = await api.get(`/forms/${formId}/scoring`);
            setState({
                loading: false,
                error: null,
                configuration: payload.configuration ?? null,
                categories: payload.categories ?? [],
            });
            if (payload.configuration?.profile) {
                setProfile(payload.configuration.profile);
                setTemplateName(templates[payload.configuration.profile.name] ? payload.configuration.profile.name : 'Custom');
                setDraftMode(payload.configuration.mode);
            } else {
                const sport = new URLSearchParams(window.location.search).get('sport');
                const preset = templates[sport] ?? templates.Powerlifting;
                setProfile((current) => current ?? JSON.parse(JSON.stringify(preset)));
                setTemplateName(sport && templates[sport] ? sport : 'Custom');
                setDraftMode(payload.configuration?.mode ?? 'fixture');
            }
        } catch (error) {
            setState((current) => ({ ...current, loading: false, error: messageOf(error, 'Could not load scoring data.') }));
        }
    };

    useEffect(() => {
        load();
        // The form id defines this screen's request lifetime.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formId]);

    useEffect(() => {
        if (view !== 'history') return undefined;
        let live = true;
        setHistory((current) => ({ ...current, loading: true, error: null }));
        api.get(`/forms/${formId}/scoring/history`)
            .then((payload) => live && setHistory({ loading: false, error: null, entries: payload.entries ?? [] }))
            .catch((error) => live && setHistory({ loading: false, error: messageOf(error, 'Could not load scoring history.'), entries: [] }));
        return () => { live = false; };
    }, [formId, view]);

    const activeProfile = state.configuration?.profile ?? profile;
    const categories = useMemo(() => {
        const needle = search.trim().toLowerCase();
        return state.categories.filter((category) => {
            const statusMatches = categoryFilter === 'all'
                || (categoryFilter === 'registered' ? category.registered > 0 : category.status === categoryFilter);
            return statusMatches && (!needle || category.category.toLowerCase().includes(needle));
        }).sort((left, right) => {
            if (sortBy === 'weight_class') {
                const leftWeight = categoryWeight(left.category);
                const rightWeight = categoryWeight(right.category);
                if (leftWeight !== rightWeight) return leftWeight - rightWeight;
            } else if (sortBy === 'status') {
                const statusDiff = categoryStatusOrder[left.status] - categoryStatusOrder[right.status];
                if (statusDiff !== 0) return statusDiff;
            }
            return left.category.localeCompare(right.category, undefined, { numeric: true, sensitivity: 'base' });
        });
    }, [categoryFilter, search, sortBy, state.categories]);
    const category = state.categories.find((item) => item.category === selectedCategory) ?? null;
    const startedCategoryCount = state.categories.filter((item) => item.status !== 'not_started').length;
    const totalCategoryCount = state.categories.length;
    const completedCategoryCount = state.categories.filter((item) => item.status === 'completed').length;
    const inProgressCategoryCount = state.categories.filter((item) => item.status === 'in_progress').length;
    const registeredAthleteCount = state.categories.reduce((sum, item) => sum + Number(item.registered || 0), 0);
    const completionPercent = totalCategoryCount === 0
        ? 0
        : Math.round((completedCategoryCount / totalCategoryCount) * 100);
    const scoringProfileReady = Boolean(activeProfile?.skills?.length)
        && activeProfile.skills.every((item) => (
            String(item.name ?? '').trim() !== ''
            && String(item.unit ?? '').trim() !== ''
            && Number.isInteger(Number(item.attempts))
            && Number(item.attempts) >= 1
            && Number(item.attempts) <= 20
        ));
    const athlete = category?.athletes?.find((item) => item.id === selectedAthlete) ?? null;
    const skills = activeProfile?.skills ?? [];
    const skill = skills.find((item) => item.id === selectedSkill) ?? skills[0] ?? null;
    const skillDraftAttempts = skill
        ? (attemptDraft[skill.id] ?? makeDraftAttempts(activeProfile, athlete)[skill.id] ?? [])
        : [];
    const recordSuccessRequirement = Number(activeProfile?.recordSettings?.minimumSuccessfulAttempts ?? 0);
    const successfulScoredAttempts = skillDraftAttempts
        .slice(0, Number(skill?.attempts ?? 0))
        .filter((attempt) => attempt.successful === true && attempt.value !== '' && attempt.value != null);
    const recordAttemptEligible = successfulScoredAttempts.length >= recordSuccessRequirement;

    const filterCategories = (filter) => {
        setCategoryFilter(filter);
        setSelectedCategory('');
        setSelectedAthlete(null);
    };

    const saveConfiguration = async () => {
        setBusy(true);
        try {
            const response = await api.put(`/forms/${formId}/scoring/configuration`, {
                mode: draftMode,
                profile: draftMode === 'scoring' ? profile : null,
            });
            toast.success(response.message || 'Competition mode saved.');
            await load();
            if (draftMode === 'scoring') setView('competition');
        } catch (error) {
            toast.error(messageOf(error, 'Could not save scoring configuration.'));
        } finally {
            setBusy(false);
        }
    };

    const startCategory = async (label) => {
        if (!scoringProfileReady) {
            setStartBlockedCategory(label);
            return;
        }
        setBusy(true);
        try {
            await api.post(`/forms/${formId}/scoring/categories/start`, { category: label });
            await load();
            setSelectedCategory(label);
            setSelectedAthlete(null);
            setAthleteTab('athletes');
        } catch (error) {
            toast.error(messageOf(error, 'Could not start scoring.'));
        } finally {
            setBusy(false);
        }
    };

    const selectAthlete = (item) => {
        setSelectedAthlete(item.id);
        setSelectedSkill(skills[0]?.id ?? '');
        setAttemptDraft(makeDraftAttempts(activeProfile, item));
    };

    const updateAttempt = (skillId, index, field, value) => {
        setAttemptDraft((current) => {
            const attempts = [...(current[skillId] ?? [])];
            attempts[index] = { ...attempts[index], [field]: value };
            if (field === 'value' && value === '') attempts[index].successful = null;
            return { ...current, [skillId]: attempts };
        });
    };

    const saveAttemptStatus = async (skillId, index, successful) => {
        if (!athlete || !category || category.status === 'completed') return;
        const currentAttempts = attemptDraft[skillId] ?? makeDraftAttempts(activeProfile, athlete)[skillId] ?? [];
        const updatedSkillAttempts = [...currentAttempts];
        const attempt = updatedSkillAttempts[index];
        if (!attempt || attempt.value === '') return;
        updatedSkillAttempts[index] = { ...attempt, successful };
        const updatedDraft = { ...attemptDraft, [skillId]: updatedSkillAttempts };
        setAttemptDraft(updatedDraft);

        setBusy(true);
        try {
            const response = await api.put(`/forms/${formId}/scoring/entries/${athlete.id}`, { attempts: updatedDraft });
            setState((current) => ({
                ...current,
                categories: current.categories.map((item) => item.category === category.category
                    ? { ...item, athletes: response.athletes ?? item.athletes }
                    : item),
            }));
        } catch (error) {
            const persistedStatus = athlete.attempts?.[skillId]?.[index]?.successful ?? null;
            setAttemptDraft((current) => ({
                ...current,
                [skillId]: (current[skillId] ?? []).map((item, attemptIndex) => attemptIndex === index
                    ? { ...item, successful: persistedStatus }
                    : item),
            }));
            toast.error(messageOf(error, 'Could not save this attempt.'));
        } finally {
            setBusy(false);
        }
    };

    const completeCategory = async (label = category?.category) => {
        const target = label === undefined
            ? category
            : state.categories.find((item) => item.category === label) ?? null;
        if (!target || target.status !== 'in_progress') return;
        if (target.athletes.length === 0 || target.athletes.some((item) => !item.hasResult)) {
            toast.error('Every athlete needs a successful scored attempt before the category can be completed.');
            return;
        }
        if (!window.confirm(`Complete ${target.category}? Results will be locked.`)) return;
        setBusy(true);
        try {
            await api.post(`/forms/${formId}/scoring/categories/complete`, { category: target.category });
            await load();
            toast.success('Category completed.');
        } catch (error) {
            toast.error(messageOf(error, 'Could not complete category.'));
        } finally {
            setBusy(false);
        }
    };

    const reopenCategory = async () => {
        if (!category || !window.confirm(`Reopen ${category.category} for corrections? Every change will be recorded in scoring history.`)) return;
        setBusy(true);
        try {
            await api.post(`/forms/${formId}/scoring/categories/reopen`, { category: category.category });
            await load();
            toast.success('Category reopened for corrections.');
        } catch (error) {
            toast.error(messageOf(error, 'Could not reopen category.'));
        } finally {
            setBusy(false);
        }
    };

    const resetCategories = () => {
        const categories = state.categories.filter((item) => item.status !== 'not_started');
        if (categories.length === 0) return;
        setResetConfirmation({ type: 'all', count: categories.length });
    };

    const resetCategory = (label) => {
        setResetConfirmation({ type: 'category', label });
    };

    const confirmReset = async () => {
        if (!resetConfirmation) return;
        setBusy(true);
        try {
            const response = resetConfirmation.type === 'all'
                ? await api.delete(`/forms/${formId}/scoring/categories`)
                : await api.delete(`/forms/${formId}/scoring/categories/reset`, {
                    data: { category: resetConfirmation.label },
                });
            setState({
                loading: false,
                error: null,
                configuration: response.configuration ?? state.configuration,
                categories: response.categories ?? [],
            });
            if (resetConfirmation.type === 'all') {
                setSelectedCategory('');
                setSelectedAthlete(null);
                setAttemptDraft({});
                toast.success(response.message || 'Scoring categories reset. Registrations were not changed.');
            } else {
                if (selectedCategory === resetConfirmation.label) {
                    setSelectedCategory('');
                    setSelectedAthlete(null);
                    setAttemptDraft({});
                }
                toast.success(response.message || `Scoring data for "${resetConfirmation.label}" was reset.`);
            }
            setResetConfirmation(null);
        } catch (error) {
            const fallback = resetConfirmation.type === 'all'
                ? 'Could not reset scoring categories.'
                : `Could not reset "${resetConfirmation.label}".`;
            toast.error(messageOf(error, fallback));
        } finally {
            setBusy(false);
        }
    };

    const chooseTemplate = (name) => {
        setTemplateName(name);
        if (templates[name]) {
            setProfile(JSON.parse(JSON.stringify(templates[name])));
            return;
        }
        setProfile({
            name: 'Custom scoring',
            skills: [blankSkill(1)],
            rankOrder: 'higher',
            tieBreak: 'none',
            totalLabel: 'Total',
            weightLabel: 'Body weight',
            recordSettings: { minimumSuccessfulAttempts: 1, includeInTotal: false },
        });
    };

    const changeProfile = (key, value) => setProfile((current) => ({ ...current, [key]: value }));

    if (state.loading) {
        return <div className="flex min-h-64 items-center justify-center text-sm text-gray-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Loading scoring desk…</div>;
    }

    const configuredForScoring = state.configuration?.mode === 'scoring';
    return (
        <div className="mx-auto space-y-5 rounded-2xl bg-gray-50/60">
            <div className="flex flex-wrap items-center gap-3">
                <Link to={dataPath} aria-label="Back to registrations" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                    <ArrowLeft className="h-5 w-5" />
                </Link>
                <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-regx-orange">RegX · Individual scoring</p>
                    <h1 className="truncate text-xl font-bold text-gray-900">{activeProfile?.name || 'Scoring competition'}</h1>
                </div>
                <div className="flex items-center gap-3">
                    {/* Public scoring screen */}
                    <button
                        type="button"
                        title="Open public scoring screen"
                        aria-label="Open public scoring screen"
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-700 transition hover:border-regx-orange hover:bg-orange-50/50 hover:text-regx-orange"
                    >
                        <Tv className="h-4 w-4" />
                    </button>

                    {/* Scoring setup */}
                    <button
                        type="button"
                        title="Edit the scoring mode, profile, and competition rules"
                        onClick={() =>
                            setView(
                                view === 'setup' || view === 'history'
                                    ? 'competition'
                                    : 'setup'
                            )
                        }
                        className="inline-flex h-11 items-center gap-2 rounded-lg border border-gray-200 px-3 text-sm font-medium text-gray-700 transition hover:border-regx-orange hover:bg-orange-50/50"
                    >
                        {view === 'setup' || view === 'history' ? (
                            <ArrowLeft className="h-4 w-4 shrink-0" />
                        ) : (
                            <Settings2 className="h-4 w-4 shrink-0" />
                        )}

                        <span className="text-left leading-tight">
                            <span className="block text-xs font-medium">
                                {view === 'setup' || view === 'history'
                                    ? 'Back to scoring'
                                    : 'Scoring setup'}
                            </span>
                            <span className="block text-[10px] font-normal text-gray-500">
                                {view === 'setup' || view === 'history'
                                    ? 'Competition dashboard'
                                    : 'Profile & rules'}
                            </span>
                        </span>
                    </button>

                    {/* Reset competition */}
                    {view === 'competition' && startedCategoryCount > 0 && (
                        <button
                            type="button"
                            onClick={resetCategories}
                            disabled={busy}
                            title="Reset entire competition"
                            aria-label="Reset entire competition"
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-red-200 text-red-600 transition-colors hover:border-red-300 hover:bg-red-50 disabled:opacity-50"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    )}
                </div>
            </div>

            {state.error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{state.error}</div>}

            {view === 'history' && (
                <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                    <div><h2 className="text-lg font-bold text-gray-900">Scoring activity</h2><p className="mt-1 text-sm text-gray-500">A timeline of category starts, score updates, completions, and resets.</p></div>
                    {history.loading ? <p className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Loading activity…</p> : history.error ? <p role="alert" className="text-sm text-red-600">{history.error}</p> : history.entries.length === 0 ? <p className="rounded-xl bg-gray-50 p-6 text-sm text-gray-500">No scoring activity has been recorded.</p> : (
                        <div className="ml-3 border-l border-gray-200">
                            {history.entries.map((entry, index) => {
                                const actionDisplay = {
                                    category_started: { label: 'Category started', icon: Play, tone: 'bg-blue-50 text-blue-600' },
                                    attempts_saved: { label: 'Athlete score updated', icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
                                    category_completed: { label: 'Category completed', icon: Trophy, tone: 'bg-emerald-50 text-emerald-600' },
                                    category_reopened: { label: 'Category reopened', icon: RotateCcw, tone: 'bg-amber-50 text-amber-600' },
                                    category_reset: { label: 'Category reset', icon: Trash2, tone: 'bg-red-50 text-red-600' },
                                    categories_reset: { label: 'Scoring data reset', icon: Trash2, tone: 'bg-red-50 text-red-600' },
                                }[entry.action] ?? { label: entry.action.replaceAll('_', ' '), icon: Activity, tone: 'bg-gray-100 text-gray-600' };
                                const ActionIcon = actionDisplay.icon;
                                const date = new Date(String(entry.createdAt ?? '').replace(' ', 'T'));
                                const displayDate = Number.isNaN(date.getTime()) ? entry.createdAt : date.toLocaleString();
                                return (
                                    <article key={`${entry.createdAt}-${entry.action}-${index}`} className="relative pb-5 pl-7 last:pb-0">
                                        <span className={`absolute -left-[17px] top-0 flex h-8 w-8 items-center justify-center rounded-full ring-4 ring-white ${actionDisplay.tone}`}><ActionIcon className="h-4 w-4" /></span>
                                        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                                            <div>
                                                <h3 className="text-sm font-semibold text-gray-900">{actionDisplay.label}</h3>
                                                <p className="mt-0.5 text-xs text-gray-600">
                                                    {entry.action === 'attempts_saved' ? <>{entry.athlete} · {entry.category}</> : entry.action === 'categories_reset' ? `${(entry.before?.categories ?? []).join(', ') || entry.athlete || 'Competition categories'}` : entry.category}
                                                </p>
                                            </div>
                                            <time dateTime={Number.isNaN(date.getTime()) ? undefined : date.toISOString()} className="text-xs text-gray-500">{displayDate}</time>
                                        </div>
                                        <p className="mt-1 text-xs text-gray-500">Operator: {entry.actorName || (entry.actorId ? `User #${entry.actorId}` : 'Not recorded')}</p>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}

            {view === 'setup' && (
                <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">Competition scoring setup</h2>
                        <p className="mt-1 text-sm text-gray-500">Choose scoring to replace fixture creation for this form. Existing fixture events remain unchanged until you save this choice.</p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {[
                            ['fixture', 'Fixture competition', 'Keep the existing fixture and match scoring flow.'],
                            ['scoring', 'Individual performance scoring', 'Record each athlete’s attempts or performance and calculate category results.'],
                        ].map(([value, title, description]) => (
                            <button key={value} type="button" onClick={() => setDraftMode(value)} className={`rounded-xl border p-4 text-left ${draftMode === value ? 'border-regx-orange bg-orange-50/50 ring-1 ring-regx-orange' : 'border-gray-200 hover:border-gray-300'}`}>
                                <span className="block font-semibold text-gray-900">{title}</span>
                                <span className="mt-1 block text-xs text-gray-500">{description}</span>
                            </button>
                        ))}
                    </div>
                    {draftMode === 'scoring' && (
                        <>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className="text-sm font-medium text-gray-700">
                                    Starting template
                                    <select value={templateName} onChange={(event) => chooseTemplate(event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2">
                                        {Object.keys(templates).map((name) => <option key={name} value={name}>{name}</option>)}
                                        <option value="Custom">Custom profile</option>
                                    </select>
                                </label>
                                <label className="text-sm font-medium text-gray-700">
                                    Profile name
                                    <input value={profile?.name ?? ''} onChange={(event) => changeProfile('name', event.target.value)} maxLength={100} className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2" />
                                </label>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <label className="text-sm font-medium text-gray-700">
                                    Rank athletes
                                    <select value={profile?.rankOrder ?? 'higher'} onChange={(event) => changeProfile('rankOrder', event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2">
                                        <option value="higher">Higher total first</option>
                                        <option value="lower">Lower total first</option>
                                    </select>
                                </label>
                                <label className="text-sm font-medium text-gray-700">
                                    Tie-break
                                    <select value={profile?.tieBreak ?? 'none'} onChange={(event) => changeProfile('tieBreak', event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2">
                                        <option value="none">Athlete name</option>
                                        <option value="body_weight_asc">Lower actual body weight</option>
                                    </select>
                                </label>
                                <label className="text-sm font-medium text-gray-700">
                                    Total label
                                    <input value={profile?.totalLabel ?? 'Total'} onChange={(event) => changeProfile('totalLabel', event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2" />
                                </label>
                            </div>
                            <label className="block max-w-sm text-sm font-medium text-gray-700">
                                Body-weight label
                                <input value={profile?.weightLabel ?? 'Body weight'} onChange={(event) => changeProfile('weightLabel', event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2" />
                            </label>
                            {(profile?.skills ?? []).some((item) => item.recordAttempt) && (
                                <div className="grid gap-4 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2">
                                    <label className="text-sm font-medium text-gray-700">
                                        Successful attempts required before a Record attempt
                                        <input
                                            type="number"
                                            min="0"
                                            max={Math.min(...profile.skills.filter((item) => item.recordAttempt).map((item) => Number(item.attempts) || 1))}
                                            value={profile.recordSettings?.minimumSuccessfulAttempts ?? 0}
                                            onChange={(event) => changeProfile('recordSettings', {
                                                ...(profile.recordSettings ?? {}),
                                                minimumSuccessfulAttempts: Number(event.target.value),
                                            })}
                                            className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                                        />
                                        <span className="mt-1 block text-xs font-normal text-gray-500">Use the same threshold for each skill; 0 means the Record attempt is always available.</span>
                                    </label>
                                    <label className="text-sm font-medium text-gray-700">
                                        Count a successful Record attempt in the total?
                                        <select
                                            value={profile.recordSettings?.includeInTotal ? 'yes' : 'no'}
                                            onChange={(event) => changeProfile('recordSettings', {
                                                ...(profile.recordSettings ?? {}),
                                                includeInTotal: event.target.value === 'yes',
                                            })}
                                            className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                                        >
                                            <option value="no">No — record-only; exclude from totals</option>
                                            <option value="yes">Yes — include using each skill’s calculation</option>
                                        </select>
                                    </label>
                                </div>
                            )}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between gap-3">
                                    <div><h3 className="font-semibold text-gray-900">Skills / scoring components</h3><p className="text-xs text-gray-500">Each component can use its best successful attempt or the sum of successful attempts.</p></div>
                                    <button type="button" onClick={() => changeProfile('skills', [...(profile?.skills ?? []), blankSkill((profile?.skills ?? []).length + 1)])} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium"><Plus className="h-4 w-4" /> Add</button>
                                </div>
                                {(profile?.skills ?? []).map((item, index) => (
                                    <div key={item.id} className="grid gap-2 rounded-xl border border-gray-200 p-3 sm:grid-cols-[1.4fr_.6fr_.6fr_.8fr_auto_auto] sm:items-end">
                                        <label className="text-xs font-medium text-gray-600">Name<input value={item.name} onChange={(event) => changeProfile('skills', profile.skills.map((skillItem, i) => i === index ? { ...skillItem, name: event.target.value } : skillItem))} className="mt-1 w-full rounded-md border border-gray-300 px-2.5 py-2 text-sm" /></label>
                                        <label className="text-xs font-medium text-gray-600">Unit<input value={item.unit} onChange={(event) => changeProfile('skills', profile.skills.map((skillItem, i) => i === index ? { ...skillItem, unit: event.target.value } : skillItem))} className="mt-1 w-full rounded-md border border-gray-300 px-2.5 py-2 text-sm" /></label>
                                        <label className="text-xs font-medium text-gray-600">Scored attempts<input type="number" min="1" max="20" value={item.attempts} onChange={(event) => changeProfile('skills', profile.skills.map((skillItem, i) => i === index ? { ...skillItem, attempts: Number(event.target.value) } : skillItem))} className="mt-1 w-full rounded-md border border-gray-300 px-2.5 py-2 text-sm" /></label>
                                        <label className="text-xs font-medium text-gray-600">Calculation<select value={item.aggregate} onChange={(event) => changeProfile('skills', profile.skills.map((skillItem, i) => i === index ? { ...skillItem, aggregate: event.target.value } : skillItem))} className="mt-1 w-full rounded-md border border-gray-300 bg-white px-2.5 py-2 text-sm"><option value="best">Best successful</option><option value="sum">Sum successful</option></select></label>
                                        <label className="flex items-center gap-2 pb-2 text-xs text-gray-600"><input type="checkbox" checked={Boolean(item.recordAttempt)} onChange={(event) => changeProfile('skills', profile.skills.map((skillItem, i) => i === index ? { ...skillItem, recordAttempt: event.target.checked } : skillItem))} />Extra record attempt</label>
                                        <button type="button" onClick={() => changeProfile('skills', profile.skills.filter((_, i) => i !== index))} aria-label={`Remove ${item.name || 'component'}`} className="mb-1 rounded-md p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                    <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 pt-4">
                        <button type="button" onClick={() => setView('competition')} className="rounded-lg border border-gray-200 px-4 py-2 text-sm">Cancel</button>
                        <button type="button" onClick={saveConfiguration} disabled={busy || (draftMode === 'scoring' && !profile?.skills?.length)} className="inline-flex items-center gap-2 rounded-lg bg-regx-orange px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save competition mode
                        </button>
                    </div>
                </section>
            )}

            {view === 'competition' && (
                <>
                    {!configuredForScoring ? (
                        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                            <h2 className="font-semibold text-amber-900">Scoring is not enabled for this form</h2>
                            <p className="mt-1 text-sm text-amber-800">Choose an individual scoring profile to show Start Scoring in the registrations view. The fixture flow remains active until you opt in.</p>
                            <button type="button" onClick={() => setView('setup')} className="mt-3 rounded-lg bg-regx-orange px-4 py-2 text-sm font-semibold text-white">Configure scoring</button>
                        </section>
                    ) : (
                        <section className="space-y-4">
                            <div className="flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3">
                                <span className={`relative flex h-2.5 w-2.5 shrink-0 rounded-full ${inProgressCategoryCount > 0 ? 'bg-blue-500' : 'bg-gray-400'}`}>
                                    {inProgressCategoryCount > 0 && <span className="absolute inset-0 animate-ping rounded-full bg-blue-400 opacity-60" />}
                                </span>
                                <Activity className={`h-4 w-4 ${inProgressCategoryCount > 0 ? 'text-blue-600' : 'text-gray-500'}`} />
                                <p className="text-sm font-medium text-gray-700">{inProgressCategoryCount > 0 ? `Live scoring · ${inProgressCategoryCount} ${inProgressCategoryCount === 1 ? 'category' : 'categories'} in progress` : 'No categories are being scored right now'}</p>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-4">
                                <Stat
                                    label="Categories"
                                    value={totalCategoryCount}
                                    detail="available"
                                    icon={LayoutGrid}
                                    tone="blue"
                                    active={categoryFilter === 'all'}
                                    onClick={() => filterCategories('all')}
                                />
                                <Stat
                                    label="In progress"
                                    value={`${inProgressCategoryCount} of ${totalCategoryCount}`}
                                    detail="categories"
                                    icon={Clock3}
                                    tone="amber"
                                    active={categoryFilter === 'in_progress'}
                                    onClick={() => filterCategories('in_progress')}
                                />
                                <Stat
                                    label="Completed"
                                    value={`${completedCategoryCount} of ${totalCategoryCount}`}
                                    detail="categories"
                                    icon={CheckCircle2}
                                    tone="emerald"
                                    active={categoryFilter === 'completed'}
                                    onClick={() => filterCategories('completed')}
                                />
                                <Stat
                                    label="Registered athletes"
                                    value={registeredAthleteCount}
                                    detail="category registrations"
                                    icon={UsersRound}
                                    tone="violet"
                                    active={categoryFilter === 'registered'}
                                    onClick={() => filterCategories('registered')}
                                />
                            </div>
                            {category ? (
                                <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
                                    <div className="flex flex-wrap items-center gap-3">
                                        <button type="button" onClick={() => { setSelectedCategory(''); setSelectedAthlete(null); }} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><ArrowLeft className="h-4 w-4" /></button>
                                        <div className="min-w-0 flex-1"><h2 className="truncate text-lg font-bold text-gray-900">{category.category}</h2><p className="text-xs text-gray-500">{category.athletes.length} athletes · {category.status === 'completed' ? 'Completed' : 'Scoring in progress'}</p></div>
                                        <label className="sr-only" htmlFor="scoring-category-jump">Switch category</label>
                                        <select
                                            id="scoring-category-jump"
                                            value={category.category}
                                            onChange={(event) => {
                                                setSelectedCategory(event.target.value);
                                                setSelectedAthlete(null);
                                                setAttemptDraft({});
                                            }}
                                            className="max-w-[220px] rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700"
                                        >
                                            {state.categories.map((item) => <option key={item.category} value={item.category}>{item.category}</option>)}
                                        </select>
                                        {category.status === 'completed' && <button type="button" onClick={reopenCategory} disabled={busy} className="rounded-lg border border-amber-300 px-3 py-2 text-sm font-semibold text-amber-800 disabled:opacity-50">Reopen for correction</button>}
                                        {category.status !== 'completed' && <button type="button" onClick={completeCategory} disabled={busy || !category.athletes.length || category.athletes.some((item) => !item.hasResult)} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">Complete category</button>}
                                    </div>
                                    <div className="flex flex-wrap gap-2 border-b border-gray-100 pb-3">
                                        {[
                                            ['athletes', 'Athletes', ClipboardList],
                                            ['results', 'Results', Trophy],
                                            ['records', 'Records', Medal],
                                        ].map(([key, label, Icon]) => <button key={key} type="button" onClick={() => setAthleteTab(key)} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium ${athleteTab === key ? 'bg-orange-50 text-regx-orange' : 'text-gray-500 hover:bg-gray-50'}`}><Icon className="h-4 w-4" />{label}</button>)}
                                    </div>
                                    {athleteTab === 'athletes' && (
                                        <div className="grid gap-4 lg:grid-cols-[minmax(240px,.75fr)_minmax(0,1.25fr)]">
                                            <div className="space-y-2">
                                                {category.athletes.map((item) => <button key={item.id} type="button" onClick={() => selectAthlete(item)} className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left ${selectedAthlete === item.id ? 'border-regx-orange bg-orange-50/50' : 'border-gray-200 hover:border-gray-300'}`}>
                                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-bold text-gray-700">{item.place}</span>
                                                    <span className="min-w-0 flex-1"><strong className="block truncate text-sm text-gray-900">{item.name}</strong><span className="text-xs text-gray-500">{item.team || item.reference}{item.bodyWeight !== null ? ` · BW ${item.bodyWeight} kg` : ''}</span></span>
                                                    {item.hasResult ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <span className="text-xs text-regx-orange">Score</span>}
                                                </button>)}
                                            </div>
                                            {athlete ? (
                                                <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
                                                    <div className="flex flex-wrap items-start gap-3">
                                                        <div className="min-w-0 flex-1"><h3 className="font-bold text-gray-900">{athlete.name}</h3><p className="text-xs text-gray-500">{category.category} · {athlete.reference}</p></div>
                                                        {athlete.bodyWeight !== null && <span className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-gray-700">Actual body weight <strong>{athlete.bodyWeight} kg</strong></span>}
                                                    </div>
                                                    <div className="mt-4 flex flex-wrap gap-2">
                                                        {skills.map((item) => <button key={item.id} type="button" onClick={() => setSelectedSkill(item.id)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${skill?.id === item.id ? 'border-regx-orange bg-orange-50 text-regx-orange' : 'border-gray-200 bg-white text-gray-600'}`}>{item.name}</button>)}
                                                    </div>
                                                    {skill && (
                                                        <div className="mt-4 space-y-2">
                                                            <div className="grid grid-cols-[52px_1fr_auto] gap-2 px-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500"><span>Attempt</span><span>Result ({skill.unit})</span><span>Status</span></div>
                                                            <p aria-live="polite" className="text-xs text-gray-500">{busy ? 'Saving attempt…' : 'Mark an attempt successful or unsuccessful to save its value and status.'}</p>
                                                            {skillDraftAttempts.map((attempt, index) => {
                                                                const isRecordAttempt = skill.recordAttempt && index === Number(skill.attempts);
                                                                const recordLocked = isRecordAttempt && !recordAttemptEligible;
                                                                const recordInputLocked = recordLocked && attempt.value === '';
                                                                return <div key={`${skill.id}-${index}`} className="grid grid-cols-[52px_minmax(80px,1fr)_auto] items-center gap-2">
                                                                    <span className="text-sm font-semibold text-gray-700">{isRecordAttempt ? 'Record' : index + 1}</span>
                                                                    <input type="number" min="0" step="0.01" value={attempt.value} disabled={busy || category.status === 'completed' || recordInputLocked} onChange={(event) => updateAttempt(skill.id, index, 'value', event.target.value)} aria-label={`${skill.name} ${isRecordAttempt ? 'record' : `attempt ${index + 1}`} result`} className="min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm disabled:bg-gray-100" />
                                                                    <div className="flex gap-1">
                                                                        <button type="button" disabled={busy || category.status === 'completed' || recordLocked || attempt.value === ''} onClick={() => saveAttemptStatus(skill.id, index, true)} aria-label="Mark successful and save attempt" className={`rounded-md p-2 ${attempt.successful === true ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-gray-400'}`}><CircleCheck className="h-4 w-4" /></button>
                                                                        <button type="button" disabled={busy || category.status === 'completed' || recordLocked || attempt.value === ''} onClick={() => saveAttemptStatus(skill.id, index, false)} aria-label="Mark unsuccessful and save attempt" className={`rounded-md p-2 ${attempt.successful === false ? 'bg-red-100 text-red-700' : 'bg-white text-gray-400'}`}><CircleX className="h-4 w-4" /></button>
                                                                    </div>
                                                                </div>;
                                                            })}
                                                            {skill.recordAttempt && !recordAttemptEligible && <p className="text-xs text-amber-700">Record attempt unlocks after {recordSuccessRequirement} successful scored attempt{recordSuccessRequirement === 1 ? '' : 's'}.</p>}
                                                            <p className="pt-2 text-xs text-gray-500">{skill.aggregate === 'sum' ? 'Skill score: sum of successful attempts' : 'Best lift: highest successful attempt'}{skill.recordAttempt && activeProfile.recordSettings?.includeInTotal ? ', including successful Record' : skill.recordAttempt ? ', excluding Record' : ''} · <strong>{athlete.skills.find((item) => item.id === skill.id)?.score ?? '—'} {skill.unit}</strong></p>
                                                        </div>
                                                    )}
                                                </div>
                                            ) : <div className="flex min-h-56 items-center justify-center rounded-xl border border-dashed border-gray-300 text-sm text-gray-500">Select an athlete to enter scores.</div>}
                                        </div>
                                    )}
                                    {athleteTab === 'results' && <ResultsTable category={category} profile={activeProfile} />}
                                    {athleteTab === 'records' && <RecordsTable category={category} profile={activeProfile} />}
                                </div>
                            ) : (
                                <>
                                    <div className="flex flex-wrap items-end gap-3">
                                        <div className="min-w-[200px] flex-1">
                                            <div className="mb-1 flex items-baseline justify-between gap-3">
                                                <h2 className="text-base font-bold text-gray-900">Categories</h2>
                                                <span className="text-xs text-gray-500">{categories.length} {categories.length === 1 ? 'result' : 'results'}</span>
                                            </div>
                                            <div className="relative">
                                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                                                <input
                                                    value={search}
                                                    onChange={(event) => setSearch(event.target.value)}
                                                    placeholder="Search categories…"
                                                    aria-label="Search categories"
                                                    className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-9 text-sm outline-none transition focus:border-regx-orange focus:ring-2 focus:ring-regx-orange/20"
                                                />
                                                {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear category search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><X className="h-4 w-4" /></button>}
                                            </div>
                                        </div>
                                        <label className="text-xs font-medium text-gray-500">
                                            Filter
                                            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="mt-1 block min-w-[150px] rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700">
                                                <option value="all">All categories</option><option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="registered">With athletes</option>
                                            </select>
                                        </label>
                                        <label className="text-xs font-medium text-gray-500">
                                            Sort by
                                            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="mt-1 block min-w-[150px] rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700">
                                                <option value="category">Category name</option><option value="weight_class">Weight class</option><option value="status">Scoring status</option>
                                            </select>
                                        </label>
                                    </div>
                                    {categories.length === 0 ? <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500">{state.categories.length === 0 ? 'No eligible athlete categories are available yet.' : 'No categories match these filters.'}</div> : <div className="grid gap-3 md:grid-cols-2">{categories.map((item) => {
                                        const scoredCount = item.athletes.filter((athleteItem) => athleteItem.hasResult).length;
                                        const progress = item.registered > 0
                                            ? Math.min(100, Math.round((scoredCount / item.registered) * 100))
                                            : 0;
                                        const leaderboard = item.athletes
                                            .filter((athleteItem) => athleteItem.hasResult)
                                            .sort((left, right) => left.place - right.place)
                                            .slice(0, 3);
                                        return <article key={item.category} className="flex min-h-[190px] flex-col rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:border-orange-200 hover:shadow-md">
                                            <div className="flex items-start gap-3">
                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-regx-orange"><LayoutGrid className="h-5 w-5" /></span>
                                                <div className="min-w-0 flex-1">
                                                    <h2 className="text-base font-bold leading-snug text-gray-900">{item.category}</h2>
                                                    <p className="mt-1 text-xs font-medium text-gray-600">{scoredCount} of {item.registered} athletes scored</p>
                                                    <p className="mt-1 text-[11px] text-gray-500">{item.status === 'not_started' ? (scoringProfileReady ? 'Ready to score' : 'Scoring setup needs attention') : `${item.athletes.length} athletes in this category`}</p>
                                                </div>
                                                <StatusBadge status={item.status} />
                                            </div>
                                            {leaderboard.length > 0 && (
                                                <div className="mt-3 border-t border-gray-100 pt-2">
                                                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Leaderboard preview · {activeProfile?.totalLabel || 'Total'}</p>
                                                    <div className="space-y-1">
                                                        {leaderboard.map((athleteItem) => <div key={athleteItem.id} className="flex items-center justify-between gap-3 text-xs">
                                                            <span className="min-w-0 truncate text-gray-600"><span className="mr-2 font-semibold text-gray-400">#{athleteItem.place}</span>{athleteItem.name}</span>
                                                            <strong className="shrink-0 text-gray-800">{athleteItem.total ?? '—'}</strong>
                                                        </div>)}
                                                    </div>
                                                </div>
                                            )}
                                            <div className="mt-auto flex flex-wrap justify-end gap-2 pt-4">
                                                {item.status === 'not_started' ? (
                                                    <button type="button" onClick={() => startCategory(item.category)} disabled={busy || item.registered === 0} className="inline-flex items-center gap-2 rounded-lg bg-regx-orange px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40"><Play className="h-5 w-5 fill-current" />Start Scoring</button>
                                                ) : item.status === 'completed' ? (
                                                    <>
                                                        <button type="button" onClick={() => resetCategory(item.category)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" />Reset category</button>
                                                        <button type="button" onClick={() => { setSelectedCategory(item.category); setSelectedAthlete(null); }} className="inline-flex items-center gap-2 rounded-lg bg-regx-orange px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600">View Results<Trophy className="h-4 w-4" /></button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <button type="button" onClick={() => resetCategory(item.category)} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"><Trash2 className="h-4 w-4" />Reset category</button>
                                                        <button type="button" onClick={() => { setSelectedCategory(item.category); setSelectedAthlete(null); }} className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100">Continue<ChevronRight className="h-4 w-4" /></button>
                                                        <button type="button" onClick={() => completeCategory(item.category)} disabled={busy || item.athletes.length === 0 || item.athletes.some((athleteItem) => !athleteItem.hasResult)} title="Every athlete needs a successful scored attempt before completion." className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"><CheckCircle2 className="h-4 w-4" />Complete</button>
                                                    </>
                                                )}
                                            </div>
                                        </article>;
                                    })}</div>}
                                    <button type="button" onClick={() => setView('history')} className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-regx-orange">View scoring activity history <ChevronRight className="h-4 w-4" /></button>
                                </>
                            )}
                        </section>
                    )}
                </>
            )}
            {startBlockedCategory && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/40 p-4" role="presentation">
                    <section role="dialog" aria-modal="true" aria-labelledby="scoring-setup-warning-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
                        <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Settings2 className="h-5 w-5" /></span>
                            <div>
                                <h2 id="scoring-setup-warning-title" className="font-bold text-gray-900">Scoring setup needs attention</h2>
                                <p className="mt-1 text-sm text-gray-600">“{startBlockedCategory}” cannot start until every scoring component has a name, unit, and valid attempt count. No category data will be created yet.</p>
                            </div>
                        </div>
                        <div className="mt-5 flex justify-end gap-2">
                            <button type="button" onClick={() => setStartBlockedCategory('')} className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                            <button type="button" onClick={() => { setStartBlockedCategory(''); setView('setup'); }} className="rounded-lg bg-regx-orange px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600">Review scoring setup</button>
                        </div>
                    </section>
                </div>
            )}
            {resetConfirmation && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/40 p-4" role="presentation">
                    <section role="dialog" aria-modal="true" aria-labelledby="scoring-reset-title" className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
                        <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"><Trash2 className="h-5 w-5" /></span>
                            <div>
                                <h2 id="scoring-reset-title" className="font-bold text-gray-900">{resetConfirmation.type === 'all' ? 'Reset the entire competition?' : `Reset “${resetConfirmation.label}”?`}</h2>
                                <p className="mt-1 text-sm text-gray-600">
                                    {resetConfirmation.type === 'all'
                                        ? `This clears live category and athlete snapshots, all attempts, and results from ${resetConfirmation.count} started or completed categories.`
                                        : 'This clears the live category and athlete snapshots, attempts, and results for this category only.'}
                                </p>
                                <p className="mt-2 text-sm text-gray-600">Registrations and the scoring profile will remain unchanged. The activity history will be archived, but the scoring data cannot be restored from this screen.</p>
                            </div>
                        </div>
                        <div className="mt-5 flex justify-end gap-2">
                            <button type="button" onClick={() => setResetConfirmation(null)} disabled={busy} className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">Cancel</button>
                            <button type="button" onClick={confirmReset} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                                {resetConfirmation.type === 'all' ? 'Reset entire competition' : 'Reset category'}
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
};

const Stat = ({ label, value, detail, icon: Icon, tone, active, onClick }) => {
    const tones = {
        blue: 'bg-blue-50 text-blue-600',
        amber: 'bg-amber-50 text-amber-600',
        emerald: 'bg-emerald-50 text-emerald-600',
        violet: 'bg-violet-50 text-violet-600',
    };

    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            aria-label={`${label}: ${value} ${detail}`}
            className={`flex min-h-[92px] items-center gap-3 rounded-xl border bg-white p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-regx-orange focus-visible:ring-offset-2 ${active ? 'border-regx-orange ring-1 ring-regx-orange/20' : 'border-gray-200 hover:border-gray-300'}`}
        >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}><Icon className="h-5 w-5" /></span>
            <span className="min-w-0">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-gray-400">{label}</span>
                <span className="mt-1 block text-lg font-bold leading-tight text-gray-900">{value}</span>
                <span className="mt-0.5 block text-[11px] text-gray-500">{detail}</span>
            </span>
        </button>
    );
};

const StatusBadge = ({ status }) => {
    const style = status === 'completed' ? 'bg-emerald-50 text-emerald-700' : status === 'in_progress' ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-600';
    const label = status === 'not_started' ? 'Not started' : status.replace('_', ' ');
    return <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${style}`}>{label}</span>;
};

const ResultsTable = ({ category, profile }) => {
    const columns = ['Place', 'Athlete', profile.weightLabel, ...profile.skills.map((skill) => skill.name), profile.totalLabel];
    const rows = category.athletes.map((athlete) => [
        athlete.place,
        athlete.name,
        athlete.bodyWeight == null ? '' : `${athlete.bodyWeight} kg`,
        ...athlete.skills.map((skill) => skill.score == null ? '' : `${skill.score} ${skill.unit}`),
        athlete.hasResult ? athlete.total : '',
    ]);
    const printResults = () => buildPrintDocument({
        title: `${category.category} results`,
        subtitle: profile.name,
        sections: [{ title: 'Final standings', columns, rows }],
    });
    const downloadResults = async () => {
        try {
            await exportExcelRows({ columns, rows }, `${category.category} results`, 'Results');
        } catch (error) {
            toast.error(error?.message || 'Could not export results.');
        }
    };
    const downloadSheetPdf = async () => {
        try {
            const { jsPDF } = await import('jspdf');
            const autoTable = (await import('jspdf-autotable')).default;
            const skillColumns = profile.skills.map((skill) => {
                const attemptHeaders = Array.from({ length: Number(skill.attempts) }, (_, index) => String(index + 1));
                if (skill.recordAttempt) attemptHeaders.push('R');
                return {
                    skill,
                    attemptHeaders,
                    summaryLabel: skill.aggregate === 'best' ? 'Best Attempt' : 'Skill Score',
                    span: attemptHeaders.length + 1,
                };
            });
            const totalColumns = 6 + skillColumns.reduce((sum, group) => sum + group.span, 0);
            const format = totalColumns > 16 ? 'a3' : 'a4';
            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format });
            const margin = 8;
            const head = [
                [
                    { content: 'Lot No.', rowSpan: 2 },
                    { content: 'Name', rowSpan: 2 },
                    { content: `${profile.weightLabel || 'Body Weight'} (kg)`, rowSpan: 2 },
                    { content: 'Country / Unit', rowSpan: 2 },
                    ...skillColumns.map(({ skill, span }) => ({
                        content: `${skill.name} (${skill.unit})`,
                        colSpan: span,
                    })),
                    { content: profile.totalLabel === 'Total' ? 'Gr. Total' : profile.totalLabel, rowSpan: 2 },
                    { content: 'Place', rowSpan: 2 },
                ],
                skillColumns.flatMap(({ attemptHeaders, summaryLabel }) => [...attemptHeaders, summaryLabel]),
            ];
            const body = category.athletes.map((athlete, index) => [
                index + 1,
                athlete.name,
                athlete.bodyWeight == null ? '' : athlete.bodyWeight,
                athlete.team || athlete.entry?.country || athlete.entry?.unit || '',
                ...skillColumns.flatMap(({ skill }) => {
                    const attempts = athlete.attempts?.[skill.id] ?? [];
                    const regularAndRecord = skill.recordAttempt
                        ? Number(skill.attempts) + 1
                        : Number(skill.attempts);
                    const values = Array.from({ length: regularAndRecord }, (_, attemptIndex) => {
                        const attempt = attempts[attemptIndex];
                        if (attempt?.value == null || attempt.value === '') return '';
                        return `${attempt.value}${attempt.successful === false ? ' (F)' : ''}`;
                    });
                    const score = athlete.skills.find((item) => item.id === skill.id)?.score;
                    return [...values, score == null ? '' : score];
                }),
                athlete.hasResult ? athlete.total : '',
                athlete.place ?? '',
            ]);

            doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(17, 24, 39);
            doc.text(`${profile.name || 'Scoring'} - Result Sheet`, margin, 10);
            doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(75, 85, 99);
            doc.text(`Class: ${category.category}    Generated: ${new Date().toLocaleDateString()}`, margin, 16);
            autoTable(doc, {
                startY: 20,
                margin: { left: margin, right: margin },
                head,
                body,
                theme: 'grid',
                styles: {
                    font: 'helvetica',
                    fontSize: totalColumns > 16 ? 6 : 7,
                    cellPadding: 1.4,
                    halign: 'center',
                    valign: 'middle',
                    overflow: 'linebreak',
                    lineColor: [60, 60, 60],
                    lineWidth: 0.15,
                },
                headStyles: {
                    fillColor: [255, 255, 255],
                    textColor: [17, 24, 39],
                    fontStyle: 'bold',
                    lineColor: [40, 40, 40],
                    lineWidth: 0.2,
                },
                columnStyles: {
                    0: { cellWidth: 12 },
                    1: { cellWidth: 36, halign: 'left' },
                    2: { cellWidth: 20 },
                    3: { cellWidth: 28, halign: 'left' },
                    [totalColumns - 2]: { cellWidth: 18, fontStyle: 'bold' },
                    [totalColumns - 1]: { cellWidth: 12, fontStyle: 'bold' },
                },
                horizontalPageBreak: true,
                horizontalPageBreakRepeat: [0, 1, 2, 3, totalColumns - 2, totalColumns - 1],
            });
            const filename = `${category.category}-results.pdf`.replace(/[^\w.-]+/g, '_');
            doc.save(filename);
        } catch (error) {
            toast.error(error?.message || 'Could not export the scoring sheet PDF.');
        }
    };

    return (
        <div className="space-y-3">
            <div className="flex justify-end gap-2">
                <button type="button" onClick={downloadResults} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:border-regx-orange">Excel</button>
                <button type="button" onClick={downloadSheetPdf} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:border-regx-orange">Export PDF sheet</button>
                <button type="button" onClick={printResults} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:border-regx-orange">Print / PDF</button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-gray-200">
                <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-[10px] uppercase tracking-wide text-gray-500"><tr>{columns.map((column) => <th key={column} className="px-3 py-3">{column}</th>)}</tr></thead>
                    <tbody className="divide-y divide-gray-100">{category.athletes.map((athlete) => <tr key={athlete.id}><td className="px-3 py-3 font-semibold">{athlete.place}</td><td className="px-3 py-3 font-medium">{athlete.name}</td><td className="px-3 py-3">{athlete.bodyWeight == null ? '—' : `${athlete.bodyWeight} kg`}</td>{athlete.skills.map((skill) => <td key={skill.id} className="px-3 py-3">{skill.score == null ? '—' : `${skill.score} ${skill.unit}`}</td>)}<td className="px-3 py-3 font-bold">{athlete.hasResult ? athlete.total : '—'}</td></tr>)}</tbody>
                </table>
            </div>
        </div>
    );
};

const RecordsTable = ({ category, profile }) => {
    const recordSkills = profile.skills.filter((skill) => skill.recordAttempt);
    if (recordSkills.length === 0) return <p className="rounded-xl bg-gray-50 p-6 text-sm text-gray-500">This profile has no extra Record attempts configured.</p>;
    return <div className="space-y-3"><p className="text-xs text-gray-500">{profile.recordSettings?.includeInTotal ? 'Successful Record attempts are included in skill and competition totals.' : 'Record attempts are listed separately and do not affect totals.'}</p><div className="grid gap-3 md:grid-cols-2">{recordSkills.map((skill) => <article key={skill.id} className="rounded-xl border border-gray-200 p-4"><h3 className="font-semibold text-gray-900">{skill.name} records</h3><ol className="mt-3 space-y-2">{category.athletes.map((athlete) => {
        const attempt = athlete.attempts?.[skill.id]?.[skill.attempts];
        return <li key={athlete.id} className="flex items-center justify-between gap-3 text-sm"><span>{athlete.name}</span><strong>{attempt?.value ?? '—'} {attempt?.value == null ? '' : skill.unit}</strong></li>;
    })}</ol></article>)}</div></div>;
};

export default SportScoring;
