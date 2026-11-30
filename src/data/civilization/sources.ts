/**
 * Candidate historical data sources. License information was checked against the
 * providers' own pages on 2026-11-30 (see docs/CIVILIZATION.md). NO dataset from these
 * sources is bundled with the app: the build environment could not download them, and
 * licenses differ. Users import files themselves; everything is processed in the browser.
 */
export interface DataSource {
  id: string; name: string; version: string; url: string; license: string; redistribution: string;
  coverage: string; variables: string; units: string; limitations: string; citation: string; bundled: false;
}

export const DATA_SOURCES: DataSource[] = [
  {
    id: "maddison-2023", name: "Maddison Project Database", version: "2023 (released 2024)",
    url: "https://www.rug.nl/ggdc/historicaldevelopment/maddison/releases/maddison-project-database-2023",
    license: "CC BY 4.0", redistribution: "Permitted with attribution (CC BY 4.0).",
    coverage: "169 countries and aggregate regions; years 1 AD – 2022 (sparse before 1820).",
    variables: "GDP per capita; population.", units: "GDP per capita in 2011 international dollars; population in thousands.",
    limitations: "Early estimates are sparse reconstructions from many underlying studies; modern country boundaries are projected back in time; years are irregularly spaced before 1820.",
    citation: "Bolt, J. & van Zanden, J. L. (2024/2025). Maddison-style estimates of the evolution of the world economy: A new 2023 update. Journal of Economic Surveys 39(2), 631–671. DOI 10.1111/joes.12618. Dataset DOI 10.34894/INZBF2.",
    bundled: false,
  },
  {
    id: "owid", name: "Our World in Data (grapher downloads)", version: "varies per chart",
    url: "https://ourworldindata.org/", license: "OWID-produced data and charts: CC BY. Third-party data: the ORIGINAL provider's license.",
    redistribution: "Check the original provider listed on each chart's data page before redistributing.",
    coverage: "Varies by chart.", variables: "Varies by chart (CSV columns: Entity, Code, Year, <indicator>).", units: "Stated on each chart's data page — not included in the CSV header; set the unit after import.",
    limitations: "Many series are processed versions of third-party datasets; OWID regional aggregates and harmonization choices are documented per chart.",
    citation: "Cite both OWID and the original data provider, as shown on each chart's 'Reuse this work' section.", bundled: false,
  },
  {
    id: "seshat-equinox", name: "Seshat: Global History Databank — Equinox-2020", version: "Equinox-2020 (latest update 2021-12-14)",
    url: "https://seshat-db.com/downloads_page", license: "CC BY-NC-SA (non-commercial research use)",
    redistribution: "Non-commercial, share-alike, with attribution. Not bundled here.",
    coverage: "Polities sampled across world regions from the Neolithic to the modern era (see Equinox code book).",
    variables: "Social complexity, warfare, religion and general variables (Equinox code book).", units: "Coded variables with ranges and uncertainty codes; many are ordinal or presence/absence.",
    limitations: "Expert-coded and incomplete; uncertainty and disagreement are encoded explicitly; polity boundaries and time intervals are irregular.",
    citation: "Zenodo DOI 10.5281/zenodo.6642229; Turchin, P. et al. (2015). Seshat: The Global History Databank. Cliodynamics 6(1), 77–107.", bundled: false,
  },
  {
    id: "wdi", name: "World Bank — World Development Indicators", version: "continuously updated",
    url: "https://datacatalog.worldbank.org/search/dataset/0037712/World-Development-Indicators",
    license: "CC BY 4.0 with the World Bank's additional terms, unless a series is labelled otherwise",
    redistribution: "Permitted with attribution; some individual series carry other licenses (e.g. CC BY-NC 3.0 IGO) — check each series.",
    coverage: "Countries and aggregates, mostly 1960 onward.", variables: "Economic, social and environmental indicators.", units: "Stated per series in the metadata.",
    limitations: "Modern period only; definitions and coverage change over time.", citation: "World Bank, World Development Indicators (cite series and access date).", bundled: false,
  },
];
