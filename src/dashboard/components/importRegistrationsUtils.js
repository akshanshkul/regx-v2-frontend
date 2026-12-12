import { optionsFor } from '../../shared/forms/ruleEngine.js';

/** Questions that hold nothing to import. */
export const SKIP = new Set(['heading', 'display_image', 'code_block', 'file', 'image', 'signature', 'calculated']);

const DEFAULT_CATEGORY_ENTRY_SLOTS = 5;
const affirmative = new Set(['1', 'true', 'yes', 'accepted', 'agree', 'checked']);
const norm = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const NAME_IDENTITY_KEYS = new Set([
    'name', 'fullname', 'playername', 'playerfullname', 'athletename', 'athletefullname',
    'participantname', 'nameofplayer', 'nameofathlete', 'nameofparticipant',
]);
const IDENTIFIER_KEYS = new Set([
    'id', 'identifier', 'playerid', 'athleteid', 'participantid', 'memberid', 'externalid', 'uniqueid',
    'idnumber', 'idno', 'identitynumber', 'registrationid', 'registrationnumber', 'registrationno', 'regid',
    'regnumber', 'regno', 'rollnumber', 'rollno', 'membernumber', 'memberno', 'aadhaar', 'aadharnumber',
    'aadhar', 'aadharnumber', 'passportnumber', 'nationalid',
]);

