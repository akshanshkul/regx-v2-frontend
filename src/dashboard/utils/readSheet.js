/** A spreadsheet cell as plain text (ExcelJS gives rich values for some cells). */
const cellText = (value) => {
    if (value === null || value === undefined) return '';
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === 'object') return String(value.text ?? value.result ?? value.richText?.map((r) => r.text).join('') ?? '').trim();
    return String(value).trim();
};

/** CSV text as rows of cells. A quoted cell may hold commas, quotes and line breaks. */
export const parseCsv = (text) => {
    const rows = [];
    let row = [];
    let cell = '';
    let quoted = false;

    const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

    for (let i = 0; i < source.length; i += 1) {
        const ch = source[i];

        if (quoted) {
            if (ch !== '"') cell += ch;
            else if (source[i + 1] === '"') { cell += '"'; i += 1; }
            else quoted = false;
        } else if (ch === '"') {
            quoted = true;
        } else if (ch === ',') {
            row.push(cell);
            cell = '';
        } else if (ch === '\n') {
            rows.push([...row, cell]);
            row = [];
            cell = '';
        } else {
            cell += ch;
        }
    }

    if (cell !== '' || row.length > 0) rows.push([...row, cell]);

    return rows.map((cells) => cells.map((value) => value.trim()));
};

/**
 * A .csv or .xlsx file: its first row as headers, then every row that is not
 * empty. Each row has one cell per header. Throws on a file it cannot read.
 */
export const readSheet = async (file) => {
    let all = [];

    if (file.name.toLowerCase().endsWith('.csv')) {
        all = parseCsv(await file.text());
    } else {
        const ExcelJS = (await import('exceljs')).default;
        const book = new ExcelJS.Workbook();
        await book.xlsx.load(await file.arrayBuffer());
        book.worksheets[0]?.eachRow({ includeEmpty: false }, (row) => {
            all.push(Array.from(row.values.slice(1), cellText));
        });
    }

    const filled = all.filter((cells) => cells.some((cell) => cell !== ''));
    const [headers = [], ...rows] = filled;

    return { headers, rows: rows.map((cells) => headers.map((_, index) => cells[index] ?? '')) };
};
