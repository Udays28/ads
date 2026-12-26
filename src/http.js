export const html = (body, status = 200, headers = {}) =>
  new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', ...headers } });
export const xml = (body) => new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
export const redirect = (location, headers = {}) => new Response(null, { status: 303, headers: { location, ...headers } });
