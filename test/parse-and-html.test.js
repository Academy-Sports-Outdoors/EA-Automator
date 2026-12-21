import test from 'node:test';
import assert from 'node:assert/strict';
import { docIdFromInput } from '../scripts/lib/google-docs.js';
import { renderArticle } from '../scripts/lib/html-article.js';
import { ArticleDocError, classifyTableRows, parseArticleDoc } from '../scripts/lib/parse-article-doc.js';
import { articleDoc, paragraph, run, sampleDoc, table } from './helpers/doc.js';

test('reads a Doc ID from a raw ID or a Doc URL', () => {
  assert.equal(docIdFromInput('1XvosdQYBHwwROZh-JkX9PoQSk7FVIYtlHbFmhQXitAw'), '1XvosdQYBHwwROZh-JkX9PoQSk7FVIYtlHbFmhQXitAw');
  assert.equal(docIdFromInput('https://docs.google.com/document/d/1XvosdQYBHwwROZh-JkX9PoQSk7FVIYtlHbFmhQXitAw/edit?tab=t.0'), '1XvosdQYBHwwROZh-JkX9PoQSk7FVIYtlHbFmhQXitAw');
  assert.throws(() => docIdFromInput('https://example.com/document/d/abc'), /docs\.google\.com/);
});

test('parses the sample metadata block, body, and image slots', () => {
  const parsed = parseArticleDoc(sampleDoc());
  assert.equal(parsed.url, '/expert-advice/basketball/how-to-choose-a-basketball-hoop');
  assert.equal(parsed.assetFolderUid, 'blta5172dec2dcd9599');
  assert.equal(parsed.articleType, 'Buying Guide');
  assert.deepEqual(parsed.categories, ['Basketball']);
  assert.equal(parsed.titleTag, 'How to Choose a Basketball Hoop | Academy Sports + Outdoors');
  assert.equal(parsed.title, 'How to Choose a Basketball Hoop');
  assert.deepEqual(parsed.keywords, ['basketball', 'hoop']);
  assert.deepEqual(parsed.related, [
    '/expert-advice/basketball-equipment-list',
    '/expert-advice/basketball/how-to-choose-the-best-basketball-shoes'
  ]);
  assert.equal(parsed.minuteReads >= 1, true);
  const images = parsed.blocks.filter(block => block.type === 'image');
  assert.deepEqual(images.map(image => image.filename), [null, 'Hoop_image_2-desktop.png']);
  assert.equal(images[1].alt, 'A hoop at sunset');
  assert.equal(parsed.blocks.some(block => block.type === 'table'), true);
  assert.equal(parsed.blocks.some(block => block.type === 'list' && block.ordered), true);
});

test('names every missing metadata label and accepts an explicit minute count', () => {
  const doc = articleDoc({
    blocks: [
      paragraph('Article Type: Not A Type'),
      paragraph('Title Tag: Title'),
      paragraph('A title', { style: 'HEADING_1' }),
      paragraph('Body copy.')
    ]
  });
  assert.throws(() => parseArticleDoc(doc), error => {
    assert.ok(error instanceof ArticleDocError);
    assert.deepEqual(error.missing, ['URL', 'Asset Folder', 'Category', 'Meta Description']);
    return true;
  });
  const typed = articleDoc({
    blocks: [
      paragraph('URL: /expert-advice/holiday/turkey'),
      paragraph('Asset Folder: blta5172dec2dcd9599'),
      paragraph('Article Type: How To'),
      paragraph('Category: Holiday'),
      paragraph('Category: Outdoors'),
      paragraph('Title Tag: Turkey'),
      paragraph('Meta Description: Check the thigh.'),
      paragraph('Minute Reads: 6'),
      paragraph('Where to Test Turkey Temperature', { style: 'HEADING_1' }),
      paragraph('Use a thermometer.')
    ]
  });
  const parsed = parseArticleDoc(typed);
  assert.equal(parsed.articleType, 'How To');
  assert.deepEqual(parsed.categories, ['Holiday', 'Outdoors']);
  assert.equal(parsed.minuteReads, 6);
  assert.throws(() => parseArticleDoc(articleDoc({
    blocks: [
      paragraph('URL: /expert-advice/holiday/turkey'),
      paragraph('Asset Folder: blta5172dec2dcd9599'),
      paragraph('Article Type: Recipe'),
      paragraph('Category: Holiday'),
      paragraph('Title Tag: Turkey'),
      paragraph('Meta Description: Check the thigh.'),
      paragraph('Turkey', { style: 'HEADING_1' }),
      paragraph('Body.')
    ]
  })), /Article Type must be one of/);
});

