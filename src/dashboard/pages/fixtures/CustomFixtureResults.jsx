import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckCheck, Download, FileSpreadsheet, Loader2, RefreshCw, Trophy } from 'lucide-react';
import api from '../../../services/api';
import { encodeId, useRouteIds } from '../../../shared/utils/ids';
import { buildRanking, inPlayingOrder } from './FixtureCategory';
import { messageOf } from './fixtureData';
import downloadPodiumsPdf from '../../components/fixtureResultsPdf';
import downloadFixtureResultsExcel from '../../components/fixtureResultsExcel';
import { getFixtureDraw, invalidateFixtureDrawCache, useLazyFixtureDraw } from '../../utils/fixtureDrawCache';
import { indexFixtureSubmissionEntries } from '../../utils/sportSheets';

const selectionKey = (category, index) => `${category}\u0000${index}`;
const DEFAULT_SELECTION_MODE = { type: 'top', place: 3 };
const NON_DATA_FIELD_TYPES = new Set(['category_entries', 'heading', 'display_image', 'code_block', 'hidden']);

const buildSelectableExportFields = (fields, sections) => {
    const sectionTitles = new Map((sections ?? []).map((section) => [section.key, section.title]));
    const selectable = [];

    fields.forEach((field) => {
        if (!field.key || field.hidden || field.enabled === false) return;
        const fieldLabel = field.label || field.key;

        if (field.type === 'category_entries') {
            (field.config?.columns ?? []).forEach((column) => {
                if (!column.key || (column.type ?? 'select') === 'select') return;

                selectable.push({
                    id: `entry:${field.key}:${column.key}`,
                    label: `${fieldLabel} · ${column.label || column.key}`,
                    scope: 'entry',
                    gridKey: field.key,
                    columnKey: column.key,
                });
            });
            return;
        }

        if (NON_DATA_FIELD_TYPES.has(field.type)) return;

        const sectionTitle = sectionTitles.get(field.section);
        selectable.push({
            id: `field:${field.key}`,
            label: sectionTitle ? `${sectionTitle} · ${fieldLabel}` : fieldLabel,
            scope: 'detail',
            fieldKey: field.key,
        });
    });

    return selectable;
};

const exportCellValue = (value) => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
    if (Array.isArray(value)) return value.map(exportCellValue).filter((entry) => entry !== '').join(', ');
    if (typeof value === 'object') {
        const displayValue = value.label ?? value.name ?? value.url;
        return displayValue === undefined ? JSON.stringify(value) : exportCellValue(displayValue);
    }
    return String(value);
};

const rankingFromDraw = (draw) => {
    const sides = inPlayingOrder(draw.rounds);
    const decisive = draw.rounds?.grand_final ?? sides[sides.length - 1]?.[1];
    const champion = decisive?.[decisive.length - 1]?.matches?.[0]?.winner?.name ?? null;
    return buildRanking(sides, draw.players ?? [], champion);
};

