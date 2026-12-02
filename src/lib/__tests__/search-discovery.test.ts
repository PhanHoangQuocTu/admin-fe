import robots from '@/app/robots';
import sitemap from '@/app/sitemap';

const environment = vi.hoisted(() => ({ production: false }));

vi.mock('@/constants/env', () => ({
  env: { APP_URL: 'https://example.test' },
  get isProductionEnv() {
    return environment.production;
  },
}));

describe('search discovery', () => {
  it('keeps the private console and its entry redirects out of the production sitemap', () => {
    environment.production = true;

    expect(sitemap()).toEqual([]);
    expect(robots().sitemap).toBe('https://example.test/sitemap.xml');
  });

  it('omits the sitemap from non-production discovery', () => {
    environment.production = false;

    expect(sitemap()).toEqual([]);
    expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } });
  });
});
