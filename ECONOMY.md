# Economy

Prices live in `packages/shared/src/economy.ts`. Update this table whenever they change.

| Item | Cost | What you get |
| --- | --- | --- |
| Starting money | $1,000,000 | What every new game begins with |
| Batting practice | $50 | 10 minutes of pitches at the ballpark, paid at the board |
| Ground ball practice | $50 | 10 minutes of ground balls at shortstop, paid at the board |
| Fly ball practice | $50 | 10 minutes of fly balls in centre field, paid at the board |
| Buy the ballpark | $250,000 | You own the field and every practice is free from then on |

Once the ballpark is owned, the board's Ballpark Management screen sells the
upgrades below. Tiers go in order, each one after the last. The plots are
bought on foot at their signs and must be owned before the tier that needs them.

| Ballpark tier | Cost | Needs |
| --- | --- | --- |
| Sandlot | Free | Comes with the ballpark |
| High School | $25,000 | Sandlot |
| College | $50,000 | High School |
| Minor Leagues | $90,000 | College, both west plots |
| Major Leagues | $140,000 | Minor Leagues, both east plots |
| Space Leagues | $185,000 | Major Leagues, both far east plots |

| Plot | Cost | Needed for |
| --- | --- | --- |
| West plot, north block | $20,000 | Minor Leagues |
| West plot, south block | $20,000 | Minor Leagues |
| East plot, north block | $30,000 | Major Leagues |
| East plot, south block | $30,000 | Major Leagues |
| Far east plot, north block | $40,000 | Space Leagues |
| Far east plot, south block | $40,000 | Space Leagues |

| Facility | Cost | What you get |
| --- | --- | --- |
| Lights | $15,000 | Light towers round the field and a switch box behind home |
| Dugouts | $10,000 | A dugout on the first base line and one on the third base line |
| Weight room | $18,000 | A building past the left field fence |
| Batting cages | $12,000 | Two netted cages past the right field fence |
| Executive offices | $15,000 | An office building on the west plot, Minor Leagues and up |

Every facility is bought once and restyles itself to match each new tier.
Everything above adds up to $745,000, which fits inside the $750,000 left
after buying the ballpark. There is no income yet.

Practice time is one clock shared by every drill: paying for any drill buys its
minutes, and switching drills spends the time already paid for.
