#!/usr/bin/env python3
"""Rigenera assets/valut-inator/dati.js: valute, cambi di riserva e prezzi al consumo di Valut-inator.

    python tools/update_currency_data.py

Serve a chi aggiorna i dati, una volta l'anno quando escono i prezzi dell'anno chiuso: il sito e i test
non lo eseguono. Non richiede pacchetti. Fonti:

- prezzi al consumo: Banca Mondiale, World Development Indicators, FP.CPI.TOTL (CC BY 4.0),
  nella copia https://github.com/datasets/cpi;
- Stati Uniti, solo per gli anni che lì mancano ancora: Bureau of Labor Statistics, CPI-U,
  nella copia https://github.com/datasets/cpi-us;
- cambi: https://github.com/fawazahmed0/exchange-api (CC0), gli stessi che la pagina scarica da jsDelivr.
"""
import csv
import io
import json
import tarfile
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "assets/valut-inator/dati.js"
CPI = "https://raw.githubusercontent.com/datasets/cpi/main/data/cpi.csv"
CPI_US = "https://raw.githubusercontent.com/datasets/cpi-us/main/data/cpiai.csv"
RATES = "https://registry.npmjs.org/@fawazahmed0/currency-api/latest"

# Valute sostituite dall'euro: Paese, primo e ultimo anno, unità per un euro (tassi fissati
# dal Consiglio UE), nome al singolare e al plurale: i browser non conoscono più quelli di quasi tutte.
PAST = {
    "ITL": ("ITA", "IT", 1960, 2001, 1936.27, "lira italiana|lire italiane"),
    "DEM": ("DEU", "DE", 1960, 2001, 1.95583, "marco tedesco|marchi tedeschi"),
    "FRF": ("FRA", "FR", 1960, 2001, 6.55957, "franco francese|franchi francesi"),
    "ESP": ("ESP", "ES", 1960, 2001, 166.386, "peseta spagnola|pesetas spagnole"),
    "ATS": ("AUT", "AT", 1960, 2001, 13.7603, "scellino austriaco|scellini austriaci"),
    "BEF": ("BEL", "BE", 1960, 2001, 40.3399, "franco belga|franchi belgi"),
    "NLG": ("NLD", "NL", 1960, 2001, 2.20371, "fiorino olandese|fiorini olandesi"),
    "PTE": ("PRT", "PT", 1960, 2001, 200.482, "escudo portoghese|escudos portoghesi"),
    "GRD": ("GRC", "GR", 1960, 2001, 340.750, "dracma greca|dracme greche"),
    "IEP": ("IRL", "IE", 1960, 2001, 0.787564, "sterlina irlandese|sterline irlandesi"),
    "FIM": ("FIN", "FI", 1963, 2001, 5.94573, "marco finlandese|marchi finlandesi"),
    "LUF": ("LUX", "LU", 1960, 2001, 40.3399, "franco lussemburghese|franchi lussemburghesi"),
    "SIT": ("SVN", "SI", 1992, 2006, 239.640, "tallero sloveno|talleri sloveni"),
    "MTL": ("MLT", "MT", 1960, 2007, 0.429300, "lira maltese|lire maltesi"),
    "CYP": ("CYP", "CY", 1960, 2007, 0.585274, "sterlina cipriota|sterline cipriote"),
    "SKK": ("SVK", "SK", 1993, 2008, 30.1260, "corona slovacca|corone slovacche"),
    "EEK": ("EST", "EE", 1993, 2010, 15.6466, "corona estone|corone estoni"),
    "LVL": ("LVA", "LV", 1994, 2013, 0.702804, "lats lettone|lats lettoni"),
    "LTL": ("LTU", "LT", 1994, 2014, 3.45280, "litas lituano|litas lituani"),
    "HRK": ("HRV", "HR", 1995, 2022, 7.53450, "kuna croata|kune croate"),
    "BGN": ("BGR", "BG", 2000, 2025, 1.95583, "lev bulgaro|lev bulgari"),
}
# Valute in uso: Paese e primo anno intero dell'unità attuale. Prima di una ridenominazione (lira turca,
# zloty, real…) gli importi erano in un'altra unità, perciò quegli anni non si propongono.
# L'euro segue i prezzi italiani: la serie dell'area euro non c'è e lo strumento è in italiano.
PRESENT = {
    "EUR": ("ITA", "IT", 2002), "USD": ("USA", "US", 1960), "GBP": ("GBR", "GB", 1960), "CHF": ("CHE", "CH", 1960),
    "JPY": ("JPN", "JP", 1960), "CNY": ("CHN", "CN", 1960), "CAD": ("CAN", "CA", 1960), "AUD": ("AUS", "AU", 1967),
    "NZD": ("NZL", "NZ", 1968), "SEK": ("SWE", "SE", 1960), "NOK": ("NOR", "NO", 1960), "DKK": ("DNK", "DK", 1960),
    "ISK": ("ISL", "IS", 1981), "PLN": ("POL", "PL", 1995), "CZK": ("CZE", "CZ", 1993), "HUF": ("HUN", "HU", 1960),
    "RON": ("ROU", "RO", 2006), "ALL": ("ALB", "AL", 1966), "UAH": ("UKR", "UA", 1997), "RUB": ("RUS", "RU", 1998),
    "TRY": ("TUR", "TR", 2005), "ILS": ("ISR", "IL", 1986), "EGP": ("EGY", "EG", 1960), "MAD": ("MAR", "MA", 1960),
    "TND": ("TUN", "TN", 1960), "ZAR": ("ZAF", "ZA", 1962), "AED": ("ARE", "AE", 1974), "INR": ("IND", "IN", 1960),
    "THB": ("THA", "TH", 1960), "SGD": ("SGP", "SG", 1968), "HKD": ("HKG", "HK", 1960), "KRW": ("KOR", "KR", 1963),
    "BRL": ("BRA", "BR", 1995), "MXN": ("MEX", "MX", 1993),
}


