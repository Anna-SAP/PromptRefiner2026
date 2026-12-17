/**
 * Checks that every documentation link in shared/rules.ts still resolves: the
 * page loads and has a heading with the cited anchor and heading text. Talk
 * sources are not web pages with anchors; `npm run check:quotes` checks them
 * against the transcript instead.
 *
 *   npm run check:links
 *
 * It needs network access to platform.claude.com, aistudio.google.com,
 * docs.cloud.google.com and developers.openai.com, so it is not part of
 * `npm test`. Run it after editing rules.ts, and from time to time, because the
 * guides are revised.
 *
 * Anthropic's pages, the Google Cloud pages and OpenAI's pages carry the anchor
 * as the `id` of an HTML heading. OpenAI's anchors contain dots
 * (`gpt-6.3-astra-task-completion`). Google AI Studio answers a request
 * without a browser's Accept header with the page's Markdown source, where the
 * anchor follows the heading as `{#…}` (earlier as `{% id="…" %}`); the page in
 * a browser gives the heading that id.
 */
import { ALL_RULES, GUIDES, type GuideId, isTalkSource, sourceUrl } from '../shared/rules';

const pages = new Map<GuideId, string>();
let failures = 0;

for (const [guide, { title, url }] of Object.entries(GUIDES) as [GuideId, { title: string; url: string }][]) {
  const response = await fetch(url);
  if (!response.ok) {
    console.error(`FAIL  ${title}: HTTP ${response.status} at ${url}`);
    failures++;
    continue;
  }
  const html = await response.text();
  if (!html.includes(title)) {
    console.error(`FAIL  ${url} does not carry the title "${title}"`);
    failures++;
  }
  pages.set(guide, html);
}

for (const rule of ALL_RULES) {
  for (const source of rule.sources) {
    if (isTalkSource(source)) continue;
    const html = pages.get(source.guide);
    if (!html) continue;
    const anchor = source.anchor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hasAnchor =
      new RegExp(`<h[1-6][^>]*\\bid="${anchor}"`).test(html) ||
      new RegExp(`^#{1,6} .*\\{%[^%]*\\bid="${anchor}"[^%]*%\\}\\s*$`, 'm').test(html) ||
      new RegExp(`^#{1,6} .*\\{#${anchor}\\}\\s*$`, 'm').test(html);
    const hasHeading = html.includes(source.section) || html.includes(source.section.replace(/'/g, '’'));
    if (hasAnchor && hasHeading) {
      console.log(`ok    ${rule.id}  ${sourceUrl(source)}`);
    } else {
      console.error(
        `FAIL  ${rule.id}  ${sourceUrl(source)}${hasAnchor ? '' : '  (no heading with this anchor)'}${
          hasHeading ? '' : `  (heading text "${source.section}" not found)`
        }`,
      );
      failures++;
    }
  }
}

if (failures > 0) {
  console.error(`\n${failures} link(s) failed.`);
  process.exit(1);
}
console.log('\nAll rule sources resolve.');
