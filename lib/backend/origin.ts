// Next can normalize the request URL to localhost even on a loopback IP.
export function sameOrigin(request: Request) {
  const protocol = new URL(request.url).protocol;
  return request.headers.get('origin') === protocol + '//' + request.headers.get('host');
}
