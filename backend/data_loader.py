import pandas as pd
from pymongo import MongoClient
import requests, io

OWID_URL = (
  'https://raw.githubusercontent.com/owid/covid-19-data'
  '/master/public/data/owid-covid-data.csv'
)
KEEP = ['iso_code','location','date','total_cases',
        'new_cases','total_deaths','new_deaths',
        'total_vaccinations',
        'people_vaccinated_per_hundred',
        'total_deaths_per_million','population']

def load():
    print('Downloading dataset...')
    resp = requests.get(OWID_URL, timeout=60)
    df = pd.read_csv(io.StringIO(resp.text), usecols=KEEP)
    df = df[~df['iso_code'].str.startswith('OWID', na=True)]
    df = df.fillna(0)
    records = df.to_dict('records')
    client = MongoClient('mongodb://mongo:27017/')
    db = client['covid_db']
    db.covid_data.drop()
    db.covid_data.insert_many(records)
    db.covid_data.create_index([('location',1),('date',1)])
    print(f'Loaded {len(records)} records.')

if __name__ == '__main__':
    load()