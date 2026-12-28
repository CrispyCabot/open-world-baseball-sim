# Economy

Prices live in `packages/shared/src/economy.ts` (stores in `storeEconomics.ts` and `stores.ts`, crime in `crime.ts`). Update this table whenever they change.

| Item | Cost | What you get |
| --- | --- | --- |
| Starting money, Sandbox | $10,000,000 | What a new Sandbox game begins with |
| Starting money, Standard | $15,000 | What a new Standard game begins with |
| Super car | $400,000 in Standard, free in Sandbox | Sold only at the car dealership's main display; it waits in the bay to drive out. Sandbox also parks it east of the ballpark entrance, and the dealership hands it over again, repaired, for free |
| Practice time | $50 | 10 more minutes, bought at the board with Purchase practice time, usable by any practice; purchases stack |
| Buy the ballpark | $250,000 | You own the field and its team, and every practice is free from then on |

Once the ballpark is owned, the board's Ballpark Management screen sells the
upgrades below. Tiers go in order, each one after the last. The plots are
bought on foot at their signs and must be owned before the tier that needs them.
In Standard a tier also waits until your team has won the current tier's
championship (see Team and seasons below); Sandbox buys tiers freely.

| Ballpark tier | Cost | Needs |
| --- | --- | --- |
| Sandlot | Free | Comes with the ballpark |
| High School | $25,000 | Sandlot |
| College | $50,000 | High School |
| Minor Leagues | $90,000 | College, both center field plots |
| Major Leagues | $140,000 | Minor Leagues, both west plots and both east plots |
| Space Leagues | $185,000 | Major Leagues, both far east plots, both outfield corner plots, both deep center plots and both deep corner plots |

| Plot | Cost | Needed for |
| --- | --- | --- |
| Center field plot, west block | $25,000 | Minor Leagues |
| Center field plot, east block | $25,000 | Minor Leagues |
| West plot, north block | $20,000 | Major Leagues |
| West plot, south block | $20,000 | Major Leagues |
| East plot, north block | $30,000 | Major Leagues |
| East plot, south block | $30,000 | Major Leagues |
| Far east plot, north block | $40,000 | Space Leagues |
| Far east plot, south block | $40,000 | Space Leagues |
| Outfield corner plot, west block | $45,000 | Space Leagues |
| Outfield corner plot, east block | $45,000 | Space Leagues |
| Deep center plot, west block | $50,000 | Space Leagues |
| Deep center plot, east block | $50,000 | Space Leagues |
| Deep corner plot, west block | $55,000 | Space Leagues |
| Deep corner plot, east block | $55,000 | Space Leagues |

| Facility | Cost | What you get |
| --- | --- | --- |
| Lights | $15,000 | Light towers round the field and a switch box behind home |
| Dugouts | $10,000 | A walk-in dugout on each foul line, each with a bat in its rack |
| Weight room | $18,000 | A building in the foul ground down the third base line, inside the walls |
| Batting cages | $12,000 | Two netted cages in the foul ground down the first base line, inside the walls |
| Executive offices | $15,000 | An office building past the right-center fence with a room you can walk into, Minor Leagues and up |
| Auto lights | $6,000 | Needs the lights: they switch on by themselves at dusk and off at dawn (the switch box still works in between) |
| Bullpen | $14,000 | A walled bullpen past the outfield fence with a regulation mound, plate and bot catcher; trains Control, High School and up |

