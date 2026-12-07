# Criminal-record sources and public data

[Download the CSV](ncrb-cybercrime-cases-2020-2024.csv). It contains all 36 state and union territory rows from Annexure I of [PIB release 2287039](https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2287039&lang=2&reg=48), sourced from NCRB's Crime in India. Values are registered cybercrime case counts. Year totals reconcile to 50,035, 52,974, 65,893, 86,420 and 101,928.

| Source | Coverage and use |
| --- | --- |
| [NCRB open data](https://data.gov.in/ministrydepartment/National%20Crime%20Records%20Bureau%20%28NCRB%29) | Other aggregate crime tables |
| [eCourts](https://services.ecourts.gov.in/ecourtindia_v6/casestatus/) | Case lookup and court outcomes. Preserve the case number and source link. |
| [Digital Police](https://digitalpolice.gov.in/) | Selected public citizen services. The full police database has restricted access. |
| [INTERPOL public notices](https://www.interpol.int/en/How-we-work/Notices/Red-Notices/View-Red-Notices) | Public notice lookup under INTERPOL's use restrictions, which prohibit commercial reuse. |

Read record status from the official source. Distinguish pending cases, wanted notices, convictions and acquittals. A name hit alone is insufficient to establish identity. These links and aggregates are kept separate from the [existing Garaa watchlist module](../../../backend/src/modules/verification/watchlist.service.ts).
