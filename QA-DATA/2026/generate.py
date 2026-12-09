"""
Builds the 1-year (2026) expense test files for the L10 company.
Run: python3 QA-DATA/2026/generate.py   (same output every time: fixed seed)

Outputs:
  fuel-card/fuel-card-2026-MM.csv  -> Expenses > Import fuel card (one file per month)
  expenses-2026.csv                -> Import > Expenses (everything except fuel)
"""
import csv
import datetime as dt
import os
import random

random.seed(20260101)
HERE = os.path.dirname(os.path.abspath(__file__))
END = dt.date(2026, 12, 6)  # last day of data (the test runs to early December)

COMPANY = {'T101': 'Chris One', 'T102': 'C2 QA', 'T103': 'C3 QA', 'T104': 'C4 QA', 'T105': 'C5 QA', 'T106': 'OD QA'}
OO = {'O201': 'O1 QA', 'O202': 'O2 QA', 'O203': 'O3 QA', 'O204': 'O4 QA'}
# Owner operators whose fuel the company buys on its card and takes back in the settlement (test plan).
OO_FUEL_ON_COMPANY_CARD = ['O202', 'O204']

# States the L10 loads run through, with weights for where trucks fill up.
STATES = [('TX', 16), ('OK', 12), ('KS', 9), ('MO', 10), ('IL', 9), ('IN', 7), ('OH', 7), ('KY', 6), ('TN', 8), ('NM', 6), ('CO', 5), ('NE', 5)]
CITIES = {
    'TX': ['Amarillo', 'Dallas', 'Fort Worth', 'Austin', 'Laredo'], 'OK': ['Oklahoma City', 'Tulsa'], 'KS': ['Wichita', 'Salina', 'Kansas City'],
    'MO': ['Joplin', 'Springfield', 'St. Louis', 'Kansas City'], 'IL': ['Effingham', 'Chicago', 'Bloomington'], 'IN': ['Indianapolis', 'Gary'],
    'OH': ['Columbus', 'Dayton', 'Toledo'], 'KY': ['Louisville', 'Bowling Green'], 'TN': ['Memphis', 'Nashville', 'Knoxville'],
    'NM': ['Albuquerque', 'Tucumcari', 'Gallup'], 'CO': ['Denver', 'Pueblo'], 'NE': ['Omaha', 'North Platte', 'Lincoln'],
}
STOPS = ["Pilot", "Love's", 'TA', 'Petro', 'Flying J']
# 2026 diesel price per gallon by month (national average style), state adds a small difference.
PRICE = {1: 3.72, 2: 3.78, 3: 3.85, 4: 3.95, 5: 3.98, 6: 3.92, 7: 3.88, 8: 3.90, 9: 3.86, 10: 3.80, 11: 3.76, 12: 3.70}
STATE_DIFF = {'TX': -0.12, 'OK': -0.15, 'KS': -0.05, 'MO': -0.10, 'IL': 0.18, 'IN': 0.10, 'OH': 0.08, 'KY': 0.02, 'TN': -0.04, 'NM': 0.05, 'CO': 0.06, 'NE': 0.00}


def pick_state():
    total = sum(w for _, w in STATES)
    r = random.uniform(0, total)
    for s, w in STATES:
        r -= w
        if r <= 0:
            return s
    return 'TX'


