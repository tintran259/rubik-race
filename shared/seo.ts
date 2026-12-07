// Page text for search engines and link previews, used by the server (per request)
// and by Vite in dev. index.html holds __PLACEHOLDERS__ that renderHtml fills in.

export const SEO = {
  siteName: 'Tile Rush',
  title: 'Tile Rush – Game trượt ô đối kháng 2 người online',
  description:
    'Trượt ô, khớp mẫu 3×3 nhanh hơn đối thủ. Game giải đố đối kháng realtime 2 người, chơi miễn phí ngay trên trình duyệt điện thoại, không cần cài đặt.',
  ogImageAlt: 'Tile Rush: bàn 5×5 ô màu và mẫu 3×3 cần xếp',
};

const ROOM_CODE = /^[A-Z0-9]{4}$/;

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Fill the page's placeholders. `siteUrl` is the origin the page is served from (no trailing slash).
 * An invite link (?room=CODE) gets its own preview title, so a shared link says which room it opens.
 */
export function renderHtml(template: string, opts: { siteUrl: string; room?: string | null }): string {
  const room = opts.room?.toUpperCase() ?? '';
  const invite = ROOM_CODE.test(room);
  const title = invite ? `Vào phòng ${room} chơi Tile Rush với mình!` : SEO.title;
  const description = invite
    ? `Mở link để vào phòng ${room}: trượt ô, khớp mẫu 3×3, ai xong nhanh hơn thì thắng. Chơi ngay trên điện thoại.`
    : SEO.description;
  const pageUrl = invite ? `${opts.siteUrl}/?room=${room}` : `${opts.siteUrl}/`;
  return template
    .replaceAll('__SITE_URL__', escapeHtml(opts.siteUrl))
    .replaceAll('__PAGE_URL__', escapeHtml(pageUrl))
    .replaceAll('__PAGE_TITLE__', escapeHtml(title))
    .replaceAll('__PAGE_DESC__', escapeHtml(description))
    .replaceAll('__OG_IMAGE_ALT__', escapeHtml(SEO.ogImageAlt));
}
