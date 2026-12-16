export const duplicateOptionValueIndexes = (options = []) => {
    const firstIndexByValue = new Map();
    const duplicates = new Set();

    options.forEach((option, index) => {
        const value = String(option?.value ?? '').trim().toLowerCase();
        if (value === '') return;

        if (firstIndexByValue.has(value)) {
            duplicates.add(firstIndexByValue.get(value));
            duplicates.add(index);
        } else {
            firstIndexByValue.set(value, index);
        }
    });

    return duplicates;
};

export const optionValueHasWhitespace = (value) => /\s/u.test(String(value ?? ''));

export const fieldsWithInvalidOptionValues = (fields = []) => fields
    .filter((field) => (
        field.optionsSource !== 'dataset'
        && (
            duplicateOptionValueIndexes(field.options).size > 0
            || (field.options || []).some((option) => optionValueHasWhitespace(option?.value))
        )
    ))
    .map((field) => field.label || field.key);
