import axios from 'axios';
const BASE = '/api';
export const getSummary      = () => axios.get(`${BASE}/summary`);
export const getCountries    = () => axios.get(`${BASE}/countries`);
export const getTrend        = (c) => axios.get(`${BASE}/trend?country=${c}`);
export const getVaccinations = () => axios.get(`${BASE}/vaccinations`);