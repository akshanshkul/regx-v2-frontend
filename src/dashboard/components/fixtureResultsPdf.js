const PLACE = { 1: '1st', 2: '2nd', 3: '3rd' };

const ordinal = (place) => {
    if (PLACE[place]) return PLACE[place];
    const remainder = place % 100;
    const suffix = remainder >= 11 && remainder <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[place % 10] ?? 'th');
    return `${place}${suffix}`;
};

/** Builds a single PDF from selected player rows grouped by category. */
const downloadPodiumsPdf = async (formName, categories, description = '1st, 2nd and 3rd', extraFields = []) => {
    const { jsPDF } = await import('jspdf');
    const autoTable = (await import('jspdf-autotable')).default;

    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const margin = 14;

    doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(17, 24, 39);
    doc.text(String(formName || 'Results'), margin, margin);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(107, 114, 128);
    doc.text(`Results  ·  ${description}  ·  ${categories.length} categor${categories.length === 1 ? 'y' : 'ies'}`, margin, margin + 6);

    const body = [];

    categories.forEach(({ category, podium }) => {
        podium.forEach((row, index) => {
            body.push([
                ...(index === 0 ? [{ content: category, rowSpan: podium.length, styles: { fontStyle: 'bold', valign: 'middle' } }] : []),
                ordinal(row.place),
                row.name,
                row.registration,
                ...extraFields.map((field) => row.extraFields?.[field.id] ?? ''),
            ]);
        });
    });

    autoTable(doc, {
        startY: margin + 12,
        margin: { left: margin, right: margin },
        head: [['Category', 'Place', 'Player', 'Registration', ...extraFields.map((field) => field.label)]],
        body,
        styles: { fontSize: extraFields.length > 0 ? 8 : 9.5, cellPadding: 2.2 },
        headStyles: { fillColor: [236, 77, 45] },
        columnStyles: { 0: { cellWidth: 60 }, 1: { cellWidth: 16 } },
        horizontalPageBreak: extraFields.length > 0,
        horizontalPageBreakRepeat: [0, 1, 2, 3],
        didParseCell: (data) => {
            if (data.section !== 'body' || data.column.index === 0) return;
            const ordinalValue = data.row.raw.find((value) => value === '1st' || value === '2nd' || value === '3rd');
            const place = { '1st': 0, '2nd': 1, '3rd': 2 }[ordinalValue];
            if (place !== undefined) data.cell.styles.fillColor = [[255, 247, 205], [243, 244, 246], [254, 235, 220]][place];
        },
    });

    doc.save(`${String(formName || 'results').replace(/[^\w.-]+/g, '_')}-results.pdf`);
};

export default downloadPodiumsPdf;
