import { start } from './index';

start(Number(process.env.PORT ?? 8080)).then(({ port }) => console.log(`Tussle server on port ${port}`));
