export const logoHeights = [40, 60, 80, 100, 120, 160, 200,400,600,800,1200,1600];
export const scrollSpeeds = [0.25, 0.5, 1, 1.5, 2, 3];

export function hallMedia(type, sources) {
    if (!['sponsors', 'youtube', 'video'].includes(type) || !sources.length ||
        sources.length > (type === 'sponsors' ? 6 : 1)) return null;
    try {
        const urls = sources.map(source => new URL(source));
        if (urls.some(url => url.protocol !== 'https:' || url.username || url.password)) return null;
        if (type !== 'youtube') return { type, sources: urls.map(url => url.href) };

        const [url] = urls;
        const host = url.hostname.replace(/^(www|m)\./, '');
        const [, route, video] = url.pathname.split('/');
        if (!['youtube.com', 'youtube-nocookie.com', 'youtu.be'].includes(host)) return null;
        const id = host === 'youtu.be' ? route : route === 'watch' ? url.searchParams.get('v')
            : ['embed', 'shorts', 'live'].includes(route) ? video : '';
        if (!/^[\w-]{11}$/.test(id)) return null;
        return { type, sources: [`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&playsinline=1`] };
    } catch {
        return null;
    }
}
