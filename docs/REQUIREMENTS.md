# Requirements check

Source: the paper (sections V to IX) and the Phase-I report (sections 4.3, 5.3, 6.3). Checked on 28 December 2026.

## Functional requirements

| Requirement | Status | Where |
| --- | --- | --- |
| Store counts, sources, holidays, festivals, weather | Done | Admin → Data. New weather is fetched each time the model is trained. |
| Find missing, negative, duplicate and unusual records | Done | Admin → Data → Visitors |
| Predict visitors with an LSTM | Done. Shows 14 days; the paper asks for the next day. | Place page |
| Use a simpler method where data is limited | Done. 14 to 179 days of counts gives "same day last week", marked "Rough estimate". | Place page |
| Occupancy and low, medium, high level | Done. Shown as Calm, Filling up, Crowded. | Everywhere |
| Alert when a place will be crowded | Done for saved places and saved trips | Crowd map |
| Up to five alternatives from preference, crowd and distance | Done. Uses the tourist's likes and start city. | Place page |
| Itinerary checked for opening times, budget and safety | Done. Uses road times, opening hours and a visit length for each type of place. See [TRIP_PLANNER.md](TRIP_PLANNER.md). | Plan |
| Itinerary on the dashboard | Done. Checked again on every visit, with a one-tap swap. | Crowd map |
| Emergency contacts, SOS, incident reports | Done. SOS reaches this app's admins only. | Safety |
| Nearby hospitals and police | Done, as links to Google Maps | Safety |
| Tour comparison and booking links | Done. Real tours and links must be added. | Trips, Admin → Data → Tours |
| Live crowd level from people at the place (added, not in the paper) | Done. Needs the website online with https, and real visitors or staff. Location can be faked, so an admin can remove answers. | Place page, QR code, Admin → Reports |
| Moderated cleanliness feedback | Done | Place page, Admin → Reports |
| Report downloads | Done | Admin pages, trip Print or PDF |

## Quality requirements

| Requirement | Status |
| --- | --- |
| Places stay readable if prediction fails | Done and tested |
| MAE, RMSE, MAPE against baselines | Done |
| Precision, recall, F1, confusion matrix | Built and tested. Needs real daily counts to give a real score |
| Top-3 relevance and MRR | Measured from tourists' "useful" votes. No real votes yet. |
| Response under three seconds | Done. Shown live in Admin → Overview. |
| Location off by default | Done. The location is erased when an admin closes the SOS. |
| Digital Personal Data Protection Act, 2023 | Consent, plain notice, download and deletion are built. This is not a legal review. |
| Change details and limits without code | Done |

## Still open

| Item | Needs |
| --- | --- |
| Real daily visitor counts and capacities (yearly counts are in) | Site managers |
| Crowd limits approved per site | Site managers. Record who agreed in Admin → Places. |
| Tuned recommendation weights | Enough votes from real tourists |
| Usability study | Planned for February to March |

## Left out on purpose

| Idea | Why |
| --- | --- |
| Live cameras or sensors | The paper uses them only where available |
| Language model for itineraries | The paper asks for planning rules, which can be checked |
| Payment inside the app | The paper sends people to the operator's own booking channel |
| Automatic calls to police | Needs an official agreement |
