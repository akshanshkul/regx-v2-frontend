import React, { useState } from 'react';
import { invalidateFixtureDrawCache, useLazyFixtureDraw } from '../utils/fixtureDrawCache';

const LazyFixtureDraw = ({ formId, category, refreshKey, enabled = true, children }) => {
    const [categoryRefreshKey, setCategoryRefreshKey] = useState(0);
    const drawState = useLazyFixtureDraw(formId, category, `${refreshKey}:${categoryRefreshKey}`, enabled);
    const refreshNow = () => {
        invalidateFixtureDrawCache(formId, category);
        setCategoryRefreshKey((current) => current + 1);
    };

    return children({ ...drawState, refreshNow });
};

export default LazyFixtureDraw;
