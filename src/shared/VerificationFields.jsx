import React from 'react';
import FieldRenderer from './forms/FieldRenderer';

/**
 * The form's own questions that are asked before the form opens, drawn exactly as the form
 * draws them. Values are kept by the name the organiser's API knows them by.
 */
const VerificationFields = ({ fields = [], schema, values, onChange }) => (
    fields.map((extra, index) => {
        const own = extra.field && schema?.fields?.find((field) => field.key === extra.field);

        return (
            <FieldRenderer
                key={index}
                field={{
                    ...(own || { label: extra.label || extra.name, type: extra.type || 'text' }),
                    key: `verify_${extra.name || index}`,
                }}
                value={values[extra.name]}
                onChange={(_, value) => onChange({ ...values, [extra.name]: value })}
                required
            />
        );
    })
);

export default VerificationFields;
