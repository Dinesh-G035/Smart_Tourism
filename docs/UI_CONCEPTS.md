# UI concept log

One main visual idea per page. Check this list before designing a page, and do not use the same idea twice. Shared cards, lists, filters and buttons are fine.

| Page | Main idea | What it uses |
| --- | --- | --- |
| Home | Full-width photo of a real place that you can change, with the trip form on it | 5 places, live levels |
| Crowd map | Tamil Nadu map that zooms into a district | 753 places, 38 district borders |
| Places | Photo wall with a row of place types | Type, district and level filters; the counts follow |
| Place | Crowd level as three steps, with a chart of busy hours where known | Live answers, BestTime, yearly visitors, nearby places |
| How busy is it now? (`/now`) | One-tap answer | Live answers |
| Plan | Your city in the middle, trips around it as photos, placed by travel time and priced | Up to 7 live trips; the budget lights them up or fades them |
| Trip | Real street map that drives your route, with the same numbered stops on a clock for each day | One planned trip, real roads, its cost and the days around it |
| Saved trip | Line of round photo stops, one column per day | Trips checked again on every visit |
| Saved | Road showing how far each saved place is from your city | Straight-line distance |
| Safety | Press-and-hold SOS ring | Emergency numbers, SOS, reports |
| Sign in, Register | One tall photo beside the form | Kanyakumari and other places |
| Admin overview | One dot for each place, coloured by what we know about it | Live, yearly or nothing yet |

Rules kept on every page:

- A crowd level always has an icon and a word, never colour alone.
- Where no real data exists, the page says so or leaves the part out.
- Light and dark, at 1440, 1024 and 390 px wide, with no sideways scrolling.

Before and after pictures are in `docs/ui/`.
