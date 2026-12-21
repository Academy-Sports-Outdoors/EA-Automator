# Authoring an Expert Advice Google Doc

Put the metadata block before the Heading 1. The importer reads these labels from the document. The GitHub Action does not ask for them again.

```text
Note: This article is an update to the current version:
https://www.academy.com/expert-advice/basketball/how-to-choose-a-basketball-hoop

URL: /expert-advice/basketball/how-to-choose-a-basketball-hoop
Asset Folder: https://app.contentstack.com/#!/stack/blt964243cdd7810dea/assets/FOLDER_UID/browse
Article Type: Buying Guide
Category: Basketball
Author: Academy Staff
Author URL: https://www.academy.com/expert-advice/board-of-experts
Keywords: basketball, hoop
Page Name: How to Choose a Basketball Hoop | Academy
Minute Reads: 8

Related Articles
* https://www.academy.com/expert-advice/basketball-equipment-list
* https://www.academy.com/expert-advice/basketball/how-to-choose-the-best-basketball-shoes

Meta Data
Title Tag: How to Choose a Basketball Hoop | Academy Sports + Outdoors
Meta Description: Find the perfect basketball hoop for your family.
```

`Note: This article is an update to the current version:` followed by the live URL is enough for `URL:`. Use a `URL:` line for a new article. Repeat `Category:` once per category. The first category is primary.

`Article Type` must be one of: Buying Guide, How To, Checklist, Explore, Video, Outdoors. `Category` must match an Expert Advice category title. `Asset Folder` is the Contentstack folder UID, or the folder URL, where design has already uploaded the images, GIFs, and videos.

The Heading 1 is the article title. It becomes the Contentstack entry title and is not repeated in the body.

Use Heading 2 and Heading 3 for sections. A Heading 2 named `Key Takeaways` becomes the blue takeaway box. Write each takeaway as a bullet. Prefer `Question? Answer` on one line.

To add an in-page jumplink from a takeaway (or any body text) to a section:

1. Keep a real Heading 2 or Heading 3 at the destination.
2. Select the source text (usually the takeaway question).
3. Insert → Link → Headings, and choose that destination heading.

The importer turns that Docs heading link into `#section-slug` HTML. It does not guess jumplinks from similar wording. Google Docs bookmarks are not used: the Docs API does not expose bookmark positions, so heading links are the explicit supported path.

`Frequently Asked Questions` is a Heading 2. Each answer can be its own paragraph shaped like `Question? Answer`.

A paragraph that starts with `Expert Tip:` becomes the light-blue tip box, with "Expert Tip:" as its heading and the rest of the paragraph as the tip. Keep the tip text on the same line as the label. The label can be bold or plain.

Comparison tables follow the Academy striped table pattern (main title bar, then column labels, then data). A blank first row is ignored.

- Main heading (optional): put the title in the first row with only one non-empty cell. Merge that row across the columns in Docs, or leave the other cells blank. It becomes the blue full-width title bar (for example, `Rimfire vs Centerfire: Key Differences`).
- Column headings (optional): put one label in each column and make those cells **bold**. They become the light-blue column header row. Skip this row, or leave it unbolded, when the table has no column headings.
- Body rows are everything after those optional heading rows. A table may use a main heading, column headings, both, or neither.
- Bullets inside a body cell stay a bulleted list in that cell.

For a grid of side-by-side lists, such as pros and cons, put a line containing only `[Columns]` directly above the table:

```text
Rimfire vs Centerfire: Pros and Cons        ← Heading 2, above the marker
[Columns]
┌──────────────────────────────┬──────────────────────────────┐
│ Rimfire Pros                 │ Rimfire Cons                 │  ← bold first line
│ • Less recoil and noise.     │ • Cannot be reloaded.        │  ← bullets
├──────────────────────────────┼──────────────────────────────┤
│ Centerfire Pros              │ Centerfire Cons              │
│ • Can be reloaded.           │ • Cost per round is higher.  │
└──────────────────────────────┴──────────────────────────────┘
```

- Each cell becomes one block of the grid, laid out the way the cells are in the Doc.
- The first line of a cell becomes its subheading when it is **bold** or styled as a heading. The rest of the cell (bullets, numbered lists, paragraphs) follows under it.
- Put the section title above the marker as a normal Heading 2, not inside the table.
- The marker must be the line immediately above the table. A `[Columns]` line followed by anything else stops the run. Without the marker, every table is a striped comparison table, even if its cells contain bullets.

Bullets become a list, and a numbered list stays numbered. Bold, italic, and http(s) links are kept.

Images are not uploaded by this importer. Mark each one in reading order:

```text
[Graphic: A family playing in the driveway.]
[Graphic: A hoop at sunset Hoop_image_2-desktop.png]
```

A `[Graphic: ...]` note or an inline image is slot 1, then slot 2, and so on. Slot N uses the folder files whose names contain `image_N` or `image-N`, with `-desktop` and `-mobile` chosen for the two breakpoints. A filename written in the graphic note wins when that file is in the folder. When the named file is `X.jpg` and the folder also has `X-m.jpg` or `X-mobile.jpg`, that file is used on mobile. One file is used for both breakpoints when the other size is absent. A video file is rendered as video. A file whose name contains `thumbnail` becomes the card image and is not placed in the body.

Share the Doc with the Google service account before running the Action.
