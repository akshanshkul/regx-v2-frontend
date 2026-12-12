import assert from 'node:assert/strict';
import test from 'node:test';
import {
    answersFromImportRow,
    buildImportTargets,
    findDuplicateGroups,
    guessImportMapping,
    mergeImportAnswers,
} from './importRegistrationsUtils.js';

const schema = (maxEntries) => ({
    fields: [
        { key: 'name', label: 'Name', type: 'text' },
        { key: 'email', label: 'Email', type: 'email' },
        { key: 'mobile', label: 'Mobile Number', type: 'phone' },
        { key: 'reg_no', label: 'Registration No', type: 'text', config: { unique: true } },
        {
            key: 'categories',
            label: 'Categories entered',
            type: 'category_entries',
            config: {
                maxEntries,
                columns: [
                    { key: 'age', label: 'Age Category', type: 'select', optionsFrom: 'ageOptions' },
                    { key: 'hand', label: 'Hand', type: 'select', optionsFrom: 'handOptions' },
                ],
            },
        },
        { key: 'ageOptions', type: 'select', options: [
            { label: 'Senior', value: 'senior' },
            { label: 'Junior', value: 'junior' },
            { label: 'Master', value: 'master' },
        ] },
        { key: 'handOptions', type: 'select', options: [
            { label: 'Left', value: 'left' },
            { label: 'Right', value: 'right' },
        ] },
    ],
});

test('builds numbered category columns and assembles multiple entries from one athlete row', () => {
    const targets = buildImportTargets(schema(3));
    const headers = targets.map((target) => target.label);
    const mapping = guessImportMapping(headers, targets);
    const row = headers.map((header) => {
        if (header === 'Name') return 'Arjun Demo';
        if (header === 'Categories entered · Age Category') return 'Senior';
        if (header === 'Categories entered · Hand') return 'Left';
        if (header === 'Categories entered (2) · Age Category') return 'Senior';
        if (header === 'Categories entered (2) · Hand') return 'Right';
        return '';
    });

    assert.deepEqual(answersFromImportRow(row, mapping, targets), {
        name: 'Arjun Demo',
        categories: [
            { age: 'senior', hand: 'left' },
            { age: 'senior', hand: 'right' },
        ],
    });
});

test('ignores blank category groups between populated groups', () => {
    const targets = buildImportTargets(schema(3));
    const headers = targets.map((target) => target.label);
    const mapping = guessImportMapping(headers, targets);
    const row = headers.map((header) => (
        header === 'Categories entered · Age Category' ? 'Senior'
            : header === 'Categories entered · Hand' ? 'Left'
                : header === 'Categories entered (3) · Age Category' ? 'Senior'
                    : header === 'Categories entered (3) · Hand' ? 'Left'
                        : ''
    ));

    assert.deepEqual(answersFromImportRow(row, mapping, targets).categories, [
        { age: 'senior', hand: 'left' },
        { age: 'senior', hand: 'left' },
    ]);
});