const CustomFixtureCategoryCard = ({
    formId,
    category,
    selected,
    refreshKey,
    onRowsLoaded,
    onLoadError,
    onToggleCategory,
    onTogglePlayer,
}) => {
    const [retryKey, setRetryKey] = useState(0);
    const lastProcessedDraw = useRef(null);
    const { ref, loadNow, draw, loading, error } = useLazyFixtureDraw(
        formId,
        category.category,
        `${refreshKey}:${retryKey}`,
        !category.walkover
    );
    const rows = useMemo(
        () => category.walkover ? category.rows : draw ? rankingFromDraw(draw) : category.rows,
        [category.rows, category.walkover, draw]
    );

    useEffect(() => {
        if (draw && lastProcessedDraw.current !== draw) {
            lastProcessedDraw.current = draw;
            onRowsLoaded(category.category, rows);
        }
        if (error && !category.error) onLoadError(category.category, error);
    }, [category.category, category.error, category.loaded, draw, error, onLoadError, onRowsLoaded, rows]);

    const keys = rows.map((_, index) => selectionKey(category.category, index));
    const allSelected = keys.length > 0 && keys.every((key) => selected.has(key));
    const fetchCategory = () => {
        if (category.loaded || error) {
            invalidateFixtureDrawCache(formId, category.category);
            setRetryKey((current) => current + 1);
        } else {
            loadNow();
        }
    };

    return (
        <article ref={ref} className="overflow-hidden rounded-xl border border-gray-200">
            <header className="flex items-center gap-3 bg-gray-50 px-4 py-3">
                <input
                    type="checkbox"
                    checked={allSelected}
                    disabled={loading || !category.loaded || rows.length === 0}
                    onChange={() => onToggleCategory(category, rows)}
                    aria-label={`Select all players in ${category.category}`}
                    className="h-4 w-4 accent-orange-600"
                />
                <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900">{category.category}</h2>
                <span className="shrink-0 text-[11px] text-gray-500">{rows.length} player{rows.length === 1 ? '' : 's'}</span>
                {!category.walkover && (
                    <button
                        type="button"
                        onClick={fetchCategory}
                        disabled={loading}
                        title={category.loaded ? 'Refresh this category' : 'Fetch this category now'}
                        aria-label={category.loaded ? `Refresh ${category.category} standings` : `Fetch ${category.category} standings`}
                        className="rounded-md p-1.5 text-gray-500 hover:bg-white hover:text-regx-orange disabled:opacity-50"
                    >
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : category.loaded ? <RefreshCw className="h-4 w-4" /> : <Download className="h-4 w-4" />}
                    </button>
                )}
            </header>

            {category.walkover ? (
                <PlayerRows category={category} rows={rows} selected={selected} onTogglePlayer={onTogglePlayer} />
            ) : loading ? (
                <p className="flex items-center gap-2 px-4 py-5 text-xs text-gray-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading player standings…</p>
            ) : error ? (
                <div role="alert" className="flex items-center justify-between gap-3 px-4 py-5 text-xs text-red-600">
                    <span>{messageOf(error, 'Could not load this category.')}</span>
                    <button type="button" onClick={fetchCategory} className="shrink-0 font-semibold underline">Retry</button>
                </div>
            ) : !category.loaded ? (
                <p className="px-4 py-5 text-xs text-gray-500">Scroll to load this category’s standings.</p>
            ) : rows.length === 0 ? (
                <p className="px-4 py-5 text-xs text-gray-500">No player standings are available for this category.</p>
            ) : (
                <PlayerRows category={category} rows={rows} selected={selected} onTogglePlayer={onTogglePlayer} />
            )}
        </article>
    );
};

const PlayerRows = ({ category, rows, selected, onTogglePlayer }) => (
    <ul className="divide-y divide-gray-100">
        {rows.map((row, index) => {
            const key = selectionKey(category.category, index);
            return (
                <li key={key} className="flex items-center gap-3 px-4 py-3">
                    <input
                        type="checkbox"
                        checked={selected.has(key)}
                        onChange={() => onTogglePlayer(key)}
                        aria-label={`Select ${row.name}, place ${row.place}, ${category.category}`}
                        className="h-4 w-4 shrink-0 accent-orange-600"
                    />
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-gray-700">{row.place}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-900">{row.name}</span>
                    <span className="shrink-0 text-xs text-gray-500">{row.registration || '—'}</span>
                </li>
            );
        })}
    </ul>
);

const inBatches = async (items, size, job) => {
    for (let index = 0; index < items.length; index += size) {
        await Promise.all(items.slice(index, index + size).map(job));
    }
};