const identityKind = (field) => {
    const key = String(field.key ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const label = String(field.label ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const text = `${field.key ?? ''} ${field.label ?? ''}`;

    if (field.type === 'email' || /e-?mail/i.test(text)) return 'email';
    if (field.type === 'phone' || /(phone|mobile|telephone|whatsapp)/i.test(text)) return 'phone';

    if (
        NAME_IDENTITY_KEYS.has(key)
        || NAME_IDENTITY_KEYS.has(label)
        || (/(player|athlete|participant)/i.test(text) && /\bname\b/i.test(text))
    ) {
        return 'name';
    }

    if (
        field.unique === true
        || field.config?.unique === true
        || field.config?.isUnique === true
        || IDENTIFIER_KEYS.has(key)
        || IDENTIFIER_KEYS.has(label)
        || /(^|[^a-z0-9])(?:id|identifier)(?=$|[^a-z0-9])/i.test(text)
        || /reg(?:istration)?[\s_-]*(?:no|number|id|code|reference)|\b(?:aadhaar|aadhar|passport|national id|identity)\b/i.test(text)
    ) {
        return 'identifier';
    }

    return null;
};

const duplicateValue = (value, kind) => {
    if (value === null || value === undefined) return '';
    const text = String(value).normalize('NFKC').trim().toLowerCase();
    if (kind === 'phone') return text.replace(/\D/g, '');
    if (kind === 'email') return text.replace(/\s/g, '');
    if (kind === 'identifier') return text.replace(/[\s\p{P}\p{S}]/gu, '');
    return text.replace(/\s+/g, ' ');
};

const comparableValue = (value) => {
    if (value === null || value === undefined || value === '') return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value).normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
};

/** What the sheet said, as the value the form stores: an option's label or value both work. */
const toValue = (text, options) => {
    if (!options?.length || text === '') return text;
    const hit = options.find((option) => norm(option.label) === norm(text) || norm(option.value) === norm(text));
    return hit ? hit.value : text;
};

export const buildImportTargets = (schema) => {
    const fields = schema?.fields ?? [];
    const byKey = Object.fromEntries(fields.map((field) => [field.key, field]));
    const targets = [];

    fields.forEach((field) => {
        if (SKIP.has(field.type)) return;

        if (field.type === 'category_entries') {
            const configuredMax = Number(field.config?.maxEntries);
            const entrySlots = Number.isInteger(configuredMax) && configuredMax > 0
                ? configuredMax
                : DEFAULT_CATEGORY_ENTRY_SLOTS;

            for (let entryIndex = 0; entryIndex < entrySlots; entryIndex += 1) {
                (field.config?.columns ?? []).forEach((column) => {
                    const group = entryIndex === 0 ? '' : ` (${entryIndex + 1})`;
                    const optionsParentKey = column.parentKeys
                        ?? column.dependsOn
                        ?? byKey[column.optionsFrom]?.optionsParentKey;
                    targets.push({
                        key: `${field.key}.${entryIndex}.${column.key}`,
                        label: `${field.label ?? field.key}${group} · ${column.label ?? column.key}`,
                        grid: field.key,
                        column: column.key,
                        entryIndex,
                        fieldType: column.type ?? 'select',
                        options: byKey[column.optionsFrom]?.options ?? null,
                        optionsSource: optionsParentKey ? 'dependent' : 'static',
                        optionsParentKey,
                        required: column.required ?? true,
                    });
                });
            }
            return;
        }

        targets.push({
            key: field.key,
            label: field.label ?? field.key,
            options: field.options ?? null,
            optionsSource: field.optionsSource ?? 'static',
            optionsParentKey: field.optionsParentKey,
            required: field.required,
            fieldType: field.type,
            identityKind: identityKind(field),
        });
    });

    return targets;
};

export const guessImportMapping = (headers, targets) => {
    const mapping = {};

    targets.forEach((target) => {
        const names = [norm(target.label)];
        if (!target.grid) names.push(norm(target.key));
        if (target.grid && target.entryIndex === 0) {
            names.push(norm(target.label.split('·').pop()), norm(target.column));
        }
        const index = headers.findIndex((header) => names.includes(norm(header)));
        if (index >= 0) mapping[target.key] = index;
    });

    return mapping;
};

export const findDuplicateGroups = (answersList, targets) => {
    if (answersList.length < 2) return [];

    const parent = answersList.map((_, index) => index);
    const find = (index) => {
        if (parent[index] !== index) parent[index] = find(parent[index]);
        return parent[index];
    };
    const union = (left, right) => {
        const leftRoot = find(left);
        const rightRoot = find(right);
        if (leftRoot !== rightRoot) parent[rightRoot] = leftRoot;
    };
    const matchedFields = answersList.map(() => new Set());

    targets.filter((target) => target.identityKind).forEach((target) => {
        const buckets = new Map();
        answersList.forEach((answers, index) => {
            const value = duplicateValue(answers[target.key], target.identityKind);
            if (!value) return;
            if (!buckets.has(value)) buckets.set(value, []);
            buckets.get(value).push(index);
        });

        buckets.forEach((indices) => {
            if (indices.length < 2) return;
            indices.forEach((index) => matchedFields[index].add(target.label));
            indices.slice(1).forEach((index) => union(indices[0], index));
        });
    });

    const groups = new Map();
    answersList.forEach((_, index) => {
        const root = find(index);
        if (!groups.has(root)) groups.set(root, { indices: [], fields: new Set() });
        const group = groups.get(root);
        group.indices.push(index);
        matchedFields[index].forEach((field) => group.fields.add(field));
    });

    return Array.from(groups.values())
        .filter((group) => group.indices.length > 1)
        .map((group) => ({ indices: group.indices, fields: Array.from(group.fields).sort() }));
};

export const mergeImportAnswers = (answersList, schema) => {
    const merged = {};
    const conflicts = [];
    const categorySourceKeys = new Set((schema?.fields ?? [])
        .filter((field) => field.type === 'category_entries')
        .flatMap((field) => (field.config?.columns ?? []).map((column) => column.optionsFrom).filter(Boolean)));

    (schema?.fields ?? []).forEach((field) => {
        if (SKIP.has(field.type) || field.type === 'category_entries') return;

        const values = answersList
            .map((answers) => answers[field.key])
            .filter((value) => value !== null && value !== undefined && value !== '');
        const kind = identityKind(field);
        const distinct = new Map(values.map((value) => [
            kind ? duplicateValue(value, kind) : comparableValue(value),
            value,
        ]));

        if (distinct.size > 1 && !categorySourceKeys.has(field.key)) {
            conflicts.push(field.label ?? field.key);
        } else if (values.length > 0) {
            merged[field.key] = values[0];
        }
    });

    (schema?.fields ?? []).filter((field) => field.type === 'category_entries').forEach((field) => {
        const columns = field.config?.columns ?? [];
        const seen = new Set();
        const entries = answersList.flatMap((answers) => (
            Array.isArray(answers[field.key]) ? answers[field.key] : []
        )).filter((entry) => {
            const signature = columns.map((column) => comparableValue(entry[column.key])).join('\u001f');
            if (seen.has(signature)) return false;
            seen.add(signature);
            return true;
        });
        const maxEntries = Number(field.config?.maxEntries ?? 0);

        if (maxEntries > 0 && entries.length > maxEntries) {
            conflicts.push(`${field.label ?? field.key} (maximum ${maxEntries})`);
        } else if (entries.length > 0) {
            merged[field.key] = entries;
        }
    });

    return { answers: merged, conflicts };
};

export const answersFromImportRow = (row, mapping, targets) => {
    const answers = {};
    const grids = {};

    const processTarget = (target) => {
        const index = mapping[target.key];
        if (index === undefined || index === '') return;

        const gridRow = target.grid
            ? (grids[target.grid]?.[target.entryIndex] ?? {})
            : {};
        const options = optionsFor({
            options: target.options ?? [],
            optionsSource: target.optionsSource ?? 'static',
            optionsParentKey: target.optionsParentKey,
        }, { ...answers, ...gridRow });
        const value = toValue(row[index] ?? '', options);

        if (target.grid) {
            if (value !== '') {
                const entries = grids[target.grid] ?? [];
                entries[target.entryIndex] = { ...(entries[target.entryIndex] ?? {}), [target.column]: value };
                grids[target.grid] = entries;
            }
        } else if (target.fieldType === 'terms') {
            if (affirmative.has(norm(value))) answers[target.key] = true;
        } else if (value !== '') {
            answers[target.key] = value;
        }
    };

    targets.filter((target) => !target.grid).forEach(processTarget);
    targets.filter((target) => target.grid).forEach(processTarget);

    Object.entries(grids).forEach(([grid, entries]) => {
        answers[grid] = entries.filter((entry) => entry && Object.values(entry).some((value) => value !== ''));
    });

    return answers;
};
