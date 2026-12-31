# client-offer

A Claude Code skill that turns what you know about a lead into a one-page, tiered offer you can send as a link.

When a lead asks "what does it cost?", a bare number gets compared to the cheapest thing they can imagine. This skill has Claude work from your audit or notes to a page that shows what is wrong, two or three options with what each one fixes, the price of each, the guarantees, and a dated bonus. It builds a phone-friendly web page and a one-page PDF, puts them on a private unlisted link, and drafts the message you send.

You confirm every price and promise before anything is printed. The skill never sends anything.

## Who it's for

Freelancers and one-person shops who sell websites, automation or similar services to small businesses, and who would rather send a clear offer than a quote in a text message.

## What's in here

```
skills/client-offer/
  SKILL.md               the steps Claude follows
  config.example.md      your standing choices (copy to config.md)
  references/playbook.md how to choose tiers, prices and guarantees
  assets/example-offer.json   a made-up worked example
  scripts/build.mjs      offer.json to a web page and a one-page PDF
  scripts/deploy.sh      puts the built offer on a private Netlify draft link
```

## Requirements

- [Claude Code](https://claude.com/claude-code)
- Node 18 or later, and Google Chrome installed (the build drives Chrome through `playwright-core`)
- Optional: `pdftoppm` from poppler, for a picture of the finished PDF
- Optional: the Netlify CLI, signed in, for the private link

## Install

```bash
git clone https://github.com/aristotlealviso/client-offer-skill.git
cp -R client-offer-skill/skills/client-offer ~/.claude/skills/client-offer
cd ~/.claude/skills/client-offer && npm install
cp config.example.md config.md
```

Then fill in `config.md` with your name, services, terms and price ranges.

## Run it

In Claude Code:

```
/client-offer Delta Roofing
```

Give it the lead's audit or your notes, and what the lead asked in their own words. Claude shows you the needs summary and the options, stops once for you to confirm prices, guarantees and the bonus date, then builds the page.

To try the build on its own:

```bash
cd ~/.claude/skills/client-offer
node scripts/build.mjs assets/example-offer.json --out output
```

That writes `output/offer.html`, `output/Delta-Roofing-offer.pdf` and check images.

## Worked example

`assets/example-offer.json` is an invented roofer, Delta Roofing, with an invented seller. Their gaps: calls after hours go to voicemail, no way to ask for a quote online, reviews hidden, no photos of finished work. The three options are Found, Trusted and Followed Up, each naming the gaps it fixes. Every name, number and price in it is made up.

## What the build checks

- The page fits one Letter page. If the words are too many it stops and tells you how far over it is.
- No em dashes and no "$X value" claims in the copy.
- One to three options, and at most one marked as the recommendation.
- The phone layout does not scroll sideways.

## License

MIT. See [LICENSE](LICENSE).

Built by Ace Alviso, Jubilee AI Solutions, https://jubilee-solutions.com
