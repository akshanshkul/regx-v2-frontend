import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, readSheet } from './readSheet.js';

test('a quoted CSV cell keeps its commas, quotes and line breaks', () => {
    assert.deepEqual(
        parseCsv('\uFEFFName,Club\r\n"Test, Player","North ""A""\nBranch"\r\nSecond,\r\n'),
        [['Name', 'Club'], ['Test, Player', 'North "A"\nBranch'], ['Second', '']]
    );
});

test('every row gets one cell per header, and empty rows are left out', async () => {
    const file = new File(['Name,Club,Place\nOne,A\n,,\nTwo,B,1st'], 'people.CSV');

    assert.deepEqual(await readSheet(file), {
        headers: ['Name', 'Club', 'Place'],
        rows: [['One', 'A', ''], ['Two', 'B', '1st']],
    });
});