def fuel_files():
    os.makedirs(os.path.join(HERE, 'fuel-card'), exist_ok=True)
    by_month = {m: [] for m in range(1, 13)}
    txn = 100000
    trucks = list(COMPANY.items()) + [(u, OO[u]) for u in OO_FUEL_ON_COMPANY_CARD]
    for unit, driver in trucks:
        day = dt.date(2026, 1, 2) + dt.timedelta(days=random.randint(0, 2))
        while day <= END:
            # One week: about 300 to 360 gallons in 2 or 3 fills ($1,150 to $1,450 a week).
            week_gal = random.uniform(300, 360)
            fills = random.choice([2, 2, 3])
            for i in range(fills):
                d = day + dt.timedelta(days=i * (7 // fills) + random.randint(0, 1))
                if d > END:
                    break
                st = pick_state()
                gal = round(week_gal / fills * random.uniform(0.9, 1.1), 3)
                ppg = round(PRICE[d.month] + STATE_DIFF[st] + random.uniform(-0.06, 0.06), 3)
                amt = round(gal * ppg, 2)
                txn += 1
                city = random.choice(CITIES[st])
                by_month[d.month].append([d.strftime('%m/%d/%Y'), unit, driver, f'{random.choice(STOPS)} {random.randint(100, 999)}', city, st, 'ULSD', f'{gal:.3f}', f'{ppg:.3f}', f'{amt:.2f}', f'EFS{txn}'])
                # About one fill in six also buys DEF, which the import must skip.
                if random.random() < 0.17:
                    txn += 1
                    def_gal = round(random.uniform(4, 8), 3)
                    by_month[d.month].append([d.strftime('%m/%d/%Y'), unit, driver, 'Same stop', city, st, 'DEF', f'{def_gal:.3f}', '3.490', f'{def_gal * 3.49:.2f}', f'EFS{txn}'])
            day += dt.timedelta(days=7)
    totals = {}
    for m, rows in by_month.items():
        rows.sort(key=lambda r: (dt.datetime.strptime(r[0], '%m/%d/%Y'), r[1]))
        path = os.path.join(HERE, 'fuel-card', f'fuel-card-2026-{m:02d}.csv')
        with open(path, 'w', newline='') as f:
            w = csv.writer(f)
            w.writerow(['EFS Transaction Report (QA test data, not real)'])
            w.writerow([f'Period: 2026-{m:02d}'])
            w.writerow(['Transaction Date', 'Unit', 'Driver Name', 'Location', 'City', 'State', 'Product', 'Qty', 'Price', 'Amount', 'Transaction ID'])
            w.writerows(rows)
        diesel = [r for r in rows if r[6] == 'ULSD']
        totals[m] = (len(diesel), sum(float(r[7]) for r in diesel), sum(float(r[9]) for r in diesel), len(rows) - len(diesel))
    return totals


def add(rows, typ, amount, date, desc, truck='', status='approved', paid_by='company', vendor=''):
    if date <= END:
        rows.append([typ, f'{amount:.2f}', date.isoformat(), desc, truck, status, paid_by, vendor])


def expense_file():
    rows = []
    all_trucks = list(COMPANY) + list(OO)
    # Insurance: $1,200 per truck per month, company pays; O/O trucks are charged back weekly in the settlement.
    for m in range(1, 13):
        for t in all_trucks:
            note = ' (charged back to the O/O weekly)' if t in OO else ''
            add(rows, 'insurance', 1200, dt.date(2026, m, 1), f'Truck insurance {t} {dt.date(2026, m, 1):%B}{note}', t, vendor='Progressive Commercial')
    # Company truck upkeep.
    for t in COMPANY:
        # Oil change and PM service every 6 to 7 weeks.
        d = dt.date(2026, 1, 1) + dt.timedelta(days=random.randint(5, 30))
        while d <= END:
            add(rows, 'maintenance', random.choice([385, 410, 425, 445, 465]), d, f'Oil change and PM service {t}', t, vendor=random.choice(['Speedco', "Love's Truck Care", 'TA Truck Service']))
            d += dt.timedelta(days=random.randint(42, 50))
        add(rows, 'maintenance', 175, dt.date(2026, random.randint(2, 11), random.randint(1, 28)), f'Annual DOT inspection {t}', t, vendor='TA Truck Service')
        for _ in range(2):
            n = random.choice([2, 2, 4])
            add(rows, 'maintenance', n * random.choice([545, 575, 610]), dt.date(2026, random.randint(1, 11), random.randint(1, 28)), f'{n} drive tires replaced {t}', t, vendor='Southern Tire Mart')
        add(rows, 'maintenance', random.choice([880, 1040, 1290]), dt.date(2026, random.randint(3, 11), random.randint(1, 28)), f'Brake job {t}', t, vendor='Rush Truck Center')
        add(rows, 'maintenance', 650, dt.date(2026, random.randint(4, 11), random.randint(1, 28)), f'DPF cleaning {t}', t, vendor='Rush Truck Center')
        # Tolls per month.
        for m in range(1, 13):
            add(rows, 'toll', random.randint(180, 420), dt.date(2026, m, 28 if m != 2 else 27), f'Tolls {t} {dt.date(2026, m, 1):%B} (PrePass)', t, vendor='PrePass')
            add(rows, 'other', 40, dt.date(2026, m, 3), f'ELD subscription {t}', t, vendor='Motive')
            add(rows, 'other', 65, dt.date(2026, m, 15), f'Truck wash {t}', t, vendor='Blue Beacon')
        # Registration and federal highway use tax (2290).
        add(rows, 'permit', random.choice([2180, 2290, 2410, 2560]), dt.date(2026, random.randint(1, 6), 15), f'IRP apportioned registration {t}', t, vendor='State DMV (IRP)')
        add(rows, 'permit', 550, dt.date(2026, 8, 20), f'Form 2290 HVUT {t} (tax year Jul 2026 to Jun 2027)', t, vendor='IRS')
    # Bigger repairs ("smart" spread: older trucks break more).
    repairs = [
        ('T101', 'Turbocharger replaced', 4200, (3, 14)), ('T101', 'Alternator replaced', 780, (9, 2)),
        ('T102', 'A/C compressor replaced', 1450, (6, 18)), ('T102', 'Air leak repair', 320, (11, 4)),
        ('T103', 'Injector replaced', 2950, (5, 7)), ('T103', 'Starter replaced', 640, (10, 22)),
        ('T104', 'Radiator replaced', 1850, (7, 23)),
        ('T105', 'EGR valve replaced', 2380, (4, 9)), ('T105', 'Wheel seal and hub repair', 690, (8, 12)),
        ('T106', 'Fifth wheel rebuild', 1120, (2, 19)), ('T106', 'Clutch replaced', 3650, (10, 6)),
    ]
    for t, what, amt, (m, d) in repairs:
        add(rows, 'maintenance', amt, dt.date(2026, m, d), f'{what} {t}', t, vendor=random.choice(['Rush Truck Center', 'TravelCenters Truck Service', 'Peterbilt of Texas']))
    # Towing.
    for t, amt, (m, d), where in [('T102', 1250, (3, 9), 'I-40 near Tucumcari, NM'), ('T104', 850, (7, 22), 'I-44 near Joplin, MO'),
                                   ('T105', 1650, (10, 14), 'I-70 near Salina, KS'), ('O203', 975, (5, 30), 'I-35 near Wichita, KS')]:
        paid = 'company'
        add(rows, 'other', amt, dt.date(2026, m, d), f'Towing {t} from {where}' + (' (taken back from O3 settlement)' if t == 'O203' else ''), t, paid_by=paid, vendor='Highway Towing & Recovery')
    # Owner operator trucks: O3 maintenance is paid by the company and taken back (test plan); O1 and O4 pay their own.
    for amt, (m, d), what in [(425, (2, 11), 'Oil change'), (2100, (6, 3), 'Turbo hose and intercooler repair'), (890, (9, 16), 'Brake chambers')]:
        add(rows, 'maintenance', amt, dt.date(2026, m, d), f'{what} O203 (taken back from O3 settlement)', 'O203', vendor='Rush Truck Center')
    for t, amt, (m, d), what in [('O201', 3400, (4, 21), 'Transmission repair'), ('O204', 610, (8, 8), 'Two steer tires')]:
        add(rows, 'maintenance', amt, dt.date(2026, m, d), f'{what} {t} (owner operator paid, tracked only)', t, paid_by='owner_operator', vendor='Rush Truck Center')
    # Company-wide.
    add(rows, 'permit', 359, dt.date(2026, 1, 10), 'UCR 2026 registration (3 to 5 power units bracket)', vendor='UCR')
    add(rows, 'permit', 100, dt.date(2026, 1, 10), 'IFTA decals 2026, 10 trucks', vendor='State IFTA office')
    add(rows, 'permit', 240, dt.date(2026, 2, 5), 'New Mexico weight distance permit renewal', vendor='NM Taxation and Revenue')
    add(rows, 'permit', 180, dt.date(2026, 2, 5), 'Kentucky KYU weight distance account', vendor='KY Transportation Cabinet')
    for m in range(1, 13):
        add(rows, 'other', 1500, dt.date(2026, m, 1), f'Truck yard parking {dt.date(2026, m, 1):%B}', vendor='Lone Star Truck Parking')
        add(rows, 'other', 350, dt.date(2026, m, 5), f'Bookkeeping {dt.date(2026, m, 1):%B}', vendor='Office')
    for m, d, t in [(2, 14, 'T103'), (4, 2, 'T101'), (6, 19, 'T105'), (8, 27, 'T102'), (10, 9, 'T104'), (11, 20, 'T106')]:
        add(rows, 'lodging', random.choice([118, 129, 142, 156]), dt.date(2026, m, d), f'Driver hotel during repair {t}', t, vendor='Motel 6')
    rows.sort(key=lambda r: (r[2], r[0], r[4]))
    path = os.path.join(HERE, 'expenses-2026.csv')
    with open(path, 'w', newline='') as f:
        w = csv.writer(f)
        w.writerow(['Type', 'Amount', 'Date', 'Description', 'Truck', 'Status', 'Paid By', 'Vendor'])
        w.writerows(rows)
    return rows


if __name__ == '__main__':
    t = fuel_files()
    r = expense_file()
    print('fuel by month (diesel lines, gallons, dollars, DEF lines skipped by the import):')
    for m, (n, g, a, d) in t.items():
        print(f'  2026-{m:02d}: {n} lines, {g:,.0f} gal, ${a:,.2f}, {d} DEF')
    print(f'  year: {sum(v[0] for v in t.values())} lines, {sum(v[1] for v in t.values()):,.0f} gal, ${sum(v[2] for v in t.values()):,.2f}')
    by = {}
    for row in r:
        by.setdefault(row[0], [0, 0.0])
        by[row[0]][0] += 1
        by[row[0]][1] += float(row[1])
    print('other expenses:')
    for k, (n, a) in sorted(by.items()):
        print(f'  {k}: {n} lines, ${a:,.2f}')
    print(f'  total: {len(r)} lines, ${sum(float(x[1]) for x in r):,.2f}')
