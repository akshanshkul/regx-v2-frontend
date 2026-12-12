import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Loader2, Pencil, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import CategoryEntries from '../../shared/forms/CategoryEntries';
import FieldRenderer from '../../shared/forms/FieldRenderer';
import { evaluate, pruneAnswers } from '../../shared/forms/ruleEngine';
import {
    answersFromImportRow,
    buildImportTargets,
    findDuplicateGroups,
    guessImportMapping,
    mergeImportAnswers,
    SKIP,
} from './importRegistrationsUtils';

const PLAYER_NAME_KEYS = new Set([
    'name', 'fullname', 'playername', 'playerfullname', 'athletename', 'athletefullname',
    'participantname', 'nameofplayer', 'nameofathlete', 'nameofparticipant',
]);

/** A spreadsheet cell as plain text (ExcelJS gives rich values for some cells). */
const cellText = (value) => {
    if (value === null || value === undefined) return '';
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === 'object') return String(value.text ?? value.result ?? value.richText?.map((r) => r.text).join('') ?? '');
    return String(value).trim();
};

const ImportRowEditor = ({ schema, answers, onChange }) => {
    const state = useMemo(() => evaluate(schema, answers), [schema, answers]);
    const fields = (schema.fields ?? []).filter((field) => (
        !SKIP.has(field.type) && state.visible[field.key] !== false
    ));

    return (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {fields.map((field) => (
                <div key={field.key} className={field.type === 'category_entries' ? 'sm:col-span-2 xl:col-span-3' : ''}>
                    {field.type === 'category_entries' ? (
                        <CategoryEntries
                            field={field}
                            schema={schema}
                            answers={state.values}
                            value={state.values[field.key]}
                            onChange={onChange}
                            preserveInvalidEntries
                        />
                    ) : (
                        <FieldRenderer
                            field={field}
                            value={state.values[field.key]}
                            options={state.options[field.key] || []}
                            answers={state.values}
                            schema={schema}
                            disabled={state.disabled[field.key]}
                            required={state.required[field.key]}
                            onChange={onChange}
                        />
                    )}
                </div>
            ))}
        </div>
    );
};

/**
 * Registrations from a spreadsheet: read the file, match its columns to the
 * form's questions (guessed from the headers, changeable), check every row on
 * the server, then import the ones that pass.
 *
 * Each sheet row is one registration; numbered categories columns can provide
 * multiple category entries for that registration.
 */
