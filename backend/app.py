from flask import Flask, jsonify, request
from flask_cors import CORS
from pymongo import MongoClient

app = Flask(__name__)
CORS(app)
client = MongoClient('mongodb://mongo:27017/')
db = client['covid_db']
col = db['covid_data']

@app.route('/api/countries')
def countries():
    return jsonify(sorted(col.distinct('location')))

@app.route('/api/trend')
def trend():
    country = request.args.get('country', 'India')
    docs = col.find(
        {'location': country},
        {'_id':0,'date':1,'new_cases':1,'new_deaths':1}
    ).sort('date', 1)
    return jsonify(list(docs))

@app.route('/api/vaccinations')
def vaccinations():
    pipeline = [
        {'$sort': {'date': -1}},
        {'$group': {'_id':'$location',
                    'vax':{'$first':'$people_vaccinated_per_hundred'}}},
        {'$match': {'vax': {'$gt': 0}}},
        {'$sort': {'vax': -1}},
        {'$limit': 20}
    ]
    data = list(col.aggregate(pipeline))
    return jsonify([{'country':d['_id'],'vax':d['vax']} for d in data])

@app.route('/api/summary')
def summary():
    pipeline = [
        {'$sort': {'date': -1}},
        {'$group': {'_id':'$location',
            'cases':{'$first':'$total_cases'},
            'deaths':{'$first':'$total_deaths'},
            'vax':{'$first':'$total_vaccinations'}}},
        {'$group': {'_id':None,
            'total_cases':{'$sum':'$cases'},
            'total_deaths':{'$sum':'$deaths'},
            'total_vax':{'$sum':'$vax'}}}
    ]
    r = list(col.aggregate(pipeline))
    if r:
        return jsonify({'total_cases':int(r[0]['total_cases']),
                        'total_deaths':int(r[0]['total_deaths']),
                        'total_vaccinations':int(r[0]['total_vax'])})
    return jsonify({})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)