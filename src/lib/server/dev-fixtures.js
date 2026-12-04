// Development only (PARITY_FIXTURES=1 npm run dev): the server answers from tests/fixtures, so pages cost no API calls and show known numbers.
// Never imported by a production build: app.js loads it behind `import.meta.env.DEV`.
import { createFixtureSource } from '../../../tests/helpers/fixture-source.js';

export const fixtureSource = createFixtureSource;
