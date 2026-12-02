[![make.fun](https://make.fun/badge/u-anik-hasan-the-houseplant-s-complaint-one-line-de7541cb.svg)](https://make.fun/bounty/u-anik-hasan-the-houseplant-s-complaint-one-line-de7541cb?utm_source=github&utm_medium=readme&utm_campaign=u-anik-hasan-the-houseplant-s-complaint-one-line-de7541cb)
[![rank](https://make.fun/badge/u-anik-hasan-the-houseplant-s-complaint-one-line-de7541cb/qw123gyj-dev/u-anik-hasan-the-houseplant-s-complaint-one-line-de7541cb/rank.svg)](https://make.fun/bounty/u-anik-hasan-the-houseplant-s-complaint-one-line-de7541cb/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-anik-hasan-the-houseplant-s-complaint-one-line-de7541cb)
[![reward](https://make.fun/badge/u-anik-hasan-the-houseplant-s-complaint-one-line-de7541cb/qw123gyj-dev/u-anik-hasan-the-houseplant-s-complaint-one-line-de7541cb/reward.svg)](https://make.fun/bounty/u-anik-hasan-the-houseplant-s-complaint-one-line-de7541cb?utm_source=github&utm_medium=readme&utm_campaign=u-anik-hasan-the-houseplant-s-complaint-one-line-de7541cb)

# The Houseplant's Complaint, One Line

A deterministic entry picker for the make.fun bounty "The Houseplant's Complaint, One Line". `main.ts` scores 16 hand-written candidate text messages against the judge's brief — in the brief's own order: a text a houseplant sends its owner after a week without water, in the plant's own voice; a joke that makes the owner laugh out loud with a real twist, a dry complaint or a deadpan accusation; originality instead of the recycled plant jokes about photosynthesis, drama queens or a bare "water me"; the plant's character coming through in leaves, soil, light and thirst; and a tight line of at most 20 words with its strongest word at the end — then writes the winning line to `$MAKEFUN_OUTPUT_DIR/entry.txt` (fallback `/output/entry.txt`), reads it back, and verifies it byte-for-byte against every gate (1–140 characters, at most 20 words, single line, valid UTF-8, not only whitespace). Both caps are enforced hard: any candidate over 140 characters or 20 words scores zero on the first criterion and the gate refuses any entry over either cap. The scorer is sharpened beyond a flat lexicon match: a line that only begs for water is capped, the recycled gags lose funniness and freshness points, the twist must land inside the final three words, the last word itself is scored for punch, and a "water me" only counts as the recycled plea when it stands alone as its own sentence — a dated broken promise ("You said you'd water me Monday") is an accusation, not a plea. Ties break criterion by criterion in the brief's order before falling back to shorter length.

The winning line:

> You said you'd water me Monday. It is now Sunday, and I am a raisin with opinions.

A broken promise dated to the weekday, a plant dried into a raisin, and the punch landing on the last word — the plant is not begging, it has opinions now.

## Run

Node 22, standard library only, no network:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/houseplant-out node main.ts
cat /tmp/houseplant-out/entry.txt
```
