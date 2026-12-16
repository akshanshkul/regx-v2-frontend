import assert from 'node:assert/strict';
import test from 'node:test';
import {
    duplicateOptionValueIndexes,
    fieldsWithInvalidOptionValues,
    optionValueHasWhitespace,
} from './optionValues.js';

test('finds values duplicated after trimming and ignoring case', () => {
    assert.deepEqual(
        [...duplicateOptionValueIndexes([
            { value: '55' },
            { value: ' 55 ' },
            { value: '85+' },
            { value: '85_plus' },
            { value: 'Senior' },
            { value: 'SENIOR' },
        ])],
        [0, 1, 4, 5]
    );
});

test('detects whitespace in option values', () => {
    assert.equal(optionValueHasWhitespace('85 plus'), true);
    assert.equal(optionValueHasWhitespace('85_plus'), false);
    assert.equal(optionValueHasWhitespace(''), false);
});

test('ignores empty draft values and checks uniqueness independently per field', () => {
    assert.deepEqual(fieldsWithInvalidOptionValues([
        { key: 'age', label: 'Age', options: [{ value: '55' }, { value: '' }] },
        { key: 'weight', label: 'Weight', options: [{ value: '55' }, { value: '65' }] },
    ]), []);
});

test('does not validate editor options for dataset-backed fields', () => {
    assert.deepEqual(fieldsWithInvalidOptionValues([
        {
            key: 'eventType',
            label: 'Event type',
            optionsSource: 'dataset',
            options: [{ value: 'one' }, { value: ' ONE ' }],
        },
    ]), []);
});

test('reports only fields that contain duplicate values', () => {
    assert.deepEqual(fieldsWithInvalidOptionValues([
        { key: 'age', label: 'Age', options: [{ value: '55' }, { value: '55' }] },
        { key: 'weight', label: 'Weight', options: [{ value: '55' }, { value: '65' }] },
    ]), ['Age']);
});

test('reports fields with spaces or other whitespace in option values', () => {
    assert.deepEqual(fieldsWithInvalidOptionValues([
        { key: 'age', label: 'Age', options: [{ value: '85 plus' }] },
        { key: 'weight', label: 'Weight', options: [{ value: '85_plus' }] },
    ]), ['Age']);
});