test('renders BBCOR article HTML with takeaways, assets, tables, and escaped text', () => {
  const parsed = parseArticleDoc(sampleDoc());
  const { html, unresolved } = renderArticle({
    title: parsed.title,
    url: parsed.url,
    blocks: parsed.blocks,
    related: [{ href: 'https://www.academy.com/expert-advice/basketball-equipment-list', title: 'Basketball Equipment List' }],
    resolutions: {
      1: {
        missing: false,
        kind: 'image',
        desktopUrl: 'https://images.example/desktop.png',
        mobileUrl: 'https://images.example/mobile.png'
      },
      2: { missing: true }
    }
  });
  assert.match(html, /class="corners"/);
  assert.match(html, /<a href="#tempered-glass"><strong>Which is better, tempered glass\?<\/strong><\/a>/);
  assert.match(html, /id="tempered-glass"/);
  const withoutLink = renderArticle({
    title: parsed.title,
    url: parsed.url,
    blocks: parsed.blocks.map(block => {
      if (block.type !== 'list') return block;
      return {
        ...block,
        items: block.items.map(item => item.map(run => {
          const { headingId, bookmarkId, ...rest } = run;
          return rest;
        }))
      };
    }),
    related: [],
    resolutions: {}
  }).html;
  assert.doesNotMatch(withoutLink, /href="#tempered-glass"/);
  assert.match(html, /srcset="https:\/\/images\.example\/desktop\.png" media="\(min-width: 768px\)"/);
  assert.match(html, /Unresolved asset 2:/);
  assert.match(html, /class="table-font color-dark-blue striped"/);
  assert.match(html, /bg-light-blue poppins-bold fz-16-24 bordered[^>]*>Feature/);
  assert.match(html, /bg-light-blue poppins-bold fz-16-24 bordered[^>]*>Tempered Glass/);
  assert.match(html, /color-blue text-center" colspan="3"><span class="text-white">Backboard Materials: Key Differences<\/span>/);
  assert.match(html, /bg-light-blue poppins-bold fz-16-24 bordered[^>]*>Feature/);
  assert.match(html, /<td><div><p>Durability<\/p><\/div><\/td>/);
  assert.match(html, /<td><div><p>Feel<\/p><\/div><\/td>/);
  assert.match(html, /<strong>the right hoop<\/strong>/);
  assert.match(html, /href="https:\/\/www\.academy\.com\/c\/sports\/basketball"/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /<h3 class="color-dark-blue">How much space do I need\?<\/h3>/);
  assert.match(html, /A two-car driveway is enough\./);
  assert.match(html, /Basketball Equipment List/);
  assert.match(html, /<ol><li>Check the base\.<\/li><\/ol>/);
  assert.equal(unresolved.length, 1);
  assert.equal(parsed.blocks.filter(block => block.type === 'heading' && block.text === 'How to Choose a Basketball Hoop').length, 0);
});

test('classifies optional main and column table headings', () => {
  const both = classifyTableRows([
    [[{ text: 'Rimfire vs Centerfire: Key Differences' }], [], []],
    [[{ text: 'Category', bold: true }], [{ text: 'Rimfire', bold: true }], [{ text: 'Centerfire', bold: true }]],
    [[{ text: 'Recoil' }], [{ text: 'Low' }], [{ text: 'Higher' }]]
  ]);
  assert.equal(both.mainHeading[0].text, 'Rimfire vs Centerfire: Key Differences');
  assert.equal(both.columnHeaders[0][0].text, 'Category');
  assert.equal(both.rows.length, 1);

  const columnsOnly = classifyTableRows([
    [[{ text: 'Feature', bold: true }], [{ text: 'Glass', bold: true }], [{ text: 'Acrylic', bold: true }]],
    [[{ text: 'Rebound' }], [{ text: 'Best' }], [{ text: 'Good' }]]
  ]);
  assert.equal(columnsOnly.mainHeading, null);
  assert.equal(columnsOnly.columnHeaders[1][0].text, 'Glass');
  assert.equal(columnsOnly.rows.length, 1);

  const mainOnly = classifyTableRows([
    [[{ text: 'Pros and Cons' }], [], []],
    [[{ text: 'Rimfire Pros' }], [{ text: 'Rimfire Cons' }]]
  ]);
  assert.equal(mainOnly.mainHeading[0].text, 'Pros and Cons');
  assert.equal(mainOnly.columnHeaders, null);
  assert.equal(mainOnly.rows.length, 1);

  const neither = classifyTableRows([
    [[{ text: 'Left' }], [{ text: 'Right' }]]
  ]);
  assert.equal(neither.mainHeading, null);
  assert.equal(neither.columnHeaders, null);
  assert.equal(neither.rows[0][0][0].text, 'Left');
});

test('renders Academy table markup for each heading combination', () => {
  const doc = articleDoc({
    blocks: [
      paragraph('URL: /expert-advice/rimfire-vs-centerfire-ammo'),
      paragraph('Asset Folder: blta5172dec2dcd9599'),
      paragraph('Article Type: Explore'),
      paragraph('Category: Shooting'),
      paragraph('Title Tag: Rimfire vs Centerfire'),
      paragraph('Meta Description: Compare rimfire and centerfire ammo.'),
      paragraph('Rimfire vs Centerfire Ammo', { style: 'HEADING_1' }),
      table([
        ['Rimfire vs Centerfire: Key Differences', '', ''],
        [run('Category', { bold: true }), run('Rimfire', { bold: true }), run('Centerfire', { bold: true })],
        ['Recoil', 'Low', 'Higher']
      ]),
      table([
        [run('Feature', { bold: true }), run('Rimfire', { bold: true })],
        ['Cost', 'Lower']
      ]),
      table([
        ['Comparison Title', '', ''],
        ['Left value', 'Right value', 'Notes']
      ])
    ]
  });
  const parsed = parseArticleDoc(doc);
  const { html } = renderArticle({ title: parsed.title, url: parsed.url, blocks: parsed.blocks, related: [], resolutions: {} });
  assert.match(html, /colspan="3"><span class="text-white">Rimfire vs Centerfire: Key Differences<\/span>/);
  assert.match(html, /bg-light-blue poppins-bold[^>]*>Category/);
  assert.equal((html.match(/table-font color-dark-blue striped/g) || []).length, 3);
  assert.match(html, /bg-light-blue poppins-bold[^>]*>Feature/);
  assert.match(html, /colspan="3"><span class="text-white">Comparison Title<\/span>/);
  assert.doesNotMatch(html, /Comparison Title[\s\S]*bg-light-blue poppins-bold[^>]*>Left value/);
  assert.match(html, /<td><div><p>Left value<\/p><\/div><\/td>/);
});

const META = [
  paragraph('URL: /expert-advice/rimfire-vs-centerfire-ammo'),
  paragraph('Asset Folder: blta5172dec2dcd9599'),
  paragraph('Article Type: Explore'),
  paragraph('Category: Shooting'),
  paragraph('Title Tag: Rimfire vs Centerfire'),
  paragraph('Meta Description: Compare rimfire and centerfire ammo.'),
  paragraph('Rimfire vs Centerfire Ammo', { style: 'HEADING_1' })
];
const BULLET = { listId: 'bullets', nestingLevel: 0 };
const LISTS = { bullets: { listProperties: { nestingLevels: [{ glyphType: 'BULLET' }] } } };
const prosCons = (heading, items, options = { bold: true }) => ({
  paragraphs: [paragraph(heading, options), ...items.map(item => paragraph(item, { bullet: BULLET }))]
});

test('renders a [Columns] table as the pros and cons grid with subheadings and lists', () => {
  const doc = articleDoc({
    lists: LISTS,
    blocks: [
      ...META,
      paragraph('Rimfire vs Centerfire: Pros and Cons', { style: 'HEADING_2' }),
      paragraph('[Columns]'),
      table([
        [prosCons('Rimfire Pros', ['Less recoil and noise.', 'Firearms & ammo are less expensive.']), prosCons('Rimfire Cons', ['Cannot be reloaded.'])],
        [prosCons('Centerfire Pros', ['Can be reloaded.'], { style: 'HEADING_3' }), prosCons('Centerfire Cons', ['Cost per round is higher.'])]
      ])
    ]
  });
  const parsed = parseArticleDoc(doc);
  const columns = parsed.blocks.find(block => block.type === 'columns');
  assert.equal(parsed.blocks.some(block => block.type === 'table'), false);
  assert.equal(columns.rows.length, 2);
  assert.equal(columns.rows[1][0].heading[0].text, 'Centerfire Pros');

  const { html } = renderArticle({ title: parsed.title, url: parsed.url, blocks: parsed.blocks, related: [], resolutions: {} });
  assert.match(html, /<table class="table-font color-dark-blue striped" style="border: 0px;">/);
  assert.equal((html.match(/<td class="align-top td-nb-nbg"/g) || []).length, 4);
  assert.match(html, /<div><h4 class="color-dark-blue">Rimfire Pros<\/h4><ul><li>Less recoil and noise\.<\/li><li>Firearms &amp; ammo are less expensive\.<\/li><\/ul><\/div>/);
  assert.match(html, /<h4 class="color-dark-blue">Centerfire Pros<\/h4><ul><li>Can be reloaded\.<\/li><\/ul>/);
  assert.doesNotMatch(html, /\[Columns\]/);
  assert.doesNotMatch(html, /swipe-icon/);
});

test('keeps an unmarked table with bullets as a striped table and renders its bullets as a list', () => {
  const doc = articleDoc({
    lists: LISTS,
    blocks: [
      ...META,
      table([
        [run('Feature', { bold: true }), run('Rimfire', { bold: true })],
        ['Best uses', { paragraphs: [paragraph('Plinking', { bullet: BULLET }), paragraph('Small game', { bullet: BULLET })] }],
        ['Cost', 'Lower']
      ])
    ]
  });
  const parsed = parseArticleDoc(doc);
  assert.equal(parsed.blocks.some(block => block.type === 'columns'), false);
  const { html } = renderArticle({ title: parsed.title, url: parsed.url, blocks: parsed.blocks, related: [], resolutions: {} });
  assert.match(html, /bg-light-blue poppins-bold[^>]*>Feature/);
  assert.match(html, /<td><div><ul><li>Plinking<\/li><li>Small game<\/li><\/ul><\/div><\/td>/);
  assert.match(html, /<td><div><p>Lower<\/p><\/div><\/td>/);
});

test('rejects a [Columns] marker that is not directly above a table', () => {
  const misplaced = articleDoc({ blocks: [...META, paragraph('[Columns]'), paragraph('Some text.')] });
  assert.throws(() => parseArticleDoc(misplaced), /\[Columns\] must be directly above a table/);
  const trailing = articleDoc({ blocks: [...META, paragraph('Intro.'), paragraph('[columns]')] });
  assert.throws(() => parseArticleDoc(trailing), /nothing follows it/);
});

test('renders a video slot with source types', () => {
  const { html } = renderArticle({
    title: 'Video',
    url: '/expert-advice/video-tip',
    blocks: [{ type: 'image', slot: 1, alt: 'Swing', filename: null }, { type: 'paragraph', inlines: [{ text: 'Watch the swing.' }] }],
    resolutions: {
      1: {
        missing: false,
        kind: 'video',
        desktopUrl: 'https://images.example/swing.mp4',
        mobileUrl: 'https://images.example/swing.mp4',
        desktopType: 'video/mp4',
        mobileType: 'video/mp4'
      }
    }
  });
  assert.match(html, /<video class="w100-hauto shadow-img br-8" controls playsinline preload="metadata">/);
  assert.match(html, /type="video\/mp4"/);
});

test('renders an "Expert Tip:" paragraph as the tip-box callout', () => {
  const doc = articleDoc({
    blocks: [
      ...META,
      paragraph('Reloading Considerations', { style: 'HEADING_3' }),
      paragraph([run('Expert Tip:', { bold: true }), run(' Consult the '), run('instruction manual', { italic: true }), run(' before reloading.')]),
      paragraph('An expert tip: lowercase mid-sentence text stays a paragraph.')
    ]
  });
  const parsed = parseArticleDoc(doc);
  const tip = parsed.blocks.find(block => block.type === 'tip');
  assert.equal(tip.inlines.map(run => run.text).join(''), 'Consult the instruction manual before reloading.');
  const { html } = renderArticle({ title: parsed.title, url: parsed.url, blocks: parsed.blocks, related: [], resolutions: {} });
  assert.match(html, /<div class="row mb-5"><div class="col-12"><div class="tip-box bg-light-blue thick-border-left"><h3 class="color-dark-blue text-left p-0">Expert Tip:<\/h3><p>Consult the <em>instruction manual<\/em> before reloading\.<\/p><\/div><\/div><\/div>/);
  assert.match(html, /<p>An expert tip: lowercase mid-sentence text stays a paragraph\.<\/p>/);
  assert.throws(() => parseArticleDoc(articleDoc({ blocks: [...META, paragraph('Expert Tip:')] })), /needs its tip text on the same line/);
});
