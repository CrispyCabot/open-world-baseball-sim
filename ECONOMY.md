# Economy

Prices live in `packages/shared/src/economy.ts`. Update this table whenever they change.

| Item | Cost | What you get |
| --- | --- | --- |
| Starting money, Sandbox | $10,000,000 | What a new Sandbox game begins with |
| Starting money, Standard | $15,000 | What a new Standard game begins with |
| Super car | $400,000 in Standard, free in Sandbox | Bought at the car itself (parked east of the ballpark entrance) with Use, then drivable for good |
| Practice time | $50 | 10 more minutes, bought at the board with Purchase practice time, usable by any practice; purchases stack |
| Buy the ballpark | $250,000 | You own the field and every practice is free from then on |

Once the ballpark is owned, the board's Ballpark Management screen sells the
upgrades below. Tiers go in order, each one after the last. The plots are
bought on foot at their signs and must be owned before the tier that needs them.

| Ballpark tier | Cost | Needs |
| --- | --- | --- |
| Sandlot | Free | Comes with the ballpark |
| High School | $25,000 | Sandlot |
| College | $50,000 | High School |
| Minor Leagues | $90,000 | College, both centre field plots |
| Major Leagues | $140,000 | Minor Leagues, both west plots and both east plots |
| Space Leagues | $185,000 | Major Leagues, both far east plots, both outfield corner plots and both deep centre plots |

| Plot | Cost | Needed for |
| --- | --- | --- |
| Centre field plot, west block | $25,000 | Minor Leagues |
| Centre field plot, east block | $25,000 | Minor Leagues |
| West plot, north block | $20,000 | Major Leagues |
| West plot, south block | $20,000 | Major Leagues |
| East plot, north block | $30,000 | Major Leagues |
| East plot, south block | $30,000 | Major Leagues |
| Far east plot, north block | $40,000 | Space Leagues |
| Far east plot, south block | $40,000 | Space Leagues |
| Outfield corner plot, west block | $45,000 | Space Leagues |
| Outfield corner plot, east block | $45,000 | Space Leagues |
| Deep centre plot, west block | $50,000 | Space Leagues |
| Deep centre plot, east block | $50,000 | Space Leagues |

| Facility | Cost | What you get |
| --- | --- | --- |
| Lights | $15,000 | Light towers round the field and a switch box behind home |
| Dugouts | $10,000 | A walk-in dugout on each foul line, each with a bat in its rack |
| Weight room | $18,000 | A building in the foul ground down the third base line, inside the walls |
| Batting cages | $12,000 | Two netted cages in the foul ground down the first base line, inside the walls |
| Executive offices | $15,000 | An office building past the right-centre fence with a room you can walk into, Minor Leagues and up |
| Auto lights | $6,000 | Needs the lights: they switch on by themselves at dusk and off at dawn (the switch box still works in between) |
| Bullpen | $14,000 | A walled bullpen past the outfield fence with a regulation mound, plate and bot catcher; trains Control, High School and up |

Every facility is bought once and restyles itself to match each new tier.
Auto lights builds nothing; it needs the lights first.
Everything above adds up to $1,000,000. With the ballpark that is $1,250,000,
so Sandbox's $10,000,000 buys every feature with plenty left over for whatever
is added later. Standard's $15,000 covers practice time but not the ballpark,
so the rest has to be earned (and stats raised by training, which needs the
ballpark's weight room, batting cages and bullpen). The rules for each mode live in
`gameModeRules` in `packages/shared/src/gameModes.ts`. There is no income yet.

Practice time is one clock shared by batting, ground ball and fly ball
practice: buy it once at the board, then start or switch practices until it
runs out. Owning the ballpark makes every practice free.