const ImportRegistrations = ({ formId, onClose, onImported }) => {
    const [schema, setSchema] = useState(null);
    const [sheet, setSheet] = useState(null); // { name, headers, rows }
    const [mapping, setMapping] = useState({}); // target key -> header index
    const [paid, setPaid] = useState(true);
    const [sendReceipts, setSendReceipts] = useState(false);
    const [report, setReport] = useState(null);
    const [busy, setBusy] = useState(null);
    const [fixingRows, setFixingRows] = useState(false);
    const [openCorrectionRows, setOpenCorrectionRows] = useState({});
    const [correctedRows, setCorrectedRows] = useState({});
    const [dirtyCorrectionRows, setDirtyCorrectionRows] = useState({});
    const [correctionsDirty, setCorrectionsDirty] = useState(false);
    const [mergedRows, setMergedRows] = useState({});

    useEffect(() => {
        api.get(`/offline/forms/${formId}`)
            .then((p) => setSchema(p.data?.schema ?? null))
            .catch(() => toast.error('Could not load the form — is it published?'));
    }, [formId]);

    useEffect(() => {
        const confirmRefresh = (event) => {
            event.preventDefault();
            event.returnValue = '';
        };

        window.addEventListener('beforeunload', confirmRefresh);
        return () => window.removeEventListener('beforeunload', confirmRefresh);
    }, []);

    // Everything a column can be matched to: top-level questions, then each column of a categories table.
    const targets = useMemo(() => buildImportTargets(schema), [schema]);

    const downloadTemplate = async () => {
        setBusy('template');

        try {
            const ExcelJS = (await import('exceljs')).default;
            const book = new ExcelJS.Workbook();
            const worksheet = book.addWorksheet('Registrations');
            const headers = targets.map((target) => target.label);

            worksheet.columns = headers.map((header) => ({
                width: Math.min(Math.max(header.length + 4, 16), 36),
            }));
            worksheet.addRow(headers);
            worksheet.views = [{ state: 'frozen', ySplit: 1 }];
            worksheet.autoFilter = {
                from: { row: 1, column: 1 },
                to: { row: 1, column: headers.length },
            };
            const headerRow = worksheet.getRow(1);
            headerRow.font = { bold: true, color: { argb: 'FF1F2937' } };
            headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7F5EB' } };

            const buffer = await book.xlsx.writeBuffer();
            const url = URL.createObjectURL(new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            }));
            const link = document.createElement('a');
            link.href = url;
            link.download = 'registrations-template.xlsx';
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch {
            toast.error('Could not create the Excel template.');
        } finally {
            setBusy(null);
        }
    };

    const clearValidation = () => {
        setReport(null);
        setFixingRows(false);
        setOpenCorrectionRows({});
        setCorrectedRows({});
        setDirtyCorrectionRows({});
        setCorrectionsDirty(false);
    };

    const resetFixes = () => {
        clearValidation();
        setMergedRows({});
    };

    const readFile = async (file) => {
        if (!file) return;
        setBusy('read');
        resetFixes();

        try {
            const ExcelJS = (await import('exceljs')).default;
            const book = new ExcelJS.Workbook();
            const buffer = await file.arrayBuffer();

            if (file.name.toLowerCase().endsWith('.csv')) {
                await book.csv.read(new Blob([buffer]).stream());
            } else {
                await book.xlsx.load(buffer);
            }

            const ws = book.worksheets[0];
            const all = [];
            ws.eachRow({ includeEmpty: false }, (row) => all.push(row.values.slice(1).map(cellText)));

            const [headers = [], ...rows] = all;
            const filled = rows.filter((r) => r.some((c) => c !== ''));

            setSheet({ name: file.name, headers, rows: filled });

            // Match numbered category groups exactly; legacy category headers still map to group 1.
            setMapping(guessImportMapping(headers, targets));
        } catch {
            toast.error('Could not read that file. Use .xlsx or .csv with the column names in the first row.');
        } finally {
            setBusy(null);
        }
    };

    const answersOf = (row) => answersFromImportRow(row, mapping, targets);

    const send = async (dryRun) => {
        setBusy(dryRun ? 'check' : 'import');

        try {
            const payload = await api.post(`/offline/forms/${formId}/import`, {
                rows: reviewRows.map((row) => row.answers), paid, sendReceipts, dryRun,
            });
            setReport(payload.data);
            if (dryRun) {
                setDirtyCorrectionRows({});
                setCorrectionsDirty(false);
            }
            toast.success(payload.message);
            if (!dryRun && payload.data?.ok > 0) onImported?.();
        } catch (error) {
            toast.error(error?.response?.data?.messages?.rows || error?.response?.data?.message || 'Import failed');
        } finally {
            setBusy(null);
        }
    };

    const failed = (report?.results ?? []).filter((r) => !r.ok);
    const select = 'w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-regx-orange';
    const openFailedRows = (results) => {
        const rows = {};
        const openRows = {};
        results.forEach((result) => {
            const reviewRow = reviewRows[result.row - 1];
            const index = reviewRow?.sourceIndexes[0];
            if (index !== undefined) {
                rows[index] = reviewRow.answers;
                openRows[result.row] = true;
            }
        });
        setCorrectedRows((current) => ({ ...current, ...rows }));
        setOpenCorrectionRows((current) => ({ ...current, ...openRows }));
        setFixingRows(true);
    };
    const beginFixing = () => openFailedRows(failed);
    const beginFixingRow = (result) => openFailedRows([result]);

    const updateCorrection = (rowIndex, key, value) => {
        setCorrectedRows((current) => {
            const answers = { ...(current[rowIndex] ?? {}), [key]: value };
            return {
                ...current,
                [rowIndex]: pruneAnswers(schema, answers, evaluate(schema, answers)),
            };
        });
        setDirtyCorrectionRows((current) => ({ ...current, [rowIndex]: true }));
        setCorrectionsDirty(true);
    };

    const regularTargets = targets.filter((target) => !target.grid);
    const categoryFields = (schema?.fields ?? []).filter((field) => field.type === 'category_entries');
    const playerTarget = regularTargets.find((target) => {
        return [target.key, target.label].some((value) => (
            PLAYER_NAME_KEYS.has(String(value).toLowerCase().replace(/[^a-z0-9]/g, ''))
        ));
    }) ?? regularTargets.find((target) => (
        /\b(player|athlete|participant)\b/i.test(`${target.key} ${target.label}`)
        && /\bname\b/i.test(`${target.key} ${target.label}`)
    ));
    const sourceAnswers = (sheet?.rows ?? []).map((row) => answersOf(row));
    const duplicateGroups = findDuplicateGroups(sourceAnswers, targets).map((group) => ({
        ...group,
        ...mergeImportAnswers(group.indices.map((index) => sourceAnswers[index]), schema),
    }));
    const duplicateGroupByIndex = new Map();
    duplicateGroups.forEach((group) => group.indices.forEach((index) => duplicateGroupByIndex.set(index, group)));

    const mergedByFirst = new Map(Object.values(mergedRows).map((group) => [group.indices[0], group]));
    const mergedAway = new Set(Object.values(mergedRows).flatMap((group) => group.indices.slice(1)));
    const reviewRows = [];
    (sheet?.rows ?? []).forEach((_, sourceIndex) => {
        if (mergedAway.has(sourceIndex)) return;

        const merged = mergedByFirst.get(sourceIndex);
        const sourceIndexes = merged?.indices ?? [sourceIndex];
        const answers = correctedRows[sourceIndex] ?? merged?.answers ?? sourceAnswers[sourceIndex] ?? {};
        const playerValue = playerTarget ? answers[playerTarget.key] : null;
        const player = playerValue === null || playerValue === undefined || playerValue === ''
            ? `Row ${sourceIndex + 1}`
            : playerTarget.options?.find((option) => String(option.value) === String(playerValue))?.label ?? playerValue;
        const categories = categoryFields.flatMap((field) => (
            (Array.isArray(answers[field.key]) ? answers[field.key] : []).map((entry, entryIndex) => ({
                key: `${field.key}-${entryIndex}`,
                label: categoryFields.length === 1 ? `Category ${entryIndex + 1}` : `${field.label ?? field.key} ${entryIndex + 1}`,
                values: (field.config?.columns ?? []).flatMap((column) => {
                    const value = entry[column.key];
                    if (value === null || value === undefined || value === '') return [];

                    const target = targets.find((candidate) => (
                        candidate.grid === field.key && candidate.column === column.key
                    ));
                    const displayValue = target?.options?.find((option) => String(option.value) === String(value))?.label ?? value;

                    return [`${column.label ?? column.key}: ${displayValue}`];
                }),
            }))
        ));

        reviewRows.push({
            sourceIndex,
            sourceIndexes,
            answers,
            player,
            categories,
            merged: Boolean(merged),
            duplicateGroup: merged ? null : duplicateGroupByIndex.get(sourceIndex) ?? null,
            result: report?.results?.[reviewRows.length] ?? null,
        });
    });

    const categoryGroups = useMemo(() => {
        const byGrid = new Map();

        targets.filter((target) => target.grid).forEach((target) => {
            if (!byGrid.has(target.grid)) {
                const field = schema?.fields?.find((candidate) => candidate.key === target.grid);
                byGrid.set(target.grid, {
                    key: target.grid,
                    label: field?.label ?? target.grid,
                    entries: new Map(),
                });
            }

            const group = byGrid.get(target.grid);
            if (!group.entries.has(target.entryIndex)) group.entries.set(target.entryIndex, []);
            group.entries.get(target.entryIndex).push(target);
        });

        return Array.from(byGrid.values()).map((group) => ({
            ...group,
            entries: Array.from(group.entries, ([index, entryTargets]) => ({ index, targets: entryTargets })),
        }));
    }, [schema, targets]);

    const renderMappingTargets = (groupTargets) => groupTargets.map((target) => (
        <label key={target.key} className="block">
            <span className="block text-xs text-gray-600 mb-0.5 truncate">{target.label}{target.required ? ' *' : ''}</span>
            <select className={select} value={mapping[target.key] ?? ''} onChange={(e) => {
                resetFixes();
                setMapping((current) => ({
                    ...current,
                    [target.key]: e.target.value === '' ? '' : Number(e.target.value),
                }));
            }}>
                <option value="">— not in the sheet —</option>
                {sheet.headers.map((header, index) => <option key={index} value={index}>{header || `Column ${index + 1}`}</option>)}
            </select>
        </label>
    ));

    const mappedTargetCount = targets.filter((target) => (
        mapping[target.key] !== undefined && mapping[target.key] !== ''
    )).length;

    const mergeDuplicateGroup = (group) => {
        const result = mergeImportAnswers(group.indices.map((index) => sourceAnswers[index]), schema);
        if (result.conflicts.length > 0) return;

        clearValidation();
        setMergedRows((current) => ({
            ...current,
            [group.indices[0]]: { indices: group.indices, answers: result.answers },
        }));
    };

    const undoMerge = (sourceIndex) => {
        clearValidation();
        setMergedRows((current) => {
            const next = { ...current };
            delete next[sourceIndex];
            return next;
        });
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-2 sm:p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[96vw] 2xl:max-w-[1440px] max-h-[calc(100vh-1rem)] flex flex-col" role="dialog" aria-modal="true" aria-label="Import registrations" onClick={(e) => e.stopPropagation()}>
                <header className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-lg bg-green-50 text-green-700 flex items-center justify-center shrink-0"><FileSpreadsheet className="w-5 h-5" /></div>
                        <div>
                            <h2 className="font-bold text-gray-900 text-lg">Import registrations</h2>
                            <p className="text-xs text-gray-500">From an Excel or CSV sheet — one row per athlete, column names in the first row. Every row is checked like a registration on the form.</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="Close"><X className="w-5 h-5" /></button>
                </header>

                <div className="p-5 space-y-5 flex-1 min-h-0 overflow-y-auto">
                    {!schema ? (
                        <div className="py-12 flex justify-center text-gray-400"><Loader2 className="w-6 h-6 animate-spin" /></div>
                    ) : (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <p className="text-sm text-gray-600">Start with a template containing this form’s importable fields.</p>
                                    <p className="text-xs text-gray-500 mt-1">For multiple categories, fill the numbered category columns on the same athlete row; leave unused groups blank.</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={downloadTemplate}
                                    disabled={busy !== null || targets.length === 0}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                >
                                    {busy === 'template' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                                    Download Excel template
                                </button>
                            </div>
                            <label className="flex items-center gap-3 rounded-xl border-2 border-dashed border-gray-300 p-4 cursor-pointer hover:border-regx-orange">
                                {busy === 'read' ? <Loader2 className="w-5 h-5 animate-spin text-gray-400" /> : <Upload className="w-5 h-5 text-gray-400" />}
                                <span className="text-sm text-gray-700">{sheet ? `${sheet.name} — ${sheet.rows.length} rows` : 'Choose a .xlsx or .csv file'}</span>
                                <input type="file" accept=".xlsx,.csv" className="hidden" onChange={(e) => readFile(e.target.files?.[0])} />
                            </label>

                            {sheet && (
                                <>
                                    <details className="rounded-xl border border-gray-200 bg-white">
                                        <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-gray-800">
                                            <span>Match the columns</span>
                                            <span className="text-xs font-normal text-gray-500">
                                                {mappedTargetCount} of {targets.length} mapped · expand to edit
                                            </span>
                                        </summary>
                                        <div className="border-t border-gray-100 p-3">
                                        <div className="space-y-3">
                                            {regularTargets.length > 0 && (
                                                <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2">
                                                    {renderMappingTargets(regularTargets)}
                                                </div>
                                            )}
                                            {categoryGroups.map((categoryGroup) => (
                                                <div key={categoryGroup.key} className="rounded-lg border border-gray-200 p-3 space-y-3">
                                                    <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                                                        {categoryGroup.label} — category columns
                                                    </h3>
                                                    <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2">
                                                        {renderMappingTargets(categoryGroup.entries[0]?.targets ?? [])}
                                                    </div>
                                                    {categoryGroup.entries.length > 1 && (
                                                        <details className="border-t border-gray-100 pt-2">
                                                            <summary className="cursor-pointer text-xs font-medium text-gray-600">
                                                                Additional category groups (2–{categoryGroup.entries.length})
                                                            </summary>
                                                            <div className="mt-3 space-y-4">
                                                                {categoryGroup.entries.slice(1).map((entry) => (
                                                                    <div key={entry.index}>
                                                                        <p className="text-xs font-medium text-gray-600 mb-2">Category {entry.index + 1}</p>
                                                                        <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2">
                                                                            {renderMappingTargets(entry.targets)}
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </details>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                        </div>
                                    </details>

                                    <section>
                                        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                                            <div>
                                                <p className="text-sm font-semibold text-gray-800">Preview &amp; validation</p>
                                                <p className="mt-0.5 text-xs text-gray-500">
                                                    Duplicate identity fields are checked within this file; merging combines category entries into one registration.
                                                </p>
                                            </div>
                                            <p className="text-xs text-gray-500">
                                                {reviewRows.length} player rows · Check validates the rows shown here
                                            </p>
                                        </div>
                                        <div className="max-h-[55vh] overflow-auto rounded-lg border border-gray-200">
                                            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                                                <thead className="sticky top-0 z-10 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-600">
                                                    <tr>
                                                        <th className="w-20 border-b border-gray-200 px-3 py-2">Sheet row</th>
                                                        <th className="min-w-40 border-b border-gray-200 px-3 py-2">Player</th>
                                                        <th className="min-w-64 border-b border-gray-200 px-3 py-2">Category details</th>
                                                        <th className="min-w-64 border-b border-gray-200 px-3 py-2">Validation &amp; warnings</th>
                                                        <th className="w-32 border-b border-gray-200 px-3 py-2">Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100 text-gray-800">
                                                    {reviewRows.map((reviewRow) => {
                                                        const duplicateGroup = reviewRow.duplicateGroup;
                                                        const otherRows = duplicateGroup
                                                            ? duplicateGroup.indices.filter((index) => index !== reviewRow.sourceIndex).map((index) => index + 2)
                                                            : [];
                                                        const groupConflicts = duplicateGroup?.conflicts ?? [];
                                                        const categoryLimitConflicts = groupConflicts.filter((conflict) => conflict.includes('(maximum '));
                                                        const playerFieldConflicts = groupConflicts.filter((conflict) => !conflict.includes('(maximum '));
                                                        const failedResult = report?.dryRun && reviewRow.result && !reviewRow.result.ok
                                                            ? reviewRow.result
                                                            : null;
                                                        const resultIsStale = reviewRow.result
                                                            && reviewRow.sourceIndexes.some((index) => dirtyCorrectionRows[index]);

                                                        return (
                                                            <tr key={reviewRow.sourceIndex} className="align-top">
                                                                <td className="px-3 py-2 text-gray-500">
                                                                    {reviewRow.sourceIndexes.map((index) => index + 2).join(', ')}
                                                                </td>
                                                                <td className="px-3 py-2 font-medium">{reviewRow.player}</td>
                                                                <td className="px-3 py-2">
                                                                    {reviewRow.categories.length > 0 ? (
                                                                        <div className="space-y-1.5">
                                                                            {reviewRow.categories.map((category) => (
                                                                                <div key={category.key} className="rounded-md bg-gray-50 px-2.5 py-1.5">
                                                                                    <span className="font-medium">{category.label}</span>
                                                                                    {category.values.length > 0 && (
                                                                                        <span className="text-gray-600"> · {category.values.join(' · ')}</span>
                                                                                    )}
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                    ) : (
                                                                        <span className="text-gray-400">No category entries mapped</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2">
                                                                    {reviewRow.result && !resultIsStale && (
                                                                        reviewRow.result.ok ? (
                                                                            <p className="mb-1 text-xs font-medium text-green-700">
                                                                                {report?.dryRun ? 'Valid' : 'Imported'}
                                                                            </p>
                                                                        ) : (
                                                                            <ul className="mb-1 list-disc space-y-0.5 pl-4 text-xs text-red-700">
                                                                                {reviewRow.result.errors.map((error) => <li key={error}>{error}</li>)}
                                                                            </ul>
                                                                        )
                                                                    )}
                                                                    {resultIsStale && (
                                                                        <p className="mb-1 text-xs font-medium text-amber-700">Edited — run Check again</p>
                                                                    )}
                                                                    {reviewRow.merged && (
                                                                        <p className="mb-1 text-xs font-medium text-green-700">
                                                                            Merged rows {reviewRow.sourceIndexes.map((index) => index + 2).join(', ')}
                                                                        </p>
                                                                    )}
                                                                    {duplicateGroup && (
                                                                        <div className="rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
                                                                            <p className="font-semibold">Possible duplicate of row{otherRows.length === 1 ? '' : 's'} {otherRows.join(', ')}</p>
                                                                            <p className="mt-0.5">Matching: {duplicateGroup.fields.join(', ')}</p>
                                                                            {playerFieldConflicts.length > 0 && (
                                                                                <p className="mt-1">Merge blocked: {playerFieldConflicts.join(', ')} differ. Correct these values in the spreadsheet.</p>
                                                                            )}
                                                                            {categoryLimitConflicts.length > 0 && (
                                                                                <p className="mt-1">The combined categories exceed the form’s entry limit. Increase the limit or remove extra categories.</p>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                    {!reviewRow.result && !duplicateGroup && (
                                                                        <span className="text-xs text-gray-500">
                                                                            {reviewRow.merged ? 'Merged · ready to check' : 'Ready to check'}
                                                                        </span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2">
                                                                    <div className="flex flex-col items-start gap-2">
                                                                        {failedResult && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => beginFixingRow(failedResult)}
                                                                                className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                                                                            >
                                                                                <Pencil className="h-3.5 w-3.5" />
                                                                                {openCorrectionRows[failedResult.row] ? 'Editing' : 'Fix row'}
                                                                            </button>
                                                                        )}
                                                                        {reviewRow.merged ? (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => undoMerge(reviewRow.sourceIndex)}
                                                                                className="text-xs font-medium text-gray-600 underline hover:text-gray-900"
                                                                            >
                                                                                Undo merge
                                                                            </button>
                                                                        ) : duplicateGroup && duplicateGroup.indices[0] === reviewRow.sourceIndex ? (
                                                                            groupConflicts.length === 0 ? (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => mergeDuplicateGroup(duplicateGroup)}
                                                                                    className="rounded-md bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200"
                                                                                >
                                                                                    Merge rows
                                                                                </button>
                                                                            ) : (
                                                                                <span className="text-xs text-gray-400">Resolve conflicts first</span>
                                                                            )
                                                                        ) : duplicateGroup ? (
                                                                            <span className="text-xs text-gray-400">See row {duplicateGroup.indices[0] + 2}</span>
                                                                        ) : null}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </section>

                                    <section className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-700">
                                        <label className="flex items-center gap-2"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="w-4 h-4 accent-regx-orange" /> Fees already paid (offline)</label>
                                        <label className="flex items-center gap-2"><input type="checkbox" checked={sendReceipts} onChange={(e) => setSendReceipts(e.target.checked)} className="w-4 h-4 accent-regx-orange" /> Email each athlete their receipt</label>
                                    </section>

                                    {report && (
                                        <section className={`rounded-xl p-4 ${report.failed ? 'bg-amber-50 border border-amber-200' : 'bg-green-50 border border-green-200'}`}>
                                            <p className="text-sm font-semibold flex items-center gap-2">
                                                {report.failed ? <AlertTriangle className="w-4 h-4 text-amber-600" /> : <CheckCircle2 className="w-4 h-4 text-green-600" />}
                                                {report.dryRun ? `${report.ok} ready, ${report.failed} with problems` : `${report.ok} imported, ${report.failed} skipped`}
                                            </p>
                                            {report.dryRun && failed.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={beginFixing}
                                                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-100"
                                                >
                                                    <Pencil className="w-4 h-4" />
                                                    {fixingRows ? 'Refresh failed rows to fix' : 'Fix failed rows'}
                                                </button>
                                            )}
                                        </section>
                                    )}

                                    {fixingRows && failed.filter((result) => openCorrectionRows[result.row]).map((result) => {
                                        const reviewRow = reviewRows[result.row - 1];
                                        const rowIndex = reviewRow?.sourceIndexes[0] ?? result.row - 1;
                                        const sourceIndexes = reviewRow?.sourceIndexes ?? [rowIndex];
                                        const answers = correctedRows[rowIndex] ?? reviewRow?.answers ?? answersOf(sheet.rows[rowIndex] ?? []);

                                        return (
                                            <section key={result.row} className="rounded-xl border border-amber-200 p-4 space-y-4">
                                                <div>
                                                    <h3 className="text-sm font-semibold text-gray-900">
                                                        Fix spreadsheet row{sourceIndexes.length === 1 ? '' : 's'} {sourceIndexes.map((index) => index + 2).join(', ')}
                                                    </h3>
                                                    <p className="mt-1 text-xs text-amber-800">{result.errors.join(' ')}</p>
                                                </div>
                                                <details className="rounded-lg bg-gray-50 px-3 py-2">
                                                    <summary className="cursor-pointer text-xs font-semibold text-gray-700">Show original spreadsheet data</summary>
                                                    <div className="mt-2 overflow-x-auto rounded-lg border border-gray-200">
                                                        <table className="w-full min-w-max border-collapse text-left text-xs">
                                                            <thead className="bg-gray-100 text-gray-600">
                                                                <tr>
                                                                    {sheet.headers.map((header, index) => (
                                                                        <th key={index} className="border-b border-r border-gray-200 px-3 py-2 font-semibold last:border-r-0">
                                                                            {header || `Column ${index + 1}`}
                                                                        </th>
                                                                    ))}
                                                                </tr>
                                                            </thead>
                                                            <tbody className="bg-white text-gray-800">
                                                                {sourceIndexes.map((sourceIndex) => (
                                                                    <tr key={sourceIndex}>
                                                                        {sheet.headers.map((_, index) => (
                                                                            <td key={index} className="border-r border-gray-200 px-3 py-2 whitespace-nowrap last:border-r-0">
                                                                                {sheet.rows[sourceIndex]?.[index] || '—'}
                                                                            </td>
                                                                        ))}
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </details>
                                                <ImportRowEditor
                                                    schema={schema}
                                                    answers={answers}
                                                    onChange={(key, value) => updateCorrection(rowIndex, key, value)}
                                                />
                                            </section>
                                        );
                                    })}
                                </>
                            )}
                        </>
                    )}
                </div>

                <footer className="flex items-center justify-end gap-2 p-4 border-t border-gray-100 bg-gray-50/60 rounded-b-2xl">
                    <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-white">Close</button>
                    <button type="button" onClick={() => send(true)} disabled={!sheet || busy !== null} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-800 hover:bg-white disabled:opacity-50">
                        {busy === 'check' && <Loader2 className="w-4 h-4 animate-spin" />} Check
                    </button>
                    <button type="button" onClick={() => send(false)} disabled={!sheet || busy !== null || (report?.dryRun && report.ok === 0) || (fixingRows && correctionsDirty)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-regx-orange text-white text-sm font-medium hover:opacity-90 disabled:opacity-50">
                        {busy === 'import' && <Loader2 className="w-4 h-4 animate-spin" />} Import
                    </button>
                </footer>
            </div>
        </div>
    );
};

export default ImportRegistrations;
