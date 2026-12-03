import { start } from './index';

start(Number(process.env.PORT ?? 8080)).then(({ port }) => console.log(`2 Player Games server on port ${port}`));
