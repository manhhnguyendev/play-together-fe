import { redirectSystemPath } from '../../../app/+native-intent';

describe('redirectSystemPath', () => {
  it('swallows the OAuth callback so the router cannot render it as a route', () => {
    expect(
      redirectSystemPath({
        path: 'com.googleusercontent.apps.606945851708-cj8l:/oauth2redirect?code=4%2Fx&state=y3logGwCDG',
        initial: false,
      }),
    ).toBeNull();
    expect(
      redirectSystemPath({
        path: 'playtogether:///oauth2redirect?state=y3logGwCDG&code=4%2Fx',
        initial: true,
      }),
    ).toBeNull();
  });

  it('passes every other system link through untouched', () => {
    expect(redirectSystemPath({ path: '/orders/0d675651', initial: false })).toBe('/orders/0d675651');
    expect(redirectSystemPath({ path: 'playtogether://profile', initial: true })).toBe('playtogether://profile');
  });
});