Every facility is bought once and restyles itself to match each new tier.
Auto lights builds nothing; it needs the lights first.
Everything above adds up to $1,000,000. With the ballpark that is $1,250,000,
so Sandbox's $10,000,000 buys every feature with plenty left over for whatever
is added later. Standard's $15,000 covers practice time but not the ballpark,
so the rest has to be earned (and stats raised by training, which needs the
ballpark's weight room, batting cages and bullpen). The rules for each mode live in
`gameModeRules` in `packages/shared/src/gameModes.ts`. Income comes from the
stores, the Misters Pizza delivery job and scouted games below.

Standard's early game: the grocery ($12,000) is the one store the starting
money buys, leaving $3,000 for restocks (an emptied grocery wall, a whole
floor of 40 slots of two items each, refills for about $240 and sells out in
under seven minutes at 1x, so restock often; the store's own cash pays for it).
It nets about $3,200 an hour after restocks, so it pays for itself in about
four hours. The pizza job needs no money and pays $130 to $400 a delivery
(one to three minutes each), roughly $6,000 to $9,000 an hour, so delivering
while the grocery sells reaches Misters Pizza ($35,000, which adds $120 a pizza
to the job) in about three hours, and the bat and glove stores after that.

Practice time is one clock shared by batting, ground ball and fly ball
practice: buy it once at the board, then start or switch practices until it
runs out. Owning the ballpark makes every practice free. Season and scouted
games never use practice time.

## Team and seasons

The ballpark comes with a team of nine level 1 players. The Team tab of
Ballpark Management (or the executive offices' desk) recruits and trains them.
Prices live in `RECRUIT_PRICES`, `TRAINING_PRICES`, `SEASON_WIN_PRIZES` and
`CHAMPIONSHIP_PRIZES` in `packages/shared/src/economy.ts`.

| Level | Recruit a player at this level | Train from this level to the next |
| --- | --- | --- |
| 1 | $400 | $300 |
| 2 | $1,000 | $600 |
| 3 | $2,000 | $1,000 |
| 4 | $3,500 | $1,500 |
| 5 | $5,500 | $2,200 |
| 6 | $8,000 | $3,000 |
| 7 | $11,000 | $4,000 |
| 8 | $15,000 | $5,200 |
| 9 | $20,000 | $6,500 |
| 10 | $27,000 | Top level |

A recruit replaces the player at that position, at the same level or higher.
Training one player from level 1 to 10 costs $24,300 in all, so a full level 10
team trained up costs $218,700; recruiting nine level 10 players costs $243,000.

Starting a season is free. Each season game you win pays the tier's win prize,
and winning the playoff pays the championship prize on top. A game played to
the end pays in full; one simulated, missed or left before the end pays 20%
(`SIMULATED_PRIZE_SHARE` and `seasonPrize`). Its result, momentum and the
championship count either way.

| Tier | Bot team levels | Scout pay at the middle level | Each win | Simulated win | Championship | Simulated championship |
| --- | --- | --- | --- | --- | --- | --- |
| Sandlot | 1, 1.5, 2 | $40,000 | $40,000 | $8,000 | $80,000 | $16,000 |
| High School | 2, 2.5, 3 | $62,500 | $60,000 | $12,000 | $120,000 | $24,000 |
| College | 3, 3.5, 4.5 | $90,000 | $90,000 | $18,000 | $180,000 | $36,000 |
| Minor Leagues | 4.5, 5, 6 | $145,000 | $145,000 | $29,000 | $300,000 | $60,000 |
| Major Leagues | 6, 7, 8 | $255,000 | $250,000 | $50,000 | $500,000 | $100,000 |
| Space Leagues | 8, 9, 10 | $400,000 | $400,000 | $80,000 | $1,000,000 | $200,000 |

| Tier | Perfect season, played | Perfect season, simulated |
| --- | --- | --- |
| Sandlot | $360,000 | $72,000 |
| High School | $540,000 | $108,000 |
| College | $810,000 | $162,000 |
| Minor Leagues | $1,315,000 | $263,000 |
| Major Leagues | $2,250,000 | $450,000 |
| Space Leagues | $3,800,000 | $760,000 |

A perfect season is six wins and the playoff, plus the championship.

Why these numbers:

- A played win is worth about what a scout pays (at steady form) a player at
  the tier's middle bot level, so a schedule slot pays much the same whether it
  holds a season game or a scouted one. A scout pays win or lose, a season
  game only for a win, and the championship evens that out.
- Your season games come one a game day at most, with a rest day on about 3
  gaps in 10 (`SCHEDULE.restChance`), so a season's seven games span about 8
  game days, about 9 with the next season started at once: about 3.5 real
  hours at 1x. A perfect played run pays about $100,000 an hour at the
  Sandlot and about $1,100,000 in the Space Leagues. The schedule still fits
  two games a day 6 game hours apart, so the day's other start (both on a
  rest day) is free for a scouted game, and a day of one played season win
  and one scouted game pays about what two season games a day would.
- Simulating takes no effort, but simulated and missed games still come one a
  day, so a perfect simulated Space Leagues season is $760,000 over about 3.5
  hours, about $220,000 an hour, near the jewelry store's $196,400 an hour
  and well under playing; a realistic record pays about half of that.
- The championship pays twice a win (two and a half times in the Space
  Leagues), so the playoff is the season's biggest game.
- Money does not gate the tiers: a played Sandlot season more than pays for
  High School, College and the center field plots. In Standard the gate is
  the championship itself, which needs a team (and stats) good enough to beat
  the tier's bot teams; a level 10 team costs about $220,000 to train.

### Momentum

The team carries a momentum from -100 to 100 (`MOMENTUM` and `MOMENTUM_EFFECTS`
in `packages/shared/src/momentum.ts`, `GAME_ATTENDANCE` in `concessions.ts`).
It is form plus a championship glow; old saves start at 0, steady.

| Event | Effect |
| --- | --- |
| Each of your games, played or simulated | Form x0.75, then +25 for a win, -25 for a loss, 0 for a tie |
| Your team makes the playoff | Form +15 |
| Your team wins the championship | Form +20 and glow +30 (glow at most 50) |
| A new season starts | Form x0.5, glow x0.7 |
| Sandbox sets it | Form to the value, glow to 0 |

From steady, six straight wins reach 25, 44, 58, 68, 76 and 82, and the
playoff takes that to 97; six losses mirror it down to -82. Names: Ice cold
(-100 to -61), Cold (to -21), Steady (to 19), Hot (to 59), On fire (60 up).

| Momentum | Season game seats | Playoff seats | Practice game seats | Each fan buys | Prices fans accept |
| --- | --- | --- | --- | --- | --- |
| -100 | 15% | 40% | 10% | x0.8 | x0.8 |
| 0 | 60% | 85% | 30% | x1 | x1 |
| +100 | 100% | 100% | 50% | x1.2 | x1.3 |

Values between move in straight lines from -100 to 0 and from 0 to +100.

## Scouted games

Scouts watch practice and training, with or without the ballpark, and offer one
game for their team, paid only once it is played to the end (`SCOUT_PAY`,
`SCOUTING` and `scoutPay` in `packages/shared/src/economy.ts`; booking times in
`SCHEDULE` and `GAME_SLOTS` in `schedule.ts`). Your level for scouts is the
average of your four stats: 1 at the starting 20, 10 at 100, in a straight line
between. The offer is the level's figure (between levels on a line) times the
form multiplier, x0.75 at the coldest form up to x1.25 at the hottest (x1 at the
steady 0.5 it starts at), then up to 10% either way, rounded to $500.

| Level | Steady form | Coldest form | Hottest form |
| --- | --- | --- | --- |
| 1 | $30,000 | $22,500 | $37,500 |
| 2 | $50,000 | $37,500 | $62,500 |
| 3 | $75,000 | $56,250 | $93,750 |
| 4 | $105,000 | $78,750 | $131,250 |
| 5 | $145,000 | $108,750 | $181,250 |
| 6 | $195,000 | $146,250 | $243,750 |
| 7 | $255,000 | $191,250 | $318,750 |
| 8 | $325,000 | $243,750 | $406,250 |
| 9 | $400,000 | $300,000 | $500,000 |
| 10 | $500,000 | $375,000 | $625,000 |

A rep scoring 0.6 or more brings a scout with a chance of 6% at level 1 up to
10% at level 10, times x0.5 to x1.5 by form; a training set counts twice. After
an offer no scout comes for 3 game hours (3 real minutes at 1x), and none while
a scouted game is booked. A scouted game is at least 2 game hours after the
offer, at 10 AM, 1 PM or 4 PM (also 7 PM and 9 PM once the ballpark has
lights), 6 game hours clear of any other booking. Missed (4 game hours after
its start) or left early, it pays nothing. At a ballpark you own in the Major
or Space Leagues its crowd (50% of the seats) also buys at the concession
stands.

How it compares, per real hour at 1x:

- A scouted game: in node, 7 inning games between bot teams take 124 to 168
  pitches and 59 to 64 plate appearances. One batting slot sees about 4 plate
  appearances and 7 to 10 pitches, and a fielder at a busy position gets 4 to 11
  balls in play. With only your plays live (simulated plate appearances take
  0.5 s, a live pitch about 3 to 4 s), that is about 3 to 5 real minutes; at
  pitcher every opponent pitch is live, about 6 minutes; Play entire game is
  about 10 to 13.
- One cycle: about 15 good reps for a scout (2 to 4 minutes of practice), at
  least 2 real minutes to the start (usually 2 to 5, free for training or
  errands) and the game: about 10 to 12 minutes, so about 5 games an hour,
  $150,000 an hour at level 1, $725,000 at level 5, $1,275,000 at level 7 and
  $2,500,000 at level 10 at steady form (up to $3,125,000 on the hottest form).
- Robbing a jewelry store: a whole floor holds 40 slots, $7,637 a slot on
  average over the eight pieces, about $305,000 on the shelves; the Sketchy Shop
  pays 40%, about $122,000 a store. The alarm counts jewelry twice over and the
  first piece is already 3 stars with two patrols answering at once, so taking
  about a quarter of a floor is 5 stars (8 officers, two roadblocks with spike
  strips, a helicopter, bail 60% of the money in hand if caught). Clearing a
  store, losing the police and selling takes about 6 to 8 minutes when it goes
  well, so about $900,000 to $1,200,000 an hour before the risk, and unowned
  stores restock each slot only every 10 real minutes.
- Pizza delivery pays about $6,000 to $9,000 an hour.
- Season games at your own ballpark: a played win pays $40,000 at the Sandlot
  up to $400,000 in the Space Leagues, about a scouted game at the tier's
  level, but only one a game day (see Team and seasons).

So a new player earns from scouts about a seventh of what robbing pays, already
far above pizza; by level 6 or 7 scouted games match robbing with no risk, and
at the top they pay about twice as much.

## Stores

A store's price is paid once; selling it refunds everything spent on it (the
price plus every upgrade) and hands over the cash it holds. Sales go into the
store's cash, not the player's money, until Take profits on its management
screen moves them across. Restocking costs the wholesale share of the kind's
average item price for every missing unit on the wall, paid from the store's
cash first and the rest from the player's money. Owners buy their own stock at
wholesale; everyone else pays the listed price. Every unit is one model on the
shelf, so a wall slot shows exactly its stock. Sale times are at 1x: the time
accelerator divides them, so at 10x a store sells ten times as fast. The
hourly figure is a full wall selling nonstop at the base tier at 1x, before
restock costs.

| Store | Price | Units per wall slot | Item prices | One sale every | Wholesale | Earns about |
| --- | --- | --- | --- | --- | --- | --- |
| Grocery | $12,000 | 2 | $3 to $18 | 5 s | 40% | $5,800 an hour |
| Misters Pizza | $35,000 | 2 | $11 to $22 | 7 s | 35% | $8,200 an hour |
| Bat store | $40,000 | 3 | $30 to $520 | 38 s | 50% | $19,700 an hour |
| Glove store | $45,000 | 3 | $40 to $650 | 40 s | 50% | $24,700 an hour |
| Mechanic | $90,000 | 2 | $18 to $1,400 | 30 s | 50% | $35,600 an hour |
| Jewelry store | $240,000 | 1 | $900 to $22,000 | 140 s | 55% | $196,400 an hour |
| Car dealership | $550,000 | 1 | $18,000 to $340,000 | 720 s | 82% | $500,000 an hour |

| Upgrade | Cost (share of the store's price) | Sale prices | Sale speed |
| --- | --- | --- | --- |
| Tier 1 (comes with the store) | Free | x1 | x1 |
| Tier 2 | 35% | x1.25 | x1.15 |
| Tier 3 | 70% | x1.6 | x1.35 |
| Tier 4 | 120% | x2.1 | x1.6 |

A store manager (`STORE_MANAGER`, `managerFee` and `managerCut` in
`storeEconomics.ts`) is hired from the store's management screen for a one-off
fee of 5% of the store's price, paid from the store's cash first and the rest
from the player's money. It keeps 25% of each sale's margin (what the sale took
less the item's wholesale cost), which goes to the manager instead of the
store's cash, so a managed store makes about a quarter less profit than one the
owner restocks themselves; a share of the margin rather than of the sale keeps
every store profitable, even the car dealership at 82% wholesale. Once the wall
is down to 25% of its units the manager restocks at the normal per-unit cost,
straight onto the shelves, as soon as the store's cash covers at least 20% of
the wall (or the whole gap), buying as many units as the cash covers. It never
spends the player's money; while the cash is short it waits. Take profits
leaves the cost of refilling what has sold in a managed store's cash, so the
manager can always restock. Letting a manager go is free and refunds nothing.

| Store | Manager's hiring fee |
| --- | --- |
| Grocery | $600 |
| Misters Pizza | $1,800 |
| Bat store | $2,000 |
| Glove store | $2,300 |
| Mechanic | $4,500 |
| Jewelry store | $12,000 |
| Car dealership | $27,500 |

| Other | Cost | What you get |
| --- | --- | --- |
| Marketing campaign | 3% of the store's price | 10 minutes of sales 2.5 times as fast |
| Time away | Free | Owned stores keep selling while the game is closed, for up to 8 real hours at the 1x pace |
| Mechanic repair | $60 a point of missing health, half for the mechanic's owner | The vehicle in the bay back to 100 |
| Tow and rebuild | $8,000 ($5,000 for the mechanic's owner): a full repair plus a $2,000 tow | An owned super car's wreck, from anywhere in the city, rebuilt in the bay |
| Rebuild or buy back | 50% of the car's value (`REBUY.share`), half for the mechanic's owner | Any other car of yours that is wrecked anywhere, or was towed off the map, waiting in the bay as good as new |

A repair on one of your own cars (not the super car) is capped at its rebuy
price (`ownedRepairPrice`), so fixing a wreck never costs more than buying it
back. A car's value is its sticker price for a dealership car, its street value
from the stolen table below for one claimed in a garage, and $1,600 for the
starter car (`STARTER_CAR`), so the starter comes back for $800 ($400 for the
mechanic's owner). Every game, Standard and Sandbox, starts with the starter
car for free.

| Car | Price | Top speed (m/s) | Acceleration | Notes |
| --- | --- | --- | --- | --- |
| Zip hatchback | $18,000 | 29 | 10 | Light and nimble |
| Family wagon | $26,000 | 30 | 8.5 | |
| Bread van | $31,000 | 25 | 7 | Heavy, tough |
| Rally coupe | $48,000 | 37 | 13 | |
| Muscle car | $72,000 | 42 | 15 | |
| Roadster | $95,000 | 43 | 15 | |
| Stretch limo | $125,000 | 31 | 7.5 | Heaviest steering |
| Monster pickup | $145,000 | 33 | 11 | Toughest |
| Rocket GT | $340,000 | 50 | 18 | Shift boost |

Pizza delivery pays (60 + $0.45 a metre of route + $12 a turn) times a random
0.85 to 1.2, falling steadily to $0 over 35 s plus 0.16 s a metre. Routes run
160 to 700 m. Owning Misters Pizza adds $120 to every delivery.

## Concession stands

The Major Leagues and Space Leagues parks each have 12 concession stands, six
on the concourse down the lines and six in the outfield food courts. They come
with the park, cost nothing to open and keep their level and cash when the
park grows (`packages/shared/src/concessions.ts`). Each starts with its
signature dish, the one on its sign, plus bottled water. Stands sell only while
a season, playoff or scouted game is on at the ballpark: never during practice games,
simulated games, between games or while the game is closed. Sales run on the
store clock (1x minutes below; the time accelerator divides them like a
store's sale times) and go into the stand's cash until taken.

| Upgrade | Cost | Serves a minute | Menu items | Prices fans accept |
| --- | --- | --- | --- | --- |
| Counter (comes with the park) | Free | 3 | 3 | x1 |
| Upgraded | $6,000 | 5 | 4 | x1.1 |
| Deluxe | $15,000 | 8 | 5 | x1.25 |
| Premium | $32,000 | 12 | 6 | x1.4 |

Upgrades and menu kit are paid from the stand's cash first, then the player's
money. All three upgrades for all 12 stands cost $636,000.

| Demand | Value |
| --- | --- |
| What a fan at a game buys | 0.02 items a minute (1.2 an hour) x momentum (x0.8 to x1.2), spread over every stand |
| Seats filled | By momentum, see Momentum above (Major 7,048 seats, Space 7,488) |
| Fair price | Base price x level x1.2 at a game x1.25 in the Space Leagues x momentum (x0.8 to x1.3) |
| Under the fair price | Demand x(1 + 0.6 x the discount), so half price sells 1.3 times as many |
| Over the fair price | Demand x exp(-1.8 x the overshoot), so twice the price sells about a sixth |
| Food and cups | 35% of the item's base price, out of every sale |
| Price range | $1 to 3.75 times the base price |
| Time away | Nothing |

Each item wants `footfall x appeal x demand`, its appeal 1 for the signature
and 0.35 to 0.5 for the rest, and a stand sells the smaller of what is wanted
and what its counter serves. At a game the queue is far longer than the
counter, so raising prices costs no sales until the queue is gone.

| Menu item | Base price | Kit | Needs |
| --- | --- | --- | --- |
| Signature dishes (hot dog, soft pretzel, fountain soda, nachos, cheeseburger, ice cream cone, pulled pork sandwich, pizza slice, street tacos, coffee, fries, lemonade) | $4 to $11 | Free | Their own stand |
| Space signatures (astro dog, moon pie, comet cola, star fries, orbit tacos, rocket pop) | $5 to $11 | Free | Their own stand, Space Leagues |
| Bottled water | $3 | Free | Every stand starts with it |
| Popcorn | $5 | $400 | Any stand |
| Peanuts | $4 | $300 | Any stand |
| Caramel corn | $5 | $600 | Upgraded |
| Cotton candy | $5 | $700 | Upgraded |
| Churros | $6 | $900 | Upgraded |
| Souvenir soda cup | $9 | $1,200 | Upgraded |
| Chicken tenders | $10 | $1,800 | Deluxe |
| Loaded fries | $9 | $1,500 | Deluxe |
| Foot-long hot dog | $12 | $2,000 | Deluxe |
| Sundae in a mini helmet | $12 | $2,800 | Premium |
| Double stack burger | $15 | $3,200 | Premium |
| Zero-G smoothie | $10 | $2,000 | Upgraded, Space Leagues |
| Meteor bites | $12 | $3,000 | Deluxe, Space Leagues |
| Galaxy sundae | $16 | $4,000 | Premium, Space Leagues |

What the 12 Major Leagues stands net an hour at 1x during a season game,
after food, at the fair price:

| Momentum | Fans | Base level, starting menu | Fully upgraded, six items |
| --- | --- | --- | --- |
| -100 | 1,057 | $4,600 | $28,200 |
| 0 | 4,229 | $9,800 ($16,700 priced at 1.5 times, since the counter is the limit) | $97,500 |
| +100 | 7,048 | $13,900 ($22,900 at 1.5 times) | $134,400 ($182,500 at 1.3 times) |

A steady team's playoff fills 5,991 seats and nets the same as steady here,
because the counters are already the limit. A cold team's short queue means
any price over the fair one loses sales at once.

## Homes

Every city building that is not a store can be bought as a home, at its front
door (`homePrice` and `HOME_TIER_SPECS` in `packages/shared/src/homes.ts`).

| Home | Cost |
| --- | --- |
| Price | $10,000 plus $220 a square metre of footprint, times 1.6 next to the park, 1.25 elsewhere in the core and 1 in the outer rings, to the nearest $500 (about $25,000 to $155,000) |

| Home tier | Cost (share of the home's price) | Parking spots marked | What you get |
| --- | --- | --- | --- |
| Starter | Comes with the home | 1 | A bed, a kitchenette, a sofa and a TV over a one car garage |
| Comfortable | 40% | 2 | Wood floors, a bigger bed and TV, a dining table, warmer lights and a workbench |
| Luxury | 100% | 4 | Dark wood and stone, a kitchen island, a king bed, a cinema screen, cove lighting and a showroom garage |

Spots are capped by what the garage holds (2 to 6). Homes earn nothing.
Selling a home from its keypad screen refunds everything spent on it (the
price plus every upgrade), the same rule as stores; its garage must be empty.

In a random city, stores and homes can stand on ballpark plots. A plot cannot
be bought, and the tier that grows into it cannot be built, while the player
owns a store or home there, so selling them (at the full refund above) comes
first. Growing the park tears down every store and home on the plot.

## Street races

Entering a street race is free. The race pays as soon as the player crosses
the finish line (`RACE_PRIZES` in `packages/shared/src/races.ts`):

| Place | Prize |
| --- | --- |
| 1st | $500 |
| 2nd | $200 |
| 3rd | $75 |
| 4th | nothing |

A race takes 20 to 40 seconds from the green plus the countdown and the
finish, and the player is put back beside the same starter, so winning every
race is roughly $20,000 to $25,000 an hour. The three rivals drive the same
car close to its limit, so winning every one is hard and a mixed run of
places pays closer to pizza.

## Services

The barbershop, the city gym and the city batting cages cannot be bought.

| Barbershop change | Fee |
| --- | --- |
| Haircut | $45 |
| Hair colour | $60 |
| Facial hair | $25 |
| Skin tone | $150 |
| Shirt | $80 |
| Trousers | $70 |
| Shoes | $90 |
| Cap on or off | $35 |
| Cap colour (while wearing one) | $35 |

You pay for every field that differs from your saved look, all at once.

| Car customization at the mechanic | Fee |
| --- | --- |
| Paint colour | $1,200 |
| Paint finish (gloss, matte, metallic) | $800 |
| Accent and trim colour | $500 |
| Spoiler | $900 |
| Front (splitter or bull bar) | $1,100 |
| Side skirts | $700 |
| Hood scoops | $600 |
| Wheel style | $1,500 |
| Rim colour | $300 |
| Window tint | $250 |
| Ride height | $600 |
| Underglow | $900 |

Only cars you own (bought at the dealership, or the super car) can be done
up, once any damage is fixed. You pay for every field that differs from the
car's saved look, all at once, and the mechanic's owner pays half
(`CAR_LOOK_FEES` and `CAR_LOOK_OWNER_SHARE` in `packages/shared/src/carLook.ts`).

| Training in the city | Fee | Trains |
| --- | --- | --- |
| Gym session (bench press or treadmill) | $75 | Strength or Speed |
| Batting cage session | $60 | Contact |

A session is one sit-down at a station, for as many sets as you like before
you step off. The ballpark's own weight room and batting cages are free.

## Crime

Stealing pays through the Sketchy Shop and costs through the police
(`packages/shared/src/crime.ts`). Heat is the total value stolen plus $4,000
for every shot that hits an officer or a police car. Once the police lose
you it cools off a star at a time, each star taking the time below lying low
(`POLICE.coolOff` in `app/src/game/crime/tuning.ts`).

| Stars | Heat from | Officers | Roadblocks | Bail (share of money in hand) | Cools off in | Fixer or contact |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | $1 | 1 | 0 | 20% | 45 s | $1,000 |
| 2 | $2,500 | 2 | 0 | 30% | 45 s | $4,000 |
| 3 | $15,000 | 4 | 1 | 40% | 50 s | $15,000 |
| 4 | $50,000 | 6 | 1 | 50% | 55 s | $45,000 |
| 5 | $150,000 | 8 | 2 | 60% | 60 s | $120,000 |

Officers are `OFFICERS_BY_LEVEL`; roadblocks (two cruisers each, on top of the
officers) are `POLICE.roadblock.byLevel`. At 5 stars a helicopter joins in.
The time out of sight before the police lose you is the Thieving skill's
(`loseAfterSeconds` in `thieving.ts`): 120 s at level 1 down to 30 s at 10, the
same at every star count.

Jewelry stores are alarmed (`JEWELRY_ALARM`): a stolen piece adds twice its
shelf price to the heat and the first one sets the heat to at least the
3-star threshold ($15,000), so even a $900 ring is 3 stars.

Bail is never more than the money in hand, and store cash never counts.
Lying low until the stars cool off is free. Clearing them early costs the fee
in the last column (`CLEAR_HEAT_PRICES`): the fixer on an owned home's phone,
or the contact at a getaway spot for players with no home, once the police
have lost you; without the money they turn you down and say how much it takes.
Each fee is at least what the Sketchy Shop pays for the dearest car that
reaches that level (a $9,000 box truck at 2 stars pays $2,700, a $48,000 rally
coupe at 3 pays $14,400, a $145,000 monster pickup at 4 pays $43,500 and the
$340,000 Rocket GT at 5 pays $102,000), so stealing one car, paying off the
heat and selling the car never makes money. A paid clean slate at 5 stars
needs a bigger haul: a whole jewelry floor (about $122,000 at the shop) only
just covers it, so a spree has to keep going, selling while out of sight.

| Stolen item | Value (heat) | Sketchy Shop pays |
| --- | --- | --- |
| Shoplifted item | Its shelf price at that store | 40% |
| Sedan from traffic or the curb | $4,000 | 30% |
| Pickup | $5,500 | 30% |
| SUV | $6,500 | 30% |
| Box truck | $9,000 | 30% |
| Bus | $16,000 | 30% |
| Semi | $22,000 | 30% |
| Semi with trailer | $30,000 | 30% |
| Tow truck | $14,000 | 30% |
| Super car | $400,000 | 30% |
| Showroom car | Its sticker price | 30% |

Every vehicle parked at the curbs and every car in traffic is someone else's,
so taking one puts its value on the heat. A stolen car parked in an owned
garage becomes the player's for free; the heat already earned stays.

The contact at a getaway spot takes a stolen car handed over there for 15% of
its value (`GETAWAY_CAR_SHARE`, half the Sketchy Shop's share) toward the fee
and clears the stars with it: you pay the rest, or get the difference when the
car is worth more than the fee (a $340,000 Rocket GT at 5 stars counts $51,000,
leaving $69,000 to pay).

The Sketchy Shop's gun costs $7,500 and is kept for good. Shoplifting from a
store you own is not possible.
