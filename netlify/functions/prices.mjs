
const STORE_IDS = {
  'ALDI Nord': 'de_aldi_nord',
  'ALDI Süd': 'de_aldi_sued',
  'Lidl': 'de_lidl',
  'REWE': 'de_rewe',
  'EDEKA': 'de_edeka',
  'dm': 'de_dm',
  'Marktkauf': null,
  'Rossmann': null
};

export default async (request) => {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'access-control-allow-origin': '*'
  };

  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405, headers
    });
  }

  const apiKey = Netlify.env.get('AZLABS_API_KEY');

  if (!apiKey) {
    return new Response(JSON.stringify({
      error: 'AZLABS_API_KEY_MISSING'
    }), { status: 503, headers });
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  const requested = (url.searchParams.get('stores') || '')
    .split(',')
    .map(s => s.trim())
    .filter(s => Object.hasOwn(STORE_IDS, s));
  const postcode = (url.searchParams.get('postcode') || '').trim().slice(0, 12);

  if (q.length < 2) {
    return new Response(JSON.stringify({ error: 'QUERY_TOO_SHORT' }), {
      status: 400, headers
    });
  }

  if (!requested.length) {
    return new Response(JSON.stringify({
      error: 'NO_SELECTED_SUPPORTED_STORES',
      unsupported: ['Marktkauf', 'Rossmann']
    }), { status: 400, headers });
  }

  const ids = [...new Set(requested.map(s => STORE_IDS[s]).filter(Boolean))];

  if (!ids.length) {
    return new Response(JSON.stringify({
      error: 'NO_SUPPORTED_STORES',
      unsupported: requested
    }), { status: 400, headers });
  }

  const api = new URL('https://azlabs.ai/api/v1/grocery/compare');
  api.searchParams.set('q', q);
  api.searchParams.set('country', 'DE');
  api.searchParams.set('store', ids.join(','));
  api.searchParams.set('recovery', 'false');

  if (postcode) api.searchParams.set('postcode', postcode);

  try {
    const upstream = await fetch(api, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'X-AZLabs-Client': 'sparplan'
      }
    });

    const body = await upstream.text();
    return new Response(body, { status: upstream.status, headers });
  } catch (e) {
    return new Response(JSON.stringify({
      error: 'UPSTREAM_UNAVAILABLE',
      message: 'Price provider could not be reached.'
    }), { status: 502, headers });
  }
};
