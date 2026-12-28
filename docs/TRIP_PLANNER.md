# Trip planner

The visitor gives seven answers: from, to, date, time, days, budget and crowd. The app suggests places, a day-by-day plan, the best day to start and a cost per person.

## The flow

1. **Plan page.** Your city is in the middle. Up to seven trips sit around it as photos, further out when the journey is longer. Every answer changes them. Moving the budget fades the trips that cost too much.
2. **Trip page.** Cost, journey, crowd and weather, then the trip on a real street map, then each day drawn on a clock, then the best day to start and the cost split. Any stop can be swapped.
3. **Saved trip.** Checked again each time it is opened.

## The map

The tip of each pin is on the real spot of the place. When there is no room for a photo, the stop is a numbered dot, and stops very close together share one pin ("3·4" or "7 stops") until you zoom in. Small rings are other places near the route.

Numbered photo pins show the stops in order, with one colour for each day. The same number and colour are on the clock below. **Play trip** drives the route with a running clock, **3D** raises the hills, and **Google Maps** opens the same stops for driving directions (up to nine stops between the start and the end).

| Part | Source |
| --- | --- |
| Map library | [MapLibre GL](https://maplibre.org) (BSD licence). It loads after the page because it is about 1 MB. |
| Streets | [OpenFreeMap](https://openfreemap.org), made from OpenStreetMap. No key. |
| Hills | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) on AWS. No key. |
| Roads of the trip | [OSRM](https://project-osrm.org) public server. One request per new trip from our server, then kept in the `road_lines` table. |

The line is the car route, also for bus trips. If a road is not known, the map shows a dashed straight line. If the map cannot load, the days are still shown. Visitors' browsers ask OpenFreeMap and AWS for map pictures, so those services see the visitor's IP address. Our server sends OSRM only the coordinates of the start city and the stops.

## Near your route

Below the days is a list of up to 30 places close to the trip that are not in it, with the distance from the closest stop, the extra time on the road and the likely crowd. It can be sorted by Best, Calmest or Nearest. The + button adds a place and plans the trip again.

## Are the positions right?

On 28 December 2026 all 753 positions were compared with OpenStreetMap, English Wikipedia and the district borders.

| Result | Places |
| --- | --- |
| Agreed with at least one other source (within 0.8 km) | 459 |
| Corrected, because another source showed a better position | 65 (16 of them were more than 15 km wrong) |
| No reliable second source to compare with | 229 |

39 districts were corrected too. The corrections and their sources are in `server/data/facts.json`. The road times of the 65 places were measured again. Large areas such as tiger reserves and lakes have one point near the middle, not at the gate.

## One search for both pages

Both pages use the same search, so the trip and price match. A test checks this.

## How a trip is chosen (`server/trip.py`)

Each day is walked through minute by minute with road times, opening hours and closed days. Days start at 8:00 and visits end by 19:30, with at most four stops a day.

- **Lunch:** 45 minutes between about 11:30 and 15:30. A drive that takes up the whole of that time gets a lunch stop on the way.
- **Full days:** stops are added until about 16:30, so nobody pays for a hotel and an empty afternoon. A wait of 45 minutes or more, such as a temple closed at midday, is shown as free time.
- **Sunset:** a beach visit moves up to 75 minutes later when that catches the sunset. Sunset is calculated from the date and the place.
- **Never:** the same sight twice, or a start time that has already passed. Arriving between 00:30 and 04:30 is avoided where another trip works.
- **Quiet:** a calmer place or free time is used rather than adding a place that is likely crowded.

**The place you ask for always wins.** With "To" set, places left from an earlier plan are kept only when they are close to it or on the way; the others are listed as left out. If the days are too few to get there, the planner says how many it needs and never shows another area. A day is not left empty while there is something to see: the limit for a drive between two stops gives way first.

**Then the whole trip is put in order (`tidy`).** Choosing one stop after another leaves zigzags, so the plan is improved as a whole. Stops are moved, exchanged and turned round across all days, and a stop can be replaced by a better one that is closer. Well-known places less than about 40 minutes off the road from home can be added too. A change is kept only if the trip gets better: less road, calmer hours, better places and no long waits. The order does not depend on the budget. A trip can still mix areas when opening hours or crowds make that better.

When you choose a district, stops in it score a little more, and only trips with most of their stops in that district are offered, if there are any.

The next stop is the best mix of:

| Part | Where it comes from |
| --- | --- |
| How well known a place is | Wikipedia page views for 188 places. The other 565 are estimated from the number of Wikipedia languages. |
| What you like | The types you choose |
| Crowd | The LSTM forecast if there is one, then usual hours (BestTime, 8 places), then a guess from weekends, holidays and how well known the place is |
| Journey | Car times from OpenStreetMap roads (OSRM), made longer for buses |
| Weather | Open-Meteo forecast up to 16 days ahead, then the average of 2023 to 2025 |

The weights were set by hand by reading sample trips. They have not been tuned on real tourists.

**The LSTM is not used by any trip yet.** It needs daily visitor counts, and there are none for Tamil Nadu in the database. Until then a crowd level is a guess and is worded as one: "Likely calm", "Some crowd", "Likely crowded".

Some road pairs were not answered by the road server. They are joined from two measured roads. On 3,000 hidden pairs over 100 km, 95% were at most 0.4% longer than the measured road. Pairs still missing use straight distance × 1.25.

## Prices used

| Item | Value | Basis |
| --- | --- | --- |
| Bus | ₹1 per km | [TNSTC](https://www.tnstc.in/) rates of January 2018, 58 to 130 paise per km. No later official rates were found. |
| Local rides | ₹100 a day | Assumption |
| Taxi | ₹14 per km, at least 250 km a day, plus ₹500 a day for the driver | Operators quote ₹12 to ₹16 per km |
| Own car | ₹7 per km | Assumption |
| Room | ₹1,700 a night for two | TTDC Yercaud double room on listing sites. Can be changed on the page. |
| Food | ₹400 a day | Assumption |
| Entry | Fee stored for each place | Shown as "+" or "Not known" when a fee is missing |

Check the bus rate, taxi rate and entry fees before launch. All prices are in `PRICE` in `server/trip.py`.

## Limits

- Before launch, run your own OSRM and set `ROADS_URL` in `server/.env`. The public server is for light use and can stop answering.
- Bus times are estimates from road times, not a timetable.
- Opening hours are known for 78 of 753 places. 65 of them come from Incredible India (Ministry of Tourism), OpenStreetMap and Isha Foundation, each with its link in `server/data/facts.json`. The same wrong text appears on seven Chennai pages of Incredible India, so those were not used. Hours can change on festival days.
- Room prices usually rise on holidays. No free data was found, so the cost does not include it.
- Where a place has no opening hours, usual hours for its type are used and the page says "Check opening hours".
- Open-Meteo's free service is for non-commercial use.
