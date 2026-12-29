# The ten rules

Every organisation gets one suggestion. The rules are checked from the top and the first one that fits wins, so the order matters. The code is in [src/lib/suggest.ts](../src/lib/suggest.ts), and [tests/rules.test.ts](../tests/rules.test.ts) checks each one.

There are two product families, identity and IT operations. "Customer" means any status except *Not a customer*, so a lapsed or non-trust customer counts here.

| Rule | Fits when | Suggestion | Why |
|---|---|---|---|
| 1 | Lapsed, or any product has expired | Win back | An expired licence has a date and a known contact, so it comes before everything else |
| 2 | Merging, not a customer | Offer planning help | Merging trusts must choose one staff sign-in system, and that choice is still open |
| 3 | Merging, customer | Support the join-up | The combined trust may keep or replace what is in use. Ask what it needs first |
| 4 | Merged, customer | Ask to share learning | It has been through a merger and can tell others what worked |
| 5 | Merged, not a customer | Offer a post-merger review | Separate staff directories often remain after the legal merger |
| 6 | Merger on hold | Wait | No decision is due, so a visit wastes the trust's time |
| 7 | IT operations products only | Introduce identity products | They know the company but have no identity product |
| 8 | Identity products only | Introduce IT operations products | The same gap, the other way round |
| 9 | Both families | Protect and deepen | Nothing obvious to add, so look after renewals |
| 10 | Not a customer, no merger | First contact | Nothing else to go on, so it comes last |

## Things that can surprise you

- **Rule 1 catches current customers too.** One expired product is enough, even if the trust is merging or has other live products. The facts line names the product.
- **Non-trust customers can land on rule 10.** ICBs, commissioning support units and former CCGs have no product family in the rules. The facts line still says they're customers.
- **Colours.** Rules 1 to 3 are the ones to act on and are shown in a warm red. 4 and 5 are amber. 6 to 10 are neutral.

## Where the customer status comes from

The `coverage_status` column is used as written when it's one of the six known values. If it's blank or something else, the status is worked out from which product columns are filled in ([src/lib/coverageStatus.ts](../src/lib/coverageStatus.ts)).

## Where the merger stage comes from

The status text on the merger list sets the stage ([src/lib/merger.ts](../src/lib/merger.ts)).

| Status text contains | Stage |
|---|---|
| COMPLETE, TRANSFER COMPLETE, NEW ENTITY | Already merged |
| DE-ESCALATED, WATCH, PAUSED, ON HOLD | On hold |
| anything else, such as GROUP LIVE or MERGER IN PROCESS | Merging now |
