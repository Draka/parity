// Development only (PARITY_FIXTURES=1 npm run dev): the server answers from tests/fixtures, so pages cost no API calls and show known numbers.
// Never imported by a production build: app.js loads it behind `import.meta.env.DEV`. The clock is frozen at the capture time, so the
// readings have the age they had then (otherwise every fixture reading would be Stale a few hours after the capture).
import { FIXTURE_NOW, createFixtureSource } from '../../../tests/helpers/fixture-source.js';

export const fixtureSource = createFixtureSource;
export const fixtureNow = () => FIXTURE_NOW;