def get(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=60) as response:
        return response.read()


def rows(url: str) -> csv.DictReader:
    return csv.DictReader(io.StringIO(get(url).decode("utf-8")))


def prices() -> dict[str, dict[int, float]]:
    cpi: dict[str, dict[int, float]] = {}
    for row in rows(CPI):
        cpi.setdefault(row["Country Code"], {})[int(row["Year"])] = float(row["CPI"])
    months: dict[int, list[float]] = {}
    for row in rows(CPI_US):
        months.setdefault(int(row["Date"][:4]), []).append(float(row["Index"]))
    mean = {year: sum(values) / len(values) for year, values in months.items()}
    usa, last = cpi["USA"], max(cpi["ITA"])
    start = max(usa)
    for year in range(start + 1, last + 1):
        usa[year] = usa[start] * mean[year] / mean[start]
    return cpi


def main() -> None:
    cpi = prices()
    last = max(cpi["ITA"])
    package = io.BytesIO(get(json.loads(get(RATES))["dist"]["tarball"]))
    with tarfile.open(fileobj=package) as archive:
        rates = json.load(archive.extractfile("package/v1/currencies/eur.json"))
    currencies, series = {}, {}
    for code, (iso3, country, start, *past) in {**PRESENT, **PAST}.items():
        end, rate, name = past or (last, 1 if code == "EUR" else rates["eur"][code.lower()], None)
        years = cpi[iso3]
        start = max(start, min(years))
        assert all(year in years for year in range(start, last + 1)), f"{code}: anni mancanti"
        currencies[code] = {"country": country, "from": start, "to": end, "rate": rate, **({"past": name} if past else {})}
        # Basta il primo anno usato da una valuta di quel Paese (Italia: lira ed euro).
        if country not in series or start < series[country]["from"]:
            series[country] = {"from": start, "cpi": [float(f"{years[year]:.5g}") for year in range(start, last + 1)]}
    data = {"date": rates["date"], "last": last, "currencies": currencies, "prices": series}
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace('"prices":', '\n"prices":').replace('},"', '},\n"')
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text("/* Generato da tools/update_currency_data.py, che elenca le fonti: non modificare a mano.\n"
                   "   Prezzi al consumo: Banca Mondiale, FP.CPI.TOTL, CC BY 4.0. Cambi: unità per un euro. */\n"
                   f"window.VALUTE={text};\n", encoding="utf-8")
    print(f"{OUT.name}: {len(currencies)} valute, prezzi fino al {last}, cambi del {rates['date']}")


if __name__ == "__main__":
    main()