test('resolves category labels using their dependent gender and age options', () => {
    const formSchema = {
        fields: [
            {
                key: 'gender',
                label: 'Gender',
                type: 'gender',
                options: [
                    { label: 'Male', value: 'male' },
                    { label: 'Female', value: 'female' },
                ],
            },
            {
                key: 'age_category',
                label: 'Age Category',
                type: 'select',
                optionsSource: 'dependent',
                optionsParentKey: 'gender',
                options: [
                    { label: 'Senior Grand Master', value: 'senior_grand_master_m', parentValue: 'male' },
                    { label: 'Senior Grand Master', value: 'senior_grand_master_f', parentValue: 'female' },
                ],
            },
            {
                key: 'weight_category',
                label: 'Weight Category',
                type: 'select',
                optionsSource: 'dependent',
                optionsParentKey: 'age_category',
                options: [
                    { label: '70 kg', value: 'senior_grand_master_m_70', parentValue: 'senior_grand_master_m' },
                    { label: '70 kg', value: 'senior_grand_master_f_70', parentValue: 'senior_grand_master_f' },
                ],
            },
            {
                key: 'hand',
                label: 'Hand',
                type: 'select',
                options: [
                    { label: 'Left', value: 'left' },
                    { label: 'Right', value: 'right' },
                ],
            },
            {
                key: 'categories',
                label: 'Categories entered',
                type: 'category_entries',
                config: {
                    maxEntries: 1,
                    columns: [
                        { key: 'age_category', label: 'Age Category', optionsFrom: 'age_category', parentKeys: ['gender'] },
                        { key: 'weight_category', label: 'Weight Category', optionsFrom: 'weight_category', dependsOn: 'age_category' },
                        { key: 'hand', label: 'Hand', optionsFrom: 'hand' },
                    ],
                },
            },
        ],
    };
    const targets = buildImportTargets(formSchema);
    const mapping = Object.fromEntries(targets.map((target, index) => [target.key, index]));
    const row = targets.map((target) => {
        if (target.key === 'gender') return 'Female';
        if (target.grid && target.column === 'age_category') return 'Senior Grand Master';
        if (target.grid && target.column === 'weight_category') return '70 kg';
        if (target.grid && target.column === 'hand') return 'Left';
        return '';
    });

    assert.deepEqual(answersFromImportRow(row, mapping, targets), {
        gender: 'female',
        categories: [{
            age_category: 'senior_grand_master_f',
            weight_category: 'senior_grand_master_f_70',
            hand: 'left',
        }],
    });
});

test('keeps existing unnumbered category headers compatible with a single-entry form', () => {
    const targets = buildImportTargets(schema(1));
    const headers = ['Name', 'Age Category', 'Hand'];
    const mapping = guessImportMapping(headers, targets);

    assert.deepEqual(answersFromImportRow(['Arjun Demo', 'Senior', 'Left'], mapping, targets), {
        name: 'Arjun Demo',
        categories: [{ age: 'senior', hand: 'left' }],
    });
});

test('finds duplicate players by matching identity fields but ignores blank values', () => {
    const targets = buildImportTargets(schema(3));
    const answers = [
        { name: 'Alex Doe', email: 'alex@example.com', mobile: '555-0101', reg_no: 'REG-1' },
        { name: ' alex doe ', email: 'ALEX@example.com', mobile: '555-0199', reg_no: 'reg1' },
        { name: '', email: '', mobile: '', reg_no: '' },
    ];

    assert.deepEqual(findDuplicateGroups(answers, targets), [{
        indices: [0, 1],
        fields: ['Email', 'Name', 'Registration No'],
    }]);
});

test('merges category entries only when other player fields agree', () => {
    const formSchema = schema(3);
    const rows = [
        {
            name: 'Alex Doe',
            email: 'alex@example.com',
            mobile: '555-0101',
            reg_no: 'REG-1',
            ageOptions: 'junior',
            handOptions: 'left',
            categories: [{ age: 'junior', hand: 'left' }],
        },
        {
            name: ' alex doe ',
            email: 'ALEX@example.com',
            mobile: '555-0101',
            reg_no: 'reg1',
            ageOptions: 'master',
            handOptions: 'right',
            categories: [{ age: 'junior', hand: 'left' }, { age: 'master', hand: 'right' }],
        },
    ];

    assert.deepEqual(mergeImportAnswers(rows, formSchema), {
        answers: {
            name: 'Alex Doe',
            email: 'alex@example.com',
            mobile: '555-0101',
            reg_no: 'REG-1',
            ageOptions: 'junior',
            handOptions: 'left',
            categories: [
                { age: 'junior', hand: 'left' },
                { age: 'master', hand: 'right' },
            ],
        },
        conflicts: [],
    });

    const conflictingRows = rows.map((row, index) => (
        index === 1 ? { ...row, mobile: '555-0199' } : row
    ));
    assert.deepEqual(mergeImportAnswers(conflictingRows, formSchema).conflicts, ['Mobile Number']);
});

test('blocks a category merge that exceeds the form entry limit', () => {
    const result = mergeImportAnswers([
        { name: 'Alex Doe', categories: [{ age: 'junior', hand: 'left' }] },
        { name: 'Alex Doe', categories: [{ age: 'master', hand: 'right' }] },
    ], schema(1));

    assert.deepEqual(result.conflicts, ['Categories entered (maximum 1)']);
    assert.equal(result.answers.categories, undefined);
});
