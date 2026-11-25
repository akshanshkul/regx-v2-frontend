const isGenderField = (field) => field?.key === 'gender' || field?.type === 'gender';
const isGenderColumn = (column) => column?.key === 'gender' || column?.type === 'gender';
const isSelectColumn = (column) => (column?.type ?? 'select') === 'select';

const fieldOptions = (field, fieldsByKey) => {
    const source = fieldsByKey.get(field?.optionsFrom);
    const options = [...(field?.options ?? []), ...(source?.options ?? [])];

    return new Set(options.flatMap((option) => [option.value, option.label])
        .filter((value) => value !== null && value !== undefined)
        .map((value) => String(value).trim().toLocaleLowerCase()));
};

const categoryFieldId = (field) => `${field.key}\u0000${field.label}`;

const getCategoryDefinitions = (formFields) => {
    const fieldsByKey = new Map(formFields.map((field) => [field.key, field]));
    const genderField = formFields.find(isGenderField);
    const groups = formFields
        .filter((field) => field.type === 'category_entries')
        .map((field) => {
            const columns = field.config?.columns ?? [];
            const hasGenderColumn = columns.some(isGenderColumn);
            const categoryColumns = columns.filter(isSelectColumn).map((column) => {
                return {
                    key: column.key,
                    label: column.label || column.key,
                    options: fieldOptions(column, fieldsByKey),
                };
            });

            return {
                genderField: !hasGenderColumn && genderField
                    ? {
                        key: genderField.key,
                        label: genderField.label || genderField.key,
                        options: fieldOptions(genderField, fieldsByKey),
                    }
                    : null,
                columns: categoryColumns,
            };
        });

    const outputFields = new Map();
    groups.forEach((group) => {
        [...(group.genderField ? [group.genderField] : []), ...group.columns]
            .forEach((field) => outputFields.set(categoryFieldId(field), field));
    });

    return { groups, outputFields: [...outputFields.values()] };
};

const matchCategoryFields = (category, groups) => {
    const parts = String(category ?? '').split(/\s*·\s*/).map((part) => part.trim()).filter(Boolean);
    const candidates = [];

    groups.forEach((group) => {
        const genderChoices = group.genderField ? [false, true] : [false];

        genderChoices.forEach((includeGender) => {
            const fields = [
                ...(includeGender ? [group.genderField] : []),
                ...group.columns,
            ];
            if (fields.length !== parts.length) return;

            const score = fields.reduce((total, field, index) => (
                total + (field.options.has(parts[index].toLocaleLowerCase()) ? 1 : 0)
            ), 0);
            candidates.push({ fields, score });
        });
    });

    candidates.sort((a, b) => b.score - a.score);
    if (!candidates.length) {
        throw new Error(`Could not match category "${category}" to this form's fields.`);
    }

    return candidates[0].fields.map((field, index) => ({ field, value: parts[index] }));
};

/** Downloads a workbook containing selected results under the form's own field labels. */
const downloadFixtureResultsExcel = async (formName, categories, formFields, extraFields = []) => {
    const { groups, outputFields } = getCategoryDefinitions(formFields ?? []);
    if (!groups.length || !outputFields.length) {
        throw new Error('This form does not have configured category fields for the Excel export.');
    }

    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'RegX';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Custom Results', {
        views: [{ state: 'frozen', ySplit: 1 }],
    });
    const excelKeyByFieldId = new Map(outputFields.map((field, index) => [
        categoryFieldId(field),
        `category_${index}`,
    ]));
    worksheet.columns = [
        ...outputFields.map((field, index) => ({
            header: field.label,
            key: `category_${index}`,
            width: Math.min(Math.max(field.label.length + 4, 14), 30),
        })),
        { header: 'Place', key: 'place', width: 12 },
        { header: 'Player', key: 'player', width: 32 },
        { header: 'Registration', key: 'registration', width: 24 },
        ...extraFields.map((field, index) => ({
            header: field.label,
            key: `extra_${index}`,
            width: Math.min(Math.max(field.label.length + 4, 14), 30),
        })),
    ];

    categories.forEach(({ category, podium }) => {
        const values = matchCategoryFields(category, groups);
        const categoryRow = {};
        values.forEach(({ field, value }) => {
            categoryRow[excelKeyByFieldId.get(categoryFieldId(field))] = value;
        });

        podium.forEach((row) => {
            worksheet.addRow({
                ...categoryRow,
                place: row.place,
                player: row.name,
                registration: row.registration || '',
                ...Object.fromEntries(extraFields.map((field, index) => [
                    `extra_${index}`,
                    row.extraFields?.[field.id] ?? '',
                ])),
            });
        });
    });

    const header = worksheet.getRow(1);
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEC4D2D' } };
    worksheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: worksheet.rowCount, column: worksheet.columnCount },
    };

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const filename = String(formName || 'results').trim().toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'results';

    link.href = url;
    link.download = `${filename}-custom-results.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export default downloadFixtureResultsExcel;