const CustomFixtureResults = () => {
    const { formId } = useRouteIds();
    const location = useLocation();
    const formName = location.state?.formName || 'Results';
    const backTo = location.state?.returnTo || `/forms/${encodeId(formId)}/fixture`;
    const [categories, setCategories] = useState([]);
    const [formFields, setFormFields] = useState([]);
    const [formSections, setFormSections] = useState([]);
    const [selectedExportFieldIds, setSelectedExportFieldIds] = useState(() => new Set());
    const [selected, setSelected] = useState(() => new Set());
    const [selectionMode, setSelectionMode] = useState(DEFAULT_SELECTION_MODE);
    const selectionModeRef = useRef(DEFAULT_SELECTION_MODE);
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(null);
    const [error, setError] = useState('');
    const requestId = useRef(0);
    const [drawRefreshKey, setDrawRefreshKey] = useState(0);
    const submissionEntriesRef = useRef(null);
    const selectableExportFields = useMemo(
        () => buildSelectableExportFields(formFields, formSections),
        [formFields, formSections]
    );

    const load = useCallback(async () => {
        const currentRequest = ++requestId.current;
        const isCurrentRequest = () => requestId.current === currentRequest;
        submissionEntriesRef.current = null;
        setSelectedExportFieldIds(new Set());

        try {
            const [payload, formPayload] = await Promise.all([
                api.get(`/forms/${formId}/fixture/results`),
                api.get(`/forms/${formId}`),
            ]);
            if (!isCurrentRequest()) return;

            const fields = formPayload.data?.schema?.fields;
            if (!Array.isArray(fields)) {
                throw new Error('Could not load this form’s fields for export.');
            }
            setFormFields(fields);
            setFormSections(Array.isArray(formPayload.data?.schema?.sections) ? formPayload.data.schema.sections : []);

            const completed = (payload.results ?? []).filter((item) => item.status === 'completed');
            const initial = completed.map((item) => ({
                category: item.category,
                walkover: item.walkover ?? null,
                rows: item.walkover
                    ? [{
                        place: 1,
                        name: item.walkover.team ? `${item.walkover.name} (${item.walkover.team})` : item.walkover.name,
                        registration: item.walkover.reference,
                        playerId: String(item.walkover.playerId ?? ''),
                    }]
                    : [],
                loaded: Boolean(item.walkover),
                error: '',
            }));
            setCategories(initial);
            selectionModeRef.current = DEFAULT_SELECTION_MODE;
            setSelectionMode(DEFAULT_SELECTION_MODE);
            setSelected(new Set(initial.flatMap((category) => category.rows
                .map((row, rowIndex) => row.place <= 3 ? selectionKey(category.category, rowIndex) : null)
                .filter(Boolean))));
        } catch (requestError) {
            if (isCurrentRequest()) setError(messageOf(requestError, 'Could not load completed fixture results.'));
        } finally {
            if (isCurrentRequest()) setLoading(false);
        }
    }, [formId]);

    useEffect(() => {
        let cancelled = false;
        Promise.resolve().then(() => {
            if (!cancelled) load();
        });
        return () => {
            cancelled = true;
            requestId.current += 1;
        };
    }, [load]);

    const setTopPlaces = (maxPlace) => {
        const mode = { type: 'top', place: maxPlace };
        selectionModeRef.current = mode;
        setSelectionMode(mode);
        setSelected(new Set(categories.flatMap((category) => category.rows
            .map((row, rowIndex) => row.place <= maxPlace ? selectionKey(category.category, rowIndex) : null)
            .filter(Boolean))));
    };

    const onRowsLoaded = useCallback((categoryName, rows) => {
        setCategories((current) => current.map((category) => (
            category.category === categoryName
                ? { ...category, rows, loaded: true, error: '' }
                : category
        )));
        setSelected((current) => {
            const mode = selectionModeRef.current;
            const next = new Set(current);
            rows.forEach((row, index) => {
                if (mode.type === 'all' || (mode.type === 'top' && row.place <= mode.place)) {
                    next.add(selectionKey(categoryName, index));
                }
            });
            return next;
        });
    }, []);

    const onLoadError = useCallback((categoryName, requestError) => {
        setCategories((current) => current.map((category) => (
            category.category === categoryName
                ? { ...category, error: messageOf(requestError, 'Could not load this category.') }
                : category
        )));
    }, []);

    const selectAll = () => {
        const mode = { type: 'all' };
        selectionModeRef.current = mode;
        setSelectionMode(mode);
        setSelected(new Set(categories.flatMap((category) => category.rows.map((_, index) => selectionKey(category.category, index)))));
    };

    const clearSelection = () => {
        const mode = { type: 'manual' };
        selectionModeRef.current = mode;
        setSelectionMode(mode);
        setSelected(new Set());
    };

    const toggleCategory = (category, rows = category.rows) => {
        const mode = { type: 'manual' };
        selectionModeRef.current = mode;
        setSelectionMode(mode);
        const keys = rows.map((_, index) => selectionKey(category.category, index));
        const allSelected = keys.length > 0 && keys.every((key) => selected.has(key));

        setSelected((current) => {
            const next = new Set(current);
            keys.forEach((key) => allSelected ? next.delete(key) : next.add(key));
            return next;
        });
    };

    const togglePlayer = (key) => {
        const mode = { type: 'manual' };
        selectionModeRef.current = mode;
        setSelectionMode(mode);
        setSelected((current) => {
            const next = new Set(current);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const exportSelected = async (format) => {
        const currentMode = selectionModeRef.current;
        if ((currentMode.type === 'manual' && selected.size === 0) || exporting) return;

        setExporting(format);
        try {
            const mode = selectionModeRef.current;
            const loadedRows = new Map(categories.map((category) => [category.category, category.rows]));

            if (mode.type === 'all' || mode.type === 'top') {
                const pending = categories.filter((category) => !category.walkover && !category.loaded);
                await inBatches(pending, 3, async (category) => {
                    const draw = await getFixtureDraw(formId, category.category);
                    loadedRows.set(category.category, rankingFromDraw(draw));
                });
            }

            const exportCategories = categories.map((category) => {
                const rows = loadedRows.get(category.category) ?? [];
                const podium = rows.filter((row, index) => {
                    if (mode.type === 'all') return true;
                    if (mode.type === 'top') return row.place <= mode.place;
                    return selected.has(selectionKey(category.category, index));
                });
                return { category: category.category, podium };
            }).filter((category) => category.podium.length > 0);

            if (mode.type === 'all' || mode.type === 'top') {
                setCategories((current) => current.map((category) => ({
                    ...category,
                    rows: loadedRows.get(category.category) ?? category.rows,
                    loaded: true,
                    error: '',
                })));
                const nextSelected = new Set();
                categories.forEach((category) => {
                    const rows = loadedRows.get(category.category) ?? [];
                    rows.forEach((row, index) => {
                        if (mode.type === 'all' || row.place <= mode.place) {
                            nextSelected.add(selectionKey(category.category, index));
                        }
                    });
                });
                setSelected(nextSelected);
            }

            if (exportCategories.length === 0) {
                toast.error('No selected players are available to export.');
                return;
            }

            const selectedExtraFields = selectableExportFields.filter((field) => selectedExportFieldIds.has(field.id));
            let categoriesWithFields = exportCategories;
            const withoutAnswers = new Set();

            if (selectedExtraFields.length > 0) {
                let entriesByPlayerId = submissionEntriesRef.current;
                if (!entriesByPlayerId) {
                    const payload = await api.get(`/forms/${formId}/submissions/export`, { params: { eligible: 1, sharedOptions: 1 } });
                    if (payload.meta?.capped) {
                        throw new Error('Could not include the selected form fields because this form has more than 5,000 submissions.');
                    }
                    if (!Array.isArray(payload.data)) {
                        throw new Error('Could not load the registration answers for the selected form fields.');
                    }

                    entriesByPlayerId = indexFixtureSubmissionEntries(payload.data);
                    submissionEntriesRef.current = entriesByPlayerId;
                }

                categoriesWithFields = exportCategories.map(({ category, podium }) => ({
                    category,
                    podium: podium.map((row) => {
                        const playerEntry = entriesByPlayerId.get(String(row.playerId ?? ''));
                        // A registration deleted after the category was played keeps its
                        // result, so the player is exported with these columns blank.
                        if (!playerEntry) {
                            withoutAnswers.add(`${row.name} (${row.registration || 'no registration'})`);
                            return row;
                        }

                        const extraFields = {};
                        selectedExtraFields.forEach((field) => {
                            let value = '';
                            if (field.scope === 'entry') {
                                if (playerEntry.grid.key === field.gridKey) value = playerEntry.entry[field.columnKey];
                            } else {
                                const detail = (playerEntry.submission.details ?? [])
                                    .flatMap((section) => section.items ?? [])
                                    .find((item) => item.key === field.fieldKey);
                                value = detail?.value;

                                if ((value === null || value === undefined || value === '') && ['email', 'manager_email', 'contact_email'].includes(field.fieldKey)) {
                                    value = playerEntry.submission.email;
                                }
                                if ((value === null || value === undefined || value === '') && ['phone', 'manager_phone', 'contact_phone', 'mobile'].includes(field.fieldKey)) {
                                    value = playerEntry.submission.phone;
                                }
                            }
                            extraFields[field.id] = exportCellValue(value);
                        });

                        return { ...row, extraFields };
                    }),
                }));
            }

            if (format === 'pdf') {
                const playerCount = categoriesWithFields.reduce((count, category) => count + category.podium.length, 0);
                await downloadPodiumsPdf(
                    formName,
                    categoriesWithFields,
                    `${playerCount} selected player${playerCount === 1 ? '' : 's'}`,
                    selectedExtraFields
                );
            } else {
                await downloadFixtureResultsExcel(formName, categoriesWithFields, formFields, selectedExtraFields);
            }

            if (withoutAnswers.size > 0) {
                toast(`Extra fields are blank for ${[...withoutAnswers].join(', ')}: the registration is no longer in this form.`, {
                    icon: '\u26a0\ufe0f',
                    duration: 8000,
                });
            }
        } catch (exportError) {
            const fileType = format === 'pdf' ? 'PDF' : 'Excel file';
            // Errors raised here, rather than by a request, already say what is wrong.
            const reason = exportError?.isAxiosError ? '' : exportError?.message;
            toast.error(messageOf(exportError, reason || `Could not build the custom results ${fileType}.`));
        } finally {
            setExporting(null);
        }
    };

    const selectedCount = selected.size;
    const selectionDisabled = loading || categories.length === 0;
    const exportDisabled = selectionDisabled
        || exporting !== null
        || (selectionMode.type === 'manual' && selectedCount === 0);
    const pendingCategoryCount = categories.filter((category) => !category.loaded && !category.error).length;
    const refresh = () => {
        setLoading(true);
        setError('');
        setSelected(new Set());
        setCategories([]);
        setFormFields([]);
        setFormSections([]);
        setSelectedExportFieldIds(new Set());
        submissionEntriesRef.current = null;
        selectionModeRef.current = DEFAULT_SELECTION_MODE;
        setSelectionMode(DEFAULT_SELECTION_MODE);
        invalidateFixtureDrawCache(formId);
        setDrawRefreshKey((current) => current + 1);
        load();
    };

    return (
        <main className="mx-auto space-y-5">
            <header className="flex flex-wrap items-center gap-3">
                <Link to={backTo} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" aria-label="Back to results">
                    <ArrowLeft className="h-5 w-5" />
                </Link>
                <div className="min-w-0 flex-1">
                    <p className="text-xs text-gray-500">{formName}</p>
                    <h1 className="text-xl font-bold text-gray-900">Custom results export</h1>
                    <p className="mt-1 text-xs text-gray-500">Choose players from completed categories, then export only your selection.</p>
                </div>
                <button
                    type="button"
                    onClick={refresh}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
                </button>
            </header>

            {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

            <section className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
                <details className="mb-4 rounded-xl border border-gray-200">
                    <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-gray-800">
                        Additional form fields
                        <span className="ml-2 text-xs font-normal text-gray-500">
                            {selectedExportFieldIds.size} selected
                        </span>
                    </summary>
                    <div className="border-t border-gray-100 px-4 py-3">
                        <p className="text-xs text-gray-500">
                            Choose extra registration or player-entry fields to include in both exports. These answers load only when you export with fields selected.
                        </p>
                        {selectableExportFields.length === 0 ? (
                            <p className="mt-3 text-xs text-gray-500">This form has no additional exportable fields.</p>
                        ) : (
                            <>
                                <div className="mt-3 flex gap-3">
                                    <button
                                        type="button"
                                        disabled={exporting !== null}
                                        onClick={() => setSelectedExportFieldIds(new Set(selectableExportFields.map((field) => field.id)))}
                                        className="text-xs font-semibold text-regx-orange hover:underline disabled:opacity-50"
                                    >
                                        Select all fields
                                    </button>
                                    <button
                                        type="button"
                                        disabled={selectedExportFieldIds.size === 0 || exporting !== null}
                                        onClick={() => setSelectedExportFieldIds(new Set())}
                                        className="text-xs font-semibold text-gray-500 hover:underline disabled:opacity-50"
                                    >
                                        Clear fields
                                    </button>
                                </div>
                                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                    {selectableExportFields.map((field) => (
                                        <label key={field.id} className="flex min-w-0 items-start gap-2 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-700">
                                            <input
                                                type="checkbox"
                                                disabled={exporting !== null}
                                                checked={selectedExportFieldIds.has(field.id)}
                                                onChange={() => setSelectedExportFieldIds((current) => {
                                                    const next = new Set(current);
                                                    if (next.has(field.id)) next.delete(field.id);
                                                    else next.add(field.id);
                                                    return next;
                                                })}
                                                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-orange-600"
                                            />
                                            <span className="min-w-0 break-words">{field.label}</span>
                                        </label>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </details>

                <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 pb-4">
                    <span className="mr-auto text-xs text-gray-500">
                        {selectedCount} player{selectedCount === 1 ? '' : 's'} selected
                    </span>
                    <button type="button" onClick={selectAll} disabled={selectionDisabled} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                        Select all
                    </button>
                    {[3, 2, 1].map((place) => (
                        <button key={place} type="button" onClick={() => setTopPlaces(place)} disabled={selectionDisabled} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:border-regx-orange hover:text-regx-orange disabled:opacity-50">
                            Top {place}
                        </button>
                    ))}
                    <button type="button" onClick={clearSelection} disabled={selectedCount === 0} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-gray-500 hover:bg-gray-50 disabled:opacity-50">
                        Clear
                    </button>
                    <button type="button" onClick={() => exportSelected('pdf')} disabled={exportDisabled} className="inline-flex items-center gap-1.5 rounded-lg bg-regx-orange px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
                        {exporting === 'pdf' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                        Export PDF
                    </button>
                    <button type="button" onClick={() => exportSelected('excel')} disabled={exportDisabled} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">
                        {exporting === 'excel' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
                        Export Excel
                    </button>
                </div>

                {loading && categories.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-sm text-gray-500">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading completed categories…
                    </div>
                ) : categories.length === 0 ? (
                    <div className="py-12 text-center">
                        <Trophy className="mx-auto h-8 w-8 text-gray-300" />
                        <p className="mt-3 text-sm font-semibold text-gray-800">No completed categories yet</p>
                        <p className="mt-1 text-xs text-gray-500">Complete a category in the fixture engine to select its players here.</p>
                    </div>
                ) : (
                    <div className="mt-4 space-y-4">
                        {categories.map((category) => (
                            <CustomFixtureCategoryCard
                                key={category.category}
                                formId={formId}
                                category={category}
                                selected={selected}
                                refreshKey={drawRefreshKey}
                                onRowsLoaded={onRowsLoaded}
                                onLoadError={onLoadError}
                                onToggleCategory={toggleCategory}
                                onTogglePlayer={togglePlayer}
                            />
                        ))}
                    </div>
                )}
            </section>

            {categories.length > 0 && (
                <p className="flex items-center gap-2 text-xs text-gray-500">
                    <CheckCheck className="h-4 w-4 text-green-600" />
                    {pendingCategoryCount > 0
                        ? `${pendingCategoryCount} category standings load as you scroll. Top presets apply across all categories, and exporting a preset loads any remaining standings.`
                        : `PDF and Excel exports include ${selectedCount} selected player${selectedCount === 1 ? '' : 's'}.`}
                </p>
            )}
        </main>
    );
};

export default CustomFixtureResults;
