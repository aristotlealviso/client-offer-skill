---
name: client-offer
description: Turn what you know about a lead into a one-page tiered offer you can send as a link. Produces a needs summary from an audit or notes, two or three options with what each fixes, prices, hosting and monthly edits, guarantees, a dated bonus, a phone-friendly offer page plus a one-page PDF on a private link, and the message to send with it. Use for "make an offer for [name]", "offer page", "one-page offer", "pricing for [lead]", "what should I charge [name]", "tiers for [name]", "proposal for [name]", or when a lead asks what something costs. Not for building the site itself or for the paperwork after a yes.
argument-hint: "[lead name or folder]"
---

# /client-offer: from "what does it cost?" to a link you can send

A lead has asked for a price, or is about to. A number alone gets compared to the cheapest thing they can imagine. An offer shows what is wrong, what each option fixes, what it costs, and why saying yes is safe.

The worked example is [assets/example-offer.json](assets/example-offer.json), a made-up roofing company. Read [references/playbook.md](references/playbook.md) before choosing tiers, prices or guarantees. Read [config.example.md](config.example.md), or the user's own `config.md` beside it if one exists, for their standing choices.

**The user sends every message and makes every promise.** Prices, guarantees and deadlines are their money and their word, so they confirm them before anything is printed. You prepare, check, and hand over a link and a message to paste.

