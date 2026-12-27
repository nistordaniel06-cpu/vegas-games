// r37.27 pictures for What's new (Canva art): the gallery of the admin editor and of the built-in entries
const N = p => '/assets/news/' + p + '.webp', U = p => '/assets/ui/' + p + '.webp';
export const NEWS_PICS = { ...Object.fromEntries(['megaphone', 'gift', 'slot', 'roulette', 'chest', 'crown', 'rocket', 'calendar', 'wallet', 'lock', 'phone', 'chat', 'camera', 'search', 'mask', 'tools'].map(k => [k, N(k)])), ...Object.fromEntries(['cards', 'dice', 'chips', 'coins', 'trophy', 'bell', 'wheel', 'clover', 'diamond', 'shield', 'live'].map(k => [k, U(k)])) };
/** an own picture (put from the phone) or one from the gallery */
export const newsPic = (p, base = '') => /^up:[a-f0-9]{16}$/.test(p) ? `${base}/api/cover?g=${encodeURIComponent('n:' + p.slice(3))}&v=1` : base + (NEWS_PICS[p] || NEWS_PICS.megaphone);
export const NEWS_LINKS = ['#/', '#/slots', '#/casino', '#/table/live', '#/table/poker', '#/instant/kenolive', '#/jackpots', '#/promotions', '#/tournaments', '#/daily', '#/missions', '#/wheel', '#/vip', '#/wallet', '#/account/security', '#/account/details', '#/account/history', '#/account/bonuses', '#/news'];
