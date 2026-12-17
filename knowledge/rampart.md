---
title: Rampart Purchasing, a deep analysis for the sales team
updated: 2026-12-17
status: Stand-in for the Rampart ontology. Each section below becomes a node when the ontology replaces this file; keep the ids stable.
---

How this file is used. The desk shows it on the "Rampart knowledge" page and gives it to Claude when it plans how to approach a prospect. Claude cites sections by id, as kb:<id>. Ids that start with cat- match a category key in the savings rules (cat-parcels, cat-mro...). Ids that start with ind- match an industry key from due diligence (ind-mfg, ind-edu...). Edit the text freely, but keep the ids. Every statement taken from Rampart's own site links to the page it came from. Lines marked "Analysis" are this desk's interpretation, not Rampart's published claims.

## Summary {#summary}

Rampart Purchasing is a free group purchasing organization (GPO) for indirect spend: the supplies and services around a business's core operations, not its production inputs or clinical supplies. It says it pools $2 trillion of annual purchasing volume across thousands of North American companies and has negotiated pricing with 100+ vendors ([About](https://www.rampartpurchasing.com/about)). Vendors fund it through a small admin fee on what members buy, so members pay nothing, with no minimum spend and no exclusivity ([Home](https://www.rampartpurchasing.com/)).

The offer turns on one free, low-effort step: a line-by-line savings analysis of up to 12 months of the prospect's own invoices, usually back within 24 hours of receiving the data. Members switch only the lines where Rampart is cheaper, and Rampart keeps tracking spend afterwards, with a quarterly review.

Analysis: what makes Rampart easy to approach is that saying yes to the analysis costs the prospect almost nothing (a 15-minute call and some invoices) and commits them to nothing. The sales motion should therefore aim at one outcome: get the data. Everything else (the category order, who to call, which proof point to use) should serve that.

- Strongest categories by published median savings: small parcels 30%, propane 29%, uniform rental 28%, paint 24%, car parts 22% (kb:categories).
- Typical buyer problem: indirect spend spread across sites, cards, Amazon and old contracts that nobody re-prices (kb:value).
- Main friction: vendor-side agreements in some programs (propane, uniforms, parcels, paint) and existing contracts with time left on them (kb:terms).

## Who Rampart is {#identity}

