import React from 'react';
import { Copy, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';

/** A link with Copy and Open beside it. */
const LinkRow = ({ label, url }) => {
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(url);
            toast.success(`${label} link copied`);
        } catch {
            toast.error('Could not copy — select the link and copy it');
        }
    };

    return (
        <div className="flex items-center gap-2">
            <input
                readOnly
                value={url}
                onFocus={(e) => e.target.select()}
                aria-label={`${label} link`}
                className="flex-1 min-w-0 border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-600 bg-gray-50"
            />
            <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:border-regx-orange hover:text-regx-orange shrink-0">
                <Copy className="w-4 h-4" /> Copy
            </button>
            <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-800 shrink-0">
                <ExternalLink className="w-4 h-4" /> Open
            </a>
        </div>
    );
};

export default LinkRow;
