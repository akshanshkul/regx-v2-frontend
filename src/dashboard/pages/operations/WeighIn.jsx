import React from 'react';

import DeskFormPicker from '../../components/DeskFormPicker';
import WeighInDesk, { PAGE } from '../../components/WeighInDesk';

/**
 * Weigh-in: pick a sport form, then weigh the people registered on it.
 *
 * A sport form is one whose event is a sport; forms with no event, or for a
 * conference or an audition, have nothing to weigh and are not listed.
 */
const WeighIn = () => (
    <DeskFormPicker
        page={PAGE}
        hint="Choose a sport form to weigh its players."
        empty="No sport forms yet. Forms appear here when their event has the “Sports” event type."
        accepts={(form) => form.is_sport}
    >
        {(form) => <WeighInDesk key={form.id} form={form} />}
    </DeskFormPicker>
);

export default WeighIn;