- Rampart Purchasing describes itself as "a Canadian company based in Montreal, Quebec" in its privacy policy ([Privacy policy](https://www.rampartpurchasing.com/privacy-policy)). Sales and privacy questions go to sales@rampartcorporation.com ([About](https://www.rampartpurchasing.com/about)).
- A partner's terms name it "Rampart Corporation of Canada", acting as the Group Purchasing Partner of ProcureDesk, a procurement software company. Under those terms the two offer a free savings analysis together, Rampart analyses the client's purchasing data, and the client is not obliged to act on it ([ProcureDesk savings analysis terms](https://www.procuredesk.com/procurement-savings-plan/)).
- Founded by "experienced entrepreneurs who have built and scaled businesses"; mission: "make sure our members never overpay for the products and services they rely on". Tagline: "Defend your profitability" ([About](https://www.rampartpurchasing.com/about)).
- Serves North America. Members range from "growing businesses through to public, billion-dollar companies" ([About](https://www.rampartpurchasing.com/about)).
- It says it is independent and "not affiliated with, endorsed by, or sponsored by any of the vendors whose names or logos appear" on its site ([Home](https://www.rampartpurchasing.com/)).

Analysis:
- The Canadian base matters for Canadian prospects (a local partner) and is neutral for US ones. Most programs cover the US and Canada, but check the coverage of each category (kb:caveats).
- The ProcureDesk partnership points to a second route to market: procurement software and spend platforms that pass purchasing data to Rampart. A prospect already on such a platform may be able to share data with one approval.
- Public information about Rampart beyond its own site is thin. Expect prospects to ask who Rampart is, and answer with the model, the analysis and the member results (kb:proof), not with brand claims.

## Business model and economics {#model}

- Members pay nothing. "Vendors pay Rampart Purchasing a small admin fee on what members buy, so membership costs nothing and there are no upfront costs" ([Home](https://www.rampartpurchasing.com/)).
- Scale claims: "$2 trillion" in purchasing power across the network, "thousands of companies", "100+" vendors with negotiated pricing, "10% to 30%" median savings per member, and "Plus 10+ more categories" beyond the eight it lists ([About](https://www.rampartpurchasing.com/about), [Home](https://www.rampartpurchasing.com/)).
- The headline is "Buy like a $2 trillion company": the pooled volume is "negotiated as one $2 trillion buyer". The home page illustrates this with an $100 price falling to $82, 18% less ([Home](https://www.rampartpurchasing.com/)).
- "8 in 10 of our line-item savings analyses find savings" ([Manufacturing](https://www.rampartpurchasing.com/industries/manufacturing)).
- Rates do not depend on the member's own size: "Our domestic rates are flat, with no volume tiers to climb" for parcels ([Small parcels](https://www.rampartpurchasing.com/categories/small-parcels)). Propane is the exception: its margin depends on how much each location uses ([Propane](https://www.rampartpurchasing.com/categories/propane)).
- Rampart compares itself with other GPOs: "We compare our prices with your current GPO and contract prices. If any of our programs saves you more, you can join it for free" ([Home](https://www.rampartpurchasing.com/)).

Analysis:
- Rampart earns only when members actually buy through its contracts, so its incentive is to find real, switchable savings, not to sell a service. Use this when a prospect asks "what's the catch?".
- The admin fee is paid by vendors and is usually built into contract pricing. A sophisticated buyer may raise this. The honest answer is that the contract price, admin fee included, is what the line-by-line comparison shows, and they only switch where it is lower.
- "Median savings" comes from savings analyses, so it measures potential found in the analysis, not savings realized after switching. Present medians as typical, never as a promise (kb:messaging).
- 8 in 10 analyses find savings, so 2 in 10 do not. Set expectations: the analysis may confirm that they are already well priced, which is still useful to them.

## Where the savings come from {#value}

Rampart's site explains savings by the specific ways each category leaks money. These are the arguments to use, because they are concrete and the prospect can check them against their own invoices.

- Surcharges, not base rates: on parcel invoices, fuel, residential, delivery area and dimensional weight charges "are often left out of negotiations"; Rampart re-rates shipments "surcharges included" ([Small parcels](https://www.rampartpurchasing.com/categories/small-parcels)).
- The long tail: MRO "money leaks in the long tail, not in the big contract"; negotiated discounts "usually cover your biggest items" while the rest stays at list price ([MRO](https://www.rampartpurchasing.com/categories/mro)).
- The margin above the index: propane is a market index plus a margin, "at lower volumes, that margin is often high", and tank rental and fees come on top ([Propane](https://www.rampartpurchasing.com/categories/propane)).
- Yearly increases: uniform rental agreements "often raise rates every year", and after a few renewals a customer can pay "well above a new customer's rate"; fees for lost garments and departed wearers "keep running until someone catches them" ([Uniform rental](https://www.rampartpurchasing.com/categories/uniform-rental)).
- Counter pricing: paint is "bought store by store and job by job, often at the counter price", with sundries at full price ([Paint](https://www.rampartpurchasing.com/categories/paint)).
- Ownerless spend: office supplies are "bought by everyone and owned by no one", through Amazon, cards or the nearest store ([Office supplies](https://www.rampartpurchasing.com/categories/office-supplies)).
- Stale catalog prices and hidden pack-size differences in packaging ([Packaging](https://www.rampartpurchasing.com/categories/packaging)).
- Site-by-site buying: across every industry page, each site, plant, clinic, school or base buys on its own terms, so "the same item costs more at one site than at another" ([Manufacturing](https://www.rampartpurchasing.com/industries/manufacturing)).

Analysis: the more decentralized the prospect's buying is (many sites, card and Amazon purchases, field crews, no central procurement), the larger the likely gap and the stronger Rampart's case. A company with a strong central procurement team will have tighter prices on its top items, but usually not on surcharges, fees and the long tail. Point the conversation there.

## The savings analysis and onboarding process {#process}

The five steps, as Rampart publishes them ([Home](https://www.rampartpurchasing.com/)):

1. Intro call: "A 15-minute call to map your spend by category and vendor. You decide where we focus."
2. Share spend: up to 12 months of spend data for the categories in scope, "in any format". Rampart "can also pull it directly from your vendor accounts" ([category pages](https://www.rampartpurchasing.com/categories/mro)).
3. Savings analysis: each product or service matched "to the same or an equivalent one at our contract pricing, like for like, down to the unit price". Results come "within 24 hours of receiving your data".
4. Review: "Our team reviews your report with you, line by line."
5. Onboarding and tracking: the member chooses which savings to take; Rampart prepares the vendor forms, tracks spend, and meets "each quarter" to review "savings found, missed, and new".

Timing and effort:
- Savings usually start "within 30 to 45 days" of the call, "from the first order at the new prices" ([Home](https://www.rampartpurchasing.com/)).
- The client's part: "the call, sending the data and reviewing the report". The client's data "is used to build your savings report and nothing else" ([Home](https://www.rampartpurchasing.com/)); see kb:caveats for the privacy policy wording.
- Rampart handles the vendor setup: "We prepare the vendor forms for you" ([Construction & trades](https://www.rampartpurchasing.com/industries/construction-trades)). Teams "keep buying the way [they do] today" ([Manufacturing](https://www.rampartpurchasing.com/industries/manufacturing)).
- Contact form replies "within 24 hours" ([Contact](https://www.rampartpurchasing.com/contact)).

Analysis: the only data request is the first real ask, so make it specific. Name the documents for each category in scope: carrier invoices or shipping data for parcels, delivery tickets for propane, rental statements for uniforms, store account history for paint, order history for office supplies and packaging, supplier statements for MRO, rental agreements for car rental. When the client cannot easily export the data, offer the pull from vendor accounts.

## Commitments and terms by program {#terms}

Rampart's own position: "There is no commitment or exclusivity" and no minimum spend ([MRO](https://www.rampartpurchasing.com/categories/mro)). Some programs have their own vendor-side terms, and the industry pages say "we show you those before you sign" ([Manufacturing](https://www.rampartpurchasing.com/industries/manufacturing)).

| Program | What the member signs, if they switch | Exit or term | Source |
|---|---|---|---|
| Small parcels | The carrier's participation agreement | Either side can exit on 30 days' notice. If the member already has a direct agreement with the same carrier, "the carrier decides whether you can join". | [Small parcels](https://www.rampartpurchasing.com/categories/small-parcels) |
| Propane | A supply agreement with the propane supplier | 3 years, then renews month to month | [Propane](https://www.rampartpurchasing.com/categories/propane) |
| Uniform rental | The provider's local service agreement | Terms walked through before signing; rate changes per year capped by the contract | [Uniform rental](https://www.rampartpurchasing.com/categories/uniform-rental) |
| Paint | A letter of participation with the vendor | 30 days' notice | [Paint](https://www.rampartpurchasing.com/categories/paint) |
| Office supplies, packaging, MRO | Ordering on the vendor account at contract pricing | No Rampart commitment; no order minimums for packaging | [Office](https://www.rampartpurchasing.com/categories/office-supplies), [Packaging](https://www.rampartpurchasing.com/categories/packaging), [MRO](https://www.rampartpurchasing.com/categories/mro) |
| Car rental | Bookings made with the company's ID | No commitment or minimum spend | [Car rental](https://www.rampartpurchasing.com/categories/car-rental) |

Analysis:
- Never say "no contract at all" without qualification. Say "no commitment with Rampart", then name the vendor terms of the programs in scope. Propane's 3-year supply term is the one most likely to surprise a prospect.
- For uniforms, the switch needs planning: a site visit, employee sizing, garments ordered and personalized, and a start date. Before that date the member must "collect every garment from your current provider, so you are not charged for unreturned items" ([Uniform rental](https://www.rampartpurchasing.com/categories/uniform-rental)). Ask early about the current contract's end date and garment buyout terms.
- A contract with time left is not a reason to stop: the analysis "is free and changes nothing" and lets the prospect "plan the move for when it ends".

## Categories at a glance {#categories}

Median savings per member, from Rampart's savings analyses ([Home](https://www.rampartpurchasing.com/)). The rules key is the category key in the desk's savings rules.

| Category | Median savings | Rules key | Detail page |
|---|---|---|---|
| Small parcels | 30% | parcels | [Small parcels](https://www.rampartpurchasing.com/categories/small-parcels) |
| Propane | 29% | propane | [Propane](https://www.rampartpurchasing.com/categories/propane) |
| Uniform rental | 28% | uniforms | [Uniform rental](https://www.rampartpurchasing.com/categories/uniform-rental) |
| Paint | 24% | paint | [Paint](https://www.rampartpurchasing.com/categories/paint) |
| Car parts | 22% | carparts | None (home page table only) |
| Office supplies | 15% | office | [Office supplies](https://www.rampartpurchasing.com/categories/office-supplies) |
| Packaging | 11% | packaging | [Packaging](https://www.rampartpurchasing.com/categories/packaging) |
| MRO | 10% | mro | [MRO](https://www.rampartpurchasing.com/categories/mro) |
| Car rental | Negotiated rates, no median published | not in the rules | [Car rental](https://www.rampartpurchasing.com/categories/car-rental) |

Plus "10+ more categories" that the site does not list.

Analysis: the percentage alone does not decide where to lead. A 10% saving on a large MRO spend can beat 30% on a small parcel bill. Lead with the category where the prospect's spend is likely largest and the switch is easiest; open with parcels or uniforms when the prospect ships a lot or has a uniformed workforce, because their savings are both large and easy to show on the prospect's own invoices.

## Small parcels {#cat-parcels}

What Rampart says ([Small parcels](https://www.rampartpurchasing.com/categories/small-parcels)):
- Median 30% less. Shipments are re-rated "at our contract rates, surcharges and dimensional weight included".
- Covers ground (commercial and residential), deferred and next-day air, international, fuel, residential and delivery-area surcharges, dimensional weight, large and heavy packages, pickups and returns, and customs brokerage.
- Fuel, residential and delivery-area surcharges are discounted, and "dimensional weight uses a 194 divisor instead of the standard 139".
- Rates are flat, "with no volume tiers to climb"; there is no minimum spend.
- If the member switches: new account numbers per location; the carrier bills directly; shipping starts at the new rates on the date the carrier confirms. Carrier participation agreement, 30 days' notice. Eligibility is confirmed with the carrier during onboarding.
- Express and international "carry the highest list prices, and the widest gap between list and contract rates".
- For healthcare, dry ice and dangerous goods surcharges on specimen shipping are discounted too ([Healthcare](https://www.rampartpurchasing.com/industries/healthcare-clinics)).
- Member results: a home furnishings company with 800+ employees, 46% less; a security technology maker with 200+ employees, 51% less; a top-25 US branded merchandise distributor, 34% less.

Approach:
- Who owns it: shipping or logistics manager, warehouse lead, e-commerce operations, controller.
- Data to ask for: 12 months of carrier invoices or shipping data.
- Discovery questions: Which carriers? How much is residential? How many light, bulky boxes? Any express or international? When does the current carrier agreement renew?
- Strong signals: ships product, e-commerce or direct-to-consumer, light bulky goods (furniture, home goods), specimen or time-critical shipping.

## Propane {#cat-propane}

What Rampart says ([Propane](https://www.rampartpurchasing.com/categories/propane)):
- Median 29% less on delivered propane. Price is "the daily market index plus a set margin per gallon, based on how much each location uses"; large footprints can have custom pricing.
- Covers bulk tank delivery (heating and process), forklift and portable cylinder exchange. Tanks, cylinders and racks are included with no rental fee, new or moved locations are added at no charge, with Net 30 payment terms.
- Where members overpay: high margins above the index at lower volumes, tank and equipment fees, and sites on different terms with no one seeing the full picture.
- Terms: supply runs on a 3-year agreement that renews month to month. Coverage is confirmed location by location.
- Each site can see its own comparison, which suits companies whose sites decide for themselves.

Approach:
- Who owns it: facilities or plant managers, warehouse managers (forklift cylinders), site managers in agriculture and field operations.
- Data to ask for: 12 months of delivery tickets, per location.
- Discovery questions: How many sites use propane, and for what (heating, process, forklifts)? Who owns the tanks? What does each site pay per gallon? When do the current supply contracts end, and are there tank removal fees?
- Strong signals: forklifts, warehouses, farms and packhouses, rural or remote sites, construction heating.
- Be upfront about the 3-year supply agreement.

## Uniform rental {#cat-uniforms}

What Rampart says ([Uniform rental](https://www.rampartpurchasing.com/categories/uniform-rental)):
- Median 28% less on uniform, mat and towel rental. Every charge is compared against Rampart's contract rate card.
- Covers work shirts and pants, coveralls and outerwear, FR, arc-rated and hi-vis garments, scrubs, lab coats, chef coats and aprons, floor mats, towels, wipers and mops, restroom and hygiene supplies, and fees.
- Where members overpay: yearly rate increases ("Our contract sets how much rates can change each year"), prep, emblem, loss and service charges, and charges for lost garments and former employees.
- Prep and name emblems are waived at the initial install.
- Switching: site visit and sizing, garments ordered and personalized, start date agreed; return every old garment first. Service runs on the provider's local service agreement. Coverage in the US and Canada, confirmed for each location.
- Member results: a lawn care company with 100,000+ customers, 43% less; an early-learning network with 90+ schools, 30%; a 3-hospital health system with 3,500+ employees, 24%; a restaurant chain with 65+ locations, 17%; a battery chemicals maker with plants on 3 continents, 47%; a wholesale bakery delivering across 4 states, 30%; a beef processor with $500M+ in sales, 12% ([Agriculture](https://www.rampartpurchasing.com/industries/agriculture)).

Approach:
- Who owns it: operations, plant or facilities managers, HR or safety for FR and hi-vis, restaurant or clinic managers for linens and mats.
- Data to ask for: 12 months of rental statements.
- Discovery questions: How many wearers and locations? When does the agreement end, and what does it say about garment buyout? How much have rates risen since signing? Are you still paying for former employees' garments?
- Strong signals: uniformed workforce, FR requirements, kitchens, clinics, plants, route drivers.

## Paint {#cat-paint}

What Rampart says ([Paint](https://www.rampartpurchasing.com/categories/paint)):
- Median 24% less on paint, coatings and sundries. The products the member uses today are priced first, so the comparison is like for like; specified or tested products can stay as they are.
- Covers interior and exterior paint, primers, industrial and floor coatings (epoxies, urethanes), stains and specialty finishes, and sundries and applicators.
- Beyond the fixed-price products, "other paint is 31% off national list price and sundries are 20% off".
- Crews get the price on the member's account at participating stores nationwide, by giving the account number at the counter ([Construction & trades](https://www.rampartpurchasing.com/industries/construction-trades)).
- Terms: a letter of participation with the vendor, 30 days' notice; no minimum order.
- Member results: a furniture maker sold in 100+ stores, 30% less; a combustion equipment maker with 90+ employees, 24%; a shipbuilding and repair group with 2 shipyards, 20%; an industrial flooring contractor with 100,000 sq ft projects, 16%.

Approach:
- Who owns it: facilities and maintenance, project managers and crew leads in construction, finishing lines in manufacturing, property managers.
- Data to ask for: 12 months of store account history.
- Discovery questions: Which stores and brands do crews use? Are products specified by clients or tested? How much goes on cards at the counter?
- Strong signals: contractors and trades, property maintenance, manufacturers with finishing or coating, many sites.

## Car parts {#cat-carparts}

What Rampart says: car parts appear only in the home page table, at a median 22% less ([Home](https://www.rampartpurchasing.com/)). There is no car parts page, and the site's category menu lists car rental instead (kb:cat-carrental).

Analysis:
- The likely coverage is fleet parts and shop supplies. The MRO contract also lists "welding, lubrication and fleet" supplies and vehicle maintenance ([MRO](https://www.rampartpurchasing.com/categories/mro)).
- Confirm program details with Rampart before quoting terms. Until then, keep claims to the published 22% median.
- Who owns it: fleet manager, shop or maintenance lead. Ask for 12 months of parts invoices and the vehicle count.
- Strong signals: a vehicle fleet (FMCSA power units), field service, delivery routes, construction and natural resources.

## Office supplies {#cat-office}

What Rampart says ([Office supplies](https://www.rampartpurchasing.com/categories/office-supplies)):
- Median 15% less on office, print and breakroom supplies.
- Pricing: 100+ high-volume items at fixed contract prices, held for a set period and updated at most once a quarter; everything else at a set discount off the vendor's web price by department, "for example up to 49% on paper and 25% on toner".
- Covers paper, ink and toner, desk supplies, filing, breakroom and food service, janitorial, mailing supplies, technology accessories, furniture and seating, and restroom dispensers (provided at no charge, refills at contract prices). Custom print, gift cards and promotional items are excluded.
- Brewers can be provided at no charge with a minimum breakroom spend; water filtration comes with free installation and maintenance.
- Next-day delivery reaches 98% of the US. Approved shopping lists per location, and spend reports by user, location and company.
- Amazon and card spend is compared item by item, and tracked after onboarding.
- Member results: a nonprofit serving 30,000+ people a year, 48% less ([Professional services](https://www.rampartpurchasing.com/industries/professional-services-nonprofits)); a plastics recycler with 3 plants, 29%; a charter school with 700+ students, 24% ([Education](https://www.rampartpurchasing.com/industries/education)); a financial services firm serving 30+ states, 24%; a pediatric urgent care group with 15+ clinics, 22% ([Healthcare](https://www.rampartpurchasing.com/industries/healthcare-clinics)); a special-education network with 70+ schools and clinics, 21%; a preschool chain with 65+ locations, 21%; a pediatric therapy practice with 15+ locations, 20%; a car wash chain with 75+ locations, 19%; a 3-hospital health system, 14%; a $6B+ general contractor, 12%.

Approach:
- Who owns it: office manager, operations or admin lead, controller; in schools, the business office.
- Data to ask for: 12 months of order history, plus Amazon Business and card statements.
- Discovery questions: How much goes through Amazon and cards? How many offices order on their own? Is breakroom spend separate?
- Strong signals: offices, many small sites, no central purchasing. Present in almost every company, so a good second category to add to any analysis.

## Packaging {#cat-packaging}

What Rampart says ([Packaging](https://www.rampartpurchasing.com/categories/packaging)):
- Median 11% less on boxes, tape, film and protective packaging, compared per unit, not per case.
- Covers corrugated boxes, tape, stretch and shrink film, bags and mailers, protective and void fill, labels, pallets (new, recycled and custom), janitorial and industrial supplies.
- No minimum order and no category exclusions. Delivery covers the 48 contiguous US states, with next-day available.
- Ordering connects to Coupa and SAP Ariba, with each location's own list of items.
- Freight on bulky orders is reviewed with the member before deciding.
- Member results: a machine tool accessories maker with 50+ employees, 28% less; a graphic films maker with 180+ distributors worldwide, 16%; a global body art supplier with 40+ brands, 14%; a packaging maker with 100+ employees, 11%; a supplement maker with a 100,000+ sq ft plant, 8%.
- For restaurants: bags, boxes, film and cups are covered; food containers only where contracts carry them ([Hospitality](https://www.rampartpurchasing.com/industries/hospitality-food-service)).

Approach:
- Who owns it: warehouse or fulfilment manager, purchasing, plant manager.
- Data to ask for: 12 months of order history.
- Discovery questions: Which items are reordered weekly? When were prices last renegotiated? Coupa or Ariba in use?
- Strong signals: ships product, distribution centres, e-commerce, food production.
- Coverage gap: delivery is the 48 contiguous US states only, so not Canada, Alaska or Hawaii (kb:caveats).

## MRO supplies {#cat-mro}

What Rampart says ([MRO](https://www.rampartpurchasing.com/categories/mro)):
- Median 10% less on maintenance, repair and operations supplies, every line down to the long tail.
- Covers safety and PPE, electrical, cleaning and janitorial, HVAC and filters, plumbing, motors, material handling, hand tools, abrasives and machining, welding, lubrication and fleet supplies. Special-order and promotional items are excluded.
- Pricing depends on the contract: one takes a set discount by category ("for example 25% on electrical and 20% on cleaning supplies"), another uses fixed net prices per item.
- Most in-stock orders ship the same or next day; one contract includes same-day pickup at 600+ US branches. Most standard items ship free; hazmat, oversized and special-handling items carry freight. Delivery covers the US and Canada.
- Urgent production items can stay where they are: the member decides line by line.
- Member results: a kitchen equipment service company with 1,000+ technicians, 50% less; a bakery supplying 400+ restaurants and grocers, 36% ([Hospitality](https://www.rampartpurchasing.com/industries/hospitality-food-service)); an industrial services contractor with an 80,000 sq ft plant, 35% ([Construction & trades](https://www.rampartpurchasing.com/industries/construction-trades)); an oilfield services firm with 8 field bases, 25% on fasteners and shop supplies ([Natural resources](https://www.rampartpurchasing.com/industries/natural-resources)); an on-site machining contractor with 100+ field technicians, 22%; a foodservice equipment dealer with showrooms in 6 states, 21% ([Distribution](https://www.rampartpurchasing.com/industries/distribution-logistics)); a global auto supplier with 100,000+ employees, 17%; a $6B+ general contractor, 12%; a charter school network with 3,500+ students, 12% on maintenance supplies ([Education](https://www.rampartpurchasing.com/industries/education)); a forklift distributor with 1,500+ employees, 10%; a fresh-food maker with 25+ plants, 8% on plant supplies ([Agriculture](https://www.rampartpurchasing.com/industries/agriculture)).

Approach:
- Who owns it: maintenance managers, plant managers, procurement; field technicians' managers in service companies.
- Data to ask for: 12 months of supplier statements, from every site and distributor.
- Discovery questions: How many distributors across sites? How much is bought on cards or at the counter? What must arrive the next day?
- Strong signals: plants, warehouses, field technicians, many sites with separate accounts. MRO's median is the lowest, but spend is often the largest, so the dollar saving can lead.

## Car rental {#cat-carrental}

What Rampart says ([Car rental](https://www.rampartpurchasing.com/categories/car-rental)):
- Rates negotiated on members' combined volume, set by car class and locked for the length of Rampart's agreement, compared with the prospect's current rate on the full cost of a rental.
- Included: damage waiver and liability (no deductible in the US), unlimited mileage when returned to the renting city, any employee driver aged 20 or over, no change or early and late return fees, set one-way rates across the US, discounted refuelling, and loyalty status matching on request. Every car class from economy to luxury, SUVs, minivans, pickups and EVs; weekly and monthly rentals; 12 ft and 16 ft box trucks by the week or month.
- Applies across the US and Canada and in 160 countries, at airport and neighbourhood locations; some high-cost cities and peak periods add a small daily surcharge.
- Employees book in advance with the company's ID. No commitment or minimum spend.
- No median savings figure is published; the natural resources page lists it as "Negotiated rates" ([Natural resources](https://www.rampartpurchasing.com/industries/natural-resources)).

Approach:
- The desk's savings rules have no car rental category yet, so it does not appear in the numbers. Mention it as an add-on for companies with travelling staff, field crews or short-term truck needs.
- Who owns it: travel manager, finance, field operations.

## Industries at a glance {#industries}

The industries Rampart lists, the categories each page puts first, and the matching industry key in the desk.

| Industry | Desk key | Categories Rampart leads with | Page |
|---|---|---|---|
| Manufacturing | mfg | Parcels, uniforms, paint, packaging, MRO | [Manufacturing](https://www.rampartpurchasing.com/industries/manufacturing) |
| Distribution & logistics | dist | Parcels, packaging, MRO | [Distribution](https://www.rampartpurchasing.com/industries/distribution-logistics) |
| Hospitality & food service | hosp | Uniforms, office, packaging | [Hospitality](https://www.rampartpurchasing.com/industries/hospitality-food-service) |
| Healthcare & clinics | health | Parcels, uniforms, office | [Healthcare](https://www.rampartpurchasing.com/industries/healthcare-clinics) |
| Construction & trades | cons | Parcels, uniforms, paint, MRO | [Construction](https://www.rampartpurchasing.com/industries/construction-trades) |
| Professional services & nonprofits | prof | Parcels, office | [Professional services](https://www.rampartpurchasing.com/industries/professional-services-nonprofits) |
| Natural resources | nat | Parcels, propane, uniforms, MRO, car rental | [Natural resources](https://www.rampartpurchasing.com/industries/natural-resources) |
| Agriculture | agri | Parcels, propane, uniforms, packaging | [Agriculture](https://www.rampartpurchasing.com/industries/agriculture) |
| Education | edu | Uniforms, office, MRO | [Education](https://www.rampartpurchasing.com/industries/education) |

Retail, financial services, technology and government have no Rampart page (kb:ind-other).

## Manufacturing {#ind-mfg}

What Rampart says ([Manufacturing](https://www.rampartpurchasing.com/industries/manufacturing)):
- "Production inputs get negotiated. Everything around them, from MRO and packaging to uniforms, shipping and paint, is bought plant by plant and rarely compared."
- "Production stays as it is": specified materials and tested products are untouched unless the member chooses otherwise. Buyers keep their routine.
- Plant by plant comparison shows "where the same item costs more at one site than at another".
- "8 in 10 of our line-item savings analyses find savings."
- Results: global auto supplier (100,000+ employees) 17% on MRO; home furnishings (800+ employees) 46% on parcels; battery chemicals maker (plants on 3 continents) 47% on uniforms; furniture maker (100+ stores) 30% on paint; combustion equipment maker (90+ employees) 24% on paint; graphic films maker 16% on packaging.

Approach: lead with "the supplies around production", which avoids threatening the production buyer's turf. Multi-plant manufacturers are the best fit. Talk to the plant or operations director and the CFO; procurement may defend existing contracts, so frame the analysis as a benchmark of what they have negotiated.

## Distribution and logistics {#ind-dist}

What Rampart says ([Distribution](https://www.rampartpurchasing.com/industries/distribution-logistics)):
- "On thin margins every cent per unit is multiplied." Parcels, packaging and warehouse supplies are bought daily.
- Shipments re-rated "surcharges and dimensional weight included"; packaging and pallets compared per unit; every warehouse in one view.
- Answer to "we negotiate hard already": "Sometimes, and the analysis shows exactly where."
- Results: forklift distributor (1,500+ employees) 10% on warehouse supplies; foodservice equipment dealer (6 states) 21% on MRO; global body art supplier 14% on packaging; packaging maker 11% on packaging.

Approach: lead with parcels, because shipping is what they do every day and surcharges are where negotiated contracts leak. Talk to the VP operations or logistics and the CFO. Propane (forklifts) is a natural add-on.

## Hospitality and food service {#ind-hosp}

What Rampart says ([Hospitality](https://www.rampartpurchasing.com/industries/hospitality-food-service)):
- Every location orders its own linens, to-go packaging and supplies; "Rental rates rise each year, and nobody compares one location's prices with another's."
- Linens and mats checked fee by fee; managers keep their routine.
- Long-term linen contracts: the analysis still works, and a move can be planned for when it ends.
- To-go packaging partly covered (bags, boxes, film, cups; food containers where contracts carry them).
- Results: restaurant chain (65+ locations) 17% on uniforms; bakery supplying 400+ restaurants and grocers 36% on MRO; wholesale bakery (4 states) 30% on uniforms.

Approach: multi-location operators are the fit. Lead with uniform, linen and mat rental, then office and packaging. Talk to the COO, director of operations or area managers; franchise groups may have each owner decide, so show location-by-location numbers.

## Healthcare and clinics {#ind-health}

What Rampart says ([Healthcare](https://www.rampartpurchasing.com/industries/healthcare-clinics)):
- "We cover indirect spend, not clinical supplies." Healthcare GPOs focus on clinical supplies and pharmaceuticals; Rampart covers "shipping, uniforms, office and facility supplies" around care, and where the healthcare GPO already covers an item, compares the two.
- Overnight and specimen shipping re-rated, with dry ice and dangerous goods surcharges discounted.
- Results: 3-hospital health system (3,500+ employees) 24% on uniforms and 14% on office supplies; pediatric urgent care group (15+ clinics) 22% on office; pediatric therapy practice (15+ locations) 20% on office.

Approach: position Rampart as complementary to the clinical GPO (Vizient, Premier and similar), never as a replacement. Lead with scrubs and lab coat rental and with specimen shipping. Talk to the practice administrator, COO or director of operations, and the CFO in larger systems.

## Construction and trades {#ind-cons}

What Rampart says ([Construction & trades](https://www.rampartpurchasing.com/industries/construction-trades)):
- "Jobsites buy on the fly: tools, consumables and safety gear from the closest counter, often on a card, at whatever price is posted."
- Card statements are analysed with vendor invoices; crews keep their routine; Rampart prepares the vendor forms.
- FR and hi-vis garments on the uniform contract; paint by account number at the counter.
- Results: $6B+ general contractor 12% on site and warehouse supplies; lawn care company 43% on uniforms; industrial services contractor 35% on MRO; on-site machining contractor 22% on MRO; industrial flooring contractor 16% on paint.

Approach: lead with paint and MRO for trades, uniforms (hi-vis, FR) for crews, and car parts and car rental if there is a fleet. Talk to the COO, operations or equipment manager and the controller. Their crews will resist changing supply houses, so stress that they keep buying where they buy today, at the contract price.

## Professional services and nonprofits {#ind-prof}

What Rampart says ([Professional services](https://www.rampartpurchasing.com/industries/professional-services-nonprofits)):
- "Office spend is spread across Amazon, company cards and every office's favorite store."
- Built for lean teams: a 15-minute call and the spend data; Rampart builds the report and handles vendor setup.
- Nonprofits pay nothing either: "vendors pay us a small fee on purchases made through our contracts".
- Results: nonprofit (30,000+ people a year) 48% on office supplies; top-25 branded merchandise distributor 34% on parcels; financial services firm (30+ states) 24% on office supplies.

Approach: lead with office supplies and parcels. Spend is smaller per head, so qualify on number of offices and how much is spent on Amazon and cards. Talk to the office or operations manager and the finance director; for nonprofits, frame savings as money back to the mission.

## Natural resources {#ind-nat}

What Rampart says ([Natural resources](https://www.rampartpurchasing.com/industries/natural-resources)):
- "Field bases buy what they need, when they need it, from whoever is closest. Remote sites pay for delivery and convenience on top."
- Propane by location; FR and hi-vis garments; crew rentals of cars, pickups and box trucks.
- Remote coverage is confirmed location by location on the intro call.
- Result: oilfield services firm (8 field bases) 25% on fasteners and shop supplies.

Approach: one of the best fits because almost every category applies: propane, uniforms (FR), MRO, parcels, car parts and car rental. Lead with propane and FR uniforms. Talk to the operations VP, field base managers and the controller. Check remote coverage early.

## Agriculture {#ind-agri}

What Rampart says ([Agriculture](https://www.rampartpurchasing.com/industries/agriculture)):
- "Farms, packhouses and plants buy propane, packaging and uniforms site by site, season by season, often on terms set years ago."
- Propane price and fees compared at each location with tanks included; packaging compared per unit.
- Results: fresh-food maker (25+ plants) 8% on plant supplies; beef processor ($500M+ in sales) 12% on uniforms.

Approach: lead with propane (heating, drying, forklifts) and packaging; add uniforms for processing plants. Seasonality matters: time the analysis before the season's purchasing. Talk to the operations or plant manager and the CFO or owner.

## Education {#ind-edu}

What Rampart says ([Education](https://www.rampartpurchasing.com/industries/education)):
- "Each school orders its own custodial supplies, office supplies and uniforms, often on cards or Amazon, with no one comparing prices across campuses."
- Answer to "vendors say we are too small": pricing comes from combined spend; no minimum.
- Results: early-learning network (90+ schools) 30% on uniforms; special-education network (70+ schools and clinics) 21% on office; preschool chain (65+ locations) 21% on office; charter school (700+ students) 24% on office; charter school network (3,500+ students) 12% on maintenance supplies.

Approach: multi-campus private networks (early learning, charter, special education) are the clearest fit. Lead with office supplies and custodial or maintenance (MRO), then uniforms. Talk to the business manager, operations director or CFO. Public districts may have procurement rules that require cooperative contracts: confirm before investing time (kb:caveats).

## Industries Rampart does not list {#ind-other}

Retail, financial services and insurance, technology and software, and government have no industry page. Rampart still says it fits any company that buys in its categories, with no minimum ([Home](https://www.rampartpurchasing.com/)).

Analysis:
- Retail: store networks buy office, cleaning, packaging and bags, uniforms and mats store by store. Treat them like hospitality: many locations, little comparison. E-commerce retailers lead with parcels and packaging.
- Financial services, insurance and technology: office supplies, parcels (documents and equipment), and car rental for travelling staff. Per-employee spend is low in most categories, so the savings are modest; the pitch is effort-free savings across many offices. The 24% office-supply result for a financial services firm serving 30+ states is the proof point ([Professional services](https://www.rampartpurchasing.com/industries/professional-services-nonprofits)).
- Government and public bodies often must buy through public cooperative contracts or tenders. Check their procurement rules before pursuing; Rampart's site describes no public-sector program.

## Member results library {#proof}

All results Rampart publishes, from members' savings analyses, names withheld for confidentiality. Use the one closest to the prospect's size, industry and category. Never name a member or present a result as a guarantee.

| Member profile | Category | Savings | Industry |
|---|---|---|---|
| Security technology maker, 200+ employees | Small parcels | 51% | Manufacturing |
| Kitchen equipment service company, 1,000+ technicians | MRO | 50% | Field service |
| Nonprofit serving 30,000+ people a year | Office supplies | 48% | Nonprofit |
| Battery chemicals maker, plants on 3 continents | Uniform rental | 47% | Manufacturing |
| Home furnishings company, 800+ employees | Small parcels | 46% | Manufacturing |
| Lawn care company, 100,000+ customers | Uniform rental | 43% | Construction & trades |
| Bakery supplying 400+ restaurants and grocers | MRO | 36% | Food |
| Industrial services contractor, 80,000 sq ft plant | MRO | 35% | Construction & trades |
| Top-25 US branded merchandise distributor | Small parcels | 34% | Distribution |
| Furniture maker sold in 100+ stores | Paint | 30% | Manufacturing |
| Early-learning network, 90+ schools | Uniform rental | 30% | Education |
| Wholesale bakery delivering across 4 states | Uniform rental | 30% | Food |
| Plastics recycler, 3 plants | Office supplies | 29% | Manufacturing |
| Machine tool accessories maker, 50+ employees | Packaging | 28% | Manufacturing |
| Oilfield services firm, 8 field bases | Fasteners and shop supplies | 25% | Natural resources |
| 3-hospital health system, 3,500+ employees | Uniform rental | 24% | Healthcare |
| Combustion equipment maker, 90+ employees | Paint | 24% | Manufacturing |
| Charter school, 700+ students | Office supplies | 24% | Education |
| Financial services firm serving 30+ states | Office supplies | 24% | Financial services |
| On-site machining contractor, 100+ field technicians | MRO | 22% | Construction & trades |
| Pediatric urgent care group, 15+ clinics | Office supplies | 22% | Healthcare |
| Foodservice equipment dealer, showrooms in 6 states | MRO | 21% | Distribution |
| Special-education network, 70+ schools and clinics | Office supplies | 21% | Education |
| Preschool chain, 65+ locations | Office supplies | 21% | Education |
| Shipbuilding and repair group, 2 shipyards | Paint | 20% | Manufacturing |
| Pediatric therapy practice, 15+ locations | Office supplies | 20% | Healthcare |
| Car wash chain, 75+ locations | Office supplies | 19% | Services |
| Restaurant chain, 65+ locations | Uniform rental | 17% | Hospitality |
| Global auto supplier, 100,000+ employees | MRO | 17% | Manufacturing |
| Graphic films maker, 180+ distributors worldwide | Packaging | 16% | Manufacturing |
| Industrial flooring contractor, 100,000 sq ft projects | Paint | 16% | Construction & trades |
| 3-hospital health system, 3,500+ employees | Office supplies | 14% | Healthcare |
| Global body art supplier, 40+ brands | Packaging | 14% | Distribution |
| $6B+ general contractor | Site, warehouse and office supplies | 12% | Construction & trades |
| Beef processor, $500M+ in sales | Uniform rental | 12% | Agriculture |
| Charter school network, 3,500+ students | Maintenance supplies | 12% | Education |
| Packaging maker, 100+ employees | Packaging | 11% | Manufacturing |
| Forklift distributor, 1,500+ employees | Warehouse supplies | 10% | Distribution |
| Fresh-food maker, 25+ plants | Plant supplies | 8% | Agriculture |
| Supplement maker, 100,000+ sq ft plant | Packaging | 8% | Manufacturing |

Sources: the category and industry pages linked in each category section above.

Analysis: the results span 50-person makers to 100,000-employee multinationals, which supports the "no minimum" claim. Multi-site networks (schools, clinics, restaurants, car washes) recur, and they are the profile where Rampart's site-by-site view adds most.

## Who to talk to {#buyers}

Analysis, drawn from the owners named across Rampart's pages:

| Role | What they care about | What to lead with |
|---|---|---|
| CFO, controller, owner | Margin, cash, no new cost, low team effort | Free analysis, $0 fee, savings in 30 to 45 days, quarterly tracking |
| Procurement or purchasing lead | Their negotiated contracts, vendor relationships, not looking bad | A benchmark of their contracts; they keep what already wins and choose line by line |
| COO, operations or plant director | Uptime, no disruption to production or crews | Production untouched, crews keep buying where they do, same or next-day supply |
| Facilities or maintenance manager | Propane, MRO, paint, mats | Site-by-site numbers, tanks included, long-tail discounts |
| Shipping or logistics manager | Carrier rates, surcharges, service levels | Re-rated shipments, discounted surcharges, 194 DIM divisor |
| Office or admin manager | Convenience, Amazon habits | Same items, approved lists, next-day delivery |
| HR, safety | FR and hi-vis compliance, uniform service | FR, arc-rated and hi-vis on contract, prep and emblems waived |
| Fleet manager | Parts, rentals, trucks | Car parts median, rental with coverage included |

Approach: the economic buyer is finance; the people who must not be upset are procurement and operations. The best first contact is usually a finance or operations leader who is new in role, or one at a company that is growing or newly private-equity backed: they are looking for quick margin wins.

## Fit and buying signals {#fit}

Strong fit (analysis from Rampart's industry pages and member results):
- Many sites buying on their own: plants, clinics, schools, stores, branches, field bases.
- Buying through cards, Amazon or local counters with no central contract.
- Ships product, especially light bulky goods, residential delivery or express.
- Uniformed or FR-wearing workforce; kitchens, clinics, plants, route drivers.
- Forklifts, warehouses, rural or remote sites (propane).
- A vehicle fleet.
- Growth, new sites, new finance or operations leadership, private-equity ownership, all of which put a premium on quick savings.
- Mid-size to large companies without a procurement team big enough to re-price every category.

These map to the desk's due diligence signals: ships product, runs a vehicle fleet, uses forklifts or propane, uniformed workforce, expanding or opening sites, private-equity backed, new finance or operations leader, already in a GPO.

Weaker fit:
- Single-site, office-only companies with small spend: the savings are real but small. Still worth a light pitch, since effort is minimal.
- Public bodies bound to tenders or cooperative contracts.
- Companies whose main spend is in categories Rampart does not cover (raw materials, clinical supplies, IT services).
- Companies that just re-tendered a category: the analysis still benchmarks them, but switching will wait.

Already in a GPO: not a disqualifier. Rampart compares its prices with the current GPO line by line, and members can join any program that saves more ([Home](https://www.rampartpurchasing.com/)).

## Objections and answers {#objections}

Answers drawn from Rampart's own FAQs. Keep the wording close to the source.

- "What's the catch? How is it free?" Vendors pay Rampart a small admin fee on what members buy; members pay nothing and there are no upfront costs ([Home](https://www.rampartpurchasing.com/)).
- "We already have a GPO or negotiated contracts." Rampart compares its prices with the current GPO and contract prices; members join only the programs that save more ([Home](https://www.rampartpurchasing.com/)). For healthcare: Rampart covers indirect spend, not clinical supplies ([Healthcare](https://www.rampartpurchasing.com/industries/healthcare-clinics)).
- "We negotiate hard already." "Sometimes, and the analysis shows exactly where." They keep everything that already wins ([Distribution](https://www.rampartpurchasing.com/industries/distribution-logistics)).
- "We don't want to switch vendors." Not necessarily needed: if Rampart has a contract with the current vendor, it can often give a better price without switching; the report shows both options side by side ([Home](https://www.rampartpurchasing.com/)).
- "We're under contract." The analysis is free and changes nothing; plan the move for when the agreement ends ([Uniform rental](https://www.rampartpurchasing.com/categories/uniform-rental)).
- "We're too small." There is no minimum spend; pricing comes from the combined spend of thousands of businesses ([Education](https://www.rampartpurchasing.com/industries/education)).
- "Our team has no time." A 15-minute call and the spend data; Rampart builds the report and prepares the vendor forms ([Home](https://www.rampartpurchasing.com/)).
- "Our people will keep buying on Amazon." Spend keeps being tracked and missed savings flagged each quarter ([Office supplies](https://www.rampartpurchasing.com/categories/office-supplies)).
- "We need items next day." Members decide line by line, so urgent items can stay where they are; MRO contracts ship most in-stock orders the same or next day ([MRO](https://www.rampartpurchasing.com/categories/mro)).
- "Our sites decide for themselves." The comparison is shown location by location, so each site sees its own numbers ([Propane](https://www.rampartpurchasing.com/categories/propane)).
- "Our products are specified or tested." Specified or tested products stay as they are; the products bought today are priced first ([Paint](https://www.rampartpurchasing.com/categories/paint)).
- "How do we know the savings are real?" Every line shows both prices, so each one can be checked against their invoices ([Paint](https://www.rampartpurchasing.com/categories/paint)).
- "What happens to our data?" Used to build the savings report. See kb:caveats for how to describe sharing with vendors.

## Voice and messaging {#messaging}

How Rampart talks, from its site, and what to keep in outreach and proposals:

- Plain and specific. Short sentences, concrete examples (a $6.50 residential surcharge, a 194 divisor), no superlatives.
- The prospect stays in control: "Your vendors stay your call", "The decision is yours", "see for yourself whether switching is worth it", "You keep everything that already wins". Use these phrases.
- Proof is line by line: every claim points back to the prospect's own invoices.
- Savings are medians "and may vary for each member" ([Home](https://www.rampartpurchasing.com/)). Say "a median of 28% for members", never "you will save 28%".
- The ask is always the same, small step: a 15-minute call, then the data.
- Rampart's line: "Buy like a $2 trillion company."

Do not:
- Name members, vendors or carriers as Rampart partners. The site uses no vendor names and says it is not affiliated with vendors.
- Promise savings, timelines or terms beyond what is published.
- Say there is no contract of any kind; say no commitment with Rampart, and name the vendor terms (kb:terms).
- Talk down the prospect's procurement team: frame the analysis as a benchmark.

## Competitive landscape {#competition}

Other GPOs pitch indirect spend to private companies with a similar free model:

- Corcentric's indirect GPO: "NO costs to join and no minimum requirements"; 21 categories, including office, packaging, uniforms, MRO, safety, electrical, fleet and shop supplies, plus services such as telecom, staffing, background screening and managed print; claims 18% average savings, "2000+" members, "$320B" leveraged spend and "30+" supplier programs. It is opt-in, but if savings are found and you proceed, "there is an expectation that you would use the program" ([Corcentric](https://www.corcentric.com/indirect-gpo)).
- OMNIA Partners: "Membership is free" for private-sector buyers, with pre-negotiated contracts, category experts and free spend analysis; targets lean teams, multi-location operators and private-equity backed companies ([OMNIA Partners](https://www.omniapartners.com/blog/private-sector-gpo-business-buyers-group-purchasing)).
- Una also sells to mid-market companies on a supplier-funded model (its pages could not be read for this analysis).
- Healthcare GPOs such as Vizient and Premier cover clinical supplies; Rampart positions itself next to them, not against them ([Healthcare](https://www.rampartpurchasing.com/industries/healthcare-clinics)).

Analysis, where Rampart differs:
- Category depth where others are thin: small parcels with surcharge discounts, propane with tanks included, and paint are not on Corcentric's published list.
- A line-by-line analysis within 24 hours, re-rating each shipment and line, rather than a category estimate.
- Quarterly tracking of missed and new savings after onboarding.
- Being free to sit beside an existing GPO: Rampart offers to compare with it, so the prospect can belong to both.
- Weak points to prepare for: a smaller published category list (8 named plus "10+ more") than Corcentric's 21, little public information beyond its own site, and no services categories (staffing, telecom) on the site.

## Caveats and inconsistencies {#caveats}

Handle these carefully in front of prospects:

- Car parts versus car rental: the home page table lists car parts at 22%, but the site has no car parts page, and its menus list car rental, which has no published median. The desk's rules price car parts and leave car rental out. Confirm the car parts program with Rampart before quoting details (kb:cat-carparts).
- Data use: the home page says the client's data "is used to build your savings report and nothing else", but the privacy policy says Rampart may "submit spend or savings data to vendors", and partner terms say Rampart will "only share it with Vendors or partners as needed" ([Privacy policy](https://www.rampartpurchasing.com/privacy-policy), [ProcureDesk](https://www.procuredesk.com/procurement-savings-plan/)). Say that data is used for their savings analysis and onboarding, shared with vendors only as needed to price and set up their accounts, and never sold.
- Coverage differs by category: packaging delivers only to the 48 contiguous US states; MRO and uniforms cover the US and Canada; propane and remote sites are confirmed location by location; car rental covers the US, Canada and 160 countries. Canadian prospects: check every category in scope.
- Medians come from savings analyses, not from audited realized savings; 8 in 10 analyses find savings.
- "No contract" applies to Rampart only. Propane has a 3-year supply agreement; uniforms a local service agreement; parcels and paint 30-day participation agreements (kb:terms).
- An existing direct agreement with the same carrier: the carrier decides whether the member can join the parcel program.
- Public-sector buyers: the site describes no cooperative contract for public procurement.
- Scale claims ($2 trillion, thousands of companies, 100+ vendors) are Rampart's own and were not independently verified for this analysis.

## Sources {#sources}

Read in full on 2026-12-17:

- Rampart Purchasing: [Home](https://www.rampartpurchasing.com/), [About](https://www.rampartpurchasing.com/about), [Contact](https://www.rampartpurchasing.com/contact), [Privacy policy](https://www.rampartpurchasing.com/privacy-policy).
- Categories: [Small parcels](https://www.rampartpurchasing.com/categories/small-parcels), [Propane](https://www.rampartpurchasing.com/categories/propane), [Uniform rental](https://www.rampartpurchasing.com/categories/uniform-rental), [Paint](https://www.rampartpurchasing.com/categories/paint), [Office supplies](https://www.rampartpurchasing.com/categories/office-supplies), [Packaging](https://www.rampartpurchasing.com/categories/packaging), [MRO](https://www.rampartpurchasing.com/categories/mro), [Car rental](https://www.rampartpurchasing.com/categories/car-rental).
- Industries: [Manufacturing](https://www.rampartpurchasing.com/industries/manufacturing), [Distribution & logistics](https://www.rampartpurchasing.com/industries/distribution-logistics), [Hospitality & food service](https://www.rampartpurchasing.com/industries/hospitality-food-service), [Healthcare & clinics](https://www.rampartpurchasing.com/industries/healthcare-clinics), [Construction & trades](https://www.rampartpurchasing.com/industries/construction-trades), [Professional services & nonprofits](https://www.rampartpurchasing.com/industries/professional-services-nonprofits), [Natural resources](https://www.rampartpurchasing.com/industries/natural-resources), [Agriculture](https://www.rampartpurchasing.com/industries/agriculture), [Education](https://www.rampartpurchasing.com/industries/education).
- Third parties: [ProcureDesk savings analysis terms](https://www.procuredesk.com/procurement-savings-plan/), [Corcentric indirect GPO](https://www.corcentric.com/indirect-gpo), [OMNIA Partners private-sector GPO](https://www.omniapartners.com/blog/private-sector-gpo-business-buyers-group-purchasing).
