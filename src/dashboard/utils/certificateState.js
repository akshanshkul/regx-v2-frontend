/** Where a collection has got to, in words that say what to do next. */
export const collectionState = (collection) => {
    if (collection.status === 'archived') return { label: 'Archived', tone: 'quiet' };
    if (!collection.hasTemplate) return { label: 'Needs artwork', tone: 'todo' };
    if (!collection.isSetUp) return { label: 'Needs fields placed', tone: 'todo' };
    if (collection.status === 'failed') return { label: 'Failed, generate again', tone: 'problem' };
    if (collection.canDownload) {
        return collection.canGenerate
            ? { label: 'Changed since last time', tone: 'todo' }
            : { label: 'Ready to download', tone: 'done' };
    }
    if (!collection.formId && collection.count === 0) return { label: 'Needs a sheet of people', tone: 'todo' };
    return { label: 'Ready to generate', tone: 'ready' };
};