## Variables
input: $ARGUMENTS (the lead's name or folder, plus anything the user attaches). If `offer/offer.json` already exists for this lead, read it and continue from there instead of starting over.

## What you need before starting

- **Evidence about the lead.** In order of preference: a written audit of their site and public presence, notes from a call, or the user's own notes and screenshots. If nothing is written down, ask the user for what they know in a few lines and do a short public check of your own. Do not build an offer on guesses.
- **What the lead asked for, in their words** (the DM, the text, the email). The offer answers that question.
- **The user's standing choices** from `config.md`: who they are, how to reach them, what they can deliver, their usual payment terms.

Read it all in one go: the playbook, the example, the config, and each of the lead's files. The example shows every field `offer.json` can have, and the build script explains its own errors, so there is no need to read the scripts.

## Step 1. The needs summary (shown to the user, not printed as-is)

Write five to seven gaps. Each is one sentence of what is true and one of what it costs the lead. They come from the audit, and each traces to a confirmed line there. Typical shape: the audience and the proof exist; nothing connects them to an action.

Then mark each gap as **solvable by the user** or not. Only solvable gaps go into an option.

## Step 2. The options

Two or three, never four. Each is the one before it plus more, so the lead can see the ladder.

1. **The foundation.** The smallest thing that fixes the most painful gaps. One-time.
2. **The complete version.** The foundation plus what makes it trustworthy to the lead's own customers. One-time. Usually the recommended one.
3. **The ongoing partnership.** The complete version plus monthly work. This is the only option that touches gaps that need repetition (follow-up, reviews, new content).

For each option write: a plain name of two words or fewer, a one-line "who it's for", five to eight included items, and **"What it fixes"** in the lead's own problem words (the gaps from step 1, not features).

Every option includes **hosting for a year and a number of small edits a month** that rises by tier. Define an edit in the fine print so it cannot become a redesign.

Show the user the summary and the options in chat first, as a short list and a table. They usually have changes here.

## Step 3. Prices, guarantees, the bonus (the user confirms each)

Follow the playbook. In short:

- **Prices:** suggest one number per option with a range and a one-line reason, anchored to what the lead would otherwise do. Say they are judgment calls. Include what happens after year one, the payment split, and who buys the domain.
- **Guarantees:** offer only promises the user controls (satisfaction before launch, a delivery date). Give the risk of each. A guarantee of results depends on the lead's effort; mention it only with that warning, and add it only on an explicit yes.
- **Dated bonus:** a real date and a real extra. No invented scarcity.
- **Value without invention:** say what is already done, name the real deadline, add bonuses the user can deliver, give one honest comparison. No "$X value" tags.
- **A private fallback** for the call. It never goes on the page.

**Checkpoint.** Before printing, ask the user to confirm in one message: the prices, which guarantees, and the bonus date. This is the only planned stop.

## Step 4. Write `offer.json` and build

Copy [assets/example-offer.json](assets/example-offer.json) to `<lead folder>/offer/offer.json` and rewrite every field for this lead.

```bash
node scripts/build.mjs "<lead folder>/offer/offer.json"
```

Run it from this skill's folder (after `npm install`), or give the script's full path. It writes `offer.html` (the page), `<slug>-offer.pdf`, and check images. It shrinks the page evenly until it fits one Letter page, and stops with an error if the words are simply too many. When that happens, cut words; do not fight the layout. It also refuses em dashes and "$X value" claims.

**Look at the check images** before going on: `offer-pdf.png` (or `offer-desktop.png` when poppler is not installed) and `offer-phone-sheet.png`, the whole phone page in four columns. If body text came out under 8.5pt (`bodyTextPt` in the output), shorten the copy and rebuild.

### How the page is laid out (the script handles this; know it so the copy fits)
1. Kicker ("For <name> · <month year>"), headline, the sender's name and business.
2. One italic sentence that answers what they asked.
3. "What I saw from the outside": up to six one-line points, bold lead-in.
4. The options side by side; the recommended one has a gold border and "Where I'd start". On phones they stack in 1, 2, 3 order.
5. Up to three boxes: the guarantees in dark, the dated bonus in gold.
6. "How we start": payment, domain, comparison, the approval promise. Beside it, "Reach me".
7. Fine print: what the guarantees cover, what an edit is, no promise of numbers.

### Copy rules
- First person, written to the lead as "you". Plain words. No em dashes.
- **Soften what would embarrass them.** State the gap without the humiliating number ("fewer people are finding you than should", not the count).
- Only facts confirmed in the audit. Numbers nobody can verify stay out.
- No invented dollar values, no invented scarcity, no testimonials that are not public and the user's to share, no promised results.
- Contact details come from `config.md`. Do not copy them from the example.
- Nothing the lead asked to keep private, and nothing from the user's private dealings with them.

## Step 5. The private link

Leads open links inside a messaging app on a phone, where a Letter PDF is unreadable. So the link is the web page, with the PDF behind a link at the bottom.

The deploy script uses the Netlify CLI. Create an empty project with an unrevealing name once per lead, and record its id in the lead's notes:

```bash
netlify sites:create --name <word>-offer-<mmdd> --disable-linking
bash scripts/deploy.sh "<lead folder>/offer" <site-id> offer
```

It deploys a clean copy to a draft alias only, then prints the link and four checks: page 200, PDF 200, the noindex header, and the production URL. **Never `--prod`.** Any static host works if you prefer another; keep the noindex header and the unlisted address. Tell the user it was checked at phone size, not on a real phone, and that they should open it themselves before sending.

## Step 6. The message the user sends

Draft it for the channel the lead used:

1. A warm opening in the lead's own register.
2. "To answer your question about cost, I laid out the options here:" and the offer link.
3. One sentence on the guarantee and the bonus date.
4. "Take a look and tell me what you think."

Put any question for the lead before the closing line. Never send it yourself.

## Step 7. Record it

In the lead's notes file: the offer link, the terms agreed (prices, edits, guarantees, bonus date), the private fallback, and the redeploy command. Every guarantee has to be honored months later, so write each one down.

## When the lead is different

The method stays; the contents change. See the playbook's "Fitting it to the lead".

- **Nothing is built yet.** The opening line cannot say "already built". Lead with the audit findings.
- **A friend or a gift.** There may be no price at all. Ask the user before building an offer for someone they have been helping for free.
- **No real deadline exists.** Use only the bonus date the user picks, and say plainly that it is their deadline, not an outside one.
- **The budget is clearly small or clearly large.** Move the numbers and the size of the foundation, not the structure.
- **One option is enough.** `build.mjs` accepts a single tier and labels it "The offer".

## Before saying it is done
- The user confirmed the prices, the guarantees and the bonus date in this conversation.
- Every "What I saw" point traces to a confirmed line in the audit.
- The PDF is one page, the phone image reads well, and you looked at both.
- The link was opened after the deploy: page 200, noindex header present.
- The notes file has the terms and the fallback.
- You said what was not checked (a real phone) and that nothing was sent.
