import type { Invoice } from "../invoices/domain";

const regions = new Intl.DisplayNames("en", { type: "region" });
const codes = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW";

export const taxCountries = codes.split(" ").map((code) => ({ code, name: regions.of(code) ?? code }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

type TaxReference = { label: NonNullable<Invoice["taxLabel"]>; rate?: string; source?: string };

const euRates: Readonly<Record<string, string>> = {
  AT: "20", BE: "21", BG: "20", CY: "19", CZ: "21", DE: "19", DK: "25", EE: "24", GR: "24",
  ES: "21", FI: "25.5", FR: "20", HR: "25", HU: "27", IE: "23", IT: "22", LT: "21", LU: "17",
  LV: "21", MT: "18", NL: "21", PL: "23", PT: "23", RO: "21", SE: "25", SI: "22", SK: "23",
};

const references: Readonly<Record<string, TaxReference>> = {
  AE: { label: "VAT", rate: "5", source: "https://tax.gov.ae/en/faq.aspx?keyword=What+is+the+standard+rate+of+VAT+in+the+UAE%3F" },
  AU: { label: "GST", rate: "10", source: "https://www.ato.gov.au/about-ato/research-and-statistics/in-detail/tax-gap/a-h-tax-gaps/goods-and-services-tax-gap/overview" },
  CA: { label: "GST/HST", source: "https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/charge-collect-which-rate.html" },
  CH: { label: "VAT", rate: "8.1", source: "https://www.estv.admin.ch/en/vat-rates-switzerland" },
  GB: { label: "VAT", rate: "20", source: "https://www.gov.uk/vat-rates" },
  IN: { label: "GST", source: "https://cbic-gst.gov.in/hindi/gst-goods-services-rates.html" },
  JP: { label: "Consumption tax", rate: "10", source: "https://www.nta.go.jp/english/taxes/consumption_tax/01.htm" },
  NZ: { label: "GST", rate: "15", source: "https://www.ird.govt.nz/gst/charging-gst" },
  SG: { label: "GST", rate: "9", source: "https://www.iras.gov.sg/taxes/goods-services-tax-(gst)/gst-rate-change/gst-rate-change-for-business" },
  US: { label: "Sales tax" },
  ZA: { label: "VAT", rate: "15", source: "https://www.sars.gov.za/tax-rates/other-taxes/" },
};

export function taxReference(country: string): TaxReference {
  if (euRates[country]) return {
    label: "VAT", rate: euRates[country], source: "https://europa.eu/youreurope/business/finance-and-tax/vat/vat-rules-rates/indexamp_en.htm",
  };
  return references[country] ?? { label: "Tax" };
}
