import { get, route } from 'remix/routes'

export const routes = route({
  assets: get('/assets/*path'),
  home: '/',
  apiCountries: get('/api/countries'),
  apiTrending: get('/api/trending'),
  apiStats: get('/api/stats'),
  apiTimeseries: get('/api/timeseries'),
  apiLeaderboards: get('/api/leaderboards'),
  apiCategories: get('/api/categories'),
})
